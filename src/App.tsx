import { useState } from 'react'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'

function App() {
  const [page, setPage] = useState<'landing' | 'login'>('landing')

  if (page === 'login') {
    return <LoginPage />
  }

  return <LandingPage onNavigateLogin={() => setPage('login')} />
}

export default App
