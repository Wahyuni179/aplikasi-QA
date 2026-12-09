import { useState } from 'react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from './components/ui'

const priorityOptions = [
  { label: 'Low', value: 'low' },
  { label: 'Medium', value: 'medium' },
  { label: 'High', value: 'high' },
  { label: 'Critical', value: 'critical' },
]

function App() {
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('medium')
  const [submitted, setSubmitted] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setSubmitted(`"${title}" (${priority}) berhasil ditambahkan.`)
    setTitle('')
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-6 py-12">
      <div className="mx-auto max-w-3xl space-y-8">
        <header className="space-y-2">
          <Badge variant="info">UI Component Kit</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Aplikasi QA — Komponen UI
          </h1>
          <p className="text-sm text-slate-400">
            Contoh penggunaan komponen reusable di{' '}
            <code className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-300">
              src/components/ui
            </code>
            .
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Buat Test Case</CardTitle>
              <CardDescription>
                Contoh gabungan Card, Input, Select, dan Button.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4">
                <Input
                  label="Judul Test Case"
                  placeholder="Contoh: Validasi login user"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <Select
                  label="Prioritas"
                  options={priorityOptions}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  helperText="Pilih tingkat prioritas pengujian."
                />
                {submitted && (
                  <p className="text-xs text-emerald-400">{submitted}</p>
                )}
              </CardContent>
              <CardFooter>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setTitle('')
                    setPriority('medium')
                    setSubmitted(null)
                  }}
                >
                  Reset
                </Button>
                <Button type="submit" variant="primary">
                  Simpan
                </Button>
              </CardFooter>
            </form>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Variasi Button & Badge</CardTitle>
              <CardDescription>
                Siap dipakai di berbagai halaman dan state.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm">
                  Primary
                </Button>
                <Button variant="secondary" size="sm">
                  Secondary
                </Button>
                <Button variant="outline" size="sm">
                  Outline
                </Button>
                <Button variant="ghost" size="sm">
                  Ghost
                </Button>
                <Button variant="danger" size="sm">
                  Danger
                </Button>
                <Button variant="primary" size="sm" isLoading>
                  Loading
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                <Badge variant="default">Default</Badge>
                <Badge variant="info">Info</Badge>
                <Badge variant="success">Passed</Badge>
                <Badge variant="warning">Pending</Badge>
                <Badge variant="danger">Failed</Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  )
}

export default App
