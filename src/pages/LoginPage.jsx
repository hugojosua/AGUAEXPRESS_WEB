import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function LoginPage() {
  const navigate = useNavigate()
  const [modo, setModo] = useState('login') // 'login' | 'registro'
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [cargando, setCargando] = useState(false)

  async function redirigirSegunPerfil() {
    const { data: perfil, error } = await supabase.rpc('mi_perfil_acceso')
    if (error) {
      setErrorMsg('No se pudo obtener tu perfil de acceso.')
      return
    }

    if (perfil?.tipo === 'admin' || perfil?.tipo === 'repartidor') {
      navigate('/admin', { replace: true })
    } else if (perfil?.tipo === 'cliente') {
      navigate('/portal', { replace: true })
    } else {
      setErrorMsg(
        'Tu cuenta inició sesión, pero aún no está vinculada a un cliente o usuario activo. Contacta al administrador.'
      )
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setErrorMsg('')
    setMensaje('')
    setCargando(true)

    try {
      if (modo === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: correo.trim(),
          password: contrasena,
        })
        if (error) throw error
        await redirigirSegunPerfil()
      } else {
        const { error } = await supabase.auth.signUp({
          email: correo.trim(),
          password: contrasena,
        })
        if (error) throw error
        setMensaje(
          'Cuenta creada. Revisa tu correo para confirmar si está activada la verificación, o inicia sesión si ya está habilitada.'
        )
      }
    } catch (err) {
      setErrorMsg(err.message || 'Ocurrió un error al autenticar.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-xs uppercase tracking-wider text-sky-400 font-semibold">
              Acceso al sistema
            </p>
            <h1 className="text-2xl font-bold mt-1">
              {modo === 'login' ? 'Iniciar sesión' : 'Activar / Crear cuenta'}
            </h1>
          </div>
          <Link to="/" className="text-xs text-slate-400 hover:text-sky-300">
            ← Web pública
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-xl mb-5 border border-slate-800">
          <button
            type="button"
            onClick={() => { setModo('login'); setErrorMsg(''); setMensaje('') }}
            className={`py-2 text-sm rounded-lg font-medium transition ${
              modo === 'login' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Ingresar
          </button>
          <button
            type="button"
            onClick={() => { setModo('registro'); setErrorMsg(''); setMensaje('') }}
            className={`py-2 text-sm rounded-lg font-medium transition ${
              modo === 'registro' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Registrarse
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-300 mb-1">Correo electrónico</label>
            <input
              type="email"
              required
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="correo@ejemplo.com"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-1">Contraseña</label>
            <input
              type="password"
              required
              minLength={6}
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-950/70 border border-red-800 px-3.5 py-2.5 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {mensaje && (
            <div className="rounded-xl bg-emerald-950/70 border border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-200">
              {mensaje}
            </div>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="w-full rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 py-2.5 text-sm font-semibold transition"
          >
            {cargando ? 'Procesando...' : modo === 'login' ? 'Entrar al portal' : 'Crear cuenta'}
          </button>
        </form>
      </div>
    </div>
  )
}