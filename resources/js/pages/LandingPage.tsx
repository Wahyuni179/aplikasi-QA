import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Layers, Menu, X } from 'lucide-react'
import veroLogo from '@/assets/logo/verologo-cropped.png'

interface LandingPageProps {
  onNavigateLogin: () => void
}

const navItems = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'fitur', label: 'Fitur', href: '#fitur' },
  { id: 'alur-kerja', label: 'Alur Kerja', href: '#alur-kerja' },
  { id: 'dokumentasi', label: 'Dokumentasi', href: '#dokumentasi' },
  { id: 'kontak', label: 'Kontak', href: '#kontak' },
]

export function LandingPage({ onNavigateLogin }: LandingPageProps) {
  const [activeNav, setActiveNav] = useState('home')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({})
  const [pillStyle, setPillStyle] = useState({ left: 0, width: 0, ready: false })
  const [animatePill, setAnimatePill] = useState(false)

  const updatePillPosition = useCallback((id: string) => {
    const activeEl = itemRefs.current[id]
    if (!activeEl) return
    setPillStyle({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      ready: true,
    })
  }, [])

  useLayoutEffect(() => {
    updatePillPosition(activeNav)
  }, [activeNav, updatePillPosition])

  useEffect(() => {
    const frame = requestAnimationFrame(() => setAnimatePill(true))
    const handleResize = () => updatePillPosition(activeNav)
    window.addEventListener('resize', handleResize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', handleResize)
    }
  }, [activeNav, updatePillPosition])

  return (
    <div className="min-h-screen w-full bg-[#FAF7EF] text-neutral-950 font-sans">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full bg-[#FAF7EF]/95 backdrop-blur-sm">
        <div className="relative flex h-20 w-full items-center justify-between gap-6 px-6 sm:px-10 lg:px-14">
          {/* Left: Brand */}
          <a
            href="#home"
            onClick={() => setActiveNav('home')}
            className="flex shrink-0 items-center gap-2.5"
          >
            <img
              src={veroLogo}
              alt="Vero"
              className="h-10 w-auto object-contain"
            />
          </a>

          {/* Center: Pill Navigation with Smooth Sliding Indicator */}
          <nav
            aria-label="Navigasi utama"
            className="relative hidden md:flex md:absolute md:left-1/2 md:-translate-x-1/2 items-center gap-1 rounded-full border border-[#E4DFCF] bg-[#F1EDE1] p-1.5"
          >
            {/* Sliding Active Pill + Top Accent */}
            <div
              aria-hidden="true"
              style={{
                transform: `translateX(${pillStyle.left}px)`,
                width: `${pillStyle.width}px`,
                opacity: pillStyle.ready ? 1 : 0,
              }}
              className={`pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full bg-white shadow-[0_1px_4px_rgba(23,67,63,0.1)] ${
                animatePill
                  ? 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                  : ''
              }`}
            >
              <span className="absolute -top-1.5 left-1/2 h-[3px] w-7 -translate-x-1/2 rounded-full bg-[#2E7D5B]" />
            </div>

            {navItems.map((item) => {
              const isActive = activeNav === item.id
              return (
                <a
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[item.id] = el
                  }}
                  href={item.href}
                  onClick={() => setActiveNav(item.id)}
                  className={`relative z-10 rounded-full px-5 py-2 text-sm font-medium transition-colors duration-300 ${
                    isActive
                      ? 'text-[#17433F]'
                      : 'text-[#5C6E67] hover:text-[#17433F]'
                  }`}
                >
                  {item.label}
                </a>
              )
            })}
          </nav>

          {/* Right: Action Buttons */}
          <div className="hidden md:flex shrink-0 items-center gap-3">
            {/* Gradient-border Pill Button */}
            <button
              type="button"
              onClick={onNavigateLogin}
              className="group relative inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-gradient-to-r from-[#17433F] via-[#3E8E68] to-[#7DC49A] p-[1.5px] transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
            >
              <span className="flex h-full w-full items-center justify-center rounded-full bg-[#FAF7EF] px-6 text-sm font-medium text-[#17433F] transition-colors group-hover:bg-white">
                Mulai Sekarang
              </span>
            </button>

            {/* Primary Solid Green Pill Button */}
            <button
              type="button"
              onClick={onNavigateLogin}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-[#17433F] px-7 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:bg-[#113330] active:scale-[0.98]"
            >
              Login
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-full p-2 text-[#17433F] hover:bg-[#F1EDE1] md:hidden cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="mx-6 mb-4 rounded-2xl border border-[#E4DFCF] bg-[#FAF7EF] p-4 shadow-lg md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Navigasi mobile">
              {navItems.map((item) => {
                const isActive = activeNav === item.id
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      setActiveNav(item.id)
                      setMobileMenuOpen(false)
                    }}
                    className={`rounded-xl px-4 py-2.5 text-sm transition-colors ${
                      isActive
                        ? 'bg-white font-semibold text-[#17433F] shadow-xs'
                        : 'font-medium text-[#5C6E67] hover:bg-[#F1EDE1] hover:text-[#17433F]'
                    }`}
                  >
                    {item.label}
                  </a>
                )
              })}
            </nav>

            <div className="mt-4 flex flex-col gap-2.5 border-t border-[#E4DFCF] pt-4">
              <button
                type="button"
                onClick={onNavigateLogin}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-gradient-to-r from-[#17433F] via-[#3E8E68] to-[#7DC49A] p-[1.5px]"
              >
                <span className="flex h-full w-full items-center justify-center rounded-full bg-[#FAF7EF] px-6 text-sm font-medium text-[#17433F]">
                  Mulai Sekarang
                </span>
              </button>
              <button
                type="button"
                onClick={onNavigateLogin}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[#17433F] px-7 text-sm font-medium text-white hover:bg-[#113330]"
              >
                Login
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main id="home" className="w-full bg-[#FAF7EF]">
        {/* Hero Text Section */}
        <section className="mx-auto flex max-w-4xl flex-col items-center px-6 pt-16 pb-20 text-center sm:pt-20 sm:pb-24">
          {/* Eyebrow */}
          <p className="text-sm font-medium tracking-wide text-[#2E8B67]">
            Platform Quality Assurance Terpadu
          </p>

          {/* Headline */}
          <h1 className="mt-4 text-4xl leading-[1.16] tracking-[-0.02em] text-[#111817] sm:text-5xl lg:text-[56px]">
            <span className="font-light">Jaga Standar </span>
            <span className="font-semibold text-[#246B50]">
              Kualitas
            </span>
            <br />
            <span className="font-semibold">Setiap Rilis Produk Anda</span>
          </h1>

          {/* Subtitle */}
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-[#647470] sm:text-[15px]">
            Kelola pelacakan bug, dokumentasi pengujian, dan manual book dalam
            satu dashboard terpusat—lebih rapi, transparan, dan cepat
            ditindaklanjuti.
          </p>

          {/* CTA Buttons */}
          <div className="mt-9 flex flex-wrap items-center justify-center gap-6">
            <button
              type="button"
              onClick={onNavigateLogin}
              className="inline-flex h-12 cursor-pointer items-center justify-center rounded-full bg-[#17433F] px-9 text-sm font-medium text-white shadow-[0_8px_20px_rgba(23,67,63,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#113330] active:translate-y-0"
            >
              Mulai Sekarang
            </button>

            <a
              href="#fitur"
              onClick={() => setActiveNav('fitur')}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#17433F] transition-colors hover:text-[#2E8B67]"
            >
              <Layers className="h-4 w-4 stroke-[1.8]" />
              Lihat Fitur
            </a>
          </div>
        </section>
      </main>
    </div>
  )
}
