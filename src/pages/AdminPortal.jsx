import { useEffect, useState, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function AdminPortal() {
  const navigate = useNavigate()
  const [cargando, setCargando] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [okMsg, setOkMsg] = useState('')
  const [perfil, setPerfil] = useState(null)
  const [pestana, setPestana] = useState('entregas') // 'entregas' | 'clientes' | 'pagos' | 'solicitudes' | 'reportes'

  const [clientes, setClientes] = useState([])
  const [usuarios, setUsuarios] = useState([])
  const [entregas, setEntregas] = useState([])
  const [pagos, setPagos] = useState([])
  const [notificaciones, setNotificaciones] = useState([])
  const [solicitudes, setSolicitudes] = useState([])

  // Formulario nueva entrega / pedido
  const [clienteIdEntrega, setClienteIdEntrega] = useState('')
  const [usuarioIdRepartidor, setUsuarioIdRepartidor] = useState('')
  const [botellonesEntregados, setBotellonesEntregados] = useState(1)
  const [envasesDevueltos, setEnvasesDevueltos] = useState(0)
  const [montoTotal, setMontoTotal] = useState(0)
  const [estadoEntrega, setEstadoEntrega] = useState('entregada')
  const [observacionesEntrega, setObservacionesEntrega] = useState('')

  // Formulario nuevo cliente
  const [nombreCliente, setNombreCliente] = useState('')
  const [telefonoCliente, setTelefonoCliente] = useState('')
  const [correoCliente, setCorreoCliente] = useState('')
  const [direccionCliente, setDireccionCliente] = useState('')
  const [referenciaCliente, setReferenciaCliente] = useState('')
  const [intervaloConsumo, setIntervaloConsumo] = useState(7)
  const [saldoEnvasesInicial, setSaldoEnvasesInicial] = useState(0)
  const [deudaInicial, setDeudaInicial] = useState(0)

  // Formulario registro de pago
  const [clienteIdPago, setClienteIdPago] = useState('')
  const [entregaIdPago, setEntregaIdPago] = useState('')
  const [montoPagado, setMontoPagado] = useState('')
  const [metodoPago, setMetodoPago] = useState('efectivo')
  const [estadoPago, setEstadoPago] = useState('pagado')

  // Formulario notificación de cuenta pendiente
  const [clienteIdNotif, setClienteIdNotif] = useState('')
  const [tipoMensaje, setTipoMensaje] = useState('recordatorio_cuenta_pendiente')

  const cargarTodo = useCallback(async () => {
    setCargando(true)
    setErrorMsg('')

    try {
      const { data: pData } = await supabase.rpc('mi_perfil_acceso')
      setPerfil(pData)

      const [
        { data: cliData },
        { data: usrData },
        { data: entData },
        { data: pagData },
        { data: notifData },
        { data: solData },
      ] = await Promise.all([
        supabase.from('clientes').select('*').order('nombres_completos', { ascending: true }),
        supabase.from('usuarios').select('id, nombre, rol, estado').order('nombre', { ascending: true }),
        supabase.from('entregas').select('*').order('fecha_visita', { ascending: false }),
        supabase.from('pagos').select('*').order('fecha_pago', { ascending: false }),
        supabase.from('notificaciones').select('*').order('id', { ascending: false }),
        supabase.from('solicitudes_publicas').select('*').order('creado_en', { ascending: false }),
      ])

      setClientes(cliData || [])
      setUsuarios(usrData || [])
      setEntregas(entData || [])
      setPagos(pagData || [])
      setNotificaciones(notifData || [])
      setSolicitudes(solData || [])

      if (cliData?.length) {
        setClienteIdEntrega((prev) => prev || String(cliData[0].id))
        setClienteIdPago((prev) => prev || String(cliData[0].id))
        setClienteIdNotif((prev) => prev || String(cliData[0].id))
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

  function limpiarAvisos() {
    setErrorMsg('')
    setOkMsg('')
  }

  async function handleCrearEntrega(e) {
    e.preventDefault()
    limpiarAvisos()

    const { error } = await supabase.from('entregas').insert([
      {
        cliente_id: Number(clienteIdEntrega),
        usuario_id: usuarioIdRepartidor ? Number(usuarioIdRepartidor) : null,
        fecha_visita: new Date().toISOString(),
        botellones_entregados: Number(botellonesEntregados) || 0,
        envases_devueltos: Number(envasesDevueltos) || 0,
        monto_total: Number(montoTotal) || 0,
        estado_entrega: estadoEntrega,
        origen_solicitud: 'admin',
        observaciones: observacionesEntrega.trim() || null,
      },
    ])

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setOkMsg('Entrega registrada correctamente.')
    setObservacionesEntrega('')
    await cargarTodo()
  }

  async function handleMarcarEntregada(entrega) {
    limpiarAvisos()
    const { error } = await supabase
      .from('entregas')
      .update({
        estado_entrega: 'entregada',
        fecha_visita: entrega.fecha_visita || new Date().toISOString(),
      })
      .eq('id', entrega.id)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setOkMsg(`Entrega #${entrega.id} marcada como entregada.`)
    await cargarTodo()
  }

  async function handleCrearCliente(e) {
    e.preventDefault()
    limpiarAvisos()

    const { error } = await supabase.from('clientes').insert([
      {
        nombres_completos: nombreCliente.trim(),
        numero_telefonico: telefonoCliente.trim(),
        correo: correoCliente.trim() || null,
        direccion: direccionCliente.trim(),
        referencia: referenciaCliente.trim() || null,
        estado: 'activo',
        intervalo_consumo_dias: Number(intervaloConsumo) || 7,
        saldo_envases: Number(saldoEnvasesInicial) || 0,
        deuda_total: Number(deudaInicial) || 0,
      },
    ])

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setOkMsg('Cliente registrado exitosamente.')
    setNombreCliente('')
    setTelefonoCliente('')
    setCorreoCliente('')
    setDireccionCliente('')
    setReferenciaCliente('')
    setSaldoEnvasesInicial(0)
    setDeudaInicial(0)
    await cargarTodo()
  }

  async function handleRegistrarPago(e) {
    e.preventDefault()
    limpiarAvisos()

    const { error } = await supabase.from('pagos').insert([
      {
        cliente_id: Number(clienteIdPago),
        entrega_id: entregaIdPago ? Number(entregaIdPago) : null,
        monto_pagado: Number(montoPagado) || 0,
        metodo_pago: metodoPago,
        fecha_pago: new Date().toISOString(),
        estado_pago: estadoPago,
      },
    ])

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setOkMsg('Pago registrado y saldo de deuda actualizado.')
    setMontoPagado('')
    setEntregaIdPago('')
    await cargarTodo()
  }

  async function handleCrearNotificacion(e) {
    e.preventDefault()
    limpiarAvisos()

    const { error } = await supabase.from('notificaciones').insert([
      {
        cliente_id: Number(clienteIdNotif),
        tipo_mensaje: tipoMensaje,
        estado_envio: 'programada',
        fecha_programada: new Date().toISOString(),
      },
    ])

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setOkMsg('Notificación creada para el cliente.')
    await cargarTodo()
  }

  async function handleActualizarSolicitud(sol, nuevoEstado) {
    limpiarAvisos()
    const { error } = await supabase
      .from('solicitudes_publicas')
      .update({ estado: nuevoEstado })
      .eq('id', sol.id)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setOkMsg(`Solicitud #${sol.id} actualizada a ${nuevoEstado}.`)
    await cargarTodo()
  }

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

  const clientesMap = Object.fromEntries(clientes.map((c) => [c.id, c.nombres_completos]))
  const repartidores = usuarios.filter((u) => u.rol === 'repartidor')

  const totalDeuda = clientes.reduce((acc, c) => acc + Number(c.deuda_total || 0), 0)
  const totalEnvases = clientes.reduce((acc, c) => acc + Number(c.saldo_envases || 0), 0)
  const entregasCompletadas = entregas.filter((e) => e.estado_entrega === 'entregada')
  const totalVentas = entregasCompletadas.reduce((acc, e) => acc + Number(e.monto_total || 0), 0)
  const solicitudesPendientes = solicitudes.filter((s) => s.estado === 'pendiente').length

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="bg-slate-900 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-sky-400 font-semibold">
              Módulo B · {perfil?.tipo === 'repartidor' ? 'Portal de repartidor' : 'Portal administrativo'}
            </p>
            <h1 className="text-xl font-bold text-white">
              {perfil?.nombre || 'Operación centralizada'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 transition"
            >
              Web pública
            </Link>
            <button
              type="button"
              onClick={handleCerrarSesion}
              className="rounded-xl bg-red-950 hover:bg-red-900 border border-red-800 px-3.5 py-2 text-xs font-semibold text-red-200 transition"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 space-y-8">
        {errorMsg && (
          <div className="rounded-xl bg-red-950/70 border border-red-800 px-4 py-3 text-sm text-red-200">
            {errorMsg}
          </div>
        )}
        {okMsg && (
          <div className="rounded-xl bg-emerald-950/70 border border-emerald-800 px-4 py-3 text-sm text-emerald-200">
            {okMsg}
          </div>
        )}

        {/* Dashboard de estadísticas */}
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-xs text-slate-400">Clientes</p>
            <p className="text-2xl font-extrabold text-white mt-1">{clientes.length}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-xs text-slate-400">Ventas entregadas</p>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1">${totalVentas.toFixed(2)}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-xs text-slate-400">Cuentas pendientes</p>
            <p className="text-2xl font-extrabold text-amber-400 mt-1">${totalDeuda.toFixed(2)}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-xs text-slate-400">Envases en clientes</p>
            <p className="text-2xl font-extrabold text-sky-400 mt-1">{totalEnvases}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 col-span-2 lg:col-span-1">
            <p className="text-xs text-slate-400">Solicitudes web pend.</p>
            <p className="text-2xl font-extrabold text-purple-400 mt-1">{solicitudesPendientes}</p>
          </div>
        </section>

        {/* Navegación de pestañas */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'entregas', label: 'Pedidos, entregas y envases' },
            { id: 'clientes', label: 'Clientes y cuentas pendientes' },
            { id: 'pagos', label: 'Pagos y notificaciones' },
            { id: 'solicitudes', label: `Solicitudes web (${solicitudesPendientes})` },
            { id: 'reportes', label: 'Reportes' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPestana(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                pestana === tab.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Pestaña 1: Pedidos, entregas y envases */}
        {pestana === 'entregas' && (
          <div className="space-y-6">
            <form onSubmit={handleCrearEntrega} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-white">Registrar pedido o entrega</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Cliente *</label>
                  <select
                    value={clienteIdEntrega}
                    onChange={(e) => setClienteIdEntrega(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombres_completos}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Repartidor</label>
                  <select
                    value={usuarioIdRepartidor}
                    onChange={(e) => setUsuarioIdRepartidor(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    <option value="">Sin asignar</option>
                    {repartidores.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Botellones entregados</label>
                  <input
                    type="number"
                    min={0}
                    value={botellonesEntregados}
                    onChange={(e) => setBotellonesEntregados(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Envases devueltos</label>
                  <input
                    type="number"
                    min={0}
                    value={envasesDevueltos}
                    onChange={(e) => setEnvasesDevueltos(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Monto total ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={montoTotal}
                    onChange={(e) => setMontoTotal(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Estado</label>
                  <select
                    value={estadoEntrega}
                    onChange={(e) => setEstadoEntrega(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    <option value="entregada">entregada</option>
                    <option value="solicitada">solicitada</option>
                    <option value="asignada">asignada</option>
                    <option value="en_ruta">en_ruta</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-300 mb-1">Observaciones</label>
                  <input
                    type="text"
                    value={observacionesEntrega}
                    onChange={(e) => setObservacionesEntrega(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="rounded-xl bg-sky-600 hover:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition"
              >
                Guardar registro
              </button>
            </form>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 overflow-x-auto">
              <h3 className="text-base font-bold text-white mb-4">Listado de pedidos y entregas</h3>
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Cliente</th>
                    <th className="py-2 pr-3">Fecha</th>
                    <th className="py-2 pr-3">Bot. / Dev.</th>
                    <th className="py-2 pr-3">Monto</th>
                    <th className="py-2 pr-3">Estado</th>
                    <th className="py-2">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {entregas.map((e) => (
                    <tr key={e.id}>
                      <td className="py-2.5 pr-3 text-xs text-slate-400">#{e.id}</td>
                      <td className="py-2.5 pr-3 font-medium">{clientesMap[e.cliente_id] || `Cliente #${e.cliente_id}`}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-300">
                        {e.fecha_visita ? String(e.fecha_visita).slice(0, 10) : '-'}
                      </td>
                      <td className="py-2.5 pr-3 text-xs">
                        +{e.botellones_entregados ?? 0} / -{e.envases_devueltos ?? 0}
                      </td>
                      <td className="py-2.5 pr-3 text-emerald-400 font-semibold">
                        ${Number(e.monto_total || 0).toFixed(2)}
                        {e.es_fidelizacion_gratis && (
                          <span className="ml-1.5 text-[11px] text-sky-300">(6.ª gratis)</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-xs">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-sky-300">
                          {e.estado_entrega || '-'}
                        </span>
                      </td>
                      <td className="py-2.5">
                        {e.estado_entrega !== 'entregada' && (
                          <button
                            type="button"
                            onClick={() => handleMarcarEntregada(e)}
                            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-xs font-semibold text-white"
                          >
                            Marcar entregada
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pestaña 2: Clientes y cuentas pendientes */}
        {pestana === 'clientes' && (
          <div className="space-y-6">
            <form onSubmit={handleCrearCliente} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-white">Registrar nuevo cliente</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Nombres completos *</label>
                  <input
                    type="text"
                    required
                    value={nombreCliente}
                    onChange={(e) => setNombreCliente(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Teléfono *</label>
                  <input
                    type="text"
                    required
                    value={telefonoCliente}
                    onChange={(e) => setTelefonoCliente(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Correo (para portal)</label>
                  <input
                    type="email"
                    value={correoCliente}
                    onChange={(e) => setCorreoCliente(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Dirección *</label>
                  <input
                    type="text"
                    required
                    value={direccionCliente}
                    onChange={(e) => setDireccionCliente(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Referencia</label>
                  <input
                    type="text"
                    value={referenciaCliente}
                    onChange={(e) => setReferenciaCliente(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Intervalo consumo (días)</label>
                  <input
                    type="number"
                    min={1}
                    value={intervaloConsumo}
                    onChange={(e) => setIntervaloConsumo(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Saldo envases inicial</label>
                  <input
                    type="number"
                    value={saldoEnvasesInicial}
                    onChange={(e) => setSaldoEnvasesInicial(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Deuda inicial ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={deudaInicial}
                    onChange={(e) => setDeudaInicial(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="rounded-xl bg-sky-600 hover:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition"
              >
                Guardar cliente
              </button>
            </form>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 overflow-x-auto">
              <h3 className="text-base font-bold text-white mb-4">Clientes, envases y cuentas pendientes</h3>
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Cliente</th>
                    <th className="py-2 pr-3">Teléfono</th>
                    <th className="py-2 pr-3">Dirección</th>
                    <th className="py-2 pr-3">Envases</th>
                    <th className="py-2">Deuda pendiente</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {clientes.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-medium">{c.nombres_completos}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-300">{c.numero_telefonico}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-300">{c.direccion}</td>
                      <td className="py-2.5 pr-3 text-sky-400 font-semibold">{c.saldo_envases ?? 0}</td>
                      <td className="py-2.5 font-bold text-amber-400">
                        ${Number(c.deuda_total || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pestaña 3: Pagos y notificaciones */}
        {pestana === 'pagos' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <form onSubmit={handleRegistrarPago} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-white">Registrar pago</h2>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Cliente *</label>
                <select
                  value={clienteIdPago}
                  onChange={(e) => setClienteIdPago(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                >
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombres_completos} (Deuda: ${Number(c.deuda_total || 0).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Monto pagado ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={montoPagado}
                    onChange={(e) => setMontoPagado(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">ID entrega (opcional)</label>
                  <input
                    type="number"
                    value={entregaIdPago}
                    onChange={(e) => setEntregaIdPago(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Método de pago</label>
                  <select
                    value={metodoPago}
                    onChange={(e) => setMetodoPago(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    <option value="efectivo">efectivo</option>
                    <option value="transferencia">transferencia</option>
                    <option value="tarjeta">tarjeta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Estado</label>
                  <select
                    value={estadoPago}
                    onChange={(e) => setEstadoPago(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    <option value="pagado">pagado</option>
                    <option value="confirmado">confirmado</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition"
              >
                Registrar pago
              </button>
            </form>

            <div className="space-y-6">
              <form onSubmit={handleCrearNotificacion} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-bold text-white">Notificar cuenta pendiente</h2>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Cliente</label>
                  <select
                    value={clienteIdNotif}
                    onChange={(e) => setClienteIdNotif(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombres_completos} (${Number(c.deuda_total || 0).toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Tipo de mensaje</label>
                  <input
                    type="text"
                    value={tipoMensaje}
                    onChange={(e) => setTipoMensaje(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-sky-600 hover:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition"
                >
                  Programar notificación
                </button>
              </form>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-sm font-bold text-white mb-3">Últimos pagos ({pagos.length})</h3>
                <ul className="space-y-2 text-xs max-h-48 overflow-y-auto">
                  {pagos.slice(0, 10).map((p) => (
                    <li key={p.id} className="flex justify-between bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                      <span>{clientesMap[p.cliente_id] || `Cliente #${p.cliente_id}`} · {p.metodo_pago}</span>
                      <span className="text-emerald-400 font-bold">${Number(p.monto_pagado || 0).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Pestaña 4: Solicitudes web */}
        {pestana === 'solicitudes' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 overflow-x-auto">
            <h2 className="text-lg font-bold text-white mb-4">Solicitudes desde la página web pública</h2>
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Tipo</th>
                  <th className="py-2 pr-3">Nombre</th>
                  <th className="py-2 pr-3">Teléfono</th>
                  <th className="py-2 pr-3">Dirección / Detalle</th>
                  <th className="py-2 pr-3">Estado</th>
                  <th className="py-2">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {solicitudes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-xs text-slate-400">
                      No hay solicitudes web registradas.
                    </td>
                  </tr>
                ) : (
                  solicitudes.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3 text-xs text-sky-300 font-semibold">{s.tipo_solicitud}</td>
                      <td className="py-2.5 pr-3 font-medium">{s.nombres_completos}</td>
                      <td className="py-2.5 pr-3 text-xs">{s.numero_telefonico}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-300">
                        <div>{s.direccion}</div>
                        {s.detalle_pedido && <div className="text-slate-400 mt-0.5">{s.detalle_pedido}</div>}
                      </td>
                      <td className="py-2.5 pr-3 text-xs">{s.estado}</td>
                      <td className="py-2.5 space-x-2">
                        <button
                          type="button"
                          onClick={() => handleActualizarSolicitud(s, 'aprobado')}
                          className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Aprobar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleActualizarSolicitud(s, 'rechazado')}
                          className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-300"
                        >
                          Rechazar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pestaña 5: Reportes */}
        {pestana === 'reportes' && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
              <h2 className="text-lg font-bold text-white">Reporte de ventas y entregas</h2>
              <p className="text-sm text-slate-300">
                Total entregas completadas: <strong className="text-white">{entregasCompletadas.length}</strong>
              </p>
              <p className="text-sm text-slate-300">
                Total botellones entregados:{' '}
                <strong className="text-sky-400">
                  {entregasCompletadas.reduce((acc, e) => acc + Number(e.botellones_entregados || 0), 0)}
                </strong>
              </p>
              <p className="text-sm text-slate-300">
                Entregas por fidelización (6.ª gratis):{' '}
                <strong className="text-emerald-400">
                  {entregasCompletadas.filter((e) => e.es_fidelizacion_gratis).length}
                </strong>
              </p>
              <p className="text-sm text-slate-300">
                Monto acumulado en entregas: <strong className="text-emerald-400">${totalVentas.toFixed(2)}</strong>
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
              <h2 className="text-lg font-bold text-white">Reporte de cuentas pendientes</h2>
              <p className="text-sm text-slate-300">
                Clientes con saldo pendiente:{' '}
                <strong className="text-amber-400">
                  {clientes.filter((c) => Number(c.deuda_total || 0) > 0).length}
                </strong>
              </p>
              <p className="text-sm text-slate-300">
                Monto total por cobrar: <strong className="text-amber-400">${totalDeuda.toFixed(2)}</strong>
              </p>
              <p className="text-sm text-slate-300">
                Notificaciones registradas: <strong className="text-sky-400">{notificaciones.length}</strong>
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}