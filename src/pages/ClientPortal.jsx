import { useEffect, useState, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function ClientPortal() {
  const navigate = useNavigate()
  const [cargando, setCargando] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [pestana, setPestana] = useState('entregas') // 'entregas' | 'botellones' | 'pagos' | 'promos'

  const [cliente, setCliente] = useState(null)
  const [fidelidad, setFidelidad] = useState({
    entregas_mes_actual: 0,
    faltan_para_gratis: 6,
    proxima_es_gratis: false,
  })
  const [entregas, setEntregas] = useState([])
  const [pagos, setPagos] = useState([])
  const [notificaciones, setNotificaciones] = useState([])
  const [promociones, setPromociones] = useState([])

  // Formulario de nueva solicitud de entrega
  const [botellonesSolicitados, setBotellonesSolicitados] = useState(1)
  const [observaciones, setObservaciones] = useState('')
  const [solicitando, setSolicitando] = useState(false)
  const [feedbackSolicitud, setFeedbackSolicitud] = useState('')

  const cargarPortalCliente = useCallback(async () => {
    setCargando(true)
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
        .single()

      if (cliError || !cli) {
        throw new Error('No se encontró la ficha de cliente vinculada a tu cuenta.')
      }

      setCliente(cli)

      const [
        { data: fidData },
        { data: entData },
        { data: pagData },
        { data: notifData },
        { data: promoData },
      ] = await Promise.all([
        supabase.rpc('estado_fidelizacion_cliente', { p_cliente_id: cli.id }),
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

      if (Array.isArray(fidData) && fidData[0]) {
        setFidelidad(fidData[0])
      } else if (fidData && typeof fidData === 'object') {
        setFidelidad(fidData)
      }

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
  }, [cargarPortalCliente])

  async function handleSolicitarEntrega(e) {
    e.preventDefault()
    setSolicitando(true)
    setFeedbackSolicitud('')
    setErrorMsg('')

    try {
      const { error } = await supabase.rpc('solicitar_entrega_cliente', {
        p_botellones: Number(botellonesSolicitados) || 1,
        p_observaciones: observaciones.trim() || null,
      })

      if (error) throw error

      setFeedbackSolicitud('¡Solicitud de entrega registrada! Quedará en estado solicitada hasta ser asignada.')
      setBotellonesSolicitados(1)
      setObservaciones('')
      await cargarPortalCliente()
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo enviar la solicitud de entrega.')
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
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <p className="text-sky-300 text-sm">Cargando tu portal de cliente...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Encabezado */}
      <header className="bg-slate-900 border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-sky-400 font-semibold">
              Portal de clientes
            </p>
            <h1 className="text-xl font-bold text-white">
              {cliente ? cliente.nombres_completos : 'Mi cuenta'}
            </h1>
            {cliente?.direccion && (
              <p className="text-xs text-slate-400 mt-0.5">{cliente.direccion}</p>
            )}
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

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        {errorMsg && (
          <div className="rounded-xl bg-red-950/70 border border-red-800 px-4 py-3 text-sm text-red-200">
            {errorMsg}
          </div>
        )}

        {/* Tarjetas de resumen y fidelización (6ta gratis por mes) */}
        <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <p className="text-xs text-slate-400 uppercase font-semibold">Saldo de envases / botellones</p>
            <p className="text-3xl font-extrabold text-sky-400 mt-2">
              {cliente?.saldo_envases ?? 0}
            </p>
            <p className="text-xs text-slate-400 mt-1">Envases en tu poder pendientes de devolución</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <p className="text-xs text-slate-400 uppercase font-semibold">Valores pendientes</p>
            <p className="text-3xl font-extrabold text-amber-400 mt-2">
              ${Number(cliente?.deuda_total || 0).toFixed(2)}
            </p>
            <p className="text-xs text-slate-400 mt-1">Saldo pendiente por cancelar</p>
          </div>

          <div className="bg-gradient-to-br from-sky-950 to-slate-900 border border-sky-800/70 rounded-2xl p-5 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
              <p className="text-xs text-sky-300 uppercase font-semibold">
                Tarjeta de fidelización (Mensual)
              </p>
              <span className="text-xs font-bold bg-sky-600/30 text-sky-200 px-2.5 py-0.5 rounded-full">
                {fidelidad.entregas_mes_actual || 0} / 6
              </span>
            </div>
            <p className="text-lg font-bold text-white mt-2">
              {fidelidad.proxima_es_gratis
                ? '¡Tu próxima entrega este mes es GRATIS!'
                : `Te faltan ${fidelidad.faltan_para_gratis ?? 6} entrega(s) este mes para la 6.ª gratis`}
            </p>
            <div className="mt-3 grid grid-cols-6 gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((paso) => {
                const completado = paso <= (fidelidad.entregas_mes_actual || 0)
                return (
                  <div
                    key={paso}
                    className={`h-7 rounded-lg flex items-center justify-center text-xs font-bold border ${
                      paso === 6
                        ? completado
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-slate-950/70 border-amber-500/50 text-amber-300'
                        : completado
                        ? 'bg-sky-600 border-sky-400 text-white'
                        : 'bg-slate-950/70 border-slate-800 text-slate-500'
                    }`}
                  >
                    {paso === 6 ? 'GRATIS' : paso}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Solicitar nueva entrega + Notificaciones */}
        <section className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h2 className="text-lg font-bold text-white">Solicitar nueva entrega</h2>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              Envía tu solicitud directamente a reparto.
            </p>

            <form onSubmit={handleSolicitarEntrega} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Cantidad de botellones</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={botellonesSolicitados}
                    onChange={(e) => setBotellonesSolicitados(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-300 mb-1">Observaciones / horario</label>
                  <input
                    type="text"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    placeholder="Ej. Entregar por la mañana, tengo 2 envases vacíos"
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>

              {feedbackSolicitud && (
                <div className="rounded-xl bg-emerald-950/70 border border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-200">
                  {feedbackSolicitud}
                </div>
              )}

              <button
                type="submit"
                disabled={solicitando}
                className="rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition"
              >
                {solicitando ? 'Solicitando...' : 'Solicitar entrega'}
              </button>
            </form>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h2 className="text-lg font-bold text-white mb-3">Notificaciones</h2>
            {notificaciones.length === 0 ? (
              <p className="text-xs text-slate-400">No tienes notificaciones registradas.</p>
            ) : (
              <ul className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {notificaciones.map((n) => (
                  <li key={n.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sky-300">{n.tipo_mensaje || 'Aviso'}</span>
                      <span className="text-slate-400">{n.estado_envio || ''}</span>
                    </div>
                    {n.fecha_programada && (
                      <p className="text-slate-500 mt-1">Programada: {String(n.fecha_programada).slice(0, 16)}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Pestañas de Historial */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-4 mb-5">
            {[
              { id: 'entregas', label: 'Pedidos y compras' },
              { id: 'botellones', label: 'Historial de botellones' },
              { id: 'pagos', label: 'Historial de pagos' },
              { id: 'promos', label: 'Promociones' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPestana(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                  pestana === tab.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {pestana === 'entregas' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Fecha</th>
                    <th className="py-2.5 pr-4">Estado</th>
                    <th className="py-2.5 pr-4">Botellones</th>
                    <th className="py-2.5 pr-4">Monto</th>
                    <th className="py-2.5">Fidelización</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {entregas.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400 text-xs">
                        Aún no tienes entregas o pedidos registrados.
                      </td>
                    </tr>
                  ) : (
                    entregas.map((e) => (
                      <tr key={e.id}>
                        <td className="py-3 pr-4 text-xs text-slate-300">
                          {e.fecha_visita ? String(e.fecha_visita).slice(0, 10) : '-'}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-sky-300">
                            {e.estado_entrega || 'registrada'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-semibold">{e.botellones_entregados ?? 0}</td>
                        <td className="py-3 pr-4 text-emerald-400 font-semibold">
                          ${Number(e.monto_total || 0).toFixed(2)}
                        </td>
                        <td className="py-3 text-xs">
                          {e.es_fidelizacion_gratis ? (
                            <span className="text-emerald-400 font-bold">6.ª gratis aplicada</span>
                          ) : (
                            <span className="text-slate-500">Normal</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {pestana === 'botellones' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Fecha</th>
                    <th className="py-2.5 pr-4">Entregados</th>
                    <th className="py-2.5 pr-4">Envases devueltos</th>
                    <th className="py-2.5">Diferencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {entregas.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400 text-xs">
                        Sin movimientos de botellones todavía.
                      </td>
                    </tr>
                  ) : (
                    entregas.map((e) => {
                      const diff = (e.botellones_entregados || 0) - (e.envases_devueltos || 0)
                      return (
                        <tr key={e.id}>
                          <td className="py-3 pr-4 text-xs text-slate-300">
                            {e.fecha_visita ? String(e.fecha_visita).slice(0, 10) : '-'}
                          </td>
                          <td className="py-3 pr-4 text-sky-300 font-semibold">+{e.botellones_entregados || 0}</td>
                          <td className="py-3 pr-4 text-amber-300 font-semibold">-{e.envases_devueltos || 0}</td>
                          <td className="py-3 text-xs font-bold">{diff >= 0 ? `+${diff}` : diff}</td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {pestana === 'pagos' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-4">Fecha</th>
                    <th className="py-2.5 pr-4">Monto</th>
                    <th className="py-2.5 pr-4">Método</th>
                    <th className="py-2.5">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {pagos.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400 text-xs">
                        No hay pagos registrados aún.
                      </td>
                    </tr>
                  ) : (
                    pagos.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 text-xs text-slate-300">
                          {p.fecha_pago ? String(p.fecha_pago).slice(0, 10) : '-'}
                        </td>
                        <td className="py-3 pr-4 text-emerald-400 font-bold">
                          ${Number(p.monto_pagado || 0).toFixed(2)}
                        </td>
                        <td className="py-3 pr-4 text-xs">{p.metodo_pago || '-'}</td>
                        <td className="py-3 text-xs text-sky-300">{p.estado_pago || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {pestana === 'promos' && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-slate-950 border border-sky-800/60 rounded-xl p-4">
                <p className="text-xs text-sky-400 font-bold uppercase">Fidelización activa</p>
                <h3 className="text-base font-bold text-white mt-1">6.ª entrega gratis por mes</h3>
                <p className="text-xs text-slate-300 mt-1">
                  Completa 6 entregas en el mes calendario y la sexta se registra sin costo.
                </p>
              </div>
              {promociones.map((pr) => (
                <div key={pr.id} className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <h3 className="text-base font-bold text-white">{pr.titulo}</h3>
                  <p className="text-xs text-slate-300 mt-1">{pr.descripcion}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}