import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function ProtectedRoute({ allowedRoles, children }) {
  const [status, setStatus] = useState('loading') // 'loading' | 'authorized' | 'unauthorized'

  useEffect(() => {
    let active = true

    async function verificarAcceso() {
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) {
        if (active) setStatus('unauthorized')
        return
      }

      const { data: perfil, error } = await supabase.rpc('mi_perfil_acceso')

      if (error || !perfil || !allowedRoles.includes(perfil.tipo)) {
        if (active) setStatus('unauthorized')
        return
      }

      if (active) setStatus('authorized')
    }

    verificarAcceso()

    return () => {
      active = false
    }
  }, [allowedRoles])

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <p className="text-sky-300 text-sm">Verificando acceso...</p>
      </div>
    )
  }

  if (status === 'unauthorized') {
    return <Navigate to="/login" replace />
  }

  return children
}