import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Cambia este número por el WhatsApp real de tu empresa (formato internacional sin + ni espacios)
const WHATSAPP_NUMERO = '593963886928'

// Audio de guía cada vez que se ingresa o actualiza la página (pon tu archivo en public/audio/...)
const AUDIO_GUIA = '/audio/guia-bienvenida.ogg'

// Espacios reservados para tus imágenes (pon rutas en /images/... o URLs propias)
const IMAGEN_HERO = '' // Ej. '/images/banner-agua.jpg'
const IMAGEN_CALIDAD = '/images/botellon.webp'
const IMAGEN_NOVEDAD = '/images/6ta_gratis.jpeg'
const VIDEO_HERO = '/videos/banner-agua.mp4' // Cambia '' por '/videos/banner-agua.mp4' cuando lo tengas listo
const LOGO_EMPRESA = '/images/logo.png' // Cambia el nombre si tu archivo se llama distinto

const PRODUCTOS_DESTACADOS = [
  {
    id: 'botellon-llave',
    titulo: 'Botellón con Llave   ',
    descripcion: 'Botellón de agua purificada con llave dispensadora práctica para uso diario en hogar u oficina.',
    imagen: '/images/BOTELLONLLAVE.webp',
    precio: 12.0,
  },
  {
    id: 'caballete',
    titulo: 'Caballete y valvula para Botellón   ',
    descripcion: 'Soporte resistente y estable para sostener tu botellón y servir agua de forma cómoda y segura.',
    imagen: '/images/CABALLETE.webp',
    precio: 15.00,
  },
  {
    id: 'dispensador',
    titulo: 'Dispensador de Agua   ',
    descripcion: 'Equipo dispensador funcional para mantener agua fresca y lista para servir en cualquier espacio.',
    imagen: '/images/DISPENSADOR.webp',
    precio: 6.25,
  },
  {
    id: 'llaves',
    titulo: 'Llaves de Repuesto  ',
    descripcion: 'Llaves de repuesto compatibles para botellones y dispensadores, ideales para mantenimiento rápido.',
    imagen: '/images/LLAVES.webp',
    precio: 2.50,
  },
]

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
    if (!AUDIO_GUIA) return

    const audio = new Audio(AUDIO_GUIA)
    audio.preload = 'auto'
    let yaReproducidoEnCarga = false

    const limpiarEventos = () => {
      window.removeEventListener('pointerdown', reproducirEnInteraccion)
      window.removeEventListener('keydown', reproducirEnInteraccion)
    }

    const intentarReproducir = async () => {
      if (yaReproducidoEnCarga) return
      try {
        await audio.play()
        yaReproducidoEnCarga = true
        limpiarEventos()
      } catch {
        // Si el navegador bloquea el autoplay inicial, se reproducirá en la primera interacción de esta carga
      }
    }

    const reproducirEnInteraccion = () => {
      intentarReproducir()
    }

    intentarReproducir()
    window.addEventListener('pointerdown', reproducirEnInteraccion, { once: true })
    window.addEventListener('keydown', reproducirEnInteraccion, { once: true })

    return () => {
      limpiarEventos()
      audio.pause()
      audio.currentTime = 0
    }
  }, [])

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
          ? 'Solicitud de pedido enviada. Nuestro equipo coordinara tu entrega.'
          : 'Registro enviado. Te contactaremos pronto para activar tu cuenta de cliente.'
      )
      setNombresCompletos('')
      setNumeroTelefonico('')
      setCorreo('')
      setDireccion('')
      setReferencia('')
      setDetallePedido('')
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo enviar tu solicitud. Intentalo nuevamente.')
    } finally {
      setEnviando(false)
    }
  }

  const textoWhatsapp = encodeURIComponent(
    'Hola, deseo informacion sobre sus botellones, planes y pedidos de agua.'
  )
  const urlWhatsapp = `https://wa.me/${WHATSAPP_NUMERO}?text=${textoWhatsapp}`

  const listaProductos = productos.length > 0 ? productos : PRODUCTOS_DESTACADOS

  return (
    <div className="min-h-screen scroll-smooth bg-white text-slate-800 selection:bg-sky-200 selection:text-sky-950">
      {/* Barra superior en celeste claro */}
      <header className="sticky top-0 z-50 bg-sky-100/95 backdrop-blur border-b border-sky-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <a href="#inicio" className="flex items-center gap-3 shrink-0 group">
            {LOGO_EMPRESA ? (
              <img
                src={LOGO_EMPRESA}
                alt="Logo Agua Pura"
                className="h-25 w-auto max-w-[150px] object-contain transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="h-20 w-20 rounded-2xl bg-sky-200 border border-sky-300 flex items-center justify-center text-sky-950 font-black text-xs tracking-wider transition-transform duration-300 group-hover:scale-105">
                LOGO
              </div>
            )}
            <span className="font-black tracking-tight text-slate-900 text-base sm:text-lg uppercase">
              AguaExpress
            </span>
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-xs font-bold uppercase tracking-wider text-slate-800">
            {[
              { href: '#inicio', label: 'Inicio' },
              { href: '#planes', label: 'Planes' },
              { href: '#catalogo', label: 'Productos' },
              { href: '#promociones', label: 'Promociones' },
              { href: '#solicitar', label: 'Contacto' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="relative py-1 text-slate-800 hover:text-sky-700 transition-all duration-300 hover:-translate-y-0.5 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-0.5 after:w-0 after:bg-sky-700 after:transition-all after:duration-300 hover:after:w-full"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/portal"
              className="hidden sm:inline-flex items-center rounded-full bg-cyan-300 hover:bg-cyan-100 text-slate-950 border border-sky-500 px-2 py-2 text-xs font-extrabold uppercase tracking-wide shadow-sm animate-pulse transition"
            >
              Registro Clientes
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center rounded-full bg-sky-700 hover:bg-sky-600 text-white px-5 py-2 text-xs font-extrabold uppercase tracking-wide shadow-sm transition-transform duration-200 hover:scale-105"
            >
              Iniciar sesion
            </Link>
          </div>
        </div>
      </header>

      {/* Hero principal */}
      <section
        id="inicio"
        className="relative min-h-[520px] md:min-h-[600px] flex items-center overflow-hidden bg-gradient-to-br from-sky-950 via-sky-900 to-cyan-800 text-white"
      >
        {VIDEO_HERO ? (
          <video
            src={VIDEO_HERO}
            autoPlay
            loop
            muted
            playsInline
            poster={IMAGEN_HERO || undefined}
            className="absolute inset-0 z-0 h-full w-full object-cover pointer-events-none"
          />
        ) : IMAGEN_HERO ? (
          <img
            src={IMAGEN_HERO}
            alt="Te llevamos el agua a tu casa"
            className="absolute inset-0 z-0 h-full w-full object-cover pointer-events-none"
          />
        ) : (
          <div className="absolute inset-0 z-0 pointer-events-none">
            <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-sky-400/20 blur-2xl" />
            <div className="absolute right-12 bottom-10 hidden lg:flex h-72 w-72 rounded-[3rem] border-2 border-dashed border-sky-200/40 bg-sky-950/35 items-center justify-center text-center p-6 text-xs text-sky-100/80">
              Espacio reservado para imagen o video principal del Hero
            </div>
          </div>
        )}

        {/* Capa celeste/oscura para que las letras resalten sobre el video */}
        <div className="absolute inset-0 z-[1] bg-gradient-to-r from-sky-950/85 via-sky-950/60 to-sky-900/35 pointer-events-none" />

        {/* Letras y botones al frente */}
        <div className="relative z-10 max-w-7xl mx-auto w-full px-6 md:px-12 py-20">
          <div className="max-w-2xl">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black uppercase tracking-tight leading-[1.03] text-sky-100">
              Te llevamos el agua a tu casa
            </h1>
            <p className="mt-5 text-base sm:text-lg text-sky-50/90 leading-relaxed max-w-xl">
              Recibe el agua que necesites a domicilio: rápido, fácil y sin complicaciones, con tu{' '}
              <strong className="text-sky-300">6.ª entrega del mes gratis</strong>.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#solicitar"
                className="inline-flex items-center justify-center rounded-full bg-sky-400 hover:bg-sky-300 text-slate-950 px-7 py-3.5 text-xs sm:text-sm font-black uppercase tracking-wide shadow-md transition"
              >
                Comprar ahora
              </a>
              <a
                href={urlWhatsapp}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 border border-sky-200/40 text-white px-6 py-3.5 text-xs sm:text-sm font-bold transition"
              >
                WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Bloque destacado de calidad / reconocimiento con imagen de botellón */}
      <section className="bg-sky-100/60 border-y border-sky-200/70 py-14 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div className="rounded-[2.5rem] overflow-hidden border border-sky-200 bg-white/90 aspect-[16/11] flex items-center justify-center shadow-sm">
              {IMAGEN_CALIDAD ? (
                <img
                  src={IMAGEN_CALIDAD}
                  alt="Botellón de agua purificada"
                  className="h-full w-full object-contain p-5 transition-transform duration-300 hover:scale-105"
                />
              ) : (
                <div className="text-center p-6 text-sm text-sky-900/70 border-2 border-dashed border-sky-300 rounded-[2rem] m-5 w-full h-[calc(100%-2.5rem)] flex flex-col items-center justify-center bg-sky-50/50">
                  <span className="font-extrabold text-sky-950">Espacio para imagen de calidad o premio</span>
                  <span className="text-xs mt-1 text-sky-800/75">Asigna una URL o ruta en IMAGEN_CALIDAD</span>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <h2 className="text-4xl sm:text-5xl font-black uppercase tracking-tight text-slate-900 leading-[1.04]">
              Calidad y frescura
              <span className="block text-sky-600">en cada entrega</span>
            </h2>
            <div className="h-1 w-16 rounded-full bg-sky-500" />
            <p className="text-base sm:text-xl text-slate-800 leading-relaxed">
              <strong>Manteniendo el mejor sabor y control de envases,</strong> hidratando a hogares y
              negocios con entregas puntuales.
            </p>
            <p className="text-base sm:text-lg text-slate-700 leading-relaxed">
              Consulta tu saldo de botellones, pagos pendientes y acumula tu{' '}
              <strong className="text-sky-800">6.a entrega gratis al mes</strong> desde el portal.
            </p>
            <div className="pt-3">
              <Link
                to="/portal"
                className="inline-flex items-center justify-center rounded-full bg-sky-600 hover:bg-sky-700 text-white px-7 py-3.5 text-xs sm:text-sm font-black uppercase tracking-wide shadow-sm transition"
              >
                Conoce mas
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Seccion Nuestros Planes con degradado celeste */}
      <section
        id="planes"
        className="pt-20 pb-24 bg-gradient-to-b from-sky-200/80 via-sky-100/50 to-white"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="text-4xl sm:text-6xl font-black text-center text-slate-900 tracking-tight mb-4">
            Nuestros Planes
          </h2>
          <p className="text-center text-sm sm:text-base text-slate-600 max-w-2xl mx-auto mb-10">
            Recargas sueltas desde $2.50 (1–9 botellones/mes), $2.00 (10–19 botellones/mes) y $1.90
            (20+ botellones/mes). En planes mensuales nunca pagas más que la recarga suelta.
          </p>

          <div className="grid lg:grid-cols-3 gap-8 items-stretch">
            {/* Plan 1: Basico / Hogar */}
            <div className="rounded-[2rem] bg-white/95 border border-sky-100 shadow-sm p-8 flex flex-col justify-between text-center transition-transform duration-300 hover:-translate-y-1">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900">Basico / Hogar</h3>
                <div className="mt-5 text-sky-500 font-black leading-none">
                  <span className="text-2xl align-top mr-0.5">$</span>
                  <span className="text-6xl">9</span>
                  <span className="text-xl font-extrabold">.00</span>
                </div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-2">
                  4 botellones / mes · $2.25 c/u
                </p>

                <ul className="mt-7 space-y-3.5 text-sm text-slate-700 border-t border-sky-100 pt-6 text-left max-w-xs mx-auto">
                  <li className="flex items-center gap-2.5 font-medium text-slate-800">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-xs font-black">
                      SI
                    </span>
                    <span>4 botellones mensuales ($9.00)</span>
                  </li>
                  <li className="flex items-center gap-2.5 font-medium text-slate-800">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-xs font-black">
                      SI
                    </span>
                    <span>Entrega programada semanal</span>
                  </li>
                  <li className="flex items-center gap-2.5 font-medium text-slate-800">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-xs font-black">
                      SI
                    </span>
                    <span>Limpieza de boquilla en cada visita</span>
                  </li>
                </ul>
              </div>

              <div className="mt-9">
                <a
                  href="#solicitar"
                  className="inline-flex items-center justify-center rounded-full bg-sky-600 hover:bg-sky-700 text-white px-7 py-3 text-xs font-black uppercase tracking-wide shadow-sm transition"
                >
                  Obtenlo
                </a>
              </div>
            </div>

            {/* Plan 2: Familiar (El mas pedido) */}
            <div className="relative rounded-[2rem] bg-sky-50/90 border-2 border-sky-400 shadow-lg p-8 flex flex-col justify-between text-center transition-transform duration-300 hover:-translate-y-1">
              <div className="-mt-12 mb-3 flex justify-center">
                <span className="rounded-full bg-sky-500 text-white text-xs font-extrabold uppercase tracking-wide px-5 py-1.5 shadow">
                  El mas pedido
                </span>
              </div>

              <div>
                <h3 className="text-2xl font-extrabold text-slate-900">Familiar</h3>
                <div className="mt-5 text-sky-600 font-black leading-none">
                  <span className="text-2xl align-top mr-0.5">$</span>
                  <span className="text-6xl">17</span>
                  <span className="text-xl font-extrabold">.50</span>
                </div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-2">
                  8 botellones / mes · ~$2,12 c/u
                </p>

                <ul className="mt-7 space-y-3.5 text-sm text-slate-700 border-t border-sky-200/80 pt-6 text-left max-w-xs mx-auto">
                  <li className="flex items-center gap-2.5 font-semibold text-slate-900">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500 text-white text-xs font-black">
                      SI
                    </span>
                    <span>8 botellones</span>
                  </li>
                  <li className="flex items-center gap-2.5 font-semibold text-slate-900">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500 text-white text-xs font-black">
                      SI
                    </span>
                    <span>Entrega prioritaria programada</span>
                  </li>
                  <li className="flex items-center gap-2.5 font-semibold text-slate-900">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500 text-white text-xs font-black">
                      SI
                    </span>
                    <span>Limpieza profunda de dispensadores</span>
                  </li>
                </ul>
              </div>

              <div className="mt-9">
                <a
                  href="#solicitar"
                  className="inline-flex items-center justify-center rounded-full bg-sky-600 hover:bg-sky-700 text-white px-7 py-3 text-xs font-black uppercase tracking-wide shadow-sm transition"
                >
                  Obtenlo
                </a>
              </div>
            </div>

            {/* Plan 3: Negocio / Alto Consumo */}
            <div className="rounded-[2rem] bg-white/95 border border-sky-100 shadow-sm p-8 flex flex-col justify-between text-center transition-transform duration-300 hover:-translate-y-1">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900">Negocio / Alto Consumo</h3>
                <div className="mt-5 text-sky-500 font-black leading-none">
                  <span className="text-2xl align-top mr-0.5">$</span>
                  <span className="text-6xl">24</span>
                  <span className="text-xl font-extrabold">.00</span>
                </div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-2">
                  12 botellones / mes · $2.00 c/u
                </p>

                <ul className="mt-7 space-y-3.5 text-sm text-slate-700 border-t border-sky-100 pt-6 text-left max-w-xs mx-auto">
                  <li className="flex items-center gap-2.5 font-medium text-slate-800">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-xs font-black">
                      SI
                    </span>
                    <span>12 botellones mensuales ($2.00 c/u)</span>
                  </li>
                  <li className="flex items-center gap-2.5 font-medium text-slate-800">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-xs font-black">
                      SI
                    </span>
                    <span>Reposicion agil en ruta</span>
                  </li>
                  <li className="flex items-center gap-2.5 font-medium text-slate-800">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-xs font-black">
                      SI
                    </span>
                    <span>Limpieza profunda de dispensadores 2x (mes)</span>
                  </li>
                </ul>
              </div>

              <div className="mt-9">
                <a
                  href="#solicitar"
                  className="inline-flex items-center justify-center rounded-full bg-sky-600 hover:bg-sky-700 text-white px-7 py-3 text-xs font-black uppercase tracking-wide shadow-sm transition"
                >
                  Obtenlo
                </a>
              </div>
            </div>
          </div>

          <p className="text-center text-xs sm:text-sm text-slate-600 mt-8">
            <strong>Corporativo (20+ botellones/mes):</strong> desde <strong>$38.00 / mes</strong> por
            20 unidades a <strong>$1.90 c/u</strong> con entregas recurrentes.
          </p>
        </div>
      </section>

      {/* Catalogo de productos y servicios */}
      <section id="catalogo" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-sky-100">
        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mb-8">
          Productos y servicios
        </h2>

        {cargandoCatalogo ? (
          <p className="text-sm text-slate-500">Cargando catalogo...</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {listaProductos.map((item) => {
              const titulo = item.titulo || item.nombre
              const imagenSrc = item.imagen || item.imagen_url

              return (
                <article
                  key={item.id}
                  className="rounded-[1.75rem] border border-sky-100 bg-white p-5 shadow-sm flex flex-col justify-between transition hover:border-sky-300 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="h-48 w-full overflow-hidden rounded-2xl bg-sky-50/60 mb-4 flex items-center justify-center">
                      <img
                        src={imagenSrc}
                        alt={titulo}
                        className="h-full w-full object-contain p-3 transition-transform duration-300 hover:scale-105"
                      />
                    </div>
                    <h3 className="font-extrabold text-slate-900 text-lg">{titulo}</h3>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{item.descripcion}</p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-sky-100 flex items-center justify-between">
                    {item.precio !== undefined && item.precio !== null ? (
                      <span className="font-black text-sky-600 text-lg">
                        ${Number(item.precio || 0).toFixed(2)}
                      </span>
                    ) : (
                      <span className="text-xs font-bold uppercase tracking-wider text-sky-700">
                        Disponible
                      </span>
                    )}
                    <a
                      href="#solicitar"
                      className="text-xs font-extrabold uppercase tracking-wide text-sky-700 hover:text-sky-500"
                    >
                      Solicitar →
                    </a>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Promociones + Formulario conectado a solicitudes_publicas */}
      <section id="promociones" className="bg-sky-50/70 border-t border-sky-100 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900">
              Promociones vigentes
            </h2>

            <div className="rounded-[1.75rem] overflow-hidden border border-sky-200 bg-white aspect-[10/10] flex items-center justify-center shadow-sm">
              {IMAGEN_NOVEDAD ? (
                <img
                  src={IMAGEN_NOVEDAD}
                  alt="Novedades y promociones"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center p-6 text-xs text-sky-800/75 border-2 border-dashed border-sky-200 rounded-2xl m-4 w-full h-[calc(100%-2rem)] flex flex-col items-center justify-center bg-sky-50/40">
                  <span className="font-bold text-slate-800">Espacio para imagen de promocion</span>
                  <span className="mt-1">Asigna una URL o ruta en IMAGEN_NOVEDAD</span>
                </div>
              )}
            </div>

            {promociones.length === 0 ? (
              <div className="rounded-[1.5rem] bg-white border border-sky-100 p-5 shadow-sm">
                <h3 className="font-extrabold text-slate-900">6.a entrega gratis al mes</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Por cada 6 entregas entregadas dentro del mismo mes calendario, la sexta es gratis.
                </p>
              </div>
            ) : (
              promociones.map((promo) => (
                <div
                  key={promo.id}
                  className="rounded-[1.5rem] bg-white border border-sky-100 p-5 shadow-sm"
                >
                  <h3 className="font-extrabold text-slate-900">{promo.titulo}</h3>
                  <p className="text-sm text-slate-600 mt-1">{promo.descripcion}</p>
                </div>
              ))
            )}
          </div>

          <div
            id="solicitar"
            className="lg:col-span-7 rounded-[2rem] bg-white border border-sky-100 p-6 md:p-8 shadow-sm"
          >
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              Solicitar pedido o registrarme
            </h2>
            <p className="text-sm text-slate-600 mt-1 mb-6">
              Completa tus datos y enviaremos tu solicitud directamente al sistema.
            </p>

            <div className="grid grid-cols-2 gap-2 bg-sky-50 p-1.5 rounded-2xl border border-sky-100 mb-6">
              <button
                type="button"
                onClick={() => setTipoSolicitud('pedido')}
                className={`py-2.5 text-xs sm:text-sm font-extrabold rounded-xl transition ${
                  tipoSolicitud === 'pedido'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Solicitar pedido
              </button>
              <button
                type="button"
                onClick={() => setTipoSolicitud('registro_cliente')}
                className={`py-2.5 text-xs sm:text-sm font-extrabold rounded-xl transition ${
                  tipoSolicitud === 'registro_cliente'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Registro nuevo cliente
              </button>
            </div>

            <form onSubmit={handleEnviarSolicitud} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nombres completos *
                  </label>
                  <input
                    type="text"
                    required
                    value={nombresCompletos}
                    onChange={(e) => setNombresCompletos(e.target.value)}
                    className="w-full h-11 rounded-2xl border border-slate-300 px-4 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Telefono / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={numeroTelefonico}
                    onChange={(e) => setNumeroTelefonico(e.target.value)}
                    className="w-full h-11 rounded-2xl border border-slate-300 px-4 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Correo electronico (opcional)
                  </label>
                  <input
                    type="email"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    className="w-full h-11 rounded-2xl border border-slate-300 px-4 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Direccion de entrega *
                  </label>
                  <input
                    type="text"
                    required
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    className="w-full h-11 rounded-2xl border border-slate-300 px-4 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Referencia de ubicacion
                </label>
                <input
                  type="text"
                  value={referencia}
                  onChange={(e) => setReferencia(e.target.value)}
                  className="w-full h-11 rounded-2xl border border-slate-300 px-4 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {tipoSolicitud === 'pedido' ? 'Detalle del pedido' : 'Notas adicionales'}
                </label>
                <textarea
                  rows={3}
                  value={detallePedido}
                  onChange={(e) => setDetallePedido(e.target.value)}
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                />
              </div>

              {errorMsg && (
                <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              {exitoMsg && (
                <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-2.5 text-xs text-sky-800 font-medium">
                  {exitoMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={enviando}
                className="w-full rounded-full bg-sky-600 hover:bg-sky-700 disabled:opacity-60 py-3.5 text-xs sm:text-sm font-black uppercase tracking-wide text-white shadow-sm transition"
              >
                {enviando
                  ? 'Enviando...'
                  : tipoSolicitud === 'pedido'
                  ? 'Enviar solicitud de pedido'
                  : 'Enviar registro'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Pie de pagina */}
      <footer className="bg-sky-950 text-sky-100 py-10 border-t border-sky-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-sky-200/80">
          <p>© {new Date().getFullYear()} Agua Pura. Todos los derechos reservados.</p>
          <div className="flex items-center gap-5 font-semibold">
            <a href={urlWhatsapp} target="_blank" rel="noreferrer" className="hover:text-white transition">
              WhatsApp
            </a>
            <Link to="/portal" className="hover:text-white transition">
              Portal Clientes
            </Link>
            <Link to="/admin" className="hover:text-white transition">
              Administracion
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}