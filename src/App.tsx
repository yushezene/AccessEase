import { useState, useEffect } from 'react'
import { M1_Auth } from './components/M1_Auth'
import { Dashboard } from './components/Dashboard'
import { M4_Simulator } from './components/M4_Simulator'
import { M4_Learning } from './components/M4_Learning'
import { User } from './services/api'

type View = 'dashboard' | 'simulator' | 'learning';

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [view, setView] = useState<View>('dashboard')

  // Load user and view from localStorage on mount
  useEffect(() => {
    const savedUser = localStorage.getItem('user')
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser))
      } catch (e) {
        console.error('Failed to load user from localStorage', e)
      }
    }
    
    // Load saved view
    const savedView = localStorage.getItem('currentView') as View | null
    if (savedView && (savedView === 'dashboard' || savedView === 'simulator' || savedView === 'learning')) {
      setView(savedView)
    }
  }, [])

  const handleAuthSuccess = (userData: User) => {
    setUser(userData)
    localStorage.setItem('user', JSON.stringify(userData))
  }

  const handleLogout = () => {
    setUser(null)
    setView('dashboard')
    localStorage.removeItem('user')
    localStorage.removeItem('currentView')
  }

  const handleNavigate = (newView: string) => {
    const viewToSet = newView as View
    setView(viewToSet)
    localStorage.setItem('currentView', viewToSet)
  }
  
  const handleBackToDashboard = () => {
    setView('dashboard')
    localStorage.setItem('currentView', 'dashboard')
  }

  if (!user) {
    return <M1_Auth onAuthSuccess={handleAuthSuccess} />
  }

  if (view === 'simulator') {
    return <M4_Simulator onBack={handleBackToDashboard} />
  }

  if (view === 'learning') {
    return <M4_Learning onBack={handleBackToDashboard} userId={user.user_id} />
  }

  return <Dashboard user={user} onLogout={handleLogout} onNavigate={handleNavigate} />
}

export default App
