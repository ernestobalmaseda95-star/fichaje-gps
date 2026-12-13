import { useEffect, useMemo, useState } from 'react'

// Demo de control horario con GPS.
// Todo se guarda en el navegador (localStorage) para que la demo funcione sin servidor.
// En un proyecto real, cada "guardar" sería una llamada a la API con PostgreSQL detrás.

const CLAVE = 'fichaje-gps-v1'

const INICIAL = {
  centros: [
    { id: 'c1', nombre: 'Oficina central', lat: 40.4168, lng: -3.7038, radio: 300 },
    { id: 'c2', nombre: 'Obra Calle Mayor', lat: 40.4155, lng: -3.7074, radio: 200 },
  ],
  trabajadores: [
    { id: 't1', nombre: 'Ana López', centro: 'c1' },
    { id: 't2', nombre: 'Carlos Ruiz', centro: 'c2' },
    { id: 't3', nombre: 'Marta Gil', centro: 'c2' },
  ],
  fichajes: [],
}

function cargar() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) ?? semilla()
  } catch {
    return semilla()
  }
}

// Fichajes de ejemplo de los últimos días para que el informe no salga vacío.
function semilla() {
  const datos = structuredClone(INICIAL)
  const hoy = new Date()
  for (let d = 1; d <= 6; d++) {
    const dia = new Date(hoy)
    dia.setDate(hoy.getDate() - d)
    if (dia.getDay() === 0 || dia.getDay() === 6) continue
    for (const t of datos.trabajadores) {
      const c = datos.centros.find((x) => x.id === t.centro)
      const entrada = new Date(dia)
      entrada.setHours(8, Math.floor(Math.random() * 20), 0, 0)
      const salida = new Date(dia)
      salida.setHours(16 + Math.floor(Math.random() * 2), Math.floor(Math.random() * 59), 0, 0)
      const fuera = Math.random() < 0.12
      for (const [tipo, fecha] of [['entrada', entrada], ['salida', salida]]) {
        datos.fichajes.push({
          id: crypto.randomUUID(),
          trabajador: t.id,
          centro: c.id,
          tipo,
          fecha: fecha.toISOString(),
          lat: c.lat + (fuera ? 0.01 : 0.0004),
          lng: c.lng + (fuera ? 0.01 : 0.0003),
          distancia: fuera ? 1400 : 50,
          dentro: !fuera,
        })
      }
    }
  }
  return datos
}

// Distancia en metros entre dos coordenadas (fórmula del haversine).
export function distanciaM(a, b) {
  const R = 6371000
  const rad = (g) => (g * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(h)))
}

const hora = (iso) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
const dia = (iso) => new Date(iso).toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: '2-digit' })
const horasMin = (ms) => `${Math.floor(ms / 3600000)} h ${String(Math.round((ms % 3600000) / 60000)).padStart(2, '0')} min`

export default function App() {
  const [datos, setDatos] = useState(cargar)
  const [vista, setVista] = useState('fichar')

  useEffect(() => localStorage.setItem(CLAVE, JSON.stringify(datos)), [datos])

  const reiniciar = () => {
    if (confirm('¿Borrar todos los datos de la demo y volver a los de ejemplo?')) setDatos(semilla())
  }

  return (
    <>
      <header className="app">
        <div>
          <h1>⏱ Control horario con GPS</h1>
          <p>Demo · fichaje con geolocalización y registro de jornada</p>
        </div>
        <nav className="pestanas">
          {[
            ['fichar', 'Fichar'],
            ['oficina', 'Oficina'],
            ['informe', 'Informe'],
          ].map(([id, txt]) => (
            <button key={id} aria-pressed={vista === id} onClick={() => setVista(id)}>
              {txt}
            </button>
          ))}
        </nav>
      </header>

      {vista === 'fichar' && <Fichar datos={datos} setDatos={setDatos} />}
      {vista === 'oficina' && <Oficina datos={datos} setDatos={setDatos} />}
      {vista === 'informe' && <Informe datos={datos} />}

      <footer className="app">
        Proyecto de demostración · React + Vite · Los datos se guardan solo en este navegador ·{' '}
        <button className="btn" onClick={reiniciar}>Reiniciar demo</button>
      </footer>
    </>
  )
}

function Fichar({ datos, setDatos }) {
  const [trabajadorId, setTrabajadorId] = useState(datos.trabajadores[0]?.id ?? '')
  const [estado, setEstado] = useState(null)
  const [cargando, setCargando] = useState(false)

  const trabajador = datos.trabajadores.find((t) => t.id === trabajadorId)
  const centro = datos.centros.find((c) => c.id === trabajador?.centro)
  const suyos = datos.fichajes.filter((f) => f.trabajador === trabajadorId).sort((a, b) => b.fecha.localeCompare(a.fecha))
  const ultimo = suyos[0]
  const siguiente = ultimo?.tipo === 'entrada' ? 'salida' : 'entrada'

  const registrar = (pos) => {
    const aqui = pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null
    const distancia = aqui && centro ? distanciaM(aqui, centro) : null
    const dentro = distancia !== null && distancia <= centro.radio
    setDatos((d) => ({
      ...d,
      fichajes: [
        ...d.fichajes,
        {
          id: crypto.randomUUID(),
          trabajador: trabajadorId,
          centro: centro?.id,
          tipo: siguiente,
          fecha: new Date().toISOString(),
          lat: aqui?.lat ?? null,
          lng: aqui?.lng ?? null,
          distancia,
          dentro,
        },
      ],
    }))
    setEstado(
      aqui
        ? dentro
          ? { ok: true, txt: `${siguiente === 'entrada' ? 'Entrada' : 'Salida'} registrada en ${centro.nombre} (a ${distancia} m).` }
          : { ok: false, txt: `Fichaje registrado, pero estás a ${distancia} m de ${centro.nombre} (radio ${centro.radio} m). La oficina lo verá marcado.` }
        : { ok: false, txt: 'Fichaje registrado sin ubicación (no diste permiso o el GPS no respondió).' },
    )
    setCargando(false)
  }

  const fichar = () => {
    setCargando(true)
    setEstado(null)
    if (!('geolocation' in navigator)) return registrar(null)
    navigator.geolocation.getCurrentPosition(registrar, () => registrar(null), { enableHighAccuracy: true, timeout: 10000 })
  }

  return (
    <div className="rejilla">
      <section className="tarjeta">
        <h2>App del trabajador</h2>
        <label>
          ¿Quién eres?
          <select value={trabajadorId} onChange={(e) => { setTrabajadorId(e.target.value); setEstado(null) }}>
            {datos.trabajadores.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </label>
        <p className="gris">
          Centro asignado: <strong>{centro?.nombre ?? '—'}</strong> · radio permitido {centro?.radio ?? '—'} m
        </p>
        <button className="btn pri grande" onClick={fichar} disabled={!trabajador || cargando}>
          {cargando ? 'Obteniendo ubicación…' : siguiente === 'entrada' ? '▶ Fichar entrada' : '■ Fichar salida'}
        </button>
        {estado && <p className={`aviso ${estado.ok ? 'ok' : 'mal'}`}>{estado.txt}</p>}
        <p className="gris">
          Consejo para probar: en la pestaña «Oficina» puedes poner un centro con tu ubicación actual para ver un fichaje «dentro del radio».
        </p>
      </section>

      <section className="tarjeta">
        <h2>Mis últimos fichajes</h2>
        <div className="tabla">
          <table>
            <thead><tr><th>Día</th><th>Tipo</th><th>Hora</th><th>Ubicación</th></tr></thead>
            <tbody>
              {suyos.slice(0, 8).map((f) => (
                <tr key={f.id}>
                  <td>{dia(f.fecha)}</td>
                  <td>{f.tipo}</td>
                  <td>{hora(f.fecha)}</td>
                  <td><Ubicacion f={f} /></td>
                </tr>
              ))}
              {!suyos.length && <tr><td colSpan="4" className="gris">Todavía no hay fichajes.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function Ubicacion({ f }) {
  if (f.lat == null) return <span className="chip neutro">sin GPS</span>
  const mapa = `https://www.google.com/maps?q=${f.lat},${f.lng}`
  return (
    <a href={mapa} target="_blank" rel="noreferrer">
      <span className={`chip ${f.dentro ? 'ok' : 'mal'}`}>{f.dentro ? 'en el centro' : `a ${f.distancia} m`}</span>
    </a>
  )
}

function Oficina({ datos, setDatos }) {
  const [nuevo, setNuevo] = useState({ nombre: '', centro: datos.centros[0]?.id ?? '' })
  const [centro, setCentro] = useState({ nombre: '', lat: '', lng: '', radio: 200 })
  const [aviso, setAviso] = useState('')

  const hoy = new Date().toDateString()
  const estadoDe = (t) => {
    const f = datos.fichajes.filter((x) => x.trabajador === t.id && new Date(x.fecha).toDateString() === hoy).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
    return f ? (f.tipo === 'entrada' ? ['trabajando', 'ok', f] : ['ha salido', 'neutro', f]) : ['sin fichar hoy', 'mal', null]
  }

  const anadirTrabajador = (e) => {
    e.preventDefault()
    if (!nuevo.nombre.trim()) return
    setDatos((d) => ({ ...d, trabajadores: [...d.trabajadores, { id: crypto.randomUUID(), nombre: nuevo.nombre.trim(), centro: nuevo.centro }] }))
    setNuevo({ ...nuevo, nombre: '' })
  }

  const usarMiUbicacion = () => {
    setAviso('Obteniendo ubicación…')
    navigator.geolocation?.getCurrentPosition(
      (p) => { setCentro((c) => ({ ...c, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })); setAviso('') },
      () => setAviso('No se pudo obtener la ubicación.'),
    )
  }

  const anadirCentro = (e) => {
    e.preventDefault()
    const lat = parseFloat(centro.lat), lng = parseFloat(centro.lng), radio = parseInt(centro.radio, 10)
    if (!centro.nombre.trim() || Number.isNaN(lat) || Number.isNaN(lng) || !(radio > 0)) return setAviso('Rellena nombre, coordenadas y radio.')
    setDatos((d) => ({ ...d, centros: [...d.centros, { id: crypto.randomUUID(), nombre: centro.nombre.trim(), lat, lng, radio }] }))
    setCentro({ nombre: '', lat: '', lng: '', radio: 200 })
    setAviso('')
  }

  const reasignar = (tid, cid) => setDatos((d) => ({ ...d, trabajadores: d.trabajadores.map((t) => (t.id === tid ? { ...t, centro: cid } : t)) }))

  return (
    <>
      <section className="tarjeta">
        <h2>Estado del equipo hoy</h2>
        <div className="tabla">
          <table>
            <thead><tr><th>Trabajador</th><th>Centro</th><th>Estado</th><th>Último fichaje</th></tr></thead>
            <tbody>
              {datos.trabajadores.map((t) => {
                const [txt, tipo, f] = estadoDe(t)
                return (
                  <tr key={t.id}>
                    <td>{t.nombre}</td>
                    <td>
                      <select value={t.centro} onChange={(e) => reasignar(t.id, e.target.value)}>
                        {datos.centros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                      </select>
                    </td>
                    <td><span className={`chip ${tipo}`}>{txt}</span></td>
                    <td>{f ? <>{hora(f.fecha)} · <Ubicacion f={f} /></> : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="rejilla">
        <form className="tarjeta" onSubmit={anadirTrabajador}>
          <h2>Nuevo trabajador</h2>
          <div className="fila">
            <label>Nombre<input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Nombre y apellidos" /></label>
            <label>Centro
              <select value={nuevo.centro} onChange={(e) => setNuevo({ ...nuevo, centro: e.target.value })}>
                {datos.centros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </label>
          </div>
          <p><button className="btn pri">Añadir</button></p>
        </form>

        <form className="tarjeta" onSubmit={anadirCentro}>
          <h2>Nuevo centro de trabajo</h2>
          <label>Nombre<input value={centro.nombre} onChange={(e) => setCentro({ ...centro, nombre: e.target.value })} placeholder="Ej.: Obra Avenida Sur" /></label>
          <div className="fila">
            <label>Latitud<input value={centro.lat} onChange={(e) => setCentro({ ...centro, lat: e.target.value })} inputMode="decimal" /></label>
            <label>Longitud<input value={centro.lng} onChange={(e) => setCentro({ ...centro, lng: e.target.value })} inputMode="decimal" /></label>
            <label>Radio (m)<input type="number" min="20" value={centro.radio} onChange={(e) => setCentro({ ...centro, radio: e.target.value })} /></label>
          </div>
          <p className="fila">
            <button type="button" className="btn" onClick={usarMiUbicacion}>📍 Usar mi ubicación</button>
            <button className="btn pri">Añadir centro</button>
          </p>
          {aviso && <p className="gris">{aviso}</p>}
        </form>
      </div>
    </>
  )
}

function Informe({ datos }) {
  const hoy = new Date()
  const [mes, setMes] = useState(`${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`)

  // Empareja entradas y salidas de cada trabajador y día para calcular horas.
  const filas = useMemo(() => {
    const porClave = new Map()
    for (const f of datos.fichajes) {
      if (!f.fecha.startsWith(mes)) continue
      const clave = `${f.trabajador}|${f.fecha.slice(0, 10)}`
      if (!porClave.has(clave)) porClave.set(clave, [])
      porClave.get(clave).push(f)
    }
    return [...porClave.entries()]
      .map(([clave, lista]) => {
        lista.sort((a, b) => a.fecha.localeCompare(b.fecha))
        const [tid, fecha] = clave.split('|')
        let ms = 0, abierta = null
        for (const f of lista) {
          if (f.tipo === 'entrada') abierta = f
          else if (abierta) { ms += new Date(f.fecha) - new Date(abierta.fecha); abierta = null }
        }
        const entrada = lista.find((f) => f.tipo === 'entrada')
        const salida = [...lista].reverse().find((f) => f.tipo === 'salida')
        return {
          clave,
          trabajador: datos.trabajadores.find((t) => t.id === tid)?.nombre ?? '—',
          fecha,
          entrada: entrada && hora(entrada.fecha),
          salida: salida && hora(salida.fecha),
          ms,
          incidencias: lista.filter((f) => !f.dentro).length,
        }
      })
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.trabajador.localeCompare(b.trabajador))
  }, [datos, mes])

  const totales = useMemo(() => {
    const t = new Map()
    for (const f of filas) t.set(f.trabajador, (t.get(f.trabajador) ?? 0) + f.ms)
    return [...t.entries()]
  }, [filas])

  const exportarCSV = () => {
    const cab = ['Trabajador', 'Fecha', 'Entrada', 'Salida', 'Horas', 'Fichajes fuera de radio']
    const lineas = filas.map((f) => [f.trabajador, f.fecha, f.entrada ?? '', f.salida ?? '', (f.ms / 3600000).toFixed(2).replace('.', ','), f.incidencias])
    const csv = [cab, ...lineas].map((l) => l.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(';')).join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `registro-jornada-${mes}.csv` })
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <section className="tarjeta">
        <div className="fila">
          <label>Mes<input type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></label>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button className="btn" onClick={() => window.print()}>🖨 Imprimir / PDF</button>
            <button className="btn pri" onClick={exportarCSV} disabled={!filas.length}>⬇ Exportar Excel (CSV)</button>
          </div>
        </div>
      </section>

      <div className="rejilla">
        {totales.map(([nombre, ms]) => (
          <section className="tarjeta" key={nombre}>
            <p className="gris">{nombre}</p>
            <p className="cifra">{horasMin(ms)}</p>
          </section>
        ))}
      </div>

      <section className="tarjeta">
        <h2>Registro diario de jornada</h2>
        <div className="tabla">
          <table>
            <thead><tr><th>Fecha</th><th>Trabajador</th><th>Entrada</th><th>Salida</th><th>Horas</th><th>Incidencias</th></tr></thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.clave}>
                  <td>{dia(f.fecha)}</td>
                  <td>{f.trabajador}</td>
                  <td>{f.entrada ?? '—'}</td>
                  <td>{f.salida ?? <span className="chip neutro">abierta</span>}</td>
                  <td>{horasMin(f.ms)}</td>
                  <td>{f.incidencias ? <span className="chip mal">{f.incidencias} fuera de radio</span> : <span className="chip ok">ok</span>}</td>
                </tr>
              ))}
              {!filas.length && <tr><td colSpan="6" className="gris">No hay fichajes en este mes.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
