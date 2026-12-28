import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Bug,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  Globe,
  ImagePlus,
  Loader2,
  Lock,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react'
import { DashboardLayout } from '@/components/DashboardLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useQaData } from '@/context/QaDataContext'
import { ApiError, apiRequest } from '@/lib/api'

type StudioMode = 'test-cases' | 'bug-analyzer' | 'website-tester' | 'chat'

interface AiStudioPageProps {
  mode: StudioMode
}

const MODE_META: Record<
  StudioMode,
  { headerTitle: string; pageTitle: string; description: string }
> = {
  'test-cases': {
    headerTitle: 'AI QA Studio • Test Case Generator',
    pageTitle: 'Test Case Generator',
    description:
      'Buat skenario pengujian terstruktur (Positive, Negative, Edge Case, Security) dari spesifikasi fitur.',
  },
  'bug-analyzer': {
    headerTitle: 'AI QA Studio • Bug Analyzer & Triage',
    pageTitle: 'Bug Analyzer & Triage',
    description:
      'Analisis temuan bug dari teks maupun screenshot error untuk rekomendasi priority, root cause, dan solusi.',
  },
  'website-tester': {
    headerTitle: 'AI QA Studio • Website URL Tester',
    pageTitle: 'Website URL Tester',
    description:
      'Audit otomatis URL website (HTTP, security headers, struktur halaman, uji login) lengkap dengan rekomendasi AI.',
  },
  chat: {
    headerTitle: 'AI QA Studio • Vero AI Assistant',
    pageTitle: 'Vero AI Assistant',
    description:
      'Asisten QA interaktif yang dapat membaca data bug, aplikasi, dan dokumentasi Vero secara langsung.',
  },
}

interface WebsiteAuditFinding {
  severity: string
  category: string
  title: string
  detail: string
  recommendation: string
}

interface WebsiteAuditTestCase {
  code: string
  title: string
  steps: string[]
  expected_result: string
}

interface WebsiteAuditResponse {
  scan: {
    url: string
    is_https: boolean
    status_code: number
    response_time_ms: number
    content_type: string
    html_size_kb: number
    security_headers: {
      strict_transport_security: boolean
      content_security_policy: boolean
      x_frame_options: boolean
      x_content_type_options: boolean
      referrer_policy: boolean
    }
    page: {
      title: string
      has_viewport: boolean
      forms_count: number
      inputs_count: number
      buttons_count: number
      links_count: number
      images_count: number
      images_without_alt: number
    }
    login_test: {
      attempted: boolean
      login_url: string
      csrf_detected: boolean
      http_status: number
      response_time_ms: number
      result: string
    } | null
  }
  analysis: {
    overall_score: number
    overall_status: string
    executive_summary: string
    findings: WebsiteAuditFinding[]
    recommended_test_cases: WebsiteAuditTestCase[]
  }
}

interface AiStatus {
  configured: boolean
  model: string
}

interface GeneratedTestCase {
  code: string
  title: string
  type: string
  priority: string
  precondition: string
  steps: string[]
  expected_result: string
}

interface TestCaseResponse {
  summary: string
  test_cases: GeneratedTestCase[]
}

interface BugAnalysisResponse {
  recommended_priority: string
  severity_reason: string
  category_suggestion: string
  root_cause_analysis: string[]
  suggested_fixes: string[]
  regression_checks: string[]
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const TEST_TYPE_OPTIONS = ['Positive', 'Negative', 'Edge Case', 'Security']

const QUICK_PROMPTS = [
  'Ringkas kondisi bug saat ini & mana yang paling prioritas ditangani?',
  'Buatkan template laporan mingguan QA berdasarkan data Vero saat ini.',
  'Apa strategi regression testing terbaik sebelum rilis produksi?',
]

function priorityBadgeClass(priority: string): string {
  switch (priority.toLowerCase()) {
    case 'critical':
      return 'bg-red-100 text-red-700 border-red-200'
    case 'high':
      return 'bg-amber-100 text-amber-800 border-amber-200'
    case 'medium':
      return 'bg-sky-100 text-sky-700 border-sky-200'
    default:
      return 'bg-emerald-100 text-emerald-700 border-emerald-200'
  }
}

export function AiStudioPage({ mode }: AiStudioPageProps) {
  const { apps } = useQaData()
  const meta = MODE_META[mode]
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null)

  // --- Website URL Tester state ---
  const [siteUrl, setSiteUrl] = useState('')
  const [showLoginFields, setShowLoginFields] = useState(false)
  const [siteLoginUrl, setSiteLoginUrl] = useState('')
  const [siteLoginEmail, setSiteLoginEmail] = useState('')
  const [siteLoginPassword, setSiteLoginPassword] = useState('')
  const [siteLoading, setSiteLoading] = useState(false)
  const [siteResult, setSiteResult] = useState<WebsiteAuditResponse | null>(null)

  // --- Tab 1: Test Case Generator state ---
  const [tcApp, setTcApp] = useState('')
  const [tcFeature, setTcFeature] = useState('')
  const [tcDescription, setTcDescription] = useState('')
  const [tcTypes, setTcTypes] = useState<string[]>(['Positive', 'Negative', 'Edge Case'])
  const [tcCount, setTcCount] = useState(6)
  const [tcLoading, setTcLoading] = useState(false)
  const [tcResult, setTcResult] = useState<TestCaseResponse | null>(null)
  const [copiedTc, setCopiedTc] = useState(false)

  // --- Tab 2: Bug Analyzer state ---
  const [bugApp, setBugApp] = useState('')
  const [bugTitle, setBugTitle] = useState('')
  const [bugDesc, setBugDesc] = useState('')
  const [bugSteps, setBugSteps] = useState('')
  const [bugScreenshotPreview, setBugScreenshotPreview] = useState<string | null>(null)
  const [bugScreenshotBase64, setBugScreenshotBase64] = useState<string | null>(null)
  const [bugScreenshotMime, setBugScreenshotMime] = useState<string | null>(null)
  const [bugLoading, setBugLoading] = useState(false)
  const [bugResult, setBugResult] = useState<BugAnalysisResponse | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // --- Tab 3: AI QA Chat state ---
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Halo! Saya Vero AI. Saya bisa membaca data bug & monitoring QA di aplikasi ini secara langsung. Tanyakan apa saja—mulai dari ringkasan bug prioritas, saran perbaikan, hingga penyusunan skenario pengujian.',
    },
  ])
  const [chatInput, setChatInput] = useState('')
  const [includeLiveData, setIncludeLiveData] = useState(true)
  const [chatLoading, setChatLoading] = useState(false)
  const chatEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    void apiRequest<{ data: AiStatus }>('/api/ai/status')
      .then((res) => setAiStatus(res.data))
      .catch(() => setAiStatus({ configured: false, model: 'gemini-3.5-flash-lite' }))
  }, [])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages, chatLoading])

  const toggleTestType = (type: string) => {
    setTcTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type],
    )
  }

  const handleGenerateTestCases = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tcFeature.trim() || !tcDescription.trim()) {
      toast.warning('Data belum lengkap', {
        description: 'Nama fitur dan deskripsi alur fitur wajib diisi.',
      })
      return
    }

    try {
      setTcLoading(true)
      const res = await apiRequest<{ data: TestCaseResponse }>('/api/ai/test-cases', {
        method: 'POST',
        body: JSON.stringify({
          application_name: tcApp || undefined,
          feature_name: tcFeature.trim(),
          description: tcDescription.trim(),
          test_types: tcTypes.length > 0 ? tcTypes : ['Positive', 'Negative'],
          count: tcCount,
        }),
      })
      setTcResult(res.data)
      toast.success('Test case berhasil dibuat!', {
        description: `${res.data.test_cases.length} skenario pengujian siap digunakan.`,
      })
    } catch (err) {
      toast.error('Gagal generate test case', {
        description: err instanceof ApiError ? err.message : 'Terjadi kesalahan saat menghubungi AI.',
      })
    } finally {
      setTcLoading(false)
    }
  }

  const handleCopyTestCases = async () => {
    if (!tcResult) return
    const md = [
      `# Test Cases: ${tcFeature}`,
      tcApp ? `**Aplikasi:** ${tcApp}` : '',
      tcResult.summary ? `\n${tcResult.summary}\n` : '',
      ...tcResult.test_cases.map(
        (tc) =>
          `## ${tc.code} — ${tc.title}\n- **Tipe:** ${tc.type}\n- **Prioritas:** ${tc.priority}\n- **Precondition:** ${tc.precondition}\n- **Langkah:**\n${tc.steps.map((s, idx) => `  ${idx + 1}. ${s}`).join('\n')}\n- **Expected Result:** ${tc.expected_result}\n`,
      ),
    ]
      .filter(Boolean)
      .join('\n')

    await navigator.clipboard.writeText(md)
    setCopiedTc(true)
    toast.success('Disalin ke clipboard', {
      description: 'Format Markdown siap ditempel ke dokumentasi.',
    })
    setTimeout(() => setCopiedTc(false), 2000)
  }

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.warning('Format tidak didukung', {
        description: 'Gunakan gambar PNG, JPG, atau WebP.',
      })
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.warning('Ukuran file terlalu besar', {
        description: 'Maksimal ukuran screenshot adalah 4 MB.',
      })
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : ''
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : ''
      setBugScreenshotPreview(dataUrl)
      setBugScreenshotBase64(base64)
      setBugScreenshotMime(file.type)
    }
    reader.readAsDataURL(file)
  }

  const clearScreenshot = () => {
    setBugScreenshotPreview(null)
    setBugScreenshotBase64(null)
    setBugScreenshotMime(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleAnalyzeBug = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bugTitle.trim() || !bugDesc.trim()) {
      toast.warning('Data belum lengkap', {
        description: 'Judul bug dan deskripsi masalah wajib diisi.',
      })
      return
    }

    try {
      setBugLoading(true)
      const res = await apiRequest<{ data: BugAnalysisResponse }>('/api/ai/analyze-bug', {
        method: 'POST',
        body: JSON.stringify({
          application_name: bugApp || undefined,
          title: bugTitle.trim(),
          description: bugDesc.trim(),
          steps_to_reproduce: bugSteps.trim() || undefined,
          screenshot_base64: bugScreenshotBase64,
          screenshot_mime: bugScreenshotMime,
        }),
      })
      setBugResult(res.data)
      toast.success('Analisis bug selesai!', {
        description: `Rekomendasi prioritas: ${res.data.recommended_priority}`,
      })
    } catch (err) {
      toast.error('Gagal menganalisis bug', {
        description: err instanceof ApiError ? err.message : 'Terjadi kesalahan saat menghubungi AI.',
      })
    } finally {
      setBugLoading(false)
    }
  }

  const sendChatMessage = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || chatLoading) return

    const nextMessages: ChatMessage[] = [...chatMessages, { role: 'user', content: trimmed }]
    setChatMessages(nextMessages)
    setChatInput('')

    try {
      setChatLoading(true)
      const res = await apiRequest<{ data: { reply: string } }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          messages: nextMessages,
          include_live_data: includeLiveData,
        }),
      })
      setChatMessages((prev) => [...prev, { role: 'assistant', content: res.data.reply }])
    } catch (err) {
      toast.error('Gagal mengirim pesan', {
        description: err instanceof ApiError ? err.message : 'Terjadi kesalahan saat menghubungi AI.',
      })
    } finally {
      setChatLoading(false)
    }
  }

  const handleAuditWebsite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!siteUrl.trim()) {
      toast.warning('URL belum diisi', {
        description: 'Masukkan URL website target (contoh: https://example.com).',
      })
      return
    }

    try {
      setSiteLoading(true)
      const res = await apiRequest<{ data: WebsiteAuditResponse }>('/api/ai/audit-website', {
        method: 'POST',
        body: JSON.stringify({
          url: siteUrl.trim(),
          login_url: showLoginFields && siteLoginUrl.trim() ? siteLoginUrl.trim() : undefined,
          login_email: showLoginFields && siteLoginEmail.trim() ? siteLoginEmail.trim() : undefined,
          login_password: showLoginFields && siteLoginPassword ? siteLoginPassword : undefined,
        }),
      })
      setSiteResult(res.data)
      toast.success('Audit website selesai!', {
        description: `Skor QA: ${res.data.analysis.overall_score}/100 (${res.data.analysis.overall_status})`,
      })
    } catch (err) {
      toast.error('Gagal mengaudit website', {
        description: err instanceof ApiError ? err.message : 'Terjadi kesalahan saat mengaudit URL.',
      })
    } finally {
      setSiteLoading(false)
    }
  }

  return (
    <DashboardLayout title={meta.headerTitle}>
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#17433F]">
            {meta.pageTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{meta.description}</p>
        </div>

        {/* Clean Model Info */}
        {aiStatus && (
          <div className="inline-flex items-center gap-2.5 self-start rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 shadow-xs">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[#558467]/12 text-[#17433F]">
              <Cpu className="size-4" />
            </div>
            <div className="leading-tight">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {aiStatus.configured ? 'Model Terhubung' : 'Status Engine'}
              </span>
              <span
                className={`block text-xs font-semibold ${
                  aiStatus.configured ? 'text-[#17433F]' : 'text-amber-700'
                }`}
              >
                {aiStatus.configured ? aiStatus.model : 'API Key Belum Diatur'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Setup Banner when API key is missing */}
      {aiStatus && !aiStatus.configured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-semibold flex items-center gap-2">
                <AlertTriangle className="size-4 text-amber-600 shrink-0" />
                Aktifkan Google Gemini API Gratis (Tanpa Kartu Kredit)
              </p>
              <p className="text-xs text-amber-800/90 leading-relaxed">
                1. Buka Google AI Studio dan klik <strong>Create API key</strong>.{' '}
                2. Tambahkan <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">GEMINI_API_KEY=isi_key_anda</code> ke file <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">.env</code> Laravel.{' '}
                3. Refresh halaman ini — semua fitur AI langsung aktif.
              </p>
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#17433F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#113330] transition-colors"
            >
              Ambil API Key Gratis
              <ExternalLink className="size-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* MODE 1: TEST CASE GENERATOR */}
      {mode === 'test-cases' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 border-slate-200/80 shadow-xs">
            <CardHeader>
              <CardTitle className="text-base text-[#17433F]">
                Spesifikasi Fitur
              </CardTitle>
              <CardDescription>
                Masukkan detail fitur untuk menghasilkan skenario pengujian otomatis.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerateTestCases} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="tc-app">Aplikasi (Opsional)</Label>
                  <Select
                    value={tcApp || '__general__'}
                    onValueChange={(val) =>
                      setTcApp(!val || val === '__general__' ? '' : val)
                    }
                  >
                    <SelectTrigger id="tc-app" className="h-10 w-full bg-white text-[#17433F]">
                      <SelectValue placeholder="Pilih aplikasi atau umum">
                        {tcApp || 'Pilih aplikasi atau umum'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__general__">Umum (Tanpa Aplikasi Spesifik)</SelectItem>
                      {apps.map((app) => (
                        <SelectItem key={app.id} value={app.name}>
                          {app.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tc-feature">Nama Fitur / Modul *</Label>
                  <Input
                    id="tc-feature"
                    placeholder="Contoh: Login & Reset Password"
                    value={tcFeature}
                    onChange={(e) => setTcFeature(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tc-desc">Deskripsi &amp; Aturan Bisnis *</Label>
                  <textarea
                    id="tc-desc"
                    rows={5}
                    placeholder="Jelaskan alur fitur, validasi input, role user, atau kondisi khusus..."
                    value={tcDescription}
                    onChange={(e) => setTcDescription(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-[#17433F] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#558467]"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Cakupan Jenis Pengujian</Label>
                  <div className="flex flex-wrap gap-2">
                    {TEST_TYPE_OPTIONS.map((type) => {
                      const selected = tcTypes.includes(type)
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => toggleTestType(type)}
                          className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                            selected
                              ? 'border-[#17433F] bg-[#17433F] text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {type}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tc-count">Jumlah Test Case: {tcCount}</Label>
                  <input
                    id="tc-count"
                    type="range"
                    min={3}
                    max={10}
                    value={tcCount}
                    onChange={(e) => setTcCount(Number(e.target.value))}
                    className="w-full accent-[#17433F]"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={tcLoading}
                  className="w-full h-11 rounded-xl bg-[#17433F] hover:bg-[#113330] text-white font-semibold cursor-pointer gap-2"
                >
                  {tcLoading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Menyusun Test Case...
                    </>
                  ) : (
                    <>
                      Generate Test Case
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7 border-slate-200/80 shadow-xs">
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle className="text-base text-[#17433F]">
                  Hasil Skenario Pengujian
                </CardTitle>
                <CardDescription>
                  {tcResult
                    ? tcResult.summary
                    : 'Skenario test case terstruktur akan tampil di sini.'}
                </CardDescription>
              </div>
              {tcResult && tcResult.test_cases.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyTestCases}
                  className="shrink-0 cursor-pointer gap-1.5"
                >
                  {copiedTc ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                  {copiedTc ? 'Disalin' : 'Salin Markdown'}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {!tcResult && !tcLoading && (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-16 text-center px-6">
                  <ClipboardList className="size-10 text-slate-300" />
                  <p className="mt-3 text-sm font-medium text-slate-600">
                    Belum ada test case yang dibuat
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-400">
                    Isi nama fitur dan deskripsi di sebelah kiri, lalu klik Generate Test Case untuk mendapatkan skenario positif, negatif, dan edge case.
                  </p>
                </div>
              )}

              {tcLoading && (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Loader2 className="size-8 animate-spin text-[#17433F]" />
                  <p className="mt-3 text-sm font-medium text-[#17433F]">
                    Gemini AI sedang menyusun skenario pengujian...
                  </p>
                </div>
              )}

              {tcResult && !tcLoading && (
                <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
                  {tcResult.test_cases.map((tc, index) => (
                    <div
                      key={`${tc.code}-${index}`}
                      className="rounded-xl border border-slate-200/90 bg-[#FAFBFA] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-[#17433F] px-2 py-0.5 font-mono text-xs font-semibold text-white">
                            {tc.code}
                          </span>
                          <h3 className="text-sm font-semibold text-[#17433F]">
                            {tc.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[11px] bg-white">
                            {tc.type}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={`text-[11px] ${priorityBadgeClass(tc.priority)}`}
                          >
                            {tc.priority}
                          </Badge>
                        </div>
                      </div>

                      {tc.precondition && (
                        <p className="text-xs text-slate-600">
                          <span className="font-semibold text-slate-700">Precondition:</span>{' '}
                          {tc.precondition}
                        </p>
                      )}

                      <div className="text-xs text-slate-700">
                        <p className="font-semibold text-slate-800 mb-1">Langkah Pengujian:</p>
                        <ol className="list-decimal pl-4 space-y-0.5">
                          {(tc.steps ?? []).map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>

                      <div className="rounded-lg bg-emerald-50/80 border border-emerald-200/70 px-3 py-2 text-xs text-emerald-900">
                        <span className="font-semibold">Expected Result:</span>{' '}
                        {tc.expected_result}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* MODE 2: BUG ANALYZER */}
      {mode === 'bug-analyzer' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 border-slate-200/80 shadow-xs">
            <CardHeader>
              <CardTitle className="text-base text-[#17433F]">
                Detail Temuan Bug
              </CardTitle>
              <CardDescription>
                AI akan menaksir prioritas, root cause, dan rekomendasi perbaikan. Bisa lampirkan screenshot error.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAnalyzeBug} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="bug-app">Aplikasi (Opsional)</Label>
                  <Select
                    value={bugApp || '__general__'}
                    onValueChange={(val) =>
                      setBugApp(!val || val === '__general__' ? '' : val)
                    }
                  >
                    <SelectTrigger id="bug-app" className="h-10 w-full bg-white text-[#17433F]">
                      <SelectValue placeholder="Pilih aplikasi atau umum">
                        {bugApp || 'Pilih aplikasi atau umum'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__general__">Umum (Tanpa Aplikasi Spesifik)</SelectItem>
                      {apps.map((app) => (
                        <SelectItem key={app.id} value={app.name}>
                          {app.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bug-title">Judul Bug *</Label>
                  <Input
                    id="bug-title"
                    placeholder="Contoh: Error 500 saat export PDF laporan bug"
                    value={bugTitle}
                    onChange={(e) => setBugTitle(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bug-desc">Deskripsi Masalah / Pesan Error *</Label>
                  <textarea
                    id="bug-desc"
                    rows={4}
                    placeholder="Jelaskan apa yang terjadi, pesan error yang muncul, dan dampaknya ke pengguna..."
                    value={bugDesc}
                    onChange={(e) => setBugDesc(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-[#17433F] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#558467]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bug-steps">Langkah Reproduksi (Opsional)</Label>
                  <textarea
                    id="bug-steps"
                    rows={3}
                    placeholder="1. Buka halaman...&#10;2. Klik tombol..."
                    value={bugSteps}
                    onChange={(e) => setBugSteps(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-[#17433F] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#558467]"
                  />
                </div>

                {/* Screenshot Upload */}
                <div className="space-y-2">
                  <Label>Screenshot Bug (Opsional — Dibaca AI)</Label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleScreenshotChange}
                    className="hidden"
                  />
                  {bugScreenshotPreview ? (
                    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <img
                        src={bugScreenshotPreview}
                        alt="Preview screenshot bug"
                        className="max-h-40 w-full rounded-lg object-contain"
                      />
                      <button
                        type="button"
                        onClick={clearScreenshot}
                        className="absolute top-3 right-3 rounded-full bg-neutral-900/80 p-1 text-white hover:bg-neutral-900 cursor-pointer"
                        aria-label="Hapus screenshot"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 py-4 text-xs font-medium text-slate-600 hover:border-[#558467] hover:bg-[#F4F8F5] transition-colors"
                    >
                      <ImagePlus className="size-4 text-[#558467]" />
                      Upload Screenshot Error (PNG / JPG / WebP, maks 4 MB)
                    </button>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={bugLoading}
                  className="w-full h-11 rounded-xl bg-[#17433F] hover:bg-[#113330] text-white font-semibold cursor-pointer gap-2"
                >
                  {bugLoading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Menganalisis Bug...
                    </>
                  ) : (
                    <>
                      Analisis Bug
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7 border-slate-200/80 shadow-xs">
            <CardHeader>
              <CardTitle className="text-base text-[#17433F]">
                Hasil Analisis &amp; Auto-Triage
              </CardTitle>
              <CardDescription>
                Rekomendasi prioritas, dugaan penyebab, saran perbaikan, dan area regresi.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!bugResult && !bugLoading && (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-16 text-center px-6">
                  <Bug className="size-10 text-slate-300" />
                  <p className="mt-3 text-sm font-medium text-slate-600">
                    Siap menganalisis laporan bug
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-400">
                    Masukkan detail error atau lampirkan screenshot bug untuk mendapatkan saran priority, root cause, dan langkah perbaikan.
                  </p>
                </div>
              )}

              {bugLoading && (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Loader2 className="size-8 animate-spin text-[#17433F]" />
                  <p className="mt-3 text-sm font-medium text-[#17433F]">
                    Gemini AI sedang menganalisis bug...
                  </p>
                </div>
              )}

              {bugResult && !bugLoading && (
                <div className="space-y-4">
                  {/* Priority & Category Header */}
                  <div className="rounded-xl border border-slate-200 bg-[#FAFBFA] p-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        Rekomendasi Prioritas:
                      </span>
                      <Badge
                        variant="outline"
                        className={`font-semibold ${priorityBadgeClass(bugResult.recommended_priority)}`}
                      >
                        {bugResult.recommended_priority}
                      </Badge>
                      <Badge variant="outline" className="bg-white text-[#17433F]">
                        Kategori: {bugResult.category_suggestion}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {bugResult.severity_reason}
                    </p>
                  </div>

                  {/* Root Cause */}
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4 space-y-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                      <ShieldAlert className="size-4 text-amber-600" />
                      Dugaan Akar Masalah (Root Cause)
                    </h3>
                    <ul className="list-disc pl-5 space-y-1 text-xs text-amber-950/90 leading-relaxed">
                      {bugResult.root_cause_analysis.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Suggested Fixes */}
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 space-y-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                      <Wrench className="size-4 text-emerald-600" />
                      Rekomendasi Perbaikan Developer
                    </h3>
                    <ul className="list-disc pl-5 space-y-1 text-xs text-emerald-950/90 leading-relaxed">
                      {bugResult.suggested_fixes.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Regression Checks */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-[#17433F]">
                      <CheckCircle2 className="size-4 text-[#558467]" />
                      Checklist Regression Testing
                    </h3>
                    <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 leading-relaxed">
                      {bugResult.regression_checks.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* MODE 3: WEBSITE URL TESTER */}
      {mode === 'website-tester' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 border-slate-200/80 shadow-xs">
            <CardHeader>
              <CardTitle className="text-base text-[#17433F]">
                Target Website &amp; Akses
              </CardTitle>
              <CardDescription>
                Masukkan URL website yang ingin diaudit dan diuji oleh Vero AI.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAuditWebsite} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="site-url">URL Website Target *</Label>
                  <Input
                    id="site-url"
                    type="url"
                    placeholder="https://contoh-website.com"
                    value={siteUrl}
                    onChange={(e) => setSiteUrl(e.target.value)}
                  />
                </div>

                <div className="rounded-xl border border-slate-200/90 bg-[#FAFBFA] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Lock className="size-4 text-[#558467]" />
                      <span className="text-xs font-semibold text-[#17433F]">
                        Uji Login dengan Akun Testing (Opsional)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLoginFields((prev) => !prev)}
                      className="cursor-pointer text-xs font-semibold text-[#4B1426] hover:underline"
                    >
                      {showLoginFields ? 'Sembunyikan' : 'Aktifkan'}
                    </button>
                  </div>

                  {showLoginFields && (
                    <div className="space-y-3 pt-1">
                      <div className="space-y-1">
                        <Label htmlFor="site-login-url" className="text-xs">
                          URL Halaman / Endpoint Login
                        </Label>
                        <Input
                          id="site-login-url"
                          type="url"
                          placeholder="https://contoh-website.com/login"
                          value={siteLoginUrl}
                          onChange={(e) => setSiteLoginUrl(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="site-login-email" className="text-xs">
                          Email / Username Testing
                        </Label>
                        <Input
                          id="site-login-email"
                          placeholder="tester@example.com"
                          value={siteLoginEmail}
                          onChange={(e) => setSiteLoginEmail(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="site-login-pass" className="text-xs">
                          Password Testing
                        </Label>
                        <Input
                          id="site-login-pass"
                          type="password"
                          placeholder="••••••••"
                          value={siteLoginPassword}
                          onChange={(e) => setSiteLoginPassword(e.target.value)}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Kredensial hanya dipakai sekali untuk uji HTTP login dan tidak disimpan di database.
                      </p>
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={siteLoading}
                  className="w-full h-11 rounded-xl bg-[#17433F] hover:bg-[#113330] text-white font-semibold cursor-pointer gap-2"
                >
                  {siteLoading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Mengaudit Website...
                    </>
                  ) : (
                    <>
                      Mulai Audit &amp; Test
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7 border-slate-200/80 shadow-xs">
            <CardHeader>
              <CardTitle className="text-base text-[#17433F]">
                Hasil Audit Website &amp; Rekomendasi QA
              </CardTitle>
              <CardDescription>
                {siteResult
                  ? siteResult.analysis.executive_summary
                  : 'Skor kualitas, security headers, temuan bug, dan test case otomatis akan muncul di sini.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!siteResult && !siteLoading && (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-16 text-center px-6">
                  <Globe className="size-10 text-slate-300" />
                  <p className="mt-3 text-sm font-medium text-slate-600">
                    Siap mengaudit website target
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-400">
                    Masukkan URL website di sebelah kiri (opsional sertakan akun login testing) lalu klik Mulai Audit &amp; Test.
                  </p>
                </div>
              )}

              {siteLoading && (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Loader2 className="size-8 animate-spin text-[#17433F]" />
                  <p className="mt-3 text-sm font-medium text-[#17433F]">
                    Memindai website &amp; menganalisis dengan Gemini AI...
                  </p>
                </div>
              )}

              {siteResult && !siteLoading && (
                <div className="space-y-4 max-h-[680px] overflow-y-auto pr-1">
                  {/* Top Metrics */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-[#FAFBFA] p-3">
                      <span className="text-[11px] text-slate-500">Skor QA</span>
                      <p className="mt-0.5 text-xl font-bold text-[#17433F]">
                        {siteResult.analysis.overall_score}/100
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-[#FAFBFA] p-3">
                      <span className="text-[11px] text-slate-500">HTTP Status</span>
                      <p className="mt-0.5 text-xl font-bold text-[#17433F]">
                        {siteResult.scan.status_code}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-[#FAFBFA] p-3">
                      <span className="text-[11px] text-slate-500">Response Time</span>
                      <p className="mt-0.5 text-xl font-bold text-[#17433F]">
                        {siteResult.scan.response_time_ms} ms
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-[#FAFBFA] p-3">
                      <span className="text-[11px] text-slate-500">Protokol</span>
                      <p className="mt-0.5 text-xl font-bold text-[#17433F]">
                        {siteResult.scan.is_https ? 'HTTPS' : 'HTTP'}
                      </p>
                    </div>
                  </div>

                  {/* Security Headers & Page Stats */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-[#17433F]">
                      <ShieldCheck className="size-4 text-[#558467]" />
                      Ringkasan Teknis &amp; Security Headers
                    </h3>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {[
                        ['HSTS', siteResult.scan.security_headers.strict_transport_security],
                        ['CSP', siteResult.scan.security_headers.content_security_policy],
                        ['X-Frame-Options', siteResult.scan.security_headers.x_frame_options],
                        ['X-Content-Type', siteResult.scan.security_headers.x_content_type_options],
                        ['Referrer-Policy', siteResult.scan.security_headers.referrer_policy],
                      ].map(([label, ok]) => (
                        <Badge
                          key={String(label)}
                          variant="outline"
                          className={
                            ok
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }
                        >
                          {String(label)}: {ok ? 'Ada' : 'Tidak Ada'}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-xs text-slate-600">
                      Form: <strong>{siteResult.scan.page.forms_count}</strong> • Input:{' '}
                      <strong>{siteResult.scan.page.inputs_count}</strong> • Link:{' '}
                      <strong>{siteResult.scan.page.links_count}</strong> • Gambar tanpa alt:{' '}
                      <strong>{siteResult.scan.page.images_without_alt}</strong>
                    </p>
                    {siteResult.scan.login_test && (
                      <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                        <span className="font-semibold">Hasil Uji Login:</span>{' '}
                        {siteResult.scan.login_test.result} (CSRF:{' '}
                        {siteResult.scan.login_test.csrf_detected ? 'Terdeteksi' : 'Tidak terdeteksi'})
                      </div>
                    )}
                  </div>

                  {/* Findings */}
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-[#17433F]">
                      Temuan Audit ({siteResult.analysis.findings.length})
                    </h3>
                    {siteResult.analysis.findings.map((f, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-[#FAFBFA] p-3.5 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#17433F]">
                            {f.title}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="text-[11px] bg-white">
                              {f.category}
                            </Badge>
                            <Badge
                              variant="outline"
                              className={`text-[11px] ${priorityBadgeClass(f.severity)}`}
                            >
                              {f.severity}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{f.detail}</p>
                        <p className="text-xs text-emerald-800">
                          <span className="font-semibold">Rekomendasi:</span> {f.recommendation}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Recommended Test Cases */}
                  {siteResult.analysis.recommended_test_cases.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-sm font-semibold text-[#17433F]">
                        Rekomendasi Test Case Halaman Ini
                      </h3>
                      {siteResult.analysis.recommended_test_cases.map((tc, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5"
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-[#17433F] px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                              {tc.code}
                            </span>
                            <span className="text-xs font-semibold text-[#17433F]">
                              {tc.title}
                            </span>
                          </div>
                          <ol className="list-decimal pl-4 text-xs text-slate-600 space-y-0.5">
                            {(tc.steps ?? []).map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ol>
                          <p className="text-xs text-emerald-800">
                            <span className="font-semibold">Expected:</span> {tc.expected_result}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* MODE 4: VERO AI ASSISTANT CHAT */}
      {mode === 'chat' && (
        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
            <div>
              <CardTitle className="text-base text-[#17433F] flex items-center gap-2">
                <Bot className="size-5 text-[#558467]" />
                Vero AI Assistant
              </CardTitle>
              <CardDescription>
                Diskusikan strategi QA, ringkasan bug, atau buat laporan pengujian secara interaktif.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIncludeLiveData((prev) => !prev)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  includeLiveData
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <Database className="size-3.5" />
                Data Live Vero: {includeLiveData ? 'ON' : 'OFF'}
              </button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setChatMessages([
                    {
                      role: 'assistant',
                      content:
                        'Percakapan direset. Ada yang bisa saya bantu terkait QA Monitoring hari ini?',
                    },
                  ])
                }
                className="cursor-pointer gap-1.5"
              >
                <RotateCcw className="size-3.5" />
                Reset
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-4 sm:p-6 space-y-4">
            {/* Quick Prompt Chips */}
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={chatLoading}
                  onClick={() => void sendChatMessage(prompt)}
                  className="cursor-pointer rounded-full border border-[#558467]/30 bg-[#F4F8F5] px-3 py-1.5 text-xs font-medium text-[#17433F] hover:bg-[#E7F0EA] transition-colors disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Chat Thread */}
            <div className="h-[420px] overflow-y-auto rounded-2xl border border-slate-200/80 bg-[#F8FAF9] p-4 space-y-4">
              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#17433F] text-white rounded-br-sm'
                        : 'bg-white border border-slate-200/80 text-slate-800 shadow-xs rounded-bl-sm'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {chatLoading && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-slate-200/80 bg-white px-4 py-3 text-sm text-slate-500 shadow-xs">
                    <Loader2 className="size-4 animate-spin text-[#17433F]" />
                    Vero AI sedang mengetik...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void sendChatMessage(chatInput)
              }}
              className="flex items-center gap-2"
            >
              <Input
                placeholder="Tulis pertanyaan QA Anda di sini..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={chatLoading}
                className="h-11 rounded-xl bg-white"
              />
              <Button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="h-11 rounded-xl bg-[#17433F] hover:bg-[#113330] px-5 text-white cursor-pointer gap-2"
              >
                <Send className="size-4" />
                Kirim
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </DashboardLayout>
  )
}

