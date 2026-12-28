<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GeminiService
{
    public function isConfigured(): bool
    {
        return filled(config('services.gemini.api_key'));
    }

    public function getModel(): string
    {
        return (string) config('services.gemini.model', 'gemini-3.5-flash-lite');
    }

    /**
     * Generate structured JSON output from Gemini.
     *
     * @param  array{image_base64?: string|null, image_mime?: string|null, temperature?: float}  $options
     * @return array<string, mixed>
     */
    public function generateJson(string $systemInstruction, string $prompt, array $options = []): array
    {
        $parts = [['text' => $prompt]];

        if (! empty($options['image_base64']) && ! empty($options['image_mime'])) {
            $parts[] = [
                'inlineData' => [
                    'mimeType' => $options['image_mime'],
                    'data' => $options['image_base64'],
                ],
            ];
        }

        $payload = [
            'systemInstruction' => [
                'parts' => [['text' => $systemInstruction]],
            ],
            'contents' => [
                [
                    'role' => 'user',
                    'parts' => $parts,
                ],
            ],
            'generationConfig' => [
                'temperature' => $options['temperature'] ?? 0.4,
                'responseMimeType' => 'application/json',
            ],
        ];

        $rawText = $this->callApi($payload);
        $decoded = json_decode($rawText, true);

        if (! is_array($decoded)) {
            // Attempt to extract JSON block if wrapped in markdown fences
            if (preg_match('/\{[\s\S]*\}/', $rawText, $matches)) {
                $decoded = json_decode($matches[0], true);
            }
        }

        if (! is_array($decoded)) {
            throw new RuntimeException('Format respons AI tidak valid. Silakan coba lagi.');
        }

        return $decoded;
    }

    /**
     * Multi-turn chat completion.
     *
     * @param  array<int, array{role: string, content: string}>  $messages
     */
    public function generateChat(string $systemInstruction, array $messages, float $temperature = 0.6): string
    {
        $contents = [];
        foreach ($messages as $msg) {
            $role = $msg['role'] === 'assistant' ? 'model' : 'user';
            $contents[] = [
                'role' => $role,
                'parts' => [['text' => (string) $msg['content']]],
            ];
        }

        $payload = [
            'systemInstruction' => [
                'parts' => [['text' => $systemInstruction]],
            ],
            'contents' => $contents,
            'generationConfig' => [
                'temperature' => $temperature,
            ],
        ];

        return $this->callApi($payload);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function callApi(array $payload): string
    {
        $apiKey = (string) config('services.gemini.api_key');
        if ($apiKey === '') {
            throw new RuntimeException(
                'GEMINI_API_KEY belum dikonfigurasi di file .env. Dapatkan API key gratis di Google AI Studio (aistudio.google.com/apikey).'
            );
        }

        $model = $this->getModel();
        $endpoint = sprintf(
            'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent',
            rawurlencode($model)
        );

        $httpOptions = [
            'curl' => [
                CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4,
            ],
        ];

        $caBundle = storage_path('certs/cacert.pem');
        if (is_file($caBundle)) {
            $httpOptions['verify'] = $caBundle;
        }

        try {
            $response = Http::connectTimeout(20)
                ->timeout(60)
                ->withHeaders([
                    'x-goog-api-key' => $apiKey,
                ])
                ->withOptions($httpOptions)
                ->acceptJson()
                ->post($endpoint, $payload);
        } catch (ConnectionException $e) {
            throw new RuntimeException(
                'Koneksi ke server Gemini AI timeout. Pastikan koneksi internet aktif dan tidak diblokir firewall/proxy, lalu coba lagi.'
            );
        }

        if ($response->status() === 429) {
            throw new RuntimeException(
                'Batas request gratis Gemini sementara tercapai (rate limit). Tunggu beberapa detik lalu coba lagi.'
            );
        }

        if ($response->status() === 400 || $response->status() === 401 || $response->status() === 403) {
            $apiMsg = $response->json('error.message') ?? 'API Key Gemini tidak valid atau ditolak.';
            throw new RuntimeException('Gagal autentikasi Gemini API: '.$apiMsg);
        }

        if (! $response->successful()) {
            $apiMsg = $response->json('error.message') ?? 'Gagal menghubungi layanan Gemini AI.';
            throw new RuntimeException($apiMsg);
        }

        $text = data_get($response->json(), 'candidates.0.content.parts.0.text');
        if (! is_string($text) || trim($text) === '') {
            throw new RuntimeException('Gemini AI tidak mengembalikan teks. Coba ubah atau perjelas prompt Anda.');
        }

        return trim($text);
    }
}

