import { useState } from 'react'

function App() {
  const [count, setCount] = useState(0)

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-xl text-center space-y-6">
        <div className="space-y-2">
          <span className="inline-block rounded-full bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-400 ring-1 ring-sky-500/30">
            Vite + React + TypeScript + Tailwind CSS
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Setup Berhasil!
          </h1>
          <p className="text-sm text-slate-400">
            Edit <code className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-300">src/App.tsx</code> untuk mulai membangun aplikasimu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCount((c) => c + 1)}
          className="w-full rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 active:scale-[0.98] cursor-pointer"
        >
          Count: {count}
        </button>
      </div>
    </main>
  )
}

export default App
