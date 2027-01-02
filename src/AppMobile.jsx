import { useEffect, useState } from 'react'
import { HashRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from './lib/supabase'
import AdminPortal from './pages/AdminPortal'

const LOGO_EMPRESA = '/images/logo.png'

function LoginMovil() {
  const navigate = useNavigate()
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [cargando, setCargando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  async function handleLogin(e) {
    e.preventDefault()
    setErrorMsg('')
    setCargando(true)

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: correo.trim(),
        password: clave,
      })
      if (error) {
        setErrorMsg(error.message)
        return
      }
      navigate('/admin', { replace: true })
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo iniciar sesión.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4 shadow-xl"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <img
            src={LOGO_EMPRESA}
            alt="Logo empresa"
            className="h-14 w-auto rounded-xl bg-white/95 p-1.5"
          />
          <h1 className="text-lg font-extrabold">Acceso Operativo</h1>
          <p className="text-xs text-slate-400">Ingresa con tu cuenta de Admin o Repartidor</p>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-red-950/80 border border-red-800 px-3 py-2 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-xs text-slate-300">Correo</label>
          <input
            type="email"
            required
            autoComplete="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs text-slate-300">Contraseña</label>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
          />
        </div>

        <button
          type="submit"
          disabled={cargando}
          className="w-full h-11 rounded-xl bg-sky-600 hover:bg-sky-500 text-sm font-bold text-white disabled:opacity-50 transition"
        >
          {cargando ? 'Entrando...' : 'Iniciar sesión'}
        </button>
      </form>
    </div>
  )
}

function RutaProtegidaAdmin({ children }) {
  const [verificando, setVerificando] = useState(true)
  const [sesion, setSesion] = useState(null)

  useEffect(() => {
    let montado = true

    supabase.auth.getSession().then(({ data }) => {
      if (!montado) return
      setSesion(data?.session || null)
      setVerificando(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nuevaSesion) => {
      if (!montado) return
      setSesion(nuevaSesion || null)
      setVerificando(false)
    })

    return () => {
      montado = false
      listener?.subscription?.unsubscribe()
    }
  }, [])

  if (verificando) {
    return (
      <div className="min-h-screen bg-slate-950 text-sky-300 flex items-center justify-center text-sm">
        Verificando sesión...
      </div>
    )
  }

  if (!sesion) {
    return <Navigate to="/login" replace />
  }

  return children
}

export default function AppMobile() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<LoginMovil />} />
        <Route
          path="/admin"
          element={
            <RutaProtegidaAdmin>
              <AdminPortal />
            </RutaProtegidaAdmin>
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </HashRouter>
  )
}