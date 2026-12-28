<?php

namespace App\Services;

use DOMDocument;
use DOMElement;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class WebsiteAuditService
{
    /**
     * @param  array{url: string, login_url?: string|null, login_email?: string|null, login_password?: string|null}  $input
     * @return array<string, mixed>
     */
    public function audit(array $input): array
    {
        $url = trim($input['url']);
        $this->assertSafeUrl($url);

        $httpOptions = $this->buildHttpOptions();

        $start = microtime(true);
        try {
            $response = Http::connectTimeout(15)
                ->timeout(30)
                ->withHeaders([
                    'User-Agent' => 'Vero-QA-Monitor/1.0 (+https://vero-qa.local)',
                    'Accept' => 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
                ])
                ->withOptions($httpOptions)
                ->get($url);
        } catch (ConnectionException $e) {
            throw new RuntimeException(
                'Tidak dapat terhubung ke URL target. Pastikan URL aktif, dapat diakses publik, dan tidak diblokir firewall.'
            );
        }

        $responseTimeMs = (int) round((microtime(true) - $start) * 1000);
        $body = $response->body();
        $headers = array_change_key_case($response->headers(), CASE_LOWER);

        $securityHeaders = [
            'strict_transport_security' => isset($headers['strict-transport-security']),
            'content_security_policy' => isset($headers['content-security-policy']),
            'x_frame_options' => isset($headers['x-frame-options']),
            'x_content_type_options' => isset($headers['x-content-type-options']),
            'referrer_policy' => isset($headers['referrer-policy']),
        ];

        $parsedHtml = $this->parseHtml($body);

        $loginTest = null;
        if (! empty($input['login_url']) && ! empty($input['login_email']) && ! empty($input['login_password'])) {
            $loginTest = $this->testLogin(
                trim((string) $input['login_url']),
                (string) $input['login_email'],
                (string) $input['login_password'],
                $httpOptions
            );
        }

        return [
            'url' => $url,
            'is_https' => str_starts_with(strtolower($url), 'https://'),
            'status_code' => $response->status(),
            'response_time_ms' => $responseTimeMs,
            'content_type' => $response->header('Content-Type') ?? 'unknown',
            'html_size_kb' => round(strlen($body) / 1024, 1),
            'security_headers' => $securityHeaders,
            'page' => $parsedHtml,
            'login_test' => $loginTest,
        ];
    }

    /**
     * @param  array<string, mixed>  $httpOptions
     * @return array<string, mixed>
     */
    private function testLogin(string $loginUrl, string $email, string $password, array $httpOptions): array
    {
        $this->assertSafeUrl($loginUrl);

        try {
            $cookieJar = new \GuzzleHttp\Cookie\CookieJar();
            $optionsWithCookies = array_merge($httpOptions, ['cookies' => $cookieJar]);

            $getResp = Http::connectTimeout(12)
                ->timeout(20)
                ->withOptions($optionsWithCookies)
                ->get($loginUrl);

            $csrfToken = null;
            if (preg_match('/name=["\']_token["\'][^>]*value=["\']([^"\']+)["\']/i', $getResp->body(), $m)) {
                $csrfToken = $m[1];
            } elseif (preg_match('/name=["\']csrf-token["\'][^>]*content=["\']([^"\']+)["\']/i', $getResp->body(), $m)) {
                $csrfToken = $m[1];
            }

            $payload = [
                'email' => $email,
                'username' => $email,
                'password' => $password,
            ];
            if ($csrfToken !== null) {
                $payload['_token'] = $csrfToken;
            }

            $headers = [
                'Accept' => 'application/json, text/html;q=0.9',
            ];
            if ($csrfToken !== null) {
                $headers['X-CSRF-TOKEN'] = $csrfToken;
            }

            $start = microtime(true);
            $postResp = Http::connectTimeout(12)
                ->timeout(20)
                ->withHeaders($headers)
                ->withOptions($optionsWithCookies)
                ->asForm()
                ->post($loginUrl, $payload);

            $elapsed = (int) round((microtime(true) - $start) * 1000);
            $status = $postResp->status();

            return [
                'attempted' => true,
                'login_url' => $loginUrl,
                'csrf_detected' => $csrfToken !== null,
                'http_status' => $status,
                'response_time_ms' => $elapsed,
                'result' => $status >= 200 && $status < 400
                    ? 'Respons sukses/redirect diterima (HTTP '.$status.')'
                    : 'Login ditolak atau error (HTTP '.$status.')',
            ];
        } catch (ConnectionException $e) {
            return [
                'attempted' => true,
                'login_url' => $loginUrl,
                'csrf_detected' => false,
                'http_status' => 0,
                'response_time_ms' => 0,
                'result' => 'Gagal menghubungi URL login (timeout/koneksi ditolak).',
            ];
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function parseHtml(string $html): array
    {
        if (trim($html) === '') {
            return [
                'title' => '',
                'meta_description' => '',
                'has_viewport' => false,
                'forms_count' => 0,
                'inputs_count' => 0,
                'buttons_count' => 0,
                'links_count' => 0,
                'images_count' => 0,
                'images_without_alt' => 0,
                'forms' => [],
                'sample_links' => [],
            ];
        }

        libxml_use_internal_errors(true);
        $dom = new DOMDocument();
        $dom->loadHTML('<?xml encoding="utf-8" ?>'.$html);
        libxml_clear_errors();

        $title = '';
        $titleNodes = $dom->getElementsByTagName('title');
        if ($titleNodes->length > 0) {
            $title = trim($titleNodes->item(0)?->textContent ?? '');
        }

        $metaDescription = '';
        $hasViewport = false;
        foreach ($dom->getElementsByTagName('meta') as $meta) {
            $name = strtolower($meta->getAttribute('name'));
            if ($name === 'description') {
                $metaDescription = trim($meta->getAttribute('content'));
            }
            if ($name === 'viewport') {
                $hasViewport = true;
            }
        }

        $forms = [];
        $formNodes = $dom->getElementsByTagName('form');
        foreach ($formNodes as $idx => $form) {
            if ($idx >= 6) {
                break;
            }
            /** @var DOMElement $form */
            $fields = [];
            foreach ($form->getElementsByTagName('input') as $inp) {
                $fields[] = [
                    'name' => $inp->getAttribute('name') ?: $inp->getAttribute('id') ?: '(unnamed)',
                    'type' => $inp->getAttribute('type') ?: 'text',
                ];
            }
            $forms[] = [
                'action' => $form->getAttribute('action') ?: '(current page)',
                'method' => strtoupper($form->getAttribute('method') ?: 'GET'),
                'fields' => array_slice($fields, 0, 10),
            ];
        }

        $images = $dom->getElementsByTagName('img');
        $imagesWithoutAlt = 0;
        foreach ($images as $img) {
            if (trim($img->getAttribute('alt')) === '') {
                $imagesWithoutAlt++;
            }
        }

        $sampleLinks = [];
        $links = $dom->getElementsByTagName('a');
        foreach ($links as $a) {
            $href = trim($a->getAttribute('href'));
            if ($href !== '' && ! str_starts_with($href, '#') && ! str_starts_with(strtolower($href), 'javascript:')) {
                $sampleLinks[] = $href;
            }
            if (count($sampleLinks) >= 10) {
                break;
            }
        }

        return [
            'title' => $title,
            'meta_description' => $metaDescription,
            'has_viewport' => $hasViewport,
            'forms_count' => $formNodes->length,
            'inputs_count' => $dom->getElementsByTagName('input')->length,
            'buttons_count' => $dom->getElementsByTagName('button')->length,
            'links_count' => $links->length,
            'images_count' => $images->length,
            'images_without_alt' => $imagesWithoutAlt,
            'forms' => $forms,
            'sample_links' => array_values(array_unique($sampleLinks)),
        ];
    }

    private function assertSafeUrl(string $url): void
    {
        $parts = parse_url($url);
        $scheme = strtolower($parts['scheme'] ?? '');
        $host = strtolower($parts['host'] ?? '');

        if (! in_array($scheme, ['http', 'https'], true) || $host === '') {
            throw new RuntimeException('URL harus menggunakan format http:// atau https:// yang valid.');
        }

        if (in_array($host, ['169.254.169.254', 'metadata.google.internal'], true)) {
            throw new RuntimeException('URL target tidak diizinkan untuk diaudit.');
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function buildHttpOptions(): array
    {
        $options = [
            'curl' => [
                CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4,
            ],
        ];

        $caBundle = storage_path('certs/cacert.pem');
        if (is_file($caBundle)) {
            $options['verify'] = $caBundle;
        }

        return $options;
    }
}

