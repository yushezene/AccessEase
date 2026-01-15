import { useState, useEffect } from 'react'
import { M1_Auth } from './components/M1_Auth'
import { Dashboard } from './components/Dashboard'
import { M2_AIAssistant } from './components/M2_AIAssistant'
import { M3_Scanner } from './components/M3_Scanner'
import { M3_Reports } from './components/M3_Reports'
import { M4_Simulator } from './components/M4_Simulator'
import { M4_Learning } from './components/M4_Learning'
import { M6_Preferences } from './components/M6_Preferences'
import { User } from './services/api'

type View = 'dashboard' | 'ai_assistant' | 'scanner' | 'reports' | 'simulator' | 'learning' | 'preferences';

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [view, setView] = useState<View>('dashboard')
  const [learningConditionId, setLearningConditionId] = useState<string | undefined>(undefined)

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
    // Check for hash-based routing 
    const hash = window.location.hash.slice(1) // Remove the '#'
    if (hash && (hash === 'dashboard' || hash === 'ai_assistant' || hash === 'scanner' || hash === 'reports' || hash === 'simulator' || hash === 'learning' || hash === 'preferences')) {
      setView(hash as View)
      localStorage.setItem('currentView', hash)
      // Clear the hash after reading it
      window.history.replaceState(null, '', window.location.pathname)
    } else {
      // Load saved view from localStorage if no hash
      const savedView = localStorage.getItem('currentView') as View | null
      if (savedView && (savedView === 'dashboard' || savedView === 'ai_assistant' || savedView === 'scanner' || savedView === 'reports' || savedView === 'simulator' || savedView === 'learning' || savedView === 'preferences')) {
        setView(savedView)
      }
    }
  }, [])

  const handleAuthSuccess = (userData: User) => {
    setUser(userData)
    setView('dashboard')
    setLearningConditionId(undefined)
    localStorage.setItem('user', JSON.stringify(userData))
    localStorage.setItem('currentView', 'dashboard')
  }

  const handleLogout = () => {
    setUser(null)
    setView('dashboard')
    setLearningConditionId(undefined)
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
    setLearningConditionId(undefined)
    localStorage.setItem('currentView', 'dashboard')
  }

  if (!user) {
    return <M1_Auth onAuthSuccess={handleAuthSuccess} />
  }

  if (view === 'ai_assistant') {
    return <M2_AIAssistant onBack={handleBackToDashboard} user={user} />
  }

  if (view === 'scanner') {
    return <M3_Scanner onBack={handleBackToDashboard} userId={user.user_id} />
  }

  if (view === 'reports') {
    return <M3_Reports onBack={handleBackToDashboard} userId={user.user_id} />
  }

  if (view === 'simulator') {
    return <M4_Simulator onBack={handleBackToDashboard} onNavigateToLearning={(conditionId) => {
      setLearningConditionId(conditionId);
      setView('learning')
      localStorage.setItem('currentView', 'learning')
    }} />
  }

  if (view === 'learning') {
    return <M4_Learning onBack={handleBackToDashboard} userId={user.user_id} initialConditionId={learningConditionId} />
  }

  if (view === 'preferences') {
    return <M6_Preferences onBack={handleBackToDashboard} userId={user.user_id} />
  }

  return <Dashboard user={user} onLogout={handleLogout} onNavigate={handleNavigate} />
}

export default App
