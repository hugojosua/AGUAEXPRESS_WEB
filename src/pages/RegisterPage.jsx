import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

const LOGO_EMPRESA = '/images/logo.png'

const CAMPOS = [
  { id: 'nombre', etiqueta: 'Nombres completos', tipo: 'text', auto: 'name' },
  { id: 'telefono', etiqueta: 'Teléfono (WhatsApp)', tipo: 'tel', auto: 'tel', ejemplo: '0991234567' },
  { id: 'direccion', etiqueta: 'Dirección de entrega', tipo: 'text', auto: 'street-address' },
  { id: 'referencia', etiqueta: 'Referencia (opcional)', tipo: 'text', opcional: true, ejemplo: 'Frente al parque' },
  { id: 'correo', etiqueta: 'Correo electrónico', tipo: 'email', auto: 'email', ejemplo: 'tucorreo@ejemplo.com' },
  { id: 'password', etiqueta: 'Contraseña (mínimo 6)', tipo: 'password', auto: 'new-password' },
  { id: 'confirmar', etiqueta: 'Repite la contraseña', tipo: 'password', auto: 'new-password' },
]

export default function Registro() {
  const navigate = useNavigate()
  const [datos, setDatos] = useState(() => Object.fromEntries(CAMPOS.map((c) => [c.id, ''])))
  const [cargando, setCargando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  async function handleRegistro(e) {
    e.preventDefault()
    setErrorMsg('')

    const nombre = datos.nombre.trim()
    const telefono = datos.telefono.replace(/\s+/g, '')
    const direccion = datos.direccion.trim()
    const email = datos.correo.trim().toLowerCase()
    const { password, confirmar } = datos

    if (!nombre || !direccion) return setErrorMsg('Completa tu nombre y dirección.')
    if (!/^\+?\d{7,15}$/.test(telefono)) return setErrorMsg('Escribe un teléfono válido, solo números.')
    if (password !== confirmar) return setErrorMsg('Las contraseñas no coinciden.')

    setCargando(true)
    try {
      let { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { nombre, rol: 'cliente' } },
      })

      // Si un intento anterior creó la cuenta pero no el cliente, se completa aquí
      if (error?.code === 'user_already_exists') {
        const ingreso = await supabase.auth.signInWithPassword({ email, password })
        if (ingreso.error) throw new Error('Ese correo ya está registrado. Inicia sesión.')
        data = ingreso.data
      } else if (error) {
        throw new Error(`No se pudo crear la cuenta: ${error.message}`)
      }

      if (!data?.session) {
        throw new Error('Revisa tu correo para confirmar la cuenta y luego vuelve a registrarte.')
      }

      const { error: errCliente } = await supabase.rpc('registrar_mi_cliente', {
        p_nombre: nombre,
        p_telefono: telefono,
        p_direccion: direccion,
        p_referencia: datos.referencia.trim(),
      })
      if (errCliente) {
        await supabase.auth.signOut()
        throw new Error(errCliente.message)
      }

      navigate('/portal', { replace: true })
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo completar el registro.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#e8f4fc] via-[#f3f9fd] to-white flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-[2rem] bg-white border border-sky-100 shadow-[0_20px_50px_rgba(14,165,233,0.12)] p-7 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <Link to="/">
            <img src={LOGO_EMPRESA} alt="Logo AguaExpress" className="h-14 w-auto object-contain" />
          </Link>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-3">Crea tu cuenta</h1>
          <p className="text-xs text-slate-500 mt-1">Regístrate para pedir tus botellones</p>
        </div>

        {errorMsg && (
          <div role="alert" className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleRegistro} className="space-y-4">
          {CAMPOS.map((c) => (
            <div key={c.id}>
              <label htmlFor={c.id} className="block text-xs font-bold text-slate-700 mb-1">
                {c.etiqueta}
              </label>
              <input
                id={c.id}
                type={c.tipo}
                autoComplete={c.auto}
                placeholder={c.ejemplo}
                required={!c.opcional}
                minLength={c.tipo === 'password' ? 6 : undefined}
                value={datos[c.id]}
                onChange={(e) => setDatos((prev) => ({ ...prev, [c.id]: e.target.value }))}
                className="w-full h-11 rounded-2xl bg-slate-50 border border-slate-200 px-4 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
              />
            </div>
          ))}

          <button
            type="submit"
            disabled={cargando}
            className="w-full rounded-full py-3 text-sm font-black text-white shadow-md bg-gradient-to-r from-sky-500 to-sky-600 hover:from-sky-600 hover:to-sky-700 transition disabled:opacity-60"
          >
            {cargando ? 'Creando cuenta...' : 'Crear mi cuenta'}
          </button>
        </form>

        <p className="mt-6 pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="font-bold text-sky-600 hover:text-sky-700">
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  )
}
