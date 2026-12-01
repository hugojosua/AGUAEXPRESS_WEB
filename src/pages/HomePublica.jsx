import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Cambia este número por el WhatsApp real de tu empresa (formato internacional sin + ni espacios)
const WHATSAPP_NUMERO = '593999999999'

export default function HomePublica() {
  const [productos, setProductos] = useState([])
  const [promociones, setPromociones] = useState([])
  const [cargandoCatalogo, setCargandoCatalogo] = useState(true)

  // Estado del formulario de solicitud pública ('pedido' | 'registro_cliente')
  const [tipoSolicitud, setTipoSolicitud] = useState('pedido')
  const [nombresCompletos, setNombresCompletos] = useState('')
  const [numeroTelefonico, setNumeroTelefonico] = useState('')
  const [correo, setCorreo] = useState('')
  const [direccion, setDireccion] = useState('')
  const [referencia, setReferencia] = useState('')
  const [detallePedido, setDetallePedido] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [exitoMsg, setExitoMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    async function cargarDatosPublicos() {
      setCargandoCatalogo(true)
      const [{ data: prodData }, { data: promoData }] = await Promise.all([
        supabase.from('productos').select('*').eq('activo', true).order('id', { ascending: true }),
        supabase.from('promociones').select('*').eq('activa', true).order('id', { ascending: false }),
      ])
      setProductos(prodData || [])
      setPromociones(promoData || [])
      setCargandoCatalogo(false)
    }

    cargarDatosPublicos()
  }, [])

  async function handleEnviarSolicitud(e) {
    e.preventDefault()
    setEnviando(true)
    setExitoMsg('')
    setErrorMsg('')

    try {
      const { error } = await supabase.from('solicitudes_publicas').insert([
        {
          tipo_solicitud: tipoSolicitud,
          nombres_completos: nombresCompletos.trim(),
          numero_telefonico: numeroTelefonico.trim(),
          correo: correo.trim() || null,
          direccion: direccion.trim(),
          referencia: referencia.trim() || null,
          detalle_pedido: detallePedido.trim() || null,
          estado: 'pendiente',
        },
      ])

      if (error) throw error

      setExitoMsg(
        tipoSolicitud === 'pedido'
          ? '¡Solicitud de pedido enviada! Nuestro equipo coordinará tu entrega.'
          : '¡Registro enviado! Te contactaremos pronto para activar tu cuenta de cliente.'
      )
      setNombresCompletos('')
      setNumeroTelefonico('')
      setCorreo('')
      setDireccion('')
      setReferencia('')
      setDetallePedido('')
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo enviar tu solicitud. Inténtalo nuevamente.')
    } finally {
      setEnviando(false)
    }
  }

  const textoWhatsapp = encodeURIComponent(
    'Hola, deseo información sobre sus botellones, cobertura y pedidos de agua.'
  )
  const urlWhatsapp = `https://wa.me/${WHATSAPP_NUMERO}?text=${textoWhatsapp}`

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Barra superior */}
      <header className="sticky top-0 z-20 bg-slate-950/90 backdrop-blur border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 rounded-full bg-sky-400" />
            <span className="font-bold tracking-tight text-white">Agua Pura &amp; Servicio</span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-300">
            <a href="#nosotros" className="hover:text-sky-400 transition">Nosotros</a>
            <a href="#catalogo" className="hover:text-sky-400 transition">Productos y Servicios</a>
            <a href="#promociones" className="hover:text-sky-400 transition">Promociones</a>
            <a href="#cobertura" className="hover:text-sky-400 transition">Cobertura</a>
            <a href="#solicitar" className="hover:text-sky-400 transition">Pedir / Registro</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href={urlWhatsapp}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition"
            >
              WhatsApp
            </a>
            <Link
              to="/login"
              className="rounded-xl bg-sky-600 hover:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white transition"
            >
              Portal / Login
            </Link>
          </div>
        </div>
      </header>

      {/* Hero / Presentación de la empresa */}
      <section id="nosotros" className="max-w-6xl mx-auto px-4 py-14 md:py-20 grid md:grid-cols-2 gap-10 items-center">
        <div>
          <span className="inline-block rounded-full bg-sky-950 border border-sky-800 text-sky-300 text-xs font-semibold px-3 py-1 mb-4">
            Entrega a domicilio confiable y puntual
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-white leading-tight">
            Agua purificada directo a tu hogar o negocio
          </h1>
          <p className="text-slate-300 mt-4 text-base leading-relaxed">
            Control transparente de botellones y envases, rutas organizadas y programa de fidelización
            donde tu <strong className="text-sky-300">6.ª entrega del mes es gratis</strong>.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#solicitar"
              className="rounded-xl bg-sky-600 hover:bg-sky-500 px-5 py-3 text-sm font-semibold text-white transition"
            >
              Solicitar pedido ahora
            </a>
            <a
              href={urlWhatsapp}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 px-5 py-3 text-sm font-semibold text-emerald-300 transition"
            >
              Escribir por WhatsApp
            </a>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">¿Por qué elegirnos?</h2>
          <ul className="space-y-3 text-sm text-slate-300">
            <li className="flex items-start gap-2.5">
              <span className="text-sky-400 font-bold">✓</span>
              <span>Seguimiento claro de botellones entregados, envases devueltos y saldo pendiente.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="text-sky-400 font-bold">✓</span>
              <span>Portal de clientes para pedir entregas, revisar historial y ver tu 6.ª entrega gratis al mes.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="text-sky-400 font-bold">✓</span>
              <span>Atención rápida para hogares, oficinas y comercios.</span>
            </li>
          </ul>
        </div>
      </section>

      {/* Catálogo de productos y servicios */}
      <section id="catalogo" className="max-w-6xl mx-auto px-4 py-12 border-t border-slate-900">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs uppercase tracking-wider text-sky-400 font-semibold">Catálogo</p>
            <h2 className="text-2xl md:text-3xl font-bold text-white mt-1">Productos y servicios</h2>
          </div>
        </div>

        {cargandoCatalogo ? (
          <p className="text-sm text-slate-400">Cargando catálogo...</p>
        ) : productos.length === 0 ? (
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <span className="text-xs text-sky-400 font-semibold">PRODUCTO</span>
              <h3 className="text-lg font-bold text-white mt-1">Botellón de Agua Purificada</h3>
              <p className="text-sm text-slate-400 mt-2">Recarga o botellón nuevo con entrega a puerta.</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <span className="text-xs text-sky-400 font-semibold">SERVICIO</span>
              <h3 className="text-lg font-bold text-white mt-1">Abastecimiento Programado</h3>
              <p className="text-sm text-slate-400 mt-2">Reposición recurrente según tu consumo semanal o mensual.</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <span className="text-xs text-sky-400 font-semibold">FIDELIZACIÓN</span>
              <h3 className="text-lg font-bold text-white mt-1">6.ª Entrega Gratis al Mes</h3>
              <p className="text-sm text-slate-400 mt-2">Acumula tus entregas del mes y recibe la sexta sin costo.</p>
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {productos.map((item) => (
              <div key={item.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <span className="text-xs uppercase tracking-wider text-sky-400 font-semibold">
                    {item.tipo || 'producto'}
                  </span>
                  <h3 className="text-lg font-bold text-white mt-1">{item.nombre}</h3>
                  <p className="text-sm text-slate-400 mt-2">{item.descripcion}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-lg font-bold text-emerald-400">
                    ${Number(item.precio || 0).toFixed(2)}
                  </span>
                  <a href="#solicitar" className="text-xs font-semibold text-sky-400 hover:underline">
                    Solicitar →
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Promociones */}
      <section id="promociones" className="max-w-6xl mx-auto px-4 py-12 border-t border-slate-900">
        <p className="text-xs uppercase tracking-wider text-sky-400 font-semibold">Beneficios</p>
        <h2 className="text-2xl md:text-3xl font-bold text-white mt-1 mb-6">Promociones vigentes</h2>

        {promociones.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-white">Programa Cliente Frecuente: 6.ª entrega gratis al mes</h3>
            <p className="text-sm text-slate-300 mt-1">
              Por cada 6 entregas completadas dentro del mismo mes, la sexta corre por nuestra cuenta.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {promociones.map((promo) => (
              <div key={promo.id} className="bg-slate-900 border border-sky-900/60 rounded-2xl p-5">
                <h3 className="text-lg font-bold text-white">{promo.titulo}</h3>
                <p className="text-sm text-slate-300 mt-1.5">{promo.descripcion}</p>
                {promo.vigente_hasta && (
                  <p className="text-xs text-sky-400 mt-3">Vigente hasta: {promo.vigente_hasta}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Ubicación y cobertura */}
      <section id="cobertura" className="max-w-6xl mx-auto px-4 py-12 border-t border-slate-900">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 grid md:grid-cols-2 gap-6 items-center">
          <div>
            <p className="text-xs uppercase tracking-wider text-sky-400 font-semibold">Zona de reparto</p>
            <h2 className="text-2xl font-bold text-white mt-1">Ubicación y cobertura de entregas</h2>
            <p className="text-sm text-slate-300 mt-3 leading-relaxed">
              Contamos con rutas diarias de reparto. Indica tu dirección exacta y referencia en el
              formulario para confirmar disponibilidad en tu sector.
            </p>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm space-y-2">
            <p><span className="text-slate-400">Horario de atención:</span> <span className="text-white font-medium">Lunes a Sábado</span></p>
            <p><span className="text-slate-400">Canales rápidos:</span> <span className="text-white font-medium">Formulario web y WhatsApp</span></p>
            <p><span className="text-slate-400">Clientes registrados:</span> <Link to="/portal" className="text-sky-400 hover:underline">Entra a tu portal</Link></p>
          </div>
        </div>
      </section>

      {/* Formulario de solicitud de pedido o registro de nuevo cliente */}
      <section id="solicitar" className="max-w-3xl mx-auto px-4 py-14 border-t border-slate-900">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8">
          <p className="text-xs uppercase tracking-wider text-sky-400 font-semibold">Atención directa</p>
          <h2 className="text-2xl font-bold text-white mt-1">Solicitar pedido o registrarme como cliente</h2>
          <p className="text-sm text-slate-400 mt-1 mb-6">
            Completa tus datos y nuestro equipo procesará tu solicitud.
          </p>

          <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-xl mb-6 border border-slate-800">
            <button
              type="button"
              onClick={() => setTipoSolicitud('pedido')}
              className={`py-2 text-sm rounded-lg font-medium transition ${
                tipoSolicitud === 'pedido' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Solicitar pedido
            </button>
            <button
              type="button"
              onClick={() => setTipoSolicitud('registro_cliente')}
              className={`py-2 text-sm rounded-lg font-medium transition ${
                tipoSolicitud === 'registro_cliente' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Registro nuevo cliente
            </button>
          </div>

          <form onSubmit={handleEnviarSolicitud} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-slate-300 mb-1">Nombres completos *</label>
                <input
                  type="text"
                  required
                  value={nombresCompletos}
                  onChange={(e) => setNombresCompletos(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1">Teléfono / WhatsApp *</label>
                <input
                  type="tel"
                  required
                  value={numeroTelefonico}
                  onChange={(e) => setNumeroTelefonico(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-slate-300 mb-1">Correo electrónico (opcional)</label>
                <input
                  type="email"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1">Dirección de entrega *</label>
                <input
                  type="text"
                  required
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Referencia de ubicación</label>
              <input
                type="text"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                placeholder="Ej. Casa esquinera, portón azul, cerca del parque"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">
                {tipoSolicitud === 'pedido' ? 'Detalle del pedido (cantidad de botellones, horario)' : 'Notas adicionales'}
              </label>
              <textarea
                rows={3}
                value={detallePedido}
                onChange={(e) => setDetallePedido(e.target.value)}
                placeholder={tipoSolicitud === 'pedido' ? 'Ej. 2 botellones de agua, tengo 2 envases vacíos para devolver' : 'Ej. Consumo aproximado 3 botellones por semana'}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-red-950/70 border border-red-800 px-3.5 py-2.5 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            {exitoMsg && (
              <div className="rounded-xl bg-emerald-950/70 border border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-200">
                {exitoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="w-full rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 py-3 text-sm font-semibold text-white transition"
            >
              {enviando ? 'Enviando...' : tipoSolicitud === 'pedido' ? 'Enviar solicitud de pedido' : 'Enviar registro'}
            </button>
          </form>
        </div>
      </section>

      <footer className="border-t border-slate-900 py-8 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Agua Pura &amp; Servicio · Todos los derechos reservados
      </footer>
    </div>
  )
}