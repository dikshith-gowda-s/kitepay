import { createContext, useContext, useEffect, useState } from 'react'
import api from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = async () => {
    try {
      const { data } = await api.get('/me')
      setUser(data)
    } catch {
      setUser(null)
    }
  }

  useEffect(() => {
    if (localStorage.getItem('kitepay_token')) {
      refreshUser().finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const saveSession = async (token) => {
    localStorage.setItem('kitepay_token', token)
    await refreshUser()
  }

  const logout = () => {
    localStorage.removeItem('kitepay_token')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, saveSession, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)