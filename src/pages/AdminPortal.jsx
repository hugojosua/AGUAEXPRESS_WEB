import { useEffect, useState, useCallback, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { createClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

const LOGO_EMPRESA = '/images/logo.png'

// Cliente aislado para poder crear cuentas Auth de clientes manualmente sin cerrar la sesión del admin
function crearClienteAuthTemporal() {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) return null
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'alta-clientes-temporal', // evita chocar con la sesión del admin
    },
  })
}

// --- Utilidades de fecha ---
// La base guarda las fechas en UTC sin zona horaria: hay que indicarlo al leerlas
function aFecha(valor) {
  if (!valor) return null
  let texto = String(valor).replace(' ', 'T')
  if (texto.includes('T') && !/(Z|[+-]\d{2}(:?\d{2})?)$/i.test(texto)) texto += 'Z'
  const f = new Date(texto)
  return Number.isNaN(f.getTime()) ? null : f
}

function estaEnPeriodo(valor, periodo, ref = new Date()) {
  const f = aFecha(valor)
  if (!f) return false
  if (periodo === 'anio') return f.getFullYear() === ref.getFullYear()
  if (periodo === 'mes') {
    return f.getFullYear() === ref.getFullYear() && f.getMonth() === ref.getMonth()
  }
  if (periodo === 'semana') {
    const inicio = new Date(ref)
    inicio.setDate(inicio.getDate() - ((inicio.getDay() + 6) % 7)) // lunes
    inicio.setHours(0, 0, 0, 0)
    const fin = new Date(inicio)
    fin.setDate(inicio.getDate() + 7)
    return f >= inicio && f < fin
  }
  return f.toDateString() === ref.toDateString()
}

function formatoFechaHora(valor) {
  const f = aFecha(valor)
  return f ? f.toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' }) : '-'
}

const META_GRATIS = 5 // recargas pagadas para ganar 1 gratis

const PERIODOS = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'semana', label: 'Semana' },
  { id: 'mes', label: 'Mes' },
  { id: 'anio', label: 'Año' },
  { id: 'por_cobrar', label: 'Por cobrar' },
]

const CAMPO =
  'w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-sky-500'
const TARJETA = 'bg-slate-900 border border-slate-800 rounded-2xl p-4 lg:p-5'

// --- Iconos SVG compactos para la barra inferior ---
function IconoEntregas({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" />
    </svg>
  )
}

function IconoCobrar({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
    </svg>
  )
}

function IconoClientes({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  )
}

function IconoReportes({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
    </svg>
  )
}

export default function AdminPortal() {
  const navigate = useNavigate()
  const [cargando, setCargando] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [okMsg, setOkMsg] = useState('')
  const [perfil, setPerfil] = useState(null)

  const [pestana, setPestana] = useState('entregas') // 'entregas' | 'cobrar' | 'clientes' | 'reportes'

  const [clientes, setClientes] = useState([])
  const [usuarios, setUsuarios] = useState([])
  const [entregas, setEntregas] = useState([])
  const [pagos, setPagos] = useState([])
  const [notificaciones, setNotificaciones] = useState([])

  // 1. Entregas: buscador de cliente + alta + modal de pago
  const [soloEntregasHoy, setSoloEntregasHoy] = useState(true)
  const [busquedaClienteEntrega, setBusquedaClienteEntrega] = useState('')
  const [miUsuarioId, setMiUsuarioId] = useState(null)
  const [montoTotalEntrega, setMontoTotalEntrega] = useState('')
  const [metodoPagoInicialEntrega, setMetodoPagoInicialEntrega] = useState('efectivo')
  const [estadoPagoInicialEntrega, setEstadoPagoInicialEntrega] = useState('pago_pendiente')
  const [obsNuevaEntrega, setObsNuevaEntrega] = useState('')
  const [aplicarSextaGratis, setAplicarSextaGratis] = useState(false)
  const [aplicarPremioRuleta, setAplicarPremioRuleta] = useState(false)

  const [entregaSeleccionada, setEntregaSeleccionada] = useState(null)
  const [estadoPagoModal, setEstadoPagoModal] = useState('pagado')
  const [montoPagoModal, setMontoPagoModal] = useState('')
  const [metodoPagoModal, setMetodoPagoModal] = useState('efectivo')
  const [observacionPagoModal, setObservacionPagoModal] = useState('')
  const [guardandoPagoEntrega, setGuardandoPagoEntrega] = useState(false)

  // 2. Cuentas por cobrar
  const [clienteIdAbono, setClienteIdAbono] = useState('')
  const [montoAbono, setMontoAbono] = useState('')
  const [metodoAbono, setMetodoAbono] = useState('efectivo')
  const [obsAbono, setObsAbono] = useState('')
  const [abonoAbierto, setAbonoAbierto] = useState(false)
  const [guardandoAbono, setGuardandoAbono] = useState(false)

  // 3. Gestión de clientes (solo admin)
  const [mostrarFormCliente, setMostrarFormCliente] = useState(false)
  const [busquedaCliente, setBusquedaCliente] = useState('')
  const [filtroCliente, setFiltroCliente] = useState('todos')
  const [editandoClienteId, setEditandoClienteId] = useState(null)

  const [nombreCliente, setNombreCliente] = useState('')
  const [telefonoCliente, setTelefonoCliente] = useState('')
  const [correoCliente, setCorreoCliente] = useState('')
  const [claveCliente, setClaveCliente] = useState('')
  const [direccionCliente, setDireccionCliente] = useState('')
  const [referenciaCliente, setReferenciaCliente] = useState('')
  const [estadoCliente, setEstadoCliente] = useState('Activo')
  const [intervaloConsumo, setIntervaloConsumo] = useState(7)
  const [saldoEnvasesForm, setSaldoEnvasesForm] = useState(0)
  const [deudaClienteForm, setDeudaClienteForm] = useState(0)
  const [guardandoCliente, setGuardandoCliente] = useState(false)

  // 4. Reportes
  const [filtroClienteReporte, setFiltroClienteReporte] = useState('')
  const [filtroTransaccionReporte, setFiltroTransaccionReporte] = useState('todos') // 'todos' | 'efectivo' | 'transferencia' | 'sexta_gratis' | 'ruleta'
  const [periodoReporte, setPeriodoReporte] = useState('hoy')
  const [porEntregar, setPorEntregar] = useState(null) // entrega pendiente que se está cobrando
  const [recargasModal, setRecargasModal] = useState(1)

  const cargarTodo = useCallback(async () => {
    setCargando(true)

    try {
      const { data: sessionData, error: sessionErr } = await supabase.auth.getSession()
      if (sessionErr) {
        setErrorMsg(`Error de sesión Supabase: ${sessionErr.message}`)
        return
      }
      if (!sessionData?.session) {
        setErrorMsg('No hay sesión activa en Supabase Auth. Vuelve a iniciar sesión.')
        return
      }

      const { data: pData, error: pErr } = await supabase.rpc('mi_perfil_acceso')
      if (pErr) console.warn('mi_perfil_acceso:', pErr.message)
      setPerfil(pData || null)

      const [resCli, resUsr, resEnt, resPag, resNot] = await Promise.all([
        supabase.from('clientes').select('*').order('id', { ascending: false }),
        supabase.from('usuarios').select('id, nombre, rol, estado, correo, auth_user_id').order('nombre', { ascending: true }),
        supabase.from('entregas').select('*').order('id', { ascending: false }),
        supabase.from('pagos').select('*').order('id', { ascending: false }),
        supabase.from('notificaciones').select('*').order('id', { ascending: false }),
      ])

      const errores = [
        resCli.error && `clientes: ${resCli.error.message}`,
        resUsr.error && `usuarios: ${resUsr.error.message}`,
        resEnt.error && `entregas: ${resEnt.error.message}`,
        resPag.error && `pagos: ${resPag.error.message}`,
        resNot.error && `notificaciones: ${resNot.error.message}`,
      ].filter(Boolean)

      if (errores.length > 0) {
        setErrorMsg(`Supabase bloqueó o falló en: ${errores.join(' | ')}`)
      }

      const listaClientes = (resCli.data || []).sort((a, b) =>
        String(a.nombres_completos || '').localeCompare(String(b.nombres_completos || ''))
      )
      setClientes(listaClientes)
      setUsuarios(resUsr.data || [])
      const cuenta = sessionData.session.user
      const yo =
        (resUsr.data || []).find((u) => u.auth_user_id === cuenta.id) ||
        (resUsr.data || []).find(
          (u) => String(u.correo || '').toLowerCase() === String(cuenta.email || '').toLowerCase()
        )
      setMiUsuarioId(yo?.id ?? null)
      setEntregas(resEnt.data || [])
      setPagos(resPag.data || [])
      setNotificaciones(resNot.data || [])

      if (listaClientes.length) {
        const primeroConDeuda = listaClientes.find((c) => Number(c.deuda_total || 0) > 0)
        setClienteIdAbono((prev) => {
          if (prev && listaClientes.some((c) => String(c.id) === String(prev))) return prev
          return primeroConDeuda ? String(primeroConDeuda.id) : String(listaClientes[0].id)
        })
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error al cargar datos del panel.')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargarTodo()
  }, [cargarTodo])

  // Rol actual
  const esRepartidor = useMemo(
    () => String(perfil?.rol || '').trim().toLowerCase() === 'repartidor',
    [perfil]
  )
  const esAdmin = !esRepartidor

  // Si un repartidor estaba en clientes por algún motivo, redirigir a entregas
  useEffect(() => {
    if (esRepartidor && pestana === 'clientes') {
      setPestana('entregas')
    }
  }, [esRepartidor, pestana])

  function limpiarAvisos() {
    setErrorMsg('')
    setOkMsg('')
  }

  const clientesMap = useMemo(
    () => Object.fromEntries(clientes.map((c) => [c.id, c])),
    [clientes]
  )

  const usuariosMap = useMemo(
    () => Object.fromEntries(usuarios.map((u) => [u.id, u])),
    [usuarios]
  )

  // --- Fidelización (6ta gratis) y premios de ruleta por cliente ---
  const promoPorCliente = useMemo(() => {
    const mapa = {}
    for (const c of clientes) {
      mapa[c.id] = {
        entregasPagadasCiclo: 0,
        leTocaSextaGratis: false,
        proximoSextaGratis: false,
        faltanParaSexta: META_GRATIS,
        gratisUsadas: 0,
        premiosRuletaPendientes: [],
      }
    }

    // Contar botellones/entregas entregadas para 6ta gratis
    for (const e of entregas) {
      if (String(e.estado_entrega || '').toLowerCase() !== 'entregada') continue
      if (!mapa[e.cliente_id]) continue
      const obs = String(e.observaciones || '').toLowerCase()
      let recargas = Number(e.botellones_entregados || 1)
      if (e.es_fidelizacion_gratis || obs.includes('[6ta_gratis]')) {
        mapa[e.cliente_id].gratisUsadas += 1
        recargas = Math.max(0, recargas - 1) // la gratis no suma
      }
      mapa[e.cliente_id].entregasPagadasCiclo += recargas
    }

    for (const c of clientes) {
      const info = mapa[c.id]
      // Cada `META_GRATIS` botellones comprados gana 1 gratis, hasta que la use
      const ganadas = Math.floor(info.entregasPagadasCiclo / META_GRATIS)
      info.leTocaSextaGratis = ganadas > info.gratisUsadas
      info.faltanParaSexta = info.leTocaSextaGratis
        ? 0
        : META_GRATIS - (info.entregasPagadasCiclo % META_GRATIS)
      info.proximoSextaGratis = info.faltanParaSexta <= 1
    }

    // Detectar premios de ruleta en notificaciones pendientes
    for (const n of notificaciones) {
      if (!mapa[n.cliente_id]) continue
      const tipo = String(n.tipo_mensaje || '').toLowerCase()
      const estado = String(n.estado_envio || '').toLowerCase()
      if (tipo.includes('ruleta') && estado !== 'reclamado' && estado !== 'canjeado') {
        mapa[n.cliente_id].premiosRuletaPendientes.push(n)
      }
    }

    return mapa
  }, [clientes, entregas, notificaciones])

  const pagosPorEntregaId = useMemo(() => {
    const mapa = {}
    for (const p of pagos) {
      if (!p.entrega_id) continue
      const estado = String(p.estado_pago || '').toLowerCase()
      if (estado === 'anulado' || estado === 'rechazado' || estado === 'pendiente') continue
      mapa[p.entrega_id] = (mapa[p.entrega_id] || 0) + Number(p.monto_pagado || 0)
    }
    return mapa
  }, [pagos])

  function obtenerEstadoPagoEntrega(entrega) {
    const obs = String(entrega.observaciones || '').toLowerCase()
    const monto = Number(entrega.monto_total || 0)
    const abonadoEnPagos = Number(pagosPorEntregaId[entrega.id] || 0)

    if (obs.includes('[pago_pendiente]')) return 'pago_pendiente'
    if (obs.includes('[pagado]') || abonadoEnPagos >= monto) return 'pagado'
    if (monto === 0) return 'pagado'
    return 'pago_pendiente'
  }

  // Buscador para agregar clientes a la lista de entregas
  const clientesFiltradosEntrega = useMemo(() => {
    const q = busquedaClienteEntrega.trim().toLowerCase()
    if (!q) return []
    return clientes
      .filter((c) =>
        [c.nombres_completos, c.numero_telefonico, c.direccion].some((v) =>
          String(v || '').toLowerCase().includes(q)
        )
      )
      .slice(0, 6)
  }, [clientes, busquedaClienteEntrega])

  // Pendientes de entrega: se quedan en la lista hasta entregarlas, aunque sean de otro día
  const pendientesEntrega = useMemo(
    () =>
      entregas
        .filter(
          (e) =>
            !['entregada', 'cancelada', 'rechazada'].includes(
              String(e.estado_entrega || '').toLowerCase()
            )
        )
        .sort((a, b) => a.id - b.id),
    [entregas]
  )

  const entregasFiltradasDia = useMemo(
    () =>
      entregas.filter(
        (e) =>
          String(e.estado_entrega || '').toLowerCase() === 'entregada' &&
          (!soloEntregasHoy || estaEnPeriodo(e.fecha_visita, 'hoy'))
      ),
    [entregas, soloEntregasHoy]
  )

  function abrirModalPagoEntrega(entrega) {
    limpiarAvisos()
    const estadoActual = obtenerEstadoPagoEntrega(entrega)
    const monto = Number(entrega.monto_total || 0)
    const yaPagado = Number(pagosPorEntregaId[entrega.id] || 0)
    const saldoRestante = Math.max(0, Number((monto - yaPagado).toFixed(2)))

    setEntregaSeleccionada(entrega)
    setEstadoPagoModal(estadoActual)
    setRecargasModal(Number(entrega.botellones_entregados) || 1)
    setMontoPagoModal(estadoActual === 'pagado' ? String(monto || '') : String(saldoRestante || monto || ''))
    setMetodoPagoModal('efectivo')
    setObservacionPagoModal(entrega.observaciones || '')
  }

  async function agregarALista(cli) {
    limpiarAvisos()
    if (pendientesEntrega.some((e) => e.cliente_id === cli.id)) {
      setErrorMsg(`${cli.nombres_completos} ya está en la lista.`)
      return
    }
    const { error } = await supabase.from('entregas').insert([
      {
        cliente_id: cli.id,
        usuario_id: miUsuarioId,
        fecha_visita: new Date().toISOString(),
        botellones_entregados: 0,
        envases_devueltos: 0,
        monto_total: 0,
        estado_entrega: 'pendiente',
        origen_solicitud: esRepartidor ? 'repartidor' : 'admin',
      },
    ])
    if (error) {
      setErrorMsg(error.message)
      return
    }
    setBusquedaClienteEntrega('')
    setOkMsg(`${cli.nombres_completos} agregado a la lista de entregas.`)
    await cargarTodo()
  }

  function abrirCobro(entrega) {
    limpiarAvisos()
    setPorEntregar(entrega)
    setMontoTotalEntrega(Number(entrega.monto_total) > 0 ? String(entrega.monto_total) : '')
    setRecargasModal(Number(entrega.botellones_entregados) || 1)
    setEstadoPagoInicialEntrega('pagado')
    setMetodoPagoInicialEntrega('efectivo')
    setAplicarSextaGratis(false)
    setAplicarPremioRuleta(false)
    setObsNuevaEntrega('')
  }

  async function quitarDeLista(entrega) {
    limpiarAvisos()
    if (!window.confirm('¿Quitar esta entrega de la lista?')) return
    const { data, error } = await supabase
      .from('entregas')
      .update({ estado_entrega: 'cancelada' })
      .eq('id', entrega.id)
      .select()
    if (error || !data?.length) {
      setErrorMsg(error?.message || 'No tienes permiso para quitar esta entrega.')
      return
    }
    setPorEntregar(null)
    await cargarTodo()
  }

  async function handleRegistrarEntregaDia(e) {
    e.preventDefault()
    if (!porEntregar) return
    limpiarAvisos()

    const cli = clientesMap[porEntregar.cliente_id]
    const monto = Math.max(0, Number(montoTotalEntrega) || 0)
    const recargas = Number(recargasModal)
    const pagado = estadoPagoInicialEntrega === 'pagado'

    if (!Number.isInteger(recargas) || recargas < 1) {
      setErrorMsg('Indica por cuántas recargas vale esta entrega.')
      return
    }
    if (monto <= 0 && !aplicarSextaGratis && !aplicarPremioRuleta) {
      setErrorMsg('Escribe el valor de la entrega.')
      return
    }

    const obsFinal = [
      pagado ? '[PAGADO]' : '[PAGO_PENDIENTE]',
      aplicarSextaGratis ? '[6TA_GRATIS]' : '',
      aplicarPremioRuleta ? '[RULETA]' : '',
      String(porEntregar.observaciones || '').replace(/\[(PAGADO|PAGO_PENDIENTE)\]/gi, '').trim(),
      obsNuevaEntrega.trim(),
    ]
      .filter(Boolean)
      .join(' ')

    setGuardandoPagoEntrega(true)
    try {
      // El filtro neq evita cobrar dos veces la misma entrega desde dos teléfonos
      const { data, error } = await supabase
        .from('entregas')
        .update({
          usuario_id: miUsuarioId,
          fecha_visita: new Date().toISOString(),
          botellones_entregados: recargas,
          monto_total: monto,
          estado_entrega: 'entregada',
          observaciones: obsFinal,
          es_fidelizacion_gratis: aplicarSextaGratis,
        })
        .eq('id', porEntregar.id)
        .neq('estado_entrega', 'entregada')
        .select()
      if (error) throw new Error(error.message)
      if (!data?.length) throw new Error('No se guardó: ya fue entregada o no tienes permiso.')
      setPorEntregar(null)

      if (pagado && monto > 0) {
        const { error: errPago } = await supabase.from('pagos').insert([
          {
            cliente_id: porEntregar.cliente_id,
            entrega_id: porEntregar.id,
            monto_pagado: monto,
            metodo_pago: metodoPagoInicialEntrega,
            fecha_pago: new Date().toISOString(),
            estado_pago: 'Pagado',
          },
        ])
        if (errPago) throw new Error(`Entrega guardada, pero falló el pago: ${errPago.message}`)
      } else if (!pagado && cli && monto > 0) {
        const { data: filas, error: errDeuda } = await supabase
          .from('clientes')
          .update({ deuda_total: Number((Number(cli.deuda_total || 0) + monto).toFixed(2)) })
          .eq('id', cli.id)
          .select()
        if (errDeuda || !filas?.length) {
          throw new Error('Entrega guardada, pero no se pudo sumar la deuda del cliente.')
        }
      }

      if (aplicarPremioRuleta) {
        const premio = promoPorCliente[porEntregar.cliente_id]?.premiosRuletaPendientes[0]
        if (premio) {
          await supabase.from('notificaciones').update({ estado_envio: 'Reclamado' }).eq('id', premio.id)
        }
      }

      setOkMsg('Entrega registrada.')
      await cargarTodo()
    } catch (err) {
      await cargarTodo()
      setErrorMsg(err.message || 'No se pudo registrar la entrega.')
    } finally {
      setGuardandoPagoEntrega(false)
    }
  }

  async function handleGuardarPagoModal(e) {
    e.preventDefault()
    if (!entregaSeleccionada) return
    limpiarAvisos()
    setGuardandoPagoEntrega(true)

    try {
      const entrega = entregaSeleccionada
      const cli = clientesMap[entrega.cliente_id]
      const montoEntrega = Number(entrega.monto_total || 0)
      const yaPagado = Number(pagosPorEntregaId[entrega.id] || 0)
      const montoCobradoAhora = Math.max(0, Number(montoPagoModal) || 0)

      const obsLimpia = String(observacionPagoModal || entrega.observaciones || '')
        .replace(/\[PAGADO\]/gi, '')
        .replace(/\[PAGO_PENDIENTE\]/gi, '')
        .trim()

      const { error: errRec } = await supabase
        .from('entregas')
        .update({ botellones_entregados: Number(recargasModal) || 1 })
        .eq('id', entrega.id)
      if (errRec) throw new Error(errRec.message)

      if (estadoPagoModal === 'pagado') {
        const nuevaObs = `[PAGADO] ${obsLimpia}`.trim()
        const { error: errEnt } = await supabase
          .from('entregas')
          .update({
            estado_entrega: 'entregada',
            observaciones: nuevaObs || '[PAGADO]',
          })
          .eq('id', entrega.id)

        if (errEnt) throw new Error(errEnt.message)

        const montoRegistrar =
          montoCobradoAhora > 0 ? montoCobradoAhora : Math.max(0, montoEntrega - yaPagado)
        if (montoRegistrar > 0) {
          const { error: errPago } = await supabase.from('pagos').insert([
            {
              cliente_id: entrega.cliente_id,
              entrega_id: entrega.id,
              monto_pagado: montoRegistrar,
              metodo_pago: metodoPagoModal,
              fecha_pago: new Date().toISOString(),
              estado_pago: 'Pagado',
            },
          ])
          if (errPago) throw new Error(errPago.message)
        }

        if (cli && Number(cli.deuda_total || 0) > 0 && montoRegistrar > 0) {
          const deudaActualizada = Math.max(
            0,
            Number((Number(cli.deuda_total || 0) - montoRegistrar).toFixed(2))
          )
          await supabase.from('clientes').update({ deuda_total: deudaActualizada }).eq('id', cli.id)
        }

        setOkMsg(`Entrega #${entrega.id} marcada como PAGADA (${metodoPagoModal}).`)
      } else {
        const nuevaObs = `[PAGO_PENDIENTE] ${obsLimpia}`.trim()
        const { error: errEnt } = await supabase
          .from('entregas')
          .update({
            estado_entrega: 'entregada',
            observaciones: nuevaObs || '[PAGO_PENDIENTE]',
          })
          .eq('id', entrega.id)

        if (errEnt) throw new Error(errEnt.message)

        const pendienteEntrega = Math.max(0, montoEntrega - yaPagado)
        if (cli && pendienteEntrega > 0 && obtenerEstadoPagoEntrega(entrega) !== 'pago_pendiente') {
          const nuevaDeuda = Number((Number(cli.deuda_total || 0) + pendienteEntrega).toFixed(2))
          await supabase.from('clientes').update({ deuda_total: nuevaDeuda }).eq('id', cli.id)
        }

        setOkMsg(`Entrega #${entrega.id} marcada como PAGO PENDIENTE.`)
      }

      setEntregaSeleccionada(null)
      await cargarTodo()
    } catch (err) {
      setErrorMsg(err.message || 'Error al actualizar el estado de pago.')
    } finally {
      setGuardandoPagoEntrega(false)
    }
  }

  // --- 2. Cuentas por cobrar ---
  const clientesDeudores = useMemo(
    () =>
      clientes.filter((c) => Number(c.deuda_total || 0) > 0),
    [clientes]
  )

  const totalCuentasPorCobrar = useMemo(
    () => clientes.reduce((acc, c) => acc + Number(c.deuda_total || 0), 0),
    [clientes]
  )

  function seleccionarClienteParaAbono(cli) {
    setClienteIdAbono(String(cli.id))
    setMontoAbono(Number(cli.deuda_total || 0) > 0 ? String(Number(cli.deuda_total || 0).toFixed(2)) : '')
    setObsAbono('')
    setAbonoAbierto(true)
  }

  async function handleRegistrarAbonoDeuda(e) {
    e.preventDefault()
    limpiarAvisos()

    const cli = clientesMap[Number(clienteIdAbono)]
    if (!cli) {
      setErrorMsg('Selecciona un cliente válido.')
      return
    }

    const deudaActual = Number(cli.deuda_total || 0)
    const abono = Number(montoAbono) || 0
    if (abono <= 0) {
      setErrorMsg('Escribe un monto mayor a cero.')
      return
    }
    if (abono > deudaActual + 0.001) {
      setErrorMsg(
        `El monto ($${abono.toFixed(2)}) supera la deuda actual ($${deudaActual.toFixed(2)}).`
      )
      return
    }

    setGuardandoAbono(true)
    try {
      if (abono > 0) {
        const { error: errPago } = await supabase.from('pagos').insert([
          {
            cliente_id: cli.id,
            entrega_id: null,
            monto_pagado: abono,
            metodo_pago: metodoAbono,
            fecha_pago: new Date().toISOString(),
            estado_pago: 'Pagado',
          },
        ])
        if (errPago) throw new Error(errPago.message)
      }

      const nuevaDeuda = Math.max(0, Number((deudaActual - abono).toFixed(2)))
      const updateCli = {
        deuda_total: nuevaDeuda,
      }
      if (obsAbono.trim()) {
        updateCli.referencia = obsAbono.trim()
      }

      const { error: errCli } = await supabase.from('clientes').update(updateCli).eq('id', cli.id)
      if (errCli) throw new Error(errCli.message)

      setOkMsg(
        `Cobro registrado a ${cli.nombres_completos}. Saldo pendiente: $${nuevaDeuda.toFixed(2)}.`
      )
      setAbonoAbierto(false)
      setMontoAbono('')
      setObsAbono('')
      await cargarTodo()
    } catch (err) {
      setErrorMsg(err.message || 'Error al actualizar la cuenta por cobrar.')
    } finally {
      setGuardandoAbono(false)
    }
  }

  // --- 3. Clientes CRUD ---
  const clientesProximosSexta = useMemo(
    () =>
      clientes.filter((c) => {
        const p = promoPorCliente[c.id]
        return p && (p.leTocaSextaGratis || p.proximoSextaGratis)
      }),
    [clientes, promoPorCliente]
  )

  const clientesConPremioRuleta = useMemo(
    () =>
      clientes.filter((c) => {
        const p = promoPorCliente[c.id]
        return p && p.premiosRuletaPendientes.length > 0
      }),
    [clientes, promoPorCliente]
  )

  const clientesFiltrados = useMemo(() => {
    const q = busquedaCliente.trim().toLowerCase()
    return clientes.filter((c) => {
      const deuda = Number(c.deuda_total || 0)
      const estado = String(c.estado || 'activo').toLowerCase()

      if (filtroCliente === 'con_deuda' && deuda <= 0) return false
      if (filtroCliente === 'al_dia' && deuda > 0) return false
      if (filtroCliente === 'activo' && estado !== 'activo') return false
      if (filtroCliente === 'inactivo' && estado === 'activo') return false

      if (!q) return true
      return (
        String(c.nombres_completos || '').toLowerCase().includes(q) ||
        String(c.numero_telefonico || '').toLowerCase().includes(q) ||
        String(c.direccion || '').toLowerCase().includes(q) ||
        String(c.correo || '').toLowerCase().includes(q)
      )
    })
  }, [clientes, busquedaCliente, filtroCliente])

  function resetearFormularioCliente() {
    setMostrarFormCliente(false)
    setEditandoClienteId(null)
    setNombreCliente('')
    setTelefonoCliente('')
    setCorreoCliente('')
    setClaveCliente('')
    setDireccionCliente('')
    setReferenciaCliente('')
    setEstadoCliente('Activo')
    setIntervaloConsumo(7)
    setSaldoEnvasesForm(0)
    setDeudaClienteForm(0)
  }

  function empezarEditarCliente(cli) {
    limpiarAvisos()
    setEditandoClienteId(cli.id)
    setMostrarFormCliente(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setNombreCliente(cli.nombres_completos || '')
    setTelefonoCliente(cli.numero_telefonico || '')
    setCorreoCliente(cli.correo || '')
    setClaveCliente('')
    setDireccionCliente(cli.direccion || '')
    setReferenciaCliente(cli.referencia || '')
    setEstadoCliente(String(cli.estado || '').toLowerCase() === 'inactivo' ? 'Inactivo' : 'Activo')
    setIntervaloConsumo(cli.intervalo_consumo_dias ?? 7)
    setSaldoEnvasesForm(cli.saldo_envases ?? 0)
    setDeudaClienteForm(cli.deuda_total ?? 0)
  }

  async function handleGuardarClienteCrud(e) {
    e.preventDefault()
    limpiarAvisos()
    setGuardandoCliente(true)
    let avisoAcceso = ''

    try {
      const payload = {
        nombres_completos: nombreCliente.trim(),
        numero_telefonico: telefonoCliente.trim(),
        correo: correoCliente.trim() || null,
        direccion: direccionCliente.trim(),
        referencia: referenciaCliente.trim() || null,
        estado: estadoCliente,
        intervalo_consumo_dias: Number(intervaloConsumo) || 7,
        saldo_envases: Math.max(0, Number(saldoEnvasesForm) || 0),
        deuda_total: Math.max(0, Number(deudaClienteForm) || 0),
      }

      if (editandoClienteId) {
        const { error } = await supabase.from('clientes').update(payload).eq('id', editandoClienteId)
        if (error) throw new Error(error.message)
        setOkMsg('Cliente actualizado correctamente.')
      } else {
        let authUserId = null
        const correo = correoCliente.trim()
        const clave = claveCliente.trim()

        // La cuenta de acceso es opcional: si falla, el cliente se guarda igual
        if (clave) {
          if (!correo) throw new Error('Para asignar una clave debes escribir el correo.')
          if (clave.length < 6) {
            throw new Error('La clave de acceso debe tener al menos 6 caracteres.')
          }
          const tempClient = crearClienteAuthTemporal()
          if (!tempClient) {
            avisoAcceso = 'faltan las variables de Supabase.'
          } else {
            const { data: signUpData, error: signUpErr } = await tempClient.auth.signUp({
              email: correo,
              password: clave,
              options: {
                data: { nombre: nombreCliente.trim(), rol: 'cliente' },
              },
            })
            if (signUpErr) {
              avisoAcceso = signUpErr.message
            } else if (signUpData?.user?.identities?.length === 0) {
              // Supabase responde así, sin error, cuando el correo ya está registrado
              avisoAcceso = 'ese correo ya está registrado.'
            } else {
              authUserId = signUpData?.user?.id || null
            }
          }
        }

        const { error } = await supabase
          .from('clientes')
          .insert([{ ...payload, ...(authUserId ? { auth_user_id: authUserId } : {}) }])
        if (error) throw new Error(error.message)
        setOkMsg(
          authUserId
            ? 'Cliente creado con su cuenta y clave de acceso.'
            : 'Cliente creado correctamente.'
        )
      }

      resetearFormularioCliente()
      await cargarTodo()
      // Va después de cargarTodo porque esa función borra los errores
      if (avisoAcceso) {
        setErrorMsg(`El cliente se guardó SIN acceso a la app: ${avisoAcceso}`)
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error al guardar cliente.')
    } finally {
      setGuardandoCliente(false)
    }
  }

  async function handleEliminarCliente(cli) {
    limpiarAvisos()
    const confirmar = window.confirm(`¿Seguro que deseas eliminar a "${cli.nombres_completos}"?`)
    if (!confirmar) return

    const { error } = await supabase.from('clientes').delete().eq('id', cli.id)
    if (error) {
      setErrorMsg(error.message)
      return
    }

    if (editandoClienteId === cli.id) resetearFormularioCliente()
    setOkMsg(`Cliente "${cli.nombres_completos}" eliminado.`)
    await cargarTodo()
  }

  // --- 4. Reportes ---
  const movimientosGanados = useMemo(() => {
    const eventos = []
    const entregasConPagoRegistrado = new Set()

    for (const p of pagos) {
      const estado = String(p.estado_pago || 'pagado').toLowerCase()
      if (estado === 'pendiente' || estado === 'anulado' || estado === 'rechazado') continue
      const monto = Number(p.monto_pagado || 0)
      if (monto <= 0) continue

      const entRelacionada = p.entrega_id ? entregas.find((e) => e.id === p.entrega_id) : null
      if (p.entrega_id) entregasConPagoRegistrado.add(p.entrega_id)

      const obsEnt = String(entRelacionada?.observaciones || '').toLowerCase()
      const esSexta = Boolean(entRelacionada?.es_fidelizacion_gratis) || obsEnt.includes('[6ta_gratis]')
      const esRuleta = obsEnt.includes('[ruleta]')

      eventos.push({
        id: `pago-${p.id}`,
        fecha: p.fecha_pago,
        clienteId: p.cliente_id,
        monto,
        metodo: String(p.metodo_pago || 'efectivo').toLowerCase(),
        esSexta,
        esRuleta,
        concepto: p.entrega_id
          ? `Entrega #${p.entrega_id} (${p.metodo_pago || 'efectivo'})`
          : `Abono deuda (${p.metodo_pago || 'efectivo'})`,
      })
    }

    for (const e of entregas) {
      if (String(e.estado_entrega || '').toLowerCase() !== 'entregada') continue
      if (entregasConPagoRegistrado.has(e.id)) continue
      const obsEnt = String(e.observaciones || '').toLowerCase()
      const esSexta = Boolean(e.es_fidelizacion_gratis) || obsEnt.includes('[6ta_gratis]')
      const esRuleta = obsEnt.includes('[ruleta]')
      const monto = Number(e.monto_total || 0)

      if (obtenerEstadoPagoEntrega(e) === 'pagado' && (monto > 0 || esSexta || esRuleta)) {
        eventos.push({
          id: `ent-${e.id}`,
          fecha: e.fecha_visita,
          clienteId: e.cliente_id,
          monto,
          metodo: 'efectivo',
          esSexta,
          esRuleta,
          concepto: esSexta
            ? `Botellón gratis #${e.id}`
            : esRuleta
            ? `Premio ruleta #${e.id}`
            : `Entrega pagada #${e.id}`,
        })
      }
    }

    return eventos
  }, [pagos, entregas, pagosPorEntregaId])

  const reporte = useMemo(() => {
    const periodo = esRepartidor ? 'hoy' : periodoReporte === 'por_cobrar' ? 'hoy' : periodoReporte
    const coincideCliente = (id) =>
      !filtroClienteReporte || String(id) === String(filtroClienteReporte)

    // Solo dinero realmente cobrado
    const cobros = movimientosGanados
      .filter((m) => estaEnPeriodo(m.fecha, periodo) && coincideCliente(m.clienteId))
      .filter((m) => {
        if (filtroTransaccionReporte === 'efectivo') return m.metodo === 'efectivo'
        if (filtroTransaccionReporte === 'transferencia') return m.metodo === 'transferencia'
        if (filtroTransaccionReporte === 'sexta_gratis') return m.esSexta
        if (filtroTransaccionReporte === 'ruleta') return m.esRuleta
        return true
      })
      .sort((a, b) => aFecha(b.fecha) - aFecha(a.fecha))

    const entregasPeriodo = entregas.filter(
      (e) =>
        String(e.estado_entrega || '').toLowerCase() === 'entregada' &&
        estaEnPeriodo(e.fecha_visita, periodo) &&
        coincideCliente(e.cliente_id)
    )

    const sumar = (lista) => lista.reduce((acc, m) => acc + m.monto, 0)

    return {
      cobros,
      entregas: entregasPeriodo,
      botellones: entregasPeriodo.reduce((acc, e) => acc + Number(e.botellones_entregados || 0), 0),
      total: sumar(cobros),
      efectivo: sumar(cobros.filter((m) => m.metodo !== 'transferencia')),
      transferencia: sumar(cobros.filter((m) => m.metodo === 'transferencia')),
    }
  }, [movimientosGanados, entregas, periodoReporte, filtroClienteReporte, filtroTransaccionReporte, esRepartidor])

  const cobradoHoy = movimientosGanados
    .filter((m) => estaEnPeriodo(m.fecha, 'hoy'))
    .reduce((acc, m) => acc + m.monto, 0)

  async function handleCerrarSesion() {
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  if (cargando) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <p className="text-sky-300 text-sm">Cargando panel operativo...</p>
      </div>
    )
  }

  const entregasHoyCount = entregas.filter(
    (e) =>
      String(e.estado_entrega || '').toLowerCase() === 'entregada' &&
      estaEnPeriodo(e.fecha_visita, 'hoy')
  ).length
  const promoCobro = porEntregar ? promoPorCliente[porEntregar.cliente_id] : null
  const clienteAbono = clientesMap[Number(clienteIdAbono)]
  const verPorCobrar = !esRepartidor && periodoReporte === 'por_cobrar'

  const tabsNavegacion = [
    { id: 'entregas', label: 'Entregas', badge: pendientesEntrega.length, Icon: IconoEntregas },
    { id: 'cobrar', label: 'Por cobrar', badge: clientesDeudores.length, Icon: IconoCobrar },
    ...(esAdmin
      ? [{ id: 'clientes', label: 'Clientes', badge: clientes.length, Icon: IconoClientes }]
      : []),
    { id: 'reportes', label: 'Reportes', badge: null, Icon: IconoReportes },
  ]

  const boton = (activo) =>
    `h-11 rounded-2xl text-sm font-bold border transition ${
      activo ? 'bg-sky-600 border-sky-500 text-white' : 'bg-slate-950 border-slate-700 text-slate-300'
    }`

  // Datos para los gráficos de Reportes
  const columnas = {
    hoy: ['0h', '3h', '6h', '9h', '12h', '15h', '18h', '21h'],
    semana: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
    mes: ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5'],
    anio: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
  }
  const periodoGrafico = !esRepartidor && columnas[periodoReporte] ? periodoReporte : 'hoy'
  const posicion = {
    hoy: (f) => Math.floor(f.getHours() / 3),
    semana: (f) => (f.getDay() + 6) % 7,
    mes: (f) => Math.floor((f.getDate() - 1) / 7),
    anio: (f) => f.getMonth(),
  }[periodoGrafico]
  const barras = columnas[periodoGrafico].map((label) => ({ label, valor: 0 }))
  const porCliente = {}
  for (const m of reporte.cobros) {
    barras[posicion(aFecha(m.fecha))].valor += m.monto
    porCliente[m.clienteId] = (porCliente[m.clienteId] || 0) + m.monto
  }
  const maximo = Math.max(1, ...barras.map((b) => b.valor))
  const mejoresClientes = Object.entries(porCliente).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const porcentajeEfectivo = reporte.total > 0 ? (reporte.efectivo / reporte.total) * 100 : 0
  const mayorDeuda = Math.max(1, ...clientesDeudores.map((c) => Number(c.deuda_total || 0)))

  const selectorRecargas = (
    <div className="space-y-1.5">
      <p className="text-xs text-slate-300">¿Por cuántas recargas vale?</p>
      <div className="grid grid-cols-6 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRecargasModal(n)}
            className={boton(Number(recargasModal) === n)}>
            {n}
          </button>
        ))}
        <input type="number" inputMode="numeric" min={1} aria-label="Otra cantidad" placeholder="+"
          value={Number(recargasModal) > 5 || recargasModal === '' ? recargasModal : ''}
          onChange={(e) => setRecargasModal(e.target.value)}
          className={`${CAMPO} h-11 text-center px-1`} />
      </div>
    </div>
  )

  const vacio = (texto) => (
    <div className={`${TARJETA} text-center text-sm text-slate-400 py-8`}>{texto}</div>
  )

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={LOGO_EMPRESA} alt="Logo empresa" className="h-9 w-auto object-contain rounded-lg bg-white/95 p-1" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-sky-400 font-bold">
                {esRepartidor ? 'Portal Repartidor' : 'Panel Administrativo'}
              </p>
              <h1 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                {perfil?.nombre || 'AguaExpress'}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => { limpiarAvisos(); cargarTodo() }}
              className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-sky-300 transition">
              Recargar
            </button>
            <Link to="/" className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hidden sm:inline-block">
              Web
            </Link>
            <button type="button" onClick={handleCerrarSesion}
              className="rounded-xl bg-red-950 hover:bg-red-900 border border-red-800 px-3 py-1.5 text-xs font-semibold text-red-200 transition">
              Salir
            </button>
          </div>
        </div>
      </header>

      {/* Avisos flotantes: se ven sin importar el scroll */}
      {(errorMsg || okMsg) && (
        <div className="fixed bottom-24 inset-x-0 z-[60] px-4">
          <button
            type="button"
            onClick={limpiarAvisos}
            className={`block w-full max-w-lg mx-auto rounded-2xl border px-4 py-3 text-left text-sm shadow-2xl ${
              errorMsg
                ? 'bg-red-950 border-red-700 text-red-100'
                : 'bg-emerald-950 border-emerald-700 text-emerald-100'
            }`}
          >
            {errorMsg || okMsg} <span className="opacity-60">✕</span>
          </button>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 py-5 space-y-5">
        {/* ===================== 1. ENTREGAS ===================== */}
        {pestana === 'entregas' && (
          <>
            <section className="grid grid-cols-3 gap-2">
              {[
                ['Entregas hoy', entregasHoyCount, 'text-sky-400'],
                ['Cobrado hoy', `$${cobradoHoy.toFixed(2)}`, 'text-emerald-400'],
                ['Por cobrar', `$${totalCuentasPorCobrar.toFixed(2)}`, 'text-amber-400'],
              ].map(([titulo, valor, color]) => (
                <div key={titulo} className="bg-slate-900 border border-slate-800 rounded-2xl p-3">
                  <p className="text-[11px] text-slate-400">{titulo}</p>
                  <p className={`text-lg font-extrabold ${color}`}>{valor}</p>
                </div>
              ))}
            </section>

            <div className="grid lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-4">
                <div className={`${TARJETA} space-y-3`}>
                  <h2 className="text-base font-bold text-white">Agregar a la lista de entregas</h2>
                  <input type="search" value={busquedaClienteEntrega}
                    onChange={(e) => setBusquedaClienteEntrega(e.target.value)}
                    placeholder="Buscar cliente por nombre, teléfono o dirección..." className={CAMPO} />
                  {busquedaClienteEntrega.trim() && clientesFiltradosEntrega.length === 0 && (
                    <p className="text-xs text-slate-400">No se encontró ningún cliente.</p>
                  )}
                  {clientesFiltradosEntrega.map((c) => (
                    <button key={c.id} type="button" onClick={() => agregarALista(c)}
                      className="w-full flex items-center justify-between gap-3 rounded-xl bg-slate-950 hover:bg-slate-800 px-3 py-2.5 text-left">
                      <span>
                        <span className="block text-sm font-semibold text-white">{c.nombres_completos}</span>
                        <span className="block text-xs text-slate-400">{c.direccion}</span>
                      </span>
                      <span className="text-xs font-bold text-sky-400">+ Agregar</span>
                    </button>
                  ))}
                </div>

                <h2 className="text-lg font-bold text-white">
                  Por entregar ({pendientesEntrega.length})
                </h2>
                {pendientesEntrega.length === 0 && vacio('No hay entregas pendientes.')}
                {pendientesEntrega.map((e) => {
                  const cli = clientesMap[e.cliente_id]
                  return (
                    <button key={e.id} type="button" onClick={() => abrirCobro(e)}
                      className="w-full flex items-center justify-between gap-3 rounded-2xl bg-slate-900 border border-amber-700/50 hover:border-sky-500 p-4 text-left">
                      <span>
                        <span className="block font-bold text-white">
                          {cli?.nombres_completos || `Cliente #${e.cliente_id}`}
                        </span>
                        <span className="block text-xs text-slate-400">
                          {cli?.direccion} · {cli?.numero_telefonico}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {formatoFechaHora(e.fecha_visita)}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs font-bold text-sky-400">Entregar →</span>
                    </button>
                  )
                })}
              </div>

              <div className="lg:col-span-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-white">
                    {soloEntregasHoy ? 'Entregadas hoy' : 'Historial'}
                  </h2>
                  <button type="button" onClick={() => setSoloEntregasHoy((p) => !p)}
                    className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-sky-300">
                    {soloEntregasHoy ? 'Ver todas' : 'Solo hoy'}
                  </button>
                </div>
                {entregasFiltradasDia.length === 0 && vacio('Todavía no hay entregas.')}
                {entregasFiltradasDia.map((e) => {
                  const pagado = obtenerEstadoPagoEntrega(e) === 'pagado'
                  return (
                    <button key={e.id} type="button" onClick={() => abrirModalPagoEntrega(e)}
                      className={`${TARJETA} w-full flex items-center justify-between gap-3 text-left`}>
                      <span>
                        <span className="block font-semibold text-white">
                          {clientesMap[e.cliente_id]?.nombres_completos || `Cliente #${e.cliente_id}`}
                        </span>
                        <span className="block text-xs text-slate-400">
                          {e.botellones_entregados ?? 0} recarga(s) · {formatoFechaHora(e.fecha_visita)}
                        </span>
                      </span>
                      <span className="text-right shrink-0">
                        <span className="block font-extrabold text-white">
                          ${Number(e.monto_total || 0).toFixed(2)}
                        </span>
                        <span className={`text-xs font-bold ${pagado ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {pagado ? 'Pagado' : 'Pendiente'}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {/* ===================== 2. POR COBRAR ===================== */}
        {pestana === 'cobrar' && (
          <>
            <div className={TARJETA}>
              <p className="text-xs text-slate-400">Total por cobrar</p>
              <p className="text-3xl font-extrabold text-amber-400">${totalCuentasPorCobrar.toFixed(2)}</p>
            </div>
            {clientesDeudores.length === 0
              ? vacio('No hay deudas pendientes.')
              : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{clientesDeudores.map((c) => (
                  <div key={c.id} className={`${TARJETA} flex items-center justify-between gap-3`}>
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{c.nombres_completos}</p>
                      <p className="text-xs text-slate-400">{c.numero_telefonico}</p>
                      <p className="text-lg font-extrabold text-amber-400">
                        ${Number(c.deuda_total || 0).toFixed(2)}
                      </p>
                    </div>
                    <button type="button" onClick={() => { limpiarAvisos(); seleccionarClienteParaAbono(c) }}
                      className="h-11 px-5 rounded-2xl bg-emerald-600 text-sm font-bold text-white">
                      Cobrar
                    </button>
                  </div>
                ))}</div>}
          </>
        )}

        {/* ===================== 3. CLIENTES (SOLO ADMIN) ===================== */}
        {pestana === 'clientes' && esAdmin && (
          <>
            {!mostrarFormCliente ? (
              <button type="button"
                onClick={() => { limpiarAvisos(); resetearFormularioCliente(); setMostrarFormCliente(true) }}
                className="w-full sm:w-auto sm:px-8 h-12 rounded-xl bg-sky-600 hover:bg-sky-500 text-sm font-bold text-white">
                + Crear cliente
              </button>
            ) : (
              <form onSubmit={handleGuardarClienteCrud} className={`${TARJETA} grid sm:grid-cols-2 lg:grid-cols-3 gap-3`}>
                <div className="col-span-full flex items-center justify-between">
                  <h2 className="text-lg font-bold text-white">
                    {editandoClienteId ? 'Editar cliente' : 'Nuevo cliente'}
                  </h2>
                  <button type="button" onClick={resetearFormularioCliente}
                    className="h-9 w-9 rounded-full bg-slate-800 text-slate-300" aria-label="Cerrar">
                    ✕
                  </button>
                </div>
                {[
                  ['Nombres completos *', nombreCliente, setNombreCliente, { type: 'text', required: true }],
                  ['Teléfono *', telefonoCliente, setTelefonoCliente, { type: 'tel', required: true }],
                  ['Dirección *', direccionCliente, setDireccionCliente, { type: 'text', required: true }],
                  ['Referencia / Obs.', referenciaCliente, setReferenciaCliente, { type: 'text' }],
                  ['Correo (acceso)', correoCliente, setCorreoCliente, { type: 'email' }],
                  ...(editandoClienteId
                    ? []
                    : [['Clave de acceso (mín. 6, opcional)', claveCliente, setClaveCliente,
                        { type: 'password', autoComplete: 'new-password' }]]),
                  ['Botellones prestados', saldoEnvasesForm, setSaldoEnvasesForm, { type: 'number', min: 0 }],
                  ['Deuda ($)', deudaClienteForm, setDeudaClienteForm, { type: 'number', min: 0, step: '0.01' }],
                ].map(([etiqueta, valor, cambiar, props]) => (
                  <label key={etiqueta} className="block text-xs text-slate-300 space-y-1">
                    <span>{etiqueta}</span>
                    <input {...props} value={valor} onChange={(e) => cambiar(e.target.value)} className={CAMPO} />
                  </label>
                ))}
                <select aria-label="Estado" value={estadoCliente}
                  onChange={(e) => setEstadoCliente(e.target.value)} className={CAMPO}>
                  <option value="Activo">Activo</option>
                  <option value="Inactivo">Inactivo</option>
                </select>
                <button type="submit" disabled={guardandoCliente}
                  className="col-span-full sm:w-auto sm:justify-self-end sm:px-8 h-11 rounded-xl bg-sky-600 text-sm font-bold text-white disabled:opacity-50">
                  {guardandoCliente ? 'Guardando...' : editandoClienteId ? 'Guardar cambios' : 'Guardar cliente'}
                </button>
              </form>
            )}

            {(clientesProximosSexta.length > 0 || clientesConPremioRuleta.length > 0) && (
              <div className={`${TARJETA} space-y-1 text-sm`}>
                <p className="font-bold text-fuchsia-300">🎁 Beneficios</p>
                {clientesProximosSexta.map((c) => (
                  <p key={`s${c.id}`} className="text-slate-200">
                    {c.nombres_completos}:{' '}
                    {promoPorCliente[c.id].leTocaSextaGratis ? 'tiene un botellón gratis' : 'le falta 1 para el gratis'}
                  </p>
                ))}
                {clientesConPremioRuleta.map((c) => (
                  <p key={`r${c.id}`} className="text-slate-200">
                    {c.nombres_completos}: {promoPorCliente[c.id].premiosRuletaPendientes.length} premio(s) de ruleta
                  </p>
                ))}
              </div>
            )}

            <div className="grid sm:grid-cols-[1fr_14rem] gap-3">
            <input type="search" value={busquedaCliente} onChange={(e) => setBusquedaCliente(e.target.value)}
              placeholder="Buscar cliente..." className={CAMPO} />
            <select aria-label="Filtrar clientes" value={filtroCliente}
              onChange={(e) => setFiltroCliente(e.target.value)} className={CAMPO}>
              <option value="todos">Todos</option>
              <option value="con_deuda">Con deuda</option>
              <option value="al_dia">Al día</option>
              <option value="activo">Activos</option>
              <option value="inactivo">Inactivos</option>
            </select>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {clientesFiltrados.map((c) => (
              <div key={c.id} className={`${TARJETA} space-y-2`}>
                <div>
                  <p className="font-bold text-white">{c.nombres_completos}</p>
                  <p className="text-xs text-slate-400">{c.numero_telefonico} · {c.direccion}</p>
                  <p className="text-xs">
                    <span className={Number(c.deuda_total || 0) > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                      Deuda: ${Number(c.deuda_total || 0).toFixed(2)}
                    </span>
                    <span className="text-sky-300"> · Botellones: {c.saldo_envases || 0}</span>
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">
                      Recargas: <strong>{promoPorCliente[c.id]?.entregasPagadasCiclo || 0}</strong>
                    </span>
                    <span className="text-emerald-400">
                      {promoPorCliente[c.id]?.leTocaSextaGratis
                        ? '¡Tiene una gratis!'
                        : `Faltan ${promoPorCliente[c.id]?.faltanParaSexta ?? META_GRATIS} para la gratis`}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800">
                    <div className="h-1.5 rounded-full bg-emerald-400"
                      style={{ width: `${((META_GRATIS - (promoPorCliente[c.id]?.faltanParaSexta ?? META_GRATIS)) / META_GRATIS) * 100}%` }} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => empezarEditarCliente(c)}
                    className="h-10 rounded-xl bg-slate-800 text-sm font-bold text-sky-300">
                    Editar
                  </button>
                  <button type="button" onClick={() => handleEliminarCliente(c)}
                    className="h-10 rounded-xl bg-red-950 border border-red-800 text-sm font-bold text-red-200">
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
            </div>
          </>
        )}

        {/* ===================== 4. REPORTES ===================== */}
        {pestana === 'reportes' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold text-white">Reportes</h2>
              {esAdmin && (
                <div className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-slate-900 p-1">
                  {PERIODOS.map((p) => (
                    <button key={p.id} type="button" onClick={() => setPeriodoReporte(p.id)}
                      className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                        periodoReporte === p.id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}>
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {verPorCobrar ? (
              <section className="rounded-3xl bg-gradient-to-br from-amber-950/60 to-slate-900 p-5 space-y-4">
                <div>
                  <p className="text-sm text-amber-200">Pendiente de cobro (no cuenta como ingreso)</p>
                  <p className="text-4xl font-black text-amber-400">${totalCuentasPorCobrar.toFixed(2)}</p>
                </div>
                {clientesDeudores.length === 0 && <p className="text-sm text-slate-400">No hay deudas pendientes.</p>}
                {clientesDeudores.map((c) => (
                  <div key={c.id} className="space-y-1">
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="text-slate-200">{c.nombres_completos}</span>
                      <span className="font-bold text-amber-300">${Number(c.deuda_total || 0).toFixed(2)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800">
                      <div className="h-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-400"
                        style={{ width: `${(Number(c.deuda_total || 0) / mayorDeuda) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </section>
            ) : (
              <>
                <div className="grid lg:grid-cols-3 gap-4">
                  <section className="lg:col-span-2 rounded-3xl bg-gradient-to-br from-sky-950/70 to-slate-900 p-5 space-y-4">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <p className="text-sm text-sky-200">Ingresos cobrados</p>
                        <p className="text-4xl font-black text-white">${reporte.total.toFixed(2)}</p>
                      </div>
                      <p className="text-sm text-sky-300">
                        {reporte.entregas.length} entregas · {reporte.botellones} botellones
                      </p>
                    </div>
                    <div className="flex h-44 items-stretch gap-1 sm:gap-2">
                      {barras.map((b) => (
                        <div key={b.label} className="flex-1 min-w-0 flex flex-col items-center gap-1">
                          <div className="flex-1 w-full flex flex-col items-center justify-end">
                            {b.valor > 0 && (
                              <span className="text-[10px] font-bold text-slate-200">${Math.round(b.valor * 100) / 100}</span>
                            )}
                            <div className="w-full max-w-[36px] rounded-t-lg bg-gradient-to-t from-sky-600 to-cyan-300 transition-all"
                              style={{ height: `${(b.valor / maximo) * 85}%`, minHeight: 3, opacity: b.valor > 0 ? 1 : 0.25 }} />
                          </div>
                          <span className="text-[10px] text-slate-400">{b.label}</span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-3xl bg-slate-900 p-5 space-y-5">
                    <div className="space-y-2">
                      <p className="text-sm font-bold text-white">Forma de pago</p>
                      <div className="flex h-3 overflow-hidden rounded-full bg-slate-800">
                        <div className="bg-emerald-400" style={{ width: `${porcentajeEfectivo}%` }} />
                        <div className="bg-violet-400"
                          style={{ width: `${reporte.total > 0 ? 100 - porcentajeEfectivo : 0}%` }} />
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-emerald-300">● Efectivo ${reporte.efectivo.toFixed(2)}</span>
                        <span className="text-violet-300">● Transf. ${reporte.transferencia.toFixed(2)}</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <p className="text-sm font-bold text-white">Mejores clientes</p>
                      {mejoresClientes.length === 0 && <p className="text-xs text-slate-400">Sin cobros todavía.</p>}
                      {mejoresClientes.map(([id, monto]) => (
                        <div key={id} className="space-y-1">
                          <div className="flex justify-between text-xs text-slate-200">
                            <span>{clientesMap[id]?.nombres_completos || `Cliente #${id}`}</span>
                            <span>${monto.toFixed(2)}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800">
                            <div className="h-1.5 rounded-full bg-sky-400"
                              style={{ width: `${(monto / mejoresClientes[0][1]) * 100}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                <section className="rounded-3xl bg-slate-900 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-white">Movimientos</h3>
                    <div className="flex flex-wrap gap-2">
                      {esAdmin && (
                        <select aria-label="Cliente" value={filtroClienteReporte}
                          onChange={(e) => setFiltroClienteReporte(e.target.value)}
                          className="rounded-full bg-slate-800 px-3 py-1.5 text-xs text-white">
                          <option value="">Todos los clientes</option>
                          {clientes.map((c) => (
                            <option key={c.id} value={c.id}>{c.nombres_completos}</option>
                          ))}
                        </select>
                      )}
                      <select aria-label="Tipo de cobro" value={filtroTransaccionReporte}
                        onChange={(e) => setFiltroTransaccionReporte(e.target.value)}
                        className="rounded-full bg-slate-800 px-3 py-1.5 text-xs text-white">
                        <option value="todos">Todos los cobros</option>
                        <option value="efectivo">Efectivo</option>
                        <option value="transferencia">Transferencia</option>
                        <option value="sexta_gratis">Botellón gratis</option>
                        <option value="ruleta">Premio ruleta</option>
                      </select>
                    </div>
                  </div>
                  {reporte.cobros.length === 0 && (
                    <p className="py-4 text-center text-sm text-slate-400">No hay cobros con esos filtros.</p>
                  )}
                  <div className="divide-y divide-slate-800">
                    {reporte.cobros.map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div>
                          <p className="text-sm font-semibold text-white">
                            {clientesMap[m.clienteId]?.nombres_completos || `Cliente #${m.clienteId}`}
                          </p>
                          <p className="text-xs text-slate-400">{m.concepto} · {formatoFechaHora(m.fecha)}</p>
                        </div>
                        <p className="font-bold text-emerald-400">${m.monto.toFixed(2)}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>

      {/* Panel: entregar y cobrar */}
      {porEntregar && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center sm:p-4">
          <form onSubmit={handleRegistrarEntregaDia}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {clientesMap[porEntregar.cliente_id]?.nombres_completos}
                </h3>
                <p className="text-xs text-slate-400">{clientesMap[porEntregar.cliente_id]?.direccion}</p>
              </div>
              <button type="button" onClick={() => setPorEntregar(null)} aria-label="Cerrar"
                className="h-9 w-9 rounded-full bg-slate-800 text-slate-300">✕</button>
            </div>

            <label className="block text-xs text-slate-300 space-y-1">
              <span>Valor ($)</span>
              <input type="number" inputMode="decimal" step="0.01" min={0} placeholder="0.00"
                value={montoTotalEntrega} onChange={(e) => setMontoTotalEntrega(e.target.value)} className={CAMPO} />
            </label>

            {selectorRecargas}

            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setEstadoPagoInicialEntrega('pagado')}
                className={boton(estadoPagoInicialEntrega === 'pagado')}>Pagado</button>
              <button type="button" onClick={() => setEstadoPagoInicialEntrega('pago_pendiente')}
                className={boton(estadoPagoInicialEntrega === 'pago_pendiente')}>Pendiente</button>
            </div>
            {estadoPagoInicialEntrega === 'pagado' && (
              <div className="grid grid-cols-2 gap-2">
                {['efectivo', 'transferencia'].map((m) => (
                  <button key={m} type="button" onClick={() => setMetodoPagoInicialEntrega(m)}
                    className={`${boton(metodoPagoInicialEntrega === m)} capitalize`}>{m}</button>
                ))}
              </div>
            )}

            {promoCobro?.leTocaSextaGratis && (
              <label className="flex items-center gap-2 text-sm text-emerald-300">
                <input type="checkbox" checked={aplicarSextaGratis}
                  onChange={(e) => setAplicarSextaGratis(e.target.checked)} />
                🎁 Usar su recarga gratis
              </label>
            )}
            {promoCobro?.premiosRuletaPendientes.length > 0 && (
              <label className="flex items-center gap-2 text-sm text-amber-300">
                <input type="checkbox" checked={aplicarPremioRuleta}
                  onChange={(e) => setAplicarPremioRuleta(e.target.checked)} />
                🎁 Usar premio de ruleta
              </label>
            )}

            <input type="text" value={obsNuevaEntrega} onChange={(e) => setObsNuevaEntrega(e.target.value)}
              placeholder="Observación (opcional)" className={CAMPO} />

            {errorMsg && <p role="alert" className="text-sm text-red-300">{errorMsg}</p>}

            <button type="submit" disabled={guardandoPagoEntrega}
              className="w-full h-12 rounded-xl bg-sky-600 font-bold text-white disabled:opacity-50">
              {guardandoPagoEntrega ? 'Guardando...' : 'Confirmar entrega'}
            </button>
            <button type="button" onClick={() => quitarDeLista(porEntregar)}
              className="w-full text-xs font-semibold text-red-300">
              Quitar de la lista
            </button>
          </form>
        </div>
      )}

      {/* Panel inferior: pago de entrega */}
      {entregaSeleccionada && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center sm:p-4">
          <form onSubmit={handleGuardarPagoModal}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-3">
            <div>
              <p className="text-xs text-sky-400">Entrega #{entregaSeleccionada.id}</p>
              <h3 className="text-lg font-bold text-white">
                {clientesMap[entregaSeleccionada.cliente_id]?.nombres_completos ||
                  `Cliente #${entregaSeleccionada.cliente_id}`}
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setEstadoPagoModal('pago_pendiente')}
                className={boton(estadoPagoModal === 'pago_pendiente')}>Pendiente</button>
              <button type="button" onClick={() => setEstadoPagoModal('pagado')}
                className={boton(estadoPagoModal === 'pagado')}>Pagado</button>
            </div>
            {estadoPagoModal === 'pagado' && (
              <>
                <label className="block text-xs text-slate-300 space-y-1">
                  <span>Valor cobrado ($)</span>
                  <input type="number" inputMode="decimal" step="0.01" min="0" required value={montoPagoModal}
                    onChange={(e) => setMontoPagoModal(e.target.value)} className={CAMPO} />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {['efectivo', 'transferencia'].map((m) => (
                    <button key={m} type="button" onClick={() => setMetodoPagoModal(m)}
                      className={`${boton(metodoPagoModal === m)} capitalize`}>{m}</button>
                  ))}
                </div>
              </>
            )}
            {selectorRecargas}
            <input type="text" value={observacionPagoModal} onChange={(e) => setObservacionPagoModal(e.target.value)}
              placeholder="Observación (opcional)" className={CAMPO} />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setEntregaSeleccionada(null)}
                className="h-12 rounded-2xl bg-slate-800 font-bold text-slate-200">Cancelar</button>
              <button type="submit" disabled={guardandoPagoEntrega}
                className="h-12 rounded-2xl bg-sky-600 font-bold text-white">
                {guardandoPagoEntrega ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Panel inferior: cobro de deuda */}
      {abonoAbierto && clienteAbono && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center sm:p-4">
          <form onSubmit={handleRegistrarAbonoDeuda}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-3">
            <div>
              <h3 className="text-lg font-bold text-white">{clienteAbono.nombres_completos}</h3>
              <p className="text-sm text-amber-400">
                Debe ${Number(clienteAbono.deuda_total || 0).toFixed(2)}
              </p>
            </div>
            <label className="block text-xs text-slate-300 space-y-1">
              <span>Valor que paga ($)</span>
              <input type="number" inputMode="decimal" step="0.01" min="0" required value={montoAbono}
                onChange={(e) => setMontoAbono(e.target.value)} className={CAMPO} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              {['efectivo', 'transferencia'].map((m) => (
                <button key={m} type="button" onClick={() => setMetodoAbono(m)}
                  className={`${boton(metodoAbono === m)} capitalize`}>{m}</button>
              ))}
            </div>
            <input type="text" value={obsAbono} onChange={(e) => setObsAbono(e.target.value)}
              placeholder="Nota (reemplaza la referencia del cliente)" className={CAMPO} />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setAbonoAbierto(false)}
                className="h-12 rounded-2xl bg-slate-800 font-bold text-slate-200">Cancelar</button>
              <button type="submit" disabled={guardandoAbono}
                className="h-12 rounded-2xl bg-emerald-600 font-bold text-white">
                {guardandoAbono ? 'Guardando...' : 'Registrar cobro'}
              </button>
            </div>
          </form>
        </div>
      )}

      <nav aria-label="Navegación principal"
        className="fixed bottom-0 inset-x-0 z-40 bg-slate-900/95 backdrop-blur border-t border-slate-800">
        <div className="max-w-3xl mx-auto px-2 py-2 flex items-center justify-around">
          {tabsNavegacion.map((tab) => {
            const activo = pestana === tab.id
            const Icono = tab.Icon
            return (
              <button key={tab.id} type="button"
                onClick={() => { limpiarAvisos(); setPestana(tab.id) }}
                className={`relative flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl transition ${
                  activo ? 'text-sky-400 bg-sky-950/60' : 'text-slate-400 hover:text-slate-200'
                }`}>
                <Icono className="w-5 h-5" />
                <span className="text-[11px] font-bold">{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="absolute -top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-sky-500 text-slate-950 text-[10px] font-extrabold flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
