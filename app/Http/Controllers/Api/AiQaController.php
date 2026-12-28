<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\Bug;
use App\Models\ManualBook;
use App\Models\TestDoc;
use App\Services\GeminiService;
use App\Services\WebsiteAuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class AiQaController extends Controller
{
    public function __construct(
        private readonly GeminiService $gemini,
        private readonly WebsiteAuditService $websiteAudit,
    ) {
    }

    public function status(): JsonResponse
    {
        return response()->json([
            'data' => [
                'configured' => $this->gemini->isConfigured(),
                'model' => $this->gemini->getModel(),
            ],
        ]);
    }

    public function generateTestCases(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'application_name' => ['nullable', 'string', 'max:120'],
            'feature_name' => ['required', 'string', 'max:160'],
            'description' => ['required', 'string', 'max:4000'],
            'test_types' => ['nullable', 'array'],
            'test_types.*' => ['string', 'max:40'],
            'count' => ['nullable', 'integer', 'min:3', 'max:12'],
        ]);

        $count = (int) ($validated['count'] ?? 6);
        $types = ! empty($validated['test_types'])
            ? implode(', ', $validated['test_types'])
            : 'Positive, Negative, Edge Case';
        $appName = $validated['application_name'] ?: 'Aplikasi Web';

        $systemInstruction = <<<'PROMPT'
Anda adalah Senior QA Engineer profesional untuk platform Vero QA Monitoring.
Tugas Anda adalah membuat skenario Test Case yang terstruktur, realistis, jelas, dan siap dieksekusi oleh tim QA dalam Bahasa Indonesia.
Selalu kembalikan HANYA JSON valid dengan struktur persis seperti ini:
{
  "summary": "Ringkasan singkat cakupan pengujian (1-2 kalimat)",
  "test_cases": [
    {
      "code": "TC-001",
      "title": "Judul test case singkat dan jelas",
      "type": "Positive | Negative | Edge Case | Security",
      "priority": "Critical | High | Medium | Low",
      "precondition": "Kondisi awal sebelum pengujian",
      "steps": ["Langkah 1", "Langkah 2", "Langkah 3"],
      "expected_result": "Hasil yang diharapkan secara spesifik"
    }
  ]
}
PROMPT;

        $userPrompt = <<<PROMPT
Buatkan tepat {$count} test case untuk spesifikasi berikut:
- Nama Aplikasi: {$appName}
- Nama Fitur / Modul: {$validated['feature_name']}
- Jenis Pengujian yang Diminta: {$types}
- Deskripsi & Alur Fitur:
{$validated['description']}
PROMPT;

        try {
            $result = $this->gemini->generateJson($systemInstruction, $userPrompt);

            return response()->json([
                'data' => [
                    'summary' => (string) ($result['summary'] ?? ''),
                    'test_cases' => is_array($result['test_cases'] ?? null) ? $result['test_cases'] : [],
                ],
            ]);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function analyzeBug(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'description' => ['required', 'string', 'max:4000'],
            'application_name' => ['nullable', 'string', 'max:120'],
            'steps_to_reproduce' => ['nullable', 'string', 'max:2500'],
            'screenshot_base64' => ['nullable', 'string'],
            'screenshot_mime' => ['nullable', 'string', 'in:image/png,image/jpeg,image/webp'],
        ]);

        $appName = $validated['application_name'] ?: 'Tidak disebutkan';
        $steps = $validated['steps_to_reproduce'] ?: 'Tidak disertakan';

        $systemInstruction = <<<'PROMPT'
Anda adalah Lead QA & Software Reliability Engineer untuk Vero QA Monitoring.
Analisis laporan bug (beserta screenshot jika dilampirkan) dan berikan triage profesional dalam Bahasa Indonesia.
Selalu kembalikan HANYA JSON valid dengan struktur persis seperti ini:
{
  "recommended_priority": "Critical | High | Medium | Low",
  "severity_reason": "Alasan singkat dan konkret mengapa level prioritas ini direkomendasikan",
  "category_suggestion": "Kategori bug (contoh: UI/UX, Validasi Form, API/Backend, Autentikasi, Performa, Database)",
  "root_cause_analysis": ["Dugaan penyebab akar masalah 1", "Dugaan penyebab akar masalah 2"],
  "suggested_fixes": ["Langkah perbaikan konkret 1 untuk developer", "Langkah perbaikan konkret 2"],
  "regression_checks": ["Area/fitur terkait yang wajib dicek ulang setelah fix 1", "Area terkait 2"]
}
PROMPT;

        $userPrompt = <<<PROMPT
Tolong analisis laporan bug berikut:
- Aplikasi: {$appName}
- Judul Bug: {$validated['title']}
- Deskripsi Masalah:
{$validated['description']}
- Langkah Reproduksi:
{$steps}
PROMPT;

        try {
            $result = $this->gemini->generateJson($systemInstruction, $userPrompt, [
                'image_base64' => $validated['screenshot_base64'] ?? null,
                'image_mime' => $validated['screenshot_mime'] ?? null,
                'temperature' => 0.3,
            ]);

            return response()->json([
                'data' => [
                    'recommended_priority' => (string) ($result['recommended_priority'] ?? 'Medium'),
                    'severity_reason' => (string) ($result['severity_reason'] ?? ''),
                    'category_suggestion' => (string) ($result['category_suggestion'] ?? 'Umum'),
                    'root_cause_analysis' => is_array($result['root_cause_analysis'] ?? null) ? $result['root_cause_analysis'] : [],
                    'suggested_fixes' => is_array($result['suggested_fixes'] ?? null) ? $result['suggested_fixes'] : [],
                    'regression_checks' => is_array($result['regression_checks'] ?? null) ? $result['regression_checks'] : [],
                ],
            ]);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function chat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'messages' => ['required', 'array', 'min:1', 'max:20'],
            'messages.*.role' => ['required', 'string', 'in:user,assistant'],
            'messages.*.content' => ['required', 'string', 'max:4000'],
            'include_live_data' => ['nullable', 'boolean'],
        ]);

        $includeLiveData = (bool) ($validated['include_live_data'] ?? true);
        $contextBlock = '';

        if ($includeLiveData) {
            $totalBugs = Bug::count();
            $solvedBugs = Bug::where('status', 'Solved')->count();
            $inProgressBugs = Bug::where('status', 'In Progress')->count();
            $openCritical = Bug::where('priority', 'Critical')->where('status', '!=', 'Solved')->count();
            $totalApps = Application::count();
            $totalTestDocs = TestDoc::count();
            $totalManualBooks = ManualBook::count();

            $recentOpenBugs = Bug::with('application')
                ->where('status', '!=', 'Solved')
                ->latest()
                ->take(8)
                ->get()
                ->map(fn (Bug $b) => sprintf(
                    '- [%s | %s] %s (Aplikasi: %s)',
                    $b->priority,
                    $b->status,
                    $b->title,
                    $b->application?->name ?? '-'
                ))
                ->implode("\n");

            $contextBlock = <<<CONTEXT

DATA REAL-TIME VERO QA MONITORING SAAT INI:
- Total Aplikasi Terdaftar: {$totalApps}
- Total Bug: {$totalBugs} (Solved: {$solvedBugs}, In Progress: {$inProgressBugs}, Critical Belum Solved: {$openCritical})
- Total Dokumentasi Testing: {$totalTestDocs}
- Total Manual Book: {$totalManualBooks}
- Daftar Bug Aktif Terbaru:
{$recentOpenBugs}
CONTEXT;
        }

        $systemInstruction = <<<PROMPT
Anda adalah Vero AI, asisten Quality Assurance profesional di dalam aplikasi Vero QA Monitoring.
Jawab dengan Bahasa Indonesia yang rapi, terstruktur, praktis, dan langsung bisa diterapkan oleh tim QA maupun developer.
Gunakan data real-time di bawah jika pengguna menanyakan kondisi bug, prioritas sprint, atau ringkasan kualitas aplikasi saat ini.{$contextBlock}
PROMPT;

        try {
            $reply = $this->gemini->generateChat($systemInstruction, $validated['messages']);

            return response()->json([
                'data' => [
                    'reply' => $reply,
                ],
            ]);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function auditWebsite(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'url' => ['required', 'url', 'max:500'],
            'login_url' => ['nullable', 'url', 'max:500'],
            'login_email' => ['nullable', 'string', 'max:200'],
            'login_password' => ['nullable', 'string', 'max:200'],
        ]);

        try {
            $scan = $this->websiteAudit->audit($validated);

            $scanJson = json_encode($scan, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

            $systemInstruction = <<<'PROMPT'
Anda adalah Senior QA Automation & Security Auditor untuk Vero QA Monitoring.
Berdasarkan data hasil HTTP scan, security headers, struktur HTML/form, dan hasil uji login (jika ada), buat laporan audit QA profesional dalam Bahasa Indonesia.
Selalu kembalikan HANYA JSON valid dengan struktur persis seperti ini:
{
  "overall_score": 82,
  "overall_status": "Baik | Perlu Perbaikan | Kritis",
  "executive_summary": "Ringkasan kondisi kualitas & keamanan website (2-3 kalimat)",
  "findings": [
    {
      "severity": "Critical | High | Medium | Low",
      "category": "Keamanan | Performa | Aksesibilitas | Fungsional | SEO",
      "title": "Judul temuan singkat",
      "detail": "Penjelasan konkret berdasarkan data scan",
      "recommendation": "Langkah perbaikan spesifik"
    }
  ],
  "recommended_test_cases": [
    {
      "code": "TC-WEB-01",
      "title": "Judul test case spesifik untuk halaman ini",
      "steps": ["Langkah 1", "Langkah 2"],
      "expected_result": "Hasil yang diharapkan"
    }
  ]
}
PROMPT;

            $userPrompt = "Analisis hasil scan website berikut dan berikan minimal 4 temuan konkret serta 4 test case yang relevan dengan elemen halaman:\n{$scanJson}";

            $analysis = $this->gemini->generateJson($systemInstruction, $userPrompt, [
                'temperature' => 0.3,
            ]);

            return response()->json([
                'data' => [
                    'scan' => $scan,
                    'analysis' => [
                        'overall_score' => (int) ($analysis['overall_score'] ?? 70),
                        'overall_status' => (string) ($analysis['overall_status'] ?? 'Perlu Perbaikan'),
                        'executive_summary' => (string) ($analysis['executive_summary'] ?? ''),
                        'findings' => is_array($analysis['findings'] ?? null) ? $analysis['findings'] : [],
                        'recommended_test_cases' => is_array($analysis['recommended_test_cases'] ?? null) ? $analysis['recommended_test_cases'] : [],
                    ],
                ],
            ]);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }
}

