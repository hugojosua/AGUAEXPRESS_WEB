import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

const LOGO_EMPRESA = '/images/logo.png'
// CAMBIA ESTE NÚMERO: código de país + número, sin "+", sin espacios y sin el 0 inicial
const WHATSAPP_EMPRESA = '593963886928'

export default function Login() {
  const navigate = useNavigate()
  const [modoAdmin, setModoAdmin] = useState(false)
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [cargando, setCargando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  function activarModoAdmin() {
    setErrorMsg('')
    setCorreo('')
    setPassword('')
    setModoAdmin((prev) => !prev)
  }

  function recuperarPorWhatsapp() {
    const mensaje = `Hola AguaExpress, olvidé mi contraseña. Mi correo registrado es: ${correo.trim() || '(escribe tu correo)'}`
    window.open(
      `https://wa.me/${WHATSAPP_EMPRESA}?text=${encodeURIComponent(mensaje)}`,
      '_blank',
      'noopener,noreferrer'
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setCargando(true)
    setErrorMsg('')

    try {
      const correoLimpio = correo.trim().toLowerCase()
      const { error } = await supabase.auth.signInWithPassword({
        email: correoLimpio,
        password,
      })

      if (error) {
        throw new Error('Correo o contraseña incorrectos en autenticación.')
      }

      const { data: perfil } = await supabase.rpc('mi_perfil_acceso')
      let rolDetectado = String(perfil?.rol || perfil?.tipo || '').toLowerCase()
      let estadoDetectado = String(perfil?.estado || 'activo').toLowerCase()

      if (!rolDetectado) {
        const { data: filaUsuario } = await supabase
          .from('usuarios')
          .select('rol, estado')
          .ilike('correo', correoLimpio)
          .maybeSingle()

        if (filaUsuario) {
          rolDetectado = String(filaUsuario.rol || '').toLowerCase()
          estadoDetectado = String(filaUsuario.estado || 'activo').toLowerCase()
        }
      }

      const estaActivo = estadoDetectado === 'activo' || estadoDetectado === ''
      const esAdminORepartidor =
        estaActivo && (rolDetectado === 'administrador' || rolDetectado === 'admin' || rolDetectado === 'repartidor')

      if (modoAdmin) {
        if (!esAdminORepartidor) {
          await supabase.auth.signOut()
          throw new Error('Esta cuenta no tiene permisos de administrador.')
        }
        navigate('/admin', { replace: true })
        return
      }

      if (esAdminORepartidor) {
        navigate('/admin', { replace: true })
      } else {
        navigate('/portal', { replace: true })
      }
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo iniciar sesión.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#e8f4fc] via-[#f3f9fd] to-white flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-[2rem] bg-white border border-sky-100 shadow-[0_20px_50px_rgba(14,165,233,0.12)] p-7 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <Link to="/" className="inline-flex flex-col items-center gap-2">
            <img
              src={LOGO_EMPRESA}
              alt="Logo AguaExpress"
              className="h-14 w-auto object-contain"
            />
          </Link>

          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-3">
            {modoAdmin ? 'Panel Administrativo' : 'Bienvenido de nuevo'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {modoAdmin
              ? 'Ingresa tus credenciales de administración'
              : 'Ingresa a tu portal para pedir tus botellones'}
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Correo electrónico
            </label>
            <input
              type="email"
              required
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="tucorreo@ejemplo.com"
              className="w-full h-11 rounded-2xl bg-slate-50 border border-slate-200 px-4 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Contraseña
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••"
              className="w-full h-11 rounded-2xl bg-slate-50 border border-slate-200 px-4 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={cargando}
            className={`w-full rounded-full py-3 text-sm font-black text-white shadow-md transition disabled:opacity-60 ${
              modoAdmin
                ? 'bg-slate-900 hover:bg-slate-800 shadow-slate-900/20'
                : 'bg-gradient-to-r from-sky-500 to-sky-600 hover:from-sky-600 hover:to-sky-700 shadow-sky-500/20'
            }`}
          >
            {cargando
              ? 'Verificando...'
              : modoAdmin
              ? 'Entrar como Administrador'
              : 'Iniciar sesión'}
          </button>
        </form>

        {!modoAdmin && (
          <div className="mt-4 flex flex-col items-center gap-2 text-xs">
            <button
              type="button"
              onClick={recuperarPorWhatsapp}
              className="font-semibold text-emerald-600 hover:text-emerald-700"
            >
              ¿Olvidaste tu contraseña? Escríbenos por WhatsApp
            </button>
            <Link to="/registro" className="font-bold text-sky-600 hover:text-sky-700">
              ¿Eres nuevo? Regístrate aquí
            </Link>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <Link to="/" className="hover:text-sky-600 transition">
            ← Volver al inicio
          </Link>

          <button
            type="button"
            onClick={activarModoAdmin}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-700 transition"
            title="Acceso exclusivo para administración"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3 w-3"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>{modoAdmin ? 'Acceso cliente' : 'Admin'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}