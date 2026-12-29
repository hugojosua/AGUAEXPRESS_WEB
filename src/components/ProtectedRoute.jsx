import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function ProtectedRoute({ allowedRoles, children }) {
  const [status, setStatus] = useState('loading') // 'loading' | 'authorized' | 'unauthorized'
  const rolesClave = JSON.stringify(allowedRoles || [])

  useEffect(() => {
    let active = true

    async function verificarAcceso() {
      const permitidos = JSON.parse(rolesClave).map((r) => String(r).toLowerCase())

      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session) {
        if (active) setStatus('unauthorized')
        return
      }

      const { data: perfil, error } = await supabase.rpc('mi_perfil_acceso')
      let tipoRol = String(perfil?.tipo || perfil?.rol || '').toLowerCase()

      if (!tipoRol && session.user?.email) {
        const { data: filaUsuario } = await supabase
          .from('usuarios')
          .select('rol, estado')
          .ilike('correo', session.user.email)
          .maybeSingle()

        const estado = String(filaUsuario?.estado || 'activo').toLowerCase()
        if (estado === 'activo') {
          tipoRol = String(filaUsuario?.rol || '').toLowerCase()
        }
      }

      if (error || !tipoRol || !permitidos.includes(tipoRol)) {
        if (active) setStatus('unauthorized')
        return
      }

      if (active) setStatus('authorized')
    }

    verificarAcceso()

    return () => {
      active = false
    }
  }, [rolesClave])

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