import { useEffect, useState, useCallback, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Número de WhatsApp donde llegarán los pedidos (formato internacional sin + ni espacios)
const WHATSAPP_EMPRESA = '593963886928'
const LOGO_EMPRESA = '/images/logo.png'

const META_GRATIS = 5 // recargas para ganar 1 gratis (igual que en AdminPortal)

const PREMIOS_RULETA = [
  { id: 1, etiqueta: '1 Botellón GRATIS', detalle: '1 recarga de botellón gratis en tu próximo pedido', color: '#0284c7' },
  { id: 2, etiqueta: '50% en 2da recarga', detalle: '50% de descuento en tu segundo botellón', color: '#0ea5e9' },
  { id: 3, etiqueta: 'Llave de repuesto', detalle: '1 llave de repuesto gratis para tu botellón', color: '#0369a1' },
  { id: 4, etiqueta: '$1.00 de descuento', detalle: '$1.00 de descuento directo en tu pedido', color: '#38bdf8' },
  { id: 5, etiqueta: '$0.50 de descuento', detalle: '$0.50 de descuento en tu próxima entrega', color: '#0c4a6e' },
  { id: 6, etiqueta: 'Sigue intentando', detalle: 'Suerte en la próxima ronda', color: '#06b6d4' },
]

// La base guarda las fechas en UTC sin zona horaria: se convierten a la hora local
function formatoFecha(valor) {
  if (!valor) return '-'
  let texto = String(valor).replace(' ', 'T')
  if (texto.includes('T') && !/(Z|[+-]\d{2}(:?\d{2})?)$/i.test(texto)) texto += 'Z'
  const f = new Date(texto)
  return Number.isNaN(f.getTime()) ? '-' : f.toLocaleDateString('es-EC')
}

// Cuántas recargas de una entrega fueron gratis (las entregas antiguas marcaban solo una)
function gratisDeEntrega(e) {
  const obs = String(e.observaciones || '')
  const marca = obs.match(/\[GRATIS:(\d+)\]/i)
  if (marca) return Number(marca[1])
  return e.es_fidelizacion_gratis || /\[6ta_gratis\]/i.test(obs) ? 1 : 0
}

export default function ClientPortal() {
  const navigate = useNavigate()
  const [cargando, setCargando] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [vistaActiva, setVistaActiva] = useState('inicio') // 'inicio' | 'pedidos' | 'ruleta' | 'cuenta'
  const [subHistorial, setSubHistorial] = useState('entregas') // 'entregas' | 'botellones' | 'pagos' | 'promos'

  const [cliente, setCliente] = useState(null)
  const [entregas, setEntregas] = useState([])
  const [pagos, setPagos] = useState([])
  const [notificaciones, setNotificaciones] = useState([])
  const [promociones, setPromociones] = useState([])

  // Formulario / selector de pedido rápido
  const [botellonesSolicitados, setBotellonesSolicitados] = useState(1)
  const [observaciones, setObservaciones] = useState('')
  const [solicitando, setSolicitando] = useState(false)
  const [feedbackSolicitud, setFeedbackSolicitud] = useState('')

  // Estado de la Ruleta de Promociones (1 giro por cada 10 recargas)
  const [girosUsados, setGirosUsados] = useState(0)
  const [rotacionRuleta, setRotacionRuleta] = useState(0)
  const [girando, setGirando] = useState(false)
  const [premioGanado, setPremioGanado] = useState(null)

  const cargarPortalCliente = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true)
    setErrorMsg('')

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        navigate('/login', { replace: true })
        return
      }

      const { data: cli, error: cliError } = await supabase
        .from('clientes')
        .select('*')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      if (cliError) {
        throw new Error(`Error al leer tu ficha: ${cliError.message}`)
      }
      if (!cli) {
        throw new Error(`No hay una ficha de cliente vinculada a la cuenta ${user.email}.`)
      }

      setCliente(cli)

      // Cargar giros usados y último premio guardado para este cliente
      const claveGiros = `aguaexpress_giros_usados_${cli.id}`
      const clavePremio = `aguaexpress_ultimo_premio_${cli.id}`
      const usadosGuardados = Number(localStorage.getItem(claveGiros) || 0)
      setGirosUsados(usadosGuardados)

      const premioGuardado = localStorage.getItem(clavePremio)
      if (premioGuardado) {
        try {
          setPremioGanado(JSON.parse(premioGuardado))
        } catch {
          // Ignorar si no es JSON válido
        }
      }

      const resultados = await Promise.all([
        supabase
          .from('entregas')
          .select('*')
          .eq('cliente_id', cli.id)
          .order('fecha_visita', { ascending: false }),
        supabase
          .from('pagos')
          .select('*')
          .eq('cliente_id', cli.id)
          .order('fecha_pago', { ascending: false }),
        supabase
          .from('notificaciones')
          .select('*')
          .eq('cliente_id', cli.id)
          .order('id', { ascending: false }),
        supabase
          .from('promociones')
          .select('*')
          .eq('activa', true)
          .order('id', { ascending: false }),
      ])

      const fallo = resultados.find((r) => r.error)
      if (fallo) setErrorMsg(`No se pudo cargar parte de tu información: ${fallo.error.message}`)

      const [entData, pagData, notifData, promoData] = resultados.map((r) => r.data)

      setEntregas(entData || [])
      setPagos(pagData || [])
      setNotificaciones(notifData || [])
      setPromociones(promoData || [])
    } catch (err) {
      setErrorMsg(err.message || 'Error al cargar el portal del cliente.')
    } finally {
      setCargando(false)
    }
  }, [navigate])

  useEffect(() => {
    cargarPortalCliente()

    // Actualiza los datos al volver a la pestaña o a la app
    const alVolver = () => {
      if (document.visibilityState === 'visible') cargarPortalCliente(true)
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [cargarPortalCliente])

  // Recarga gratis: se cuentan recargas (no entregas ni valor), igual que en el panel admin
  const fidelidad = useMemo(() => {
    let recargas = 0
    let gratisUsadas = 0
    for (const e of entregas) {
      if (String(e.estado_entrega || '').toLowerCase() !== 'entregada') continue
      let cantidad = Number(e.botellones_entregados || 1)
      const gratis = gratisDeEntrega(e)
      gratisUsadas += gratis
      cantidad = Math.max(0, cantidad - gratis) // las gratis no suman
      recargas += cantidad
    }
    const tieneGratis = Math.floor(recargas / META_GRATIS) > gratisUsadas
    const avance = tieneGratis ? META_GRATIS : recargas % META_GRATIS
    return { avance, faltan: META_GRATIS - avance, tieneGratis }
  }, [entregas])

  // Cálculo de recargas acumuladas y giros disponibles (1 giro cada 10 recargas)
  const estadisticasRuleta = useMemo(() => {
    const totalRecargas = entregas.reduce((acc, item) => {
      const estado = String(item.estado_entrega || '').toLowerCase()
      if (estado === 'cancelada' || estado === 'anulada') return acc
      return acc + Number(item.botellones_entregados || 0)
    }, 0)

    const girosGanados = Math.floor(totalRecargas / 10)
    const girosDisponibles = Math.max(0, girosGanados - girosUsados)
    const progresoActual = totalRecargas % 10
    const faltanParaGiro = 10 - progresoActual

    return {
      totalRecargas,
      girosGanados,
      girosDisponibles,
      progresoActual,
      faltanParaGiro,
    }
  }, [entregas, girosUsados])

  function handleGirarRuleta() {
    if (girando || estadisticasRuleta.girosDisponibles <= 0 || !cliente) return

    setGirando(true)
    const indiceGanador = Math.floor(Math.random() * PREMIOS_RULETA.length)
    const gradosPorSegmento = 360 / PREMIOS_RULETA.length
    const anguloObjetivo = 360 - (indiceGanador * gradosPorSegmento + gradosPorSegmento / 2)
    const vueltasExtra = 360 * 6
    const nuevaRotacion = rotacionRuleta + vueltasExtra + ((anguloObjetivo - (rotacionRuleta % 360) + 360) % 360)

    setRotacionRuleta(nuevaRotacion)

    setTimeout(() => {
      const premio = PREMIOS_RULETA[indiceGanador]
      const nuevosUsados = girosUsados + 1
      setGirosUsados(nuevosUsados)
      setPremioGanado(premio)
      setGirando(false)

      localStorage.setItem(`aguaexpress_giros_usados_${cliente.id}`, String(nuevosUsados))
      localStorage.setItem(`aguaexpress_ultimo_premio_${cliente.id}`, JSON.stringify(premio))
    }, 4200)
  }

  function construirUrlWhatsappPedido(cantidad, obs, incluirPremio = false) {
    const lineas = [
      '💧 *NUEVO PEDIDO - AGUAEXPRESS*',
      `👤 *Cliente:* ${cliente?.nombres_completos || 'Cliente registrado'}`,
      cliente?.numero_telefonico ? `📱 *Teléfono:* ${cliente.numero_telefonico}` : null,
      cliente?.direccion ? `📍 *Dirección:* ${cliente.direccion}` : null,
      cliente?.referencia ? `🗺️ *Referencia:* ${cliente.referencia}` : null,
      `🧴 *Cantidad:* ${cantidad} botellón(es)`,
      obs ? `📝 *Observaciones:* ${obs}` : null,
      incluirPremio && premioGanado ? `🎁 *Premio Ruleta:* ${premioGanado.etiqueta} (${premioGanado.detalle})` : null,
      fidelidad.tieneGratis ? '⭐ *Nota:* ¡Tengo 1 recarga GRATIS disponible!' : null,
    ].filter(Boolean)

    return `https://wa.me/${WHATSAPP_EMPRESA}?text=${encodeURIComponent(lineas.join('\n'))}`
  }

  async function handleSolicitarEntrega(e) {
    if (e) e.preventDefault()
    if (!cliente) return

    setSolicitando(true)
    setFeedbackSolicitud('')
    setErrorMsg('')

    const cantidad = Math.max(1, Number(botellonesSolicitados) || 1)
    const obsTexto = observaciones.trim()
    const urlWhatsapp = construirUrlWhatsappPedido(cantidad, obsTexto, Boolean(premioGanado))

    window.open(urlWhatsapp, '_blank', 'noopener,noreferrer')

    try {
      await supabase.from('solicitudes_publicas').insert([
        {
          tipo_solicitud: 'pedido',
          nombres_completos: cliente.nombres_completos,
          numero_telefonico: cliente.numero_telefonico,
          correo: cliente.correo || null,
          direccion: cliente.direccion,
          referencia: cliente.referencia || null,
          detalle_pedido: `${cantidad} botellón(es)${obsTexto ? ` - ${obsTexto}` : ''}${
            premioGanado ? ` [Premio Ruleta: ${premioGanado.etiqueta}]` : ''
          }`,
          estado: 'pendiente',
        },
      ])

      setFeedbackSolicitud('¡Listo! Se abrió WhatsApp con los detalles de tu pedido para enviarlo directo.')
      setObservaciones('')
    } catch {
      setFeedbackSolicitud('Se abrió WhatsApp con tu pedido. Presiona enviar en el chat para confirmar.')
    } finally {
      setSolicitando(false)
    }
  }

  async function handleCerrarSesion() {
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  if (cargando) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-sky-100 via-sky-50 to-white flex flex-col items-center justify-center p-6">
        <div className="h-14 w-14 rounded-full bg-sky-500/20 flex items-center justify-center animate-bounce mb-3">
          <div className="h-7 w-7 rounded-full bg-sky-500" />
        </div>
        <p className="text-sky-900 font-bold text-sm">Preparando tu portal de agua...</p>
      </div>
    )
  }

  const primerNombre = cliente?.nombres_completos?.split(' ')[0] || 'Cliente'

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#e8f4fc] via-[#f3f9fd] to-white text-slate-800 pb-28">
      {/* Encabezado limpio estilo App con logo de la empresa */}
      <header className="sticky top-0 z-40 bg-[#e8f4fc]/90 backdrop-blur-md border-b border-sky-200/60">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5">
            {LOGO_EMPRESA ? (
              <img
                src={LOGO_EMPRESA}
                alt="Logo AguaExpress"
                className="h-20 w-auto max-w-[140px] object-contain"
              />
            ) : (
              <span className="h-9 w-9 rounded-2xl bg-sky-500 text-white flex items-center justify-center font-black shadow-sm">
                💧
              </span>
            )}
            <span className="font-black text-sky-700 tracking-tight text-lg">AguaExpress</span>
          </Link>

          <div className="flex items-center gap-2">
            
            <button
              type="button"
              onClick={handleCerrarSesion}
              className="rounded-full bg-rose-500 hover:bg-rose-600 text-white border border-rose-200 px-3.5 py-1.5 text-xs font-bold transition"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-7">
        {errorMsg && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* ==================== VISTA: INICIO ==================== */}
        {vistaActiva === 'inicio' && (
          <>
            {/* Saludo + Ubicación */}
            <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600">
                  <span>📍</span>
                  <span>{cliente?.direccion || 'Dirección registrada'}</span>
                </p>
                <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-1">
                  Hola, {primerNombre}
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  Pide tus botellones en un toque y recibe directo en casa.
                </p>
              </div>

              {/* Saldo pendiente */}
              <div className="rounded-2xl bg-white/90 border border-sky-100 px-4 py-2.5 shadow-sm">
                <p className="text-[11px] font-bold uppercase text-slate-400">Pendiente Pago</p>
                <p className="text-lg font-black text-red-500">
                  ${Number(cliente?.deuda_total || 0).toFixed(2)}
                </p>
              </div>
            </section>

            {/* Botón central estilo gota + Selector rápido de pedido por WhatsApp */}
            <section className="grid lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 flex flex-col items-center justify-center py-4">
                <button
                  type="button"
                  onClick={() => handleSolicitarEntrega()}
                  disabled={solicitando}
                  className="group relative h-52 w-52 rounded-full bg-gradient-to-b from-white to-sky-100 shadow-[0_20px_50px_rgba(14,165,233,0.22)] border border-white flex flex-col items-center justify-center transition-transform duration-300 hover:scale-105 active:scale-95"
                >
                  <div className="h-24 w-24 rounded-full bg-sky-50 flex items-center justify-center mb-2 transition-transform duration-300 group-hover:-translate-y-1">
                    <svg
                      viewBox="0 0 64 64"
                      className="h-14 w-14 text-sky-500 fill-current drop-shadow-sm"
                    >
                      <path d="M32 6C32 6 14 26.5 14 40a18 18 0 0 0 36 0C50 26.5 32 6 32 6z" />
                    </svg>
                  </div>
                  <span className="text-base font-black text-sky-600 tracking-tight">
                    Pedir Ahora
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400 mt-0.5">
                    {botellonesSolicitados} botellón(es) · WhatsApp
                  </span>
                </button>
              </div>

              {/* Formulario rápido de pedido directo a WhatsApp */}
              <div className="lg:col-span-7 rounded-[2rem] bg-cyan-100 border border-sky-100 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-black text-slate-900">Personalizar pedido rápido</h2>
                    <p className="text-xs text-slate-500">
                      Tu mensaje llegará directo a nuestro WhatsApp de entregas
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 text-[11px] font-extrabold">
                    WhatsApp 
                  </span>
                </div>

                <form onSubmit={handleSolicitarEntrega} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-sky-50/70 border border-sky-100 p-3.5">
                    <span className="text-sm font-bold text-slate-700">Cantidad de botellones</span>
                    <div className="flex items-center gap-3 bg-white rounded-full px-2 py-1 border border-sky-200 shadow-xs">
                      <button
                        type="button"
                        onClick={() => setBotellonesSolicitados((prev) => Math.max(1, Number(prev) - 1))}
                        className="h-8 w-8 rounded-full bg-sky-100 hover:bg-sky-200 text-sky-800 font-black text-base transition"
                      >
                        -
                      </button>
                      <span className="w-8 text-center font-black text-slate-900 text-base">
                        {botellonesSolicitados}
                      </span>
                      <button
                        type="button"
                        onClick={() => setBotellonesSolicitados((prev) => Math.min(50, Number(prev) + 1))}
                        className="h-8 w-8 rounded-full bg-sky-500 hover:bg-sky-600 text-white font-black text-base transition"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Horario o indicaciones para el repartidor
                    </label>
                    <input
                      type="text"
                      value={observaciones}
                      onChange={(e) => setObservaciones(e.target.value)}
                      placeholder="Ej. Entregar hoy en la tarde, tengo envases para cambio"
                      className="w-full h-11 rounded-2xl bg-slate-50 border border-slate-200 px-4 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                    />
                  </div>

                  {premioGanado && (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-amber-900 font-semibold">
                        🎁 Premio activo: <strong>{premioGanado.etiqueta}</strong> (se incluirá en tu pedido)
                      </span>
                    </div>
                  )}

                  {feedbackSolicitud && (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                      {feedbackSolicitud}
                    </div>
                  )}

                
                </form>
              </div>
            </section>

            {/* Tarjeta de Fidelización + Acceso directo a Ruleta */}
            <section className="grid md:grid-cols-12 gap-6">
              <div className="md:col-span-7 rounded-[2rem] bg-gradient-to-br from-sky-600 via-sky-500 to-cyan-500 text-white p-6 shadow-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-sky-100">
                    Tarjeta de Fidelización
                  </span>
                  <span className="rounded-full bg-white/20 backdrop-blur-xs px-3 py-1 text-xs font-black">
                    {fidelidad.avance} / {META_GRATIS}
                  </span>
                </div>

                <h3 className="text-xl sm:text-2xl font-black mt-2">
                  {fidelidad.tieneGratis
                    ? '¡Felicidades! Tienes 1 recarga GRATIS'
                    : `Te faltan ${fidelidad.faltan} recarga(s) para tu recarga gratis`}
                </h3>

                <div className="mt-5 grid grid-cols-6 gap-2">
                  {[1, 2, 3, 4, 5, 6].map((paso) => {
                    const completado = paso <= META_GRATIS ? paso <= fidelidad.avance : fidelidad.tieneGratis
                    return (
                      <div
                        key={paso}
                        className={`h-12 rounded-2xl flex flex-col items-center justify-center text-xs font-black border transition ${
                          paso === 6
                            ? completado
                              ? 'bg-emerald-400 border-white text-slate-950 shadow-sm'
                              : 'bg-sky-900/35 border-amber-300 text-amber-200'
                            : completado
                            ? 'bg-white text-sky-700 border-white shadow-xs'
                            : 'bg-sky-900/25 border-white/25 text-sky-100'
                        }`}
                      >
                        <span>{paso === 6 ? '🎁' : '💧'}</span>
                        <span className="text-[10px] mt-0.5">{paso === 6 ? 'GRATIS' : `#${paso}`}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="md:col-span-5 rounded-[2rem] bg-white border border-sky-100 p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-sky-600">
                      Ruleta de Premios
                    </span>
                    <span className="rounded-full bg-amber-100 text-amber-800 px-3 py-0.5 text-xs font-black">
                      {estadisticasRuleta.girosDisponibles} giro(s)
                    </span>
                  </div>
                  <h3 className="text-xl font-black text-slate-900 mt-2">
                    1 giro por cada 10 recargas
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Llevas <strong>{estadisticasRuleta.totalRecargas}</strong> recarga(s) acumuladas.
                    {estadisticasRuleta.girosDisponibles > 0
                      ? ' ¡Ya tienes un giro disponible!'
                      : ` Te faltan ${estadisticasRuleta.faltanParaGiro} recarga(s) para el siguiente giro.`}
                  </p>
                </div>

                <div className="mt-5">
                  <div className="w-full h-2.5 rounded-full bg-sky-100 overflow-hidden mb-3">
                    <div
                      className="h-full bg-sky-500 rounded-full transition-all duration-500"
                      style={{ width: `${(estadisticasRuleta.progresoActual / 10) * 100}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setVistaActiva('ruleta')}
                    className="w-full rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 py-2.5 text-xs font-black uppercase tracking-wide shadow-xs transition"
                  >
                    {estadisticasRuleta.girosDisponibles > 0 ? '¡Girar Ruleta Ahora!' : 'Ver Ruleta de Premios'}
                  </button>
                </div>
              </div>
            </section>
          </>
        )}

        {/* ==================== VISTA: RULETA DE PROMOCIONES ==================== */}
        {vistaActiva === 'ruleta' && (
          <section className="rounded-[2.25rem] bg-white border border-sky-100 p-6 sm:p-8 shadow-sm">
            <div className="text-center max-w-xl mx-auto">
              <span className="rounded-full bg-sky-100 text-sky-700 px-4 py-1 text-xs font-extrabold uppercase tracking-wider">
                Programa de Recompensas
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
                Ruleta de Promociones
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Por cada <strong>10 recargas</strong> acumulas <strong>1 giro gratis</strong> para ganar
                botellones, accesorios o descuentos.
              </p>
            </div>

            <div className="mt-8 grid lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 flex flex-col items-center justify-center">
                <div className="relative h-72 w-72 sm:h-80 sm:w-80">
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-t-[24px] border-t-amber-400 drop-shadow" />

                  <div
                    className="h-full w-full rounded-full border-8 border-white shadow-xl overflow-hidden"
                    style={{
                      transform: `rotate(${rotacionRuleta}deg)`,
                      transition: 'transform 4.2s cubic-bezier(0.17, 0.67, 0.12, 0.99)',
                    }}
                  >
                    <svg viewBox="0 0 200 200" className="h-full w-full">
                      {PREMIOS_RULETA.map((premio, idx) => {
                        const total = PREMIOS_RULETA.length
                        const angulo = 360 / total
                        const inicio = idx * angulo - 90
                        const fin = inicio + angulo
                        const rad1 = (Math.PI / 180) * inicio
                        const rad2 = (Math.PI / 180) * fin
                        const x1 = 100 + 100 * Math.cos(rad1)
                        const y1 = 100 + 100 * Math.sin(rad1)
                        const x2 = 100 + 100 * Math.cos(rad2)
                        const y2 = 100 + 100 * Math.sin(rad2)
                        const anguloTexto = inicio + angulo / 2

                        return (
                          <g key={premio.id}>
                            <path
                              d={`M100,100 L${x1},${y1} A100,100 0 0,1 ${x2},${y2} Z`}
                              fill={premio.color}
                              stroke="#ffffff"
                              strokeWidth="1.5"
                            />
                            <text
                              x="100"
                              y="100"
                              fill="#ffffff"
                              fontSize="6.5"
                              fontWeight="bold"
                              textAnchor="end"
                              dominantBaseline="middle"
                              transform={`rotate(${anguloTexto}, 100, 100) translate(88, 0)`}
                            >
                              {premio.etiqueta}
                            </text>
                          </g>
                        )
                      })}
                    </svg>
                  </div>

                  <button
                    type="button"
                    onClick={handleGirarRuleta}
                    disabled={girando || estadisticasRuleta.girosDisponibles <= 0}
                    className="absolute inset-0 m-auto h-20 w-20 rounded-full bg-white text-sky-700 font-black text-xs uppercase tracking-wider shadow-lg border-4 border-sky-100 hover:scale-105 disabled:opacity-60 disabled:hover:scale-100 transition"
                  >
                    {girando ? '...' : 'GIRAR'}
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-2xl bg-sky-50 p-3.5 border border-sky-100">
                    <p className="text-[11px] font-bold text-slate-500 uppercase">Recargas</p>
                    <p className="text-2xl font-black text-sky-700 mt-0.5">
                      {estadisticasRuleta.totalRecargas}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-amber-50 p-3.5 border border-amber-200">
                    <p className="text-[11px] font-bold text-amber-800 uppercase">Disponibles</p>
                    <p className="text-2xl font-black text-amber-600 mt-0.5">
                      {estadisticasRuleta.girosDisponibles}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-200">
                    <p className="text-[11px] font-bold text-slate-500 uppercase">Faltan</p>
                    <p className="text-2xl font-black text-slate-800 mt-0.5">
                      {estadisticasRuleta.faltanParaGiro}
                    </p>
                  </div>
                </div>

                {premioGanado && (
                  <div className="rounded-2xl bg-gradient-to-r from-amber-50 to-sky-50 border border-amber-300 p-5">
                    <p className="text-xs font-extrabold uppercase text-amber-700">
                      Último premio obtenido
                    </p>
                    <h3 className="text-xl font-black text-slate-900 mt-1">{premioGanado.etiqueta}</h3>
                    <p className="text-xs text-slate-600 mt-1">{premioGanado.detalle}</p>
                    <a
                      href={construirUrlWhatsappPedido(botellonesSolicitados, observaciones, true)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-flex items-center justify-center rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-xs font-black uppercase tracking-wide shadow-sm transition"
                    >
                      Reclamar premio por WhatsApp
                    </a>
                  </div>
                )}

                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-1.5">
                  <p className="font-bold text-slate-800">Premios disponibles en la ruleta:</p>
                  <ul className="grid sm:grid-cols-2 gap-1.5">
                    {PREMIOS_RULETA.map((p) => (
                      <li key={p.id} className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-sky-500" />
                        <span>{p.etiqueta}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================== VISTA: PEDIDOS E HISTORIAL ==================== */}
        {vistaActiva === 'pedidos' && (
          <section className="rounded-[2rem] bg-white border border-sky-100 p-6 shadow-sm">
            <div className="flex flex-wrap gap-2 border-b border-sky-100 pb-4 mb-5">
              {[
                { id: 'entregas', label: 'Mis Pedidos' },
                { id: 'botellones', label: 'Movimientos' },
                { id: 'pagos', label: 'Pagos' },
                { id: 'promos', label: 'Promociones' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubHistorial(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold transition ${
                    subHistorial === tab.id
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'bg-sky-50 text-slate-600 hover:text-sky-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {subHistorial === 'entregas' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2.5 pr-4">Fecha</th>
                      <th className="py-2.5 pr-4">Estado</th>
                      <th className="py-2.5 pr-4">Botellones</th>
                      <th className="py-2.5 pr-4">Monto</th>
                      <th className="py-2.5">Fidelización</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {entregas.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-400 text-xs">
                          Aún no tienes entregas registradas.
                        </td>
                      </tr>
                    ) : (
                      entregas.map((e) => (
                        <tr key={e.id}>
                          <td className="py-3 pr-4 text-xs text-slate-600">
                            {formatoFecha(e.fecha_visita)}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-50 text-sky-700">
                              {e.estado_entrega || 'registrada'}
                            </span>
                          </td>
                          <td className="py-3 pr-4 font-bold text-slate-900">
                            {e.botellones_entregados ?? 0}
                          </td>
                          <td className="py-3 pr-4 text-emerald-600 font-bold">
                            ${Number(e.monto_total || 0).toFixed(2)}
                          </td>
                          <td className="py-3 text-xs">
                            {e.es_fidelizacion_gratis ? (
                              <span className="text-emerald-600 font-bold">Gratis aplicada</span>
                            ) : (
                              <span className="text-slate-400">Normal</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {subHistorial === 'botellones' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2.5 pr-4">Fecha</th>
                      <th className="py-2.5 pr-4">Estado</th>
                      <th className="py-2.5">Botellones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {entregas.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-slate-400 text-xs">
                          Sin movimientos registrados todavía.
                        </td>
                      </tr>
                    ) : (
                      entregas.map((e) => (
                        <tr key={e.id}>
                          <td className="py-3 pr-4 text-xs text-slate-600">
                            {formatoFecha(e.fecha_visita)}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-700 font-semibold">
                            {e.estado_entrega || 'registrada'}
                          </td>
                          <td className="py-3 text-sky-600 font-bold">
                            {e.botellones_entregados || 0}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {subHistorial === 'pagos' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="py-2.5 pr-4">Fecha</th>
                      <th className="py-2.5 pr-4">Monto</th>
                      <th className="py-2.5 pr-4">Método</th>
                      <th className="py-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagos.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-slate-400 text-xs">
                          No hay pagos registrados aún.
                        </td>
                      </tr>
                    ) : (
                      pagos.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pr-4 text-xs text-slate-600">
                            {formatoFecha(p.fecha_pago)}
                          </td>
                          <td className="py-3 pr-4 text-emerald-600 font-bold">
                            ${Number(p.monto_pagado || 0).toFixed(2)}
                          </td>
                          <td className="py-3 pr-4 text-xs">{p.metodo_pago || '-'}</td>
                          <td className="py-3 text-xs text-sky-700 font-semibold">
                            {p.estado_pago || '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {subHistorial === 'promos' && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4">
                  <p className="text-xs text-sky-700 font-extrabold uppercase">Fidelización activa</p>
                  <h3 className="text-base font-black text-slate-900 mt-1">
                    1 recarga gratis por cada 5
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Cada 5 recargas acumuladas ganas 1 recarga gratis.
                  </p>
                </div>
                {promociones.map((pr) => (
                  <div key={pr.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                    <h3 className="text-base font-black text-slate-900">{pr.titulo}</h3>
                    <p className="text-xs text-slate-600 mt-1">{pr.descripcion}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ==================== VISTA: MI CUENTA Y NOTIFICACIONES ==================== */}
        {vistaActiva === 'cuenta' && (
          <section className="grid md:grid-cols-2 gap-6">
            <div className="rounded-[2rem] bg-white border border-sky-100 p-6 shadow-sm space-y-3">
              <h2 className="text-lg font-black text-slate-900">Datos de mi cuenta</h2>
              <div className="text-sm space-y-2 text-slate-600">
                <p>
                  <strong className="text-slate-800">Nombre:</strong> {cliente?.nombres_completos}
                </p>
                <p>
                  <strong className="text-slate-800">Teléfono:</strong> {cliente?.numero_telefonico}
                </p>
                <p>
                  <strong className="text-slate-800">Correo:</strong> {cliente?.correo || 'No registrado'}
                </p>
                <p>
                  <strong className="text-slate-800">Dirección:</strong> {cliente?.direccion}
                </p>
                {cliente?.referencia && (
                  <p>
                    <strong className="text-slate-800">Referencia:</strong> {cliente.referencia}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-[2rem] bg-white border border-sky-100 p-6 shadow-sm">
              <h2 className="text-lg font-black text-slate-900 mb-3">Notificaciones</h2>
              {notificaciones.length === 0 ? (
                <p className="text-xs text-slate-400">No tienes notificaciones registradas.</p>
              ) : (
                <ul className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {notificaciones.map((n) => (
                    <li
                      key={n.id}
                      className="bg-sky-50/70 border border-sky-100 rounded-2xl p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sky-700">{n.tipo_mensaje || 'Aviso'}</span>
                        <span className="text-slate-500">{n.estado_envio || ''}</span>
                      </div>
                      {n.fecha_programada && (
                        <p className="text-slate-400 mt-1">
                          Programada: {String(n.fecha_programada).slice(0, 16)}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Barra de navegación inferior flotante profesional */}
      <nav
        aria-label="Navegación principal del portal"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md rounded-full bg-white/95 backdrop-blur-xl border border-sky-200/80 shadow-[0_14px_36px_rgba(2,132,199,0.16)] p-1.5 flex items-center justify-between gap-1"
      >
        {[
          {
            id: 'inicio',
            label: 'Inicio',
            renderIcon: (activo) => (
              <svg
                viewBox="0 0 24 24"
                fill={activo ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5 9.5V19a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
              </svg>
            ),
          },
          {
            id: 'pedidos',
            label: 'Historial',
            renderIcon: (activo) => (
              <svg
                viewBox="0 0 24 24"
                fill={activo ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                <path d="m3.3 7 8.7 5 8.7-5" />
                <path d="M12 22V12" />
              </svg>
            ),
          },
          {
            id: 'ruleta',
            label: 'Ruleta',
            badge: estadisticasRuleta.girosDisponibles > 0 ? estadisticasRuleta.girosDisponibles : null,
            renderIcon: () => (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="2.5" />
                <path d="M12 3v6.5" />
                <path d="m19.8 16.5-5.6-3.2" />
                <path d="m4.2 16.5 5.6-3.2" />
              </svg>
            ),
          },
          {
            id: 'cuenta',
            label: 'Cuenta',
            renderIcon: (activo) => (
              <svg
                viewBox="0 0 24 24"
                fill={activo ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M20 21a8 8 0 0 0-16 0" />
              </svg>
            ),
          },
        ].map((item) => {
          const activo = vistaActiva === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setVistaActiva(item.id)}
              className={`relative flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full text-xs font-bold tracking-tight transition-all duration-200 ${
                activo
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-sky-50 hover:text-sky-700'
              }`}
            >
              {item.renderIcon(activo)}
              <span>{item.label}</span>
              {item.badge && (
                <span className="h-4 min-w-4 px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center shadow-2xs">
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>
    </div>
  )
}