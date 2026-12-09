import veroLogo from '@/assets/logo/verologo-cropped.png'
import { Button } from '@/components/ui/button'

interface LandingPageProps {
  onNavigateLogin: () => void
}

const navItems = [
  { label: 'Tentang', href: '#tentang' },
  { label: 'Fitur', href: '#fitur' },
  { label: 'Alur Kerja', href: '#alur-kerja' },
  { label: 'Testimoni', href: '#testimoni' },
  { label: 'Kontak', href: '#kontak' },
]

const stats = [
  { value: '10+', label: 'parameter kualitas terstandar' },
  { value: '1000+', label: 'pengujian selesai tervalidasi' },
  { value: '4000+', label: 'test case dalam database' },
  { value: '95%', label: 'tingkat kepuasan tim QA' },
]

export function LandingPage({ onNavigateLogin }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#17433F] font-sans">
      {/* Top Navbar */}
      <header className="w-full">
        <div className="w-full px-6 sm:px-10 lg:px-12 py-5 flex items-center justify-between gap-6">
          {/* Brand Lockup */}
          <a href="#" className="flex items-center gap-3">
            <img
              src={veroLogo}
              alt="Vero Logo"
              className="h-10 w-auto object-contain"
            />
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-[#17433F]">
                Vero
              </span>
              <span className="block text-[11px] font-medium text-[#558467]">
                Quality Assurance Monitoring
              </span>
            </div>
          </a>

          {/* Nav Links */}
          <nav className="hidden md:flex items-center gap-8" aria-label="Navigasi utama">
            {navItems.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="text-sm font-medium text-[#17433F]/80 hover:text-[#4B1426] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Login CTA */}
          <Button
            onClick={onNavigateLogin}
            className="rounded-full bg-[#4B1426] hover:bg-[#3A0F1D] text-[#EFEABB] px-5 h-9 text-xs font-semibold cursor-pointer"
          >
            Masuk
          </Button>
        </div>
      </header>

      {/* Section 1: Hero Card + About Us & Stats */}
      <main className="w-full px-6 sm:px-10 lg:px-12 pb-20">
        {/* Rounded Hero Banner */}
        <section className="relative overflow-hidden rounded-[28px] bg-[#17433F] min-h-[420px] sm:min-h-[470px] flex items-center shadow-[0_20px_50px_rgba(23,67,63,0.16)]">
          {/* Atmospheric Gradient & Geometric Architectural Accent */}
          <div
            className="absolute inset-0 bg-gradient-to-br from-[#558467] via-[#17433F] to-[#102E2B]"
            aria-hidden="true"
          />
          <svg
            className="pointer-events-none absolute right-0 bottom-0 h-full w-full md:w-3/4 opacity-90"
            viewBox="0 0 700 470"
            fill="none"
            preserveAspectRatio="xMaxYMax slice"
            aria-hidden="true"
          >
            {/* Subtle architectural perspective blocks on the right */}
            <polygon points="340,470 520,115 700,260 700,470" fill="#0F2C29" />
            <polygon points="390,470 520,145 520,470" fill="#17433F" />
            <polygon points="520,145 685,275 685,470 520,470" fill="#123532" />
            {/* Crisp window/grid lines in cream & burgundy */}
            <line x1="520" y1="145" x2="355" y2="470" stroke="#EFEABB" strokeOpacity="0.28" strokeWidth="2" />
            <line x1="520" y1="205" x2="392" y2="470" stroke="#EFEABB" strokeOpacity="0.16" strokeWidth="1.5" />
            <line x1="520" y1="265" x2="430" y2="470" stroke="#EFEABB" strokeOpacity="0.16" strokeWidth="1.5" />
            <line x1="520" y1="145" x2="685" y2="275" stroke="#EFEABB" strokeOpacity="0.28" strokeWidth="2" />
            <line x1="520" y1="205" x2="685" y2="335" stroke="#EFEABB" strokeOpacity="0.16" strokeWidth="1.5" />
            <line x1="520" y1="265" x2="685" y2="395" stroke="#EFEABB" strokeOpacity="0.16" strokeWidth="1.5" />
            {/* Accent burgundy bar */}
            <polygon points="520,115 532,124 360,470 340,470" fill="#4B1426" fillOpacity="0.85" />
          </svg>

          {/* Hero Copy (Left-aligned like reference) */}
          <div className="relative z-10 max-w-xl px-8 py-14 sm:px-14">
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12]">
              Quality Assurance
              <br />
              for Modern Teams
            </h1>
            <p className="mt-5 text-sm sm:text-base text-[#EFEABB]/90 leading-relaxed max-w-md">
              Monitoring pengujian, pelacakan temuan, dan kontrol standar
              kualitas produk secara menyeluruh dalam satu platform terpadu.
            </p>
            <div className="mt-8">
              <Button
                onClick={onNavigateLogin}
                className="rounded-full bg-[#EFEABB] hover:bg-white text-[#17433F] font-semibold px-7 h-11 text-sm shadow-sm cursor-pointer"
              >
                Mulai Sekarang
              </Button>
            </div>
          </div>
        </section>

        {/* About Us & Key Metrics */}
        <section
          id="tentang"
          className="mt-14 grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-12 items-start"
        >
          {/* Left: About Us */}
          <div className="md:col-span-6 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#17433F]">
              Tentang Vero
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 max-w-lg">
              Vero adalah platform Quality Assurance Monitoring yang membantu
              tim menjaga konsistensi mutu di setiap tahap pengembangan. Mulai
              dari pencatatan test case, verifikasi temuan, hingga pelaporan
              progres secara real-time — semua dikelola dengan rapi, transparan,
              dan terukur hingga rilis.
            </p>
          </div>

          {/* Right: 2x2 Metrics Grid */}
          <div className="md:col-span-6 grid grid-cols-2 gap-x-8 gap-y-8 md:pl-8">
            {stats.map((item) => (
              <div key={item.label} className="space-y-1">
                <p className="text-3xl sm:text-4xl font-bold tracking-tight text-[#4B1426]">
                  {item.value}
                </p>
                <p className="text-xs sm:text-sm text-slate-500">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
