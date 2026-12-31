'use strict';
/* ========== Fechas ========== */
const DIA = 864e5;
const num = iso => Date.parse(iso + 'T00:00:00Z') / DIA;
const iso = n => new Date(n * DIA).toISOString().slice(0, 10);
const hoyISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const INICIO = num('2026-12-01');
const fechaCorta = f => new Date(f + 'T12:00').toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });

/* ========== Cuadrillas (planilla diciembre 2026) ==========
   ancla = primer franco de la serie nueva; turnos = hora de inicio, en orden de rotación */
const CUADRILLAS = [
  { id: 'u1', zona: 'urbano', ancla: '2026-12-21', turnos: [18, 12, 6, 0], gente: ['Telechea', 'Mario'] },
  { id: 'u2', zona: 'urbano', ancla: '2026-12-22', turnos: [12, 6, 0, 18], gente: ['Blanco R.', 'Milan'] },
  { id: 'u3', zona: 'urbano', ancla: '2026-12-23', turnos: [6, 0, 18, 12], gente: ['Porchlile', 'Alberto'] },
  { id: 'u4', zona: 'urbano', ancla: '2026-12-24', turnos: [0, 18, 12, 6], gente: ['Caro J.', 'Najurieta'] },
  { id: 'r1', zona: 'rural', ancla: '2026-12-25', turnos: [16, 8], gente: ['Gorosito', 'García F.'] },
  { id: 'x', zona: '4x2', ancla: '2026-12-27', turnos: [18, 12, 6, 0], gente: ['Noya', 'Cagni P.'] },
  { id: 'r2', zona: 'rural', ancla: '2026-12-26', turnos: [8, 16], gente: ['Blanco J.L.', 'Maza H.'] },
  { id: 't1', zona: 'tel', p: 34, nf: 5, ancla: '2026-12-03', turnos: [18, 12, 6, 0], gente: ['Luciano J.'] },
  { id: 't2', zona: 'tel', p: 34, nf: 5, ancla: '2026-12-04', turnos: [12, 6, 0, 18], gente: ['Vivas E.'] },
  { id: 't3', zona: 'tel', p: 34, nf: 5, ancla: '2026-12-05', turnos: [6, 0, 18, 12], gente: ['Marcone P.'] },
  { id: 't4', zona: 'tel', p: 34, nf: 5, ancla: '2026-12-06', turnos: [0, 18, 12, 6], gente: ['Cardoso L.'] },
  { id: 't5', zona: 'tel', p: 34, nf: 5, ancla: '2026-12-07', turnos: [0, 18, 12, 6], gente: ['Eizaguirre C.'], manual: true, comodin: true },
  { id: 't6', zona: 'tel', p: 34, nf: 5, ancla: '2026-12-08', turnos: [6, 18], gente: ['Pereyra E.'], manual: true, fijos: { '2026-12-02': false, '2026-12-03': true } },
  { id: 'v', zona: 'vacaciones', gente: ['Cardoso J.'] }
];
const cuadrilla = id => CUADRILLAS.find(c => c.id === id);

/* Franco: 7 veces el mismo día y después se adelanta uno (ciclo de 48 días) */
const esFranco = (c, n) => { const fijo = c.fijos && c.fijos[iso(n)]; if (fijo !== undefined) return fijo; const r = ((n - num(c.ancla)) % (c.p || 48) + (c.p || 48)) % (c.p || 48); return r <= 7 * ((c.nf || 7) - 1) && r % 7 === 0; };

const francosHasta = (c, n) => { const d = n - num(c.ancla), p = c.p || 48, k = c.nf || 7, q = Math.floor(d / p), r = d - p * q; return k * q + (r ? Math.min(Math.floor((r - 1) / 7) + 1, k) : 0); };

/* Turno de una cuadrilla: hora de inicio, 'F' franco, o null sin datos */
function turnoCuadrilla(c, n) {
  if (n < INICIO) return null;
  if (c.id === 'v') return turnoCuadrilla(cuadrilla('t6'), n); // Cardoso J.: mismo horario que Pereyra cuando no está cubriendo
  if (esFranco(c, n)) return 'F';
  if (c.manual) { // S/G: 2 días tras el franco; 1 solo en la semana corta
    const d = ((n - num(c.ancla)) % 34 + 34) % 34;
    if (c.comodin && [1, 2, 8, 9, 15, 16, 22, 23, 29].includes(d)) return 'SG';
  }
  const pasados = francosHasta(c, n) - francosHasta(c, INICIO);
  if (c.id === 'x' && (esFranco(c, n + 1) || esFranco(c, n + 2))) return [16, 8][pasados % 2];
  return c.turnos[pasados % c.turnos.length];
}

/* ========== Datos: en este celular, o compartidos con Firebase ========== */
const CLAVE = 'guardia-v2';
const NUBE = !!(window.FIREBASE_CONFIG && window.firebase);
const BASE = [];
CUADRILLAS.forEach(c => c.gente.forEach((nombre, i) => BASE.push({
  id: c.id + '-' + i, cuadrilla: c.id, rol: c.zona === 'tel' ? 'telefonista' : i ? 'ayudante' : 'oficial', nombre,
  usuario: nombre.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()
})));
const todas = () => [...BASE, ...datos.movimientos.filter(m => m.alta).map(m => ({ id: m.persona, nombre: m.nombre, usuario: m.usuario, desde: m.desde }))];
const persona = id => todas().find(u => u.id === id) || { id, nombre: '(borrado)', usuario: '' };
/* Guardia y puesto de una persona en una fecha; null si no estaba o ya se fue */
function est(u, f) {
  let e = u.cuadrilla ? { g: u.cuadrilla, rol: u.rol } : null;
  datos.movimientos.filter(m => m.persona === u.id && m.desde <= f).sort((a, b) => a.desde.localeCompare(b.desde) || a.id.localeCompare(b.id))
    .forEach(m => { e = m.guardia === 'baja' ? null : { g: m.guardia, rol: m.rol }; });
  return e;
}
const activos = (f = hoyISO()) => todas().filter(u => est(u, f));
// Cada período lleva el nombre del mes en que empieza (ej.: diciembre = 11/12 al 20/01)
const corte = m => m === 6 || m === 12 ? 10 : m === 2 ? 19 : 20; // día en que cierra, según el mes calendario
function periodo(f) { const [a, m, d] = f.split('-').map(Number); return new Date(Date.UTC(a, m - 1 + (d > corte(m) ? 0 : -1), 1)).toISOString().slice(0, 7); }
const enPer = (f, mes) => periodo(f).startsWith(mes);
const rangoPeriodo = mes => { const [a, m] = mes.split('-').map(Number), sig = m === 12 ? 1 : m + 1, dos = n => String(n).padStart(2, '0'); return `${corte(m) + 1}/${dos(m)} al ${corte(sig)}/${dos(sig)}`; };
const rangoBase = mes => {
  const [a, m] = mes.split('-').map(Number);
  const inicio = new Date(Date.UTC(a, m - 1, corte(m) + 1));
  const fin = new Date(Date.UTC(a, m, corte(m === 12 ? 1 : m + 1)));
  return { desde: inicio.toISOString().slice(0, 10), hasta: fin.toISOString().slice(0, 10) };
};
const rangoPersonal = (id, mes) => {
  const guardado = datos.periodos.find(x => x.persona === id && x.mes === mes);
  return guardado ? { desde: guardado.desde, hasta: guardado.hasta } : rangoBase(mes);
};
const dentroRango = (fecha, rango) => fecha >= rango.desde && fecha <= rango.hasta;
const delMes = mes => todas().filter(u => datos.registros.some(r => r.persona === u.id && enPer(r.fecha, mes)) || Array.from({ length: 31 }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`).some(f => est(u, f)));
const correo = usuario => usuario + '@guardia.local';
const datos = { registros: [], vacaciones: [], cierres: [], movimientos: [], cambios: [], horarios: [], periodos: [], auditoria: [], claves: {} };
let db = null, auth = null, escuchas = [], auditoriaInicializada = false;
if (NUBE) {
  firebase.initializeApp(window.FIREBASE_CONFIG);
  auth = firebase.auth(); db = firebase.firestore();
  db.enablePersistence().catch(() => {});
} else {
  try { Object.assign(datos, JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch (e) { /* sin almacenamiento */ }
}
const guardarLocal = () => { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (e) { aviso('No se pudo guardar en este navegador'); } };
const fallo = () => aviso('No se pudo guardar en la nube. Revisá los permisos.');
function registrarAuditoria(accion, coleccion, id, detalle = '') {
  const evento = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), accion, coleccion, elemento: id, detalle: String(detalle || '').slice(0, 180), persona: yo ? yo.id : '', nombre: yo ? yo.nombre : 'Sistema', fecha: new Date().toISOString() };
  if (NUBE && auth.currentUser) db.collection('auditoria').doc(evento.id).set({ ...evento, autor: auth.currentUser.email, creado: firebase.firestore.FieldValue.serverTimestamp() }).catch(() => {});
  else { datos.auditoria.unshift(evento); datos.auditoria = datos.auditoria.slice(0, 500); guardarLocal(); }
}
function agregar(col, obj) {
  const id = obj.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const doc = { ...obj, id };
  if (NUBE) { db.collection(col).doc(id).set({ ...doc, autor: auth.currentUser.email, creadoPor: obj.creadoPor || auth.currentUser.email, actualizado: firebase.firestore.FieldValue.serverTimestamp() }).then(() => registrarAuditoria('Creó', col, id, obj.persona ? persona(obj.persona).nombre : '')).catch(fallo); return; }
  datos[col].push(doc); guardarLocal(); registrarAuditoria('Creó', col, id, obj.persona ? persona(obj.persona).nombre : '');
}
function actualizarDocumento(col, id, cambios) {
  const anterior = (datos[col] || []).find(x => x.id === id) || {};
  const doc = { ...anterior, ...cambios, id };
  if (NUBE) { db.collection(col).doc(id).set({ ...doc, autor: auth.currentUser.email, creadoPor: anterior.creadoPor || anterior.autor || auth.currentUser.email, actualizado: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }).then(() => registrarAuditoria('Modificó', col, id, doc.persona ? persona(doc.persona).nombre : '')).catch(fallo); return; }
  datos[col] = (datos[col] || []).map(x => x.id === id ? doc : x); guardarLocal(); registrarAuditoria('Modificó', col, id, doc.persona ? persona(doc.persona).nombre : '');
}
function quitar(col, id) {
  if (NUBE) { db.collection(col).doc(id).delete().then(() => registrarAuditoria('Eliminó', col, id)).catch(fallo); return; }
  datos[col] = datos[col].filter(x => x.id !== id); guardarLocal(); registrarAuditoria('Eliminó', col, id);
}
const pendientes = {};
function estadoSync() {
  const el = $('#sync');
  if (el) el.textContent = Object.values(pendientes).some(Boolean) ? ' · ⏳ pendiente de subir' : navigator.onLine === false ? ' · sin señal' : NUBE ? ' · ✓ guardado en la nube' : '';
}
window.addEventListener('online', estadoSync); window.addEventListener('offline', estadoSync);
function escuchar() {
  const partes = {};
  const oir = (clave, col, consulta) => consulta.onSnapshot({ includeMetadataChanges: true }, s => {
    pendientes[clave] = s.metadata.hasPendingWrites;
    if (col === 'cierres' && !s.metadata.fromCache && !datos.cierresListos) { datos.cierresListos = true; setTimeout(mostrarClima); } // antes del corte por "sin cambios"
    if (partes[clave] && !s.docChanges().length) return estadoSync();
    partes[clave] = s.docs.map(d => d.data());
    
    datos[col] = [...new Map(Object.keys(partes).filter(k => k.startsWith(col)).flatMap(k => partes[k]).map(x => [x.id, x])).values()];
    if (col === 'auditoria') {
      if (auditoriaInicializada && 'Notification' in window && Notification.permission === 'granted') {
        s.docChanges().filter(c => c.type === 'added').forEach(c => { const a = c.doc.data(); if (yo && a.persona !== yo.id) { try { new Notification('Guardia Reclamos', { body: `${a.nombre || 'Un integrante'} ${a.accion || 'actualizó'} ${a.detalle || a.coleccion || 'un registro'}` }); } catch (e) {} } });
      }
      auditoriaInicializada = true;
    }
    if (col === 'movimientos') identificar();
    if (yo && vista !== 'cargar' && !(vista === 'guardias' && formTocado)) render();
    else if (yo && vista === 'cargar') actualizarCarga();
    estadoSync();
  }, e => console.warn('Sin permiso para leer ' + col, e.code)); // sin cartel; revisar las reglas de Firestore
  const email = auth.currentUser && auth.currentUser.email;
  const reg = db.collection('registros').where('autor', '==', email);
  escuchas = [oir('registros-propios', 'registros', reg),
    oir('cierres-propios', 'cierres', db.collection('cierres').where('autor', '==', email)),
    oir('periodos-propios', 'periodos', db.collection('periodos').where('autor', '==', email)),
    ...['vacaciones', 'movimientos', 'cambios', 'horarios', 'auditoria'].map(c => oir(c, c, db.collection(c).where('autor', '==', email)))]; // cada uno ve solo sus cambios
}
const cerrado = (id, mes) => datos.cierres.some(c => c.id === id + '_' + mes);

/* Turno real de una persona, contando vacaciones ('V') */
function turnoSinCambios(u, f) {
  const e = est(u, f);
  if (!e) return null;
  const enRango = v => f >= v.desde && f <= v.hasta;
  if (datos.vacaciones.some(v => v.titular === u.id && enRango(v))) return 'V';
  const reemplazo = datos.vacaciones.find(v => v.cubre === u.id && enRango(v));
  const g = reemplazo ? (est(persona(reemplazo.titular), f) || e).g : e.g;
  return turnoCuadrilla(cuadrilla(g), num(f));
}
const enLicencia = (u, f) => datos.registros.some(r => r.tipo === 'licencia' && r.persona === u.id && f >= r.fecha && f <= r.hasta);
const turno = (u, f) => enLicencia(u, f) ? 'L' : turnoProgramado(u, f);
function turnoProgramado(u, f) {
  const h = datos.horarios.find(x => x.persona === u.id && x.fecha === f);
  if (h) return h.turno;
  const c = datos.cambios.find(x => x.fecha === f && (x.a === u.id || x.b === u.id));
  return turnoSinCambios(c ? persona(c.a === u.id ? c.b : c.a) : u, f);
}
const hh = h => String(h % 24).padStart(2, '0') + ':00';
const textoTurno = t => t === 'F' ? 'Franco' : t === 'V' ? 'Vacaciones' : t === 'L' ? 'Licencia médica' : t === null ? 'Sin turno' : t === 'SG' ? 'Comodín (S/G)' : t === 'M' ? 'Sin elegir' : `${t} a ${t + 6}`;
function cuadrillaEsRural(t) { return t === 8 || t === 16; }

/* ========== Cálculo de horas ========== */
const minutos = s => +s.slice(0, 2) * 60 + +s.slice(3);
const redondear = m => Math.floor(m / 60) + (m % 60 >= 45 ? 1 : m % 60 >= 20 ? .5 : 0);

// Dos cosas distintas: si en el día trabajás menos de 2 h en franco son horas franco (se miden en horas);
// desde 2 h es 1 franco compensatorio (se cuenta por cantidad, no en horas)
const MINIMO_FRANCO = 2;
const nFrancos = n => `${n} ${n === 1 ? 'franco compensatorio' : 'francos compensatorios'}`;
const celdaFranco = (francos, horas, extra = '') => `<div><b>${francos}</b><span>${francos === 1 ? 'franco comp.' : 'francos comp.'}${extra}<br>Horas franco: ${fmt(horas)}</span></div>`;

// Horas de un registro. "franco" = horas trabajadas que dan franco compensatorio
function horasDe(r) {
  const res = { h50: 0, h100: 0, franco: 0 };
  const u = persona(r.persona), t = turno(u, r.fecha);
  const enFranco = (r.horario ? turnoSinCambios(u, r.fecha) : t) === 'F';
  const duracion = (minutos(r.salida) - minutos(r.entrada) + 1440) % 1440;
  // Venir en el franco: todo al 100% y suma franco
  if (enFranco) { res.h100 = res.franco = redondear(duracion); res.causa = 'Trabajaste en tu franco'; return res; }
  if (typeof t !== 'number') return res;
  const saleDeFranco = turno(u, iso(num(r.fecha) + 1)) === 'F';
  // Al volver del franco, lo trabajado antes de la hora del turno propio todavía es franco
  const volvioDeFranco = turno(u, iso(num(r.fecha) - 1)) === 'F';
  let antes = 0;
  if (volvioDeFranco && minutos(r.entrada) < t * 60) antes = Math.min(duracion, t * 60 - minutos(r.entrada));
  let desde, largo, despues;
  if (r.tipo === 'cobertura') {
    desde = minutos(r.entrada) + antes; largo = duracion - antes;
    despues = minutos(r.entrada) === ((t + 6) % 24) * 60;
  } else {
    const dif = ((minutos(r.salida) - (t + 6) * 60) % 1440 + 2160) % 1440 - 720;
    desde = (t + 6) * 60; largo = Math.max(0, dif);
    despues = true;
  }
  const previo = redondear(antes), extra = redondear(largo);
  res.h100 = previo; res.franco = previo;
  if (previo) res.causa = 'Entraste antes de tu turno al volver del franco';
  // Pasarse del turno entrando en el franco
  if (saleDeFranco && despues) { res.h100 += extra; res.franco += extra; if (extra && !previo) res.causa = 'Te pasaste del turno entrando en tu franco'; return res; }
  // De 21 a 06 siempre al 100
  let noche = 0;
  if (extra) for (let i = 0; i < largo; i++) { const m = (desde + i) % 1440; if (m >= 1260 || m < 360) noche++; }
  const alCien = Math.min(extra, redondear(noche));
  res.h100 += alCien; res.h50 = extra - alCien;
  return res;
}
function calcular(r) {
  // saldo y usado = horas franco; francos y francosUsados = cantidad de francos compensatorios
  const res = { h50: 0, h100: 0, saldo: 0, usado: 0, francos: 0, francosUsados: 0 };
  if (r.tipo === 'retiro') {
    // los retiros anteriores solo guardaban horas: 6 h era un franco entero
    res.francosUsados = r.francos ?? (r.horas >= 6 ? 1 : 0);
    res.usado = r.francos === undefined && res.francosUsados ? 0 : r.horas || 0;
    return res;
  }
  if (r.tipo === 'licencia') return res;
  const h = horasDe(r);
  res.h50 = h.h50; res.h100 = h.h100;
  if (!h.franco) return res;
  // Se junta todo lo del mismo día: como máximo un franco por día
  const otros = datos.registros.filter(x => x !== r && (!r.id || x.id !== r.id) && x.persona === r.persona && x.fecha === r.fecha && (x.tipo === 'turno' || x.tipo === 'cobertura'))
    .map(x => ({ x, h: horasDe(x).franco })).filter(o => o.h);
  const antes = r.id ? otros.filter(o => o.x.entrada < r.entrada || (o.x.entrada === r.entrada && o.x.id < r.id)) : otros;
  const suma = lista => lista.reduce((n, o) => n + o.h, 0);
  if (suma(otros) + h.franco < MINIMO_FRANCO) res.saldo = h.franco;
  else if (r.id ? !antes.length : suma(otros) < MINIMO_FRANCO) res.francos = 1;
  return res;
}
// Cada franco compensatorio con su origen; al usar uno se descuenta primero el más antiguo
function historialFrancos(id) {
  const orden = (a, b) => a.fecha.localeCompare(b.fecha) || String(a.entrada || '').localeCompare(String(b.entrada || ''));
  const mios = datos.registros.filter(r => r.persona === id).sort(orden);
  const ganados = mios.filter(r => calcular(r).francos).map(r => {
    const delDia = mios.filter(x => x.fecha === r.fecha && (x.tipo === 'turno' || x.tipo === 'cobertura') && horasDe(x).franco);
    return { fecha: r.fecha, horarios: delDia.map(x => `${x.entrada} a ${x.salida}`).join(' y '), causa: [...new Set(delDia.map(x => horasDe(x).causa))].join('. '), usado: null };
  });
  const sinOrigen = [];
  let libre = 0, previos = francosPrevios(id);
  mios.filter(r => r.tipo === 'retiro').forEach(r => {
    for (let i = 0; i < calcular(r).francosUsados; i++) previos ? previos-- : ganados[libre] ? ganados[libre++].usado = r.fecha : sinOrigen.push(r.fecha);
  });
  return { ganados, sinOrigen };
}
// Francos que el usuario ya tenía antes de usar la app (los carga a mano)
const idFrancosPrevios = id => `francos_${id}`;
const francosPrevios = id => (datos.cierres.find(c => c.id === idFrancosPrevios(id)) || {}).cantidad || 0;
function totales(id, mes, rango = null) {
  const s = { h50: 0, h100: 0, saldo: 0, usado: 0, francos: 0, francosUsados: 0 };
  datos.registros.filter(r => r.persona === id && (rango ? dentroRango(r.fecha, rango) : (!mes || enPer(r.fecha, mes))))
    .forEach(r => { const c = calcular(r); for (const k in s) s[k] += c[k]; });
  if (!mes && !rango) s.francos += francosPrevios(id); // solo en el saldo total, no en un período
  return s;
}
function guardarPeriodo() {
  const f = $('#f-periodo');
  if (!f) return;
  const desde = f.elements.desde.value, hasta = f.elements.hasta.value;
  if (!desde || !hasta || desde > hasta) return aviso('Revisá las fechas: el inicio debe ser anterior al final.');
  const id = yo.id + '_' + mesVisto;
  const doc = { id, persona: yo.id, mes: mesVisto, desde, hasta };
  datos.periodos = datos.periodos.filter(x => x.id !== id);
  datos.periodos.push(doc);
  if (NUBE) db.collection('periodos').doc(id).set({ ...doc, autor: auth.currentUser.email, actualizado: firebase.firestore.FieldValue.serverTimestamp() }).then(() => registrarAuditoria('Modificó', 'periodos', id, persona(yo.id).nombre)).catch(fallo);
  else { guardarLocal(); registrarAuditoria('Modificó', 'periodos', id, persona(yo.id).nombre); }
  aviso('Período actualizado');
  render();
}
const fmt = h => String(h).replace('.', ',') + ' h';

/* Puestos sin nadie en un día */
function sinCubrir(f, tel) {
  if (num(f) < INICIO) return [];
  if (tel) {
    const hay = activos(f).filter(u => est(u, f).rol === 'telefonista').map(u => turno(u, f));
    return [0, 6, 12, 18].filter(h => !hay.includes(h)).map(h => `${h} a ${h + 6}`);
  }
  const hay = { urbano: new Set(), rural: new Set() };
  activos(f).filter(u => est(u, f).rol === 'oficial').forEach(u => {
    const t = turno(u, f);
    if (typeof t === 'number') hay[cuadrillaEsRural(t) ? 'rural' : 'urbano'].add(t);
  });
  return [...[0, 6, 12, 18].filter(h => !hay.urbano.has(h)), ...[8, 16].filter(h => !hay.rural.has(h))].map(h => `${h} a ${h + 6}`);
}

/* A quién le corresponde una falta */
function reemplazos(ausente, f) {
  const t = turnoProgramado(ausente, f);
  if (typeof t !== 'number') return null;
  const rol = est(ausente, f).rol;
  const pares = activos(f).filter(u => est(u, f).rol === rol && u.id !== ausente.id);
  const rural = cuadrillaEsRural(t);
  const conTurno = h => pares.filter(u => turno(u, f) === h);
  const cruzado = rural ? conTurno(t === 8 ? 16 : 8) : conTurno((t + 12) % 24);
  return {
    t, rural, cruzado,
    antes: rural ? [] : turno(ausente, f) === 0 ? pares.filter(u => turno(u, iso(num(f) - 1)) === 18) : conTurno(t - 6),
    despues: rural ? [] : t === 18 ? pares.filter(u => turno(u, iso(num(f) + 1)) === 0) : conTurno(t + 6),
    francos: pares.filter(u => turno(u, f) === 'F')
  };
}

/* ========== Interfaz ========== */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HORARIOS = [0, 6, 12, 18, 8, 16];
const rango = t => `${String(t).padStart(2, '0')} a ${String(t + 6).padStart(2, '0')}`;
let formTocado = false;
let yo = null, vista = 'inicio', mesVisto, temporizador, instalador = null;
let turnoIngreso = Math.floor(new Date().getHours() / 6) * 6;
function aviso(txt) {
  const t = $('#toast'); t.textContent = txt; t.classList.add('ver');
  clearTimeout(temporizador); temporizador = setTimeout(() => t.classList.remove('ver'), 3200);
}
const opciones = (lista, sel, f = hoyISO()) => lista.map(u => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${esc(u.nombre)}${est(u, f) ? ` (${est(u, f).rol})` : ''}</option>`).join('');
const MESES = 'Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre'.split(' ');
const clase = t => t === 'F' ? 'F' : t === 'V' ? 'V' : t === 'L' ? 'L' : t === null ? '' : 't' + t;
const corto = t => t === 'F' ? 'F' : t === 'V' ? 'Vac.' : t === 'L' ? 'Lic.' : t === null ? '—' : t === 'SG' ? 'S/G' : t === 'M' ? 'A elegir' : t + ' a ' + (t + 6);
const nombreGuardia = g => ({ u1: 'Urbana (Telechea)', u2: 'Urbana (Blanco R.)', u3: 'Urbana (Porchlile)', u4: 'Urbana (Caro)', r1: 'Rural (Gorosito)', r2: 'Rural (Blanco J.L.)', x: '4x2', v: 'Cubre vacaciones', t1: 'Telefonista (Luciano)', t2: 'Telefonista (Vivas)', t3: 'Telefonista (Marcone)', t4: 'Telefonista (Cardoso)', t5: 'Telefonista (Eizaguirre)', t6: 'Telefonista (Pereyra)' })[g];
/* Feriados nacionales: fijos, Semana Santa, Carnaval y trasladables */
const cacheFeriados = {};
function feriados(a) {
  if (cacheFeriados[a]) return cacheFeriados[a];
  const g = a % 19, b = Math.floor(a / 100), c = a % 100, h = (19 * g + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((g + 11 * h + 22 * l) / 451);
  const pascua = Date.UTC(a, Math.floor((h + l - 7 * m + 114) / 31) - 1, (h + l - 7 * m + 114) % 31 + 1) / DIA;
  const set = new Set(['01-01', '03-24', '04-02', '05-01', '05-25', '06-20', '07-09', '12-08', '12-25'].map(x => a + '-' + x));
  [-48, -47, -2].forEach(d => set.add(iso(pascua + d)));
  ['06-17', '08-17', '10-12', '11-20'].forEach(x => {
    const n = num(a + '-' + x), dia = new Date(n * DIA).getUTCDay();
    set.add(iso(n + (dia === 2 ? -1 : dia === 3 ? -2 : dia === 4 ? 4 : dia === 5 ? 3 : 0)));
  });
  return cacheFeriados[a] = set;
}
const esFeriado = f => feriados(+f.slice(0, 4)).has(f);
const nombreMes = m => { const s = new Date(m + '-15T12:00').toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
const mesActual = () => periodo(hoyISO()) < '2026-11' ? '2026-11' : periodo(hoyISO());
const selectorMes = () => {
  const [a, m] = mesVisto.split('-').map(Number);
  return `<div class="mes-nav no-print"><button class="btn linea chico" data-mes="-1" aria-label="Mes anterior">‹</button>
    <select id="sel-mes" aria-label="Mes">${MESES.map((n, i) => `<option value="${String(i + 1).padStart(2, '0')}" ${i + 1 === m ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <select id="sel-anio" aria-label="Año">${Array.from({ length: 75 }, (_, i) => 2026 + i).map(y => `<option ${y === a ? 'selected' : ''}>${y}</option>`).join('')}</select>
    <button class="btn linea chico" data-mes="1" aria-label="Mes siguiente">›</button></div>`;
};

/* ---------- Ingreso ---------- */
function deGuardia() {
  const f = hoyISO();
  // Los telefonistas sin guardia (S/G) aparecen en todos los horarios, menos en los rurales (8 y 16)
  const lista = activos(f).filter(u => turno(u, f) === turnoIngreso || (turno(u, f) === 'SG' && turnoIngreso % 6 === 0));
  return `<p>Hoy de ${rango(turnoIngreso)}</p><div class="quienes">${lista.map(u => `<button type="button" class="btn linea chico" data-usar="${u.usuario}">${esc(u.nombre)}</button>`).join('') || '<span>No hay nadie asignado.</span>'}</div>`;
}
function selectorIngreso() {
  const boton = h => `<button type="button" data-ingreso="${h}" aria-pressed="${h === turnoIngreso}" class="${h === turnoIngreso ? 'on' : ''}">${rango(h)}</button>`;
  return `<h2>Urbana</h2><div class="dia-barra">${[0, 6, 12, 18].map(boton).join('')}</div>
    <h2>Rural</h2><div class="dia-barra rural">${[8, 16].map(boton).join('')}</div><div id="guardia">${deGuardia()}</div>`;
}
function botonIOS() {
  const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (!ios || navigator.standalone || matchMedia('(display-mode: standalone)').matches) return '';
  const paso = /CriOS/.test(ua) ? 'En Chrome, tocá Compartir, a la derecha de la dirección.' : 'En Safari, tocá Compartir (puede estar dentro de ⋯).';
  return `<details class="ios"><summary class="btn ancho">Instalar en el iPhone</summary><ol><li>${paso}</li><li>Elegí “Agregar a inicio”.</li><li>Tocá “Agregar”.</li></ol></details>`;
}
function login() {
  $('#app').innerHTML = `<div class="login"><div class="login-caja">
    <img src="icon-192.png" alt=""><h1>Guardia<br>Reclamos</h1>
    <form id="f-login">
      <label>Usuario<input name="usuario" autocomplete="username" autocapitalize="none" required></label>
      <label>Contraseña<span style="display:flex;gap:8px"><input style="flex:1;min-width:0" name="clave" type="password" autocomplete="current-password" required><button type="button" class="btn linea chico" data-ver aria-label="Mostrar contraseña">👁</button></span></label>
      <button class="btn ancho">Ingresar</button>
    </form>${botonIOS()}<div id="horarios">${selectorIngreso()}</div>
  </div></div>`;
}

/* ---------- Registros ---------- */
const fechaLarga = f => `${fechaCorta(f)} ${f.slice(0, 4)}`;
function solapaFrancos() {
  const { ganados, sinOrigen } = historialFrancos(yo.id), s = totales(yo.id);
  const fila = (titulo, detalle, estado, clase) => `<div class="item"><div><strong>${titulo}</strong><div class="muted">${detalle}</div></div><span class="estado ${clase}">${estado}</span></div>`;
  const filas = [...ganados].reverse().map(g => fila(fechaLarga(g.fecha), `${g.horarios}<br>${g.causa}`, g.usado ? `Usado el ${fechaLarga(g.usado)}` : 'Disponible', g.usado ? 'usado' : 'aprobada'))
    .concat(sinOrigen.map(f => fila(fechaLarga(f), 'Franco usado sin uno ganado que lo respalde', 'Usado', 'rechazada')));
  const disp = Math.max(0, s.francos - s.francosUsados), previos = francosPrevios(yo.id);
  return `<div class="medidor"><div><b>${disp}</b><span>${disp === 1 ? 'disponible' : 'disponibles'}</span></div><div><b>${s.francosUsados}</b><span>${s.francosUsados === 1 ? 'usado' : 'usados'}</span></div><div><b>${fmt(s.saldo - s.usado)}</b><span>horas franco</span></div></div>
    <p class="muted" style="margin-top:8px">Anteriores: ${previos} · Ganados en la app: ${ganados.length}</p>
    <details class="solapa-anual solapa-francos"><summary><span>Cargar francos anteriores</span><i>⌄</i></summary><form id="f-francos" style="padding:14px"><label>Francos que ya tenías (sin contar los del historial)<input type="number" name="cantidad" min="0" max="365" step="1" inputmode="numeric" value="${previos}" required></label><button class="btn">Guardar francos</button></form></details>
    <h3>Historial</h3><div class="lista">${filas.join('') || '<div class="vacio">Todavía no ganaste francos compensatorios.</div>'}</div>`;
}
function graficoPeriodos() {
  const l = [-5, -4, -3, -2, -1, 0].map(i => { const [a, m] = mesVisto.split('-').map(Number); return new Date(Date.UTC(a, m - 1 + i, 1)).toISOString().slice(0, 7); })
    .filter(m => m >= '2026-11').map(m => ({ m, t: totales(yo.id, null, rangoPersonal(yo.id, m)) }));
  const max = Math.max(1, ...l.map(x => Math.max(x.t.h50, x.t.h100)));
  const barra = (v, color) => `<div style="display:flex;align-items:center;gap:8px"><i style="height:9px;border-radius:5px;background:${color};width:${v / max * 70}%"></i><small>${fmt(v)}</small></div>`;
  return `<div style="padding:12px 14px">${l.map(x => `<p style="margin:10px 0 4px">${esc(nombreMes(x.m))}</p>${barra(x.t.h50, 'var(--volt)')}${barra(x.t.h100, '#3fbf8f')}`).join('')}<p class="muted">Amarillo: 50% · Verde: 100%</p></div>`;
}
function filaRegistro(r) {
  const c = calcular(r);
  const titulo = r.tipo === 'retiro' ? 'Franco compensatorio' : r.tipo === 'licencia' ? 'Licencia médica' : r.tipo === 'cobertura' ? `Cubrí ${r.cubre ? 'a ' + esc(persona(r.cubre).nombre) : 'una guardia'}` : 'Mi turno';
  const horas = r.tipo === 'retiro' ? (c.francosUsados ? `−${c.francosUsados} franco` : `−${fmt(c.usado)} franco`) : r.tipo === 'licencia' ? `${num(r.hasta) - num(r.fecha) + 1} d` : [c.h50 ? `${fmt(c.h50)} 50%` : '', c.h100 ? `${fmt(c.h100)} 100%` : '', c.francos ? `+${c.francos} franco` : '', c.saldo ? `+${fmt(c.saldo)} franco` : ''].filter(Boolean).join('<br>') || '0 h';
  return `<div class="item"><div><strong>${titulo}</strong>
    <div class="muted">${fechaCorta(r.fecha)}${r.hasta ? ' al ' + fechaCorta(r.hasta) : ''}${r.entrada ? `, de ${r.entrada} a ${r.salida}` : ''}${r.motivo ? '. ' + esc(r.motivo) : ''}</div>
    ${cerrado(r.persona, periodo(r.fecha)) ? '' : `<div class="acciones"><button class="btn linea chico" data-editar="${r.id}">Editar</button> <button class="btn chico peligro" data-borrar="${r.id}">Borrar</button></div>`}
  </div><div class="horas">${horas}</div></div>`;
}

const selHora = (n, et) => `<div class="campo">${et}<div class="hora24"><select name="${n}H" aria-label="${et}, hora">${Array.from({ length: 24 }, (_, i) => `<option>${String(i).padStart(2, '0')}</option>`).join('')}</select><span>:</span><select name="${n}M" aria-label="${et}, minutos">${Array.from({ length: 60 }, (_, i) => `<option>${String(i).padStart(2, '0')}</option>`).join('')}</select></div></div>`;

const vistas = {
  inicio() {
    const f = hoyISO(), t = turno(yo, f);
    let franco = null;
    for (let i = 1; i < 40 && !franco; i++) if (turno(yo, iso(num(f) + i)) === 'F') franco = iso(num(f) + i);
    const m = totales(yo.id, periodo(f)), s = totales(yo.id);
    const ahora = (new Date().getHours() * 60 + new Date().getMinutes()) / 14.4;
    return `<section class="hoy t${t}"><div class="muted">Hoy, ${fechaCorta(f)}</div>
      <div class="hora">${typeof t === 'number' ? (t === 0 || t >= 18 ? '<span aria-hidden="true">🌙</span>' : '<span aria-hidden="true">☀️</span>') : ''}<span>${textoTurno(t)}</span></div>
      <div class="reloj">${typeof t === 'number' ? `<i style="left:${t / .24}%;width:25%"></i>` : ''}<b style="left:${ahora}%"></b></div>
      <div class="escala"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      <p class="muted">Próxima guardia: ${(() => { for (let i = 1; i < 40; i++) { const d = iso(num(f) + i), x = turno(yo, d); if (typeof x === 'number') return `${fechaCorta(d)}, ${textoTurno(x)}`; } return 'sin datos'; })()}</p>
      <p class="muted">Próximo franco: ${franco ? fechaCorta(franco) : 'sin datos'}</p></section>
    <div class="medidor"><div><b>${fmt(m.h50)}</b><span>al 50% este período</span></div><div><b>${fmt(m.h100)}</b><span>al 100% este período</span></div>${celdaFranco(s.francos - s.francosUsados, s.saldo - s.usado)}</div>
    ${(() => { const h = rangoPersonal(yo.id, periodo(f)).hasta, q = Math.round((Date.parse(h) - Date.parse(f)) / 864e5); return q < 0 || cerrado(yo.id, periodo(f)) ? '' : `<p class="${q <= 5 ? 'previo' : 'muted'}">${q === 0 ? 'Hoy cierran' : q === 1 ? 'Falta 1 día para el cierre de' : `Faltan ${q} días para el cierre de`} las horas extras (${fechaCorta(h)}).</p>`; })()}
    <p style="margin-top:12px"><button class="btn ancho" data-vista="cargar">+ Cargar horas</button></p>
    <h3>Pronóstico de 7 días</h3><div id="clima"></div>
    <h3>Próximos días</h3><div class="lista">${[1, 2, 3, 4, 5, 6, 7].map(i => iso(num(f) + i)).map(d => `<div class="item"><span>${fechaCorta(d)}</span><strong>${textoTurno(turno(yo, d))}</strong></div>`).join('')}</div>
    ${instalador ? '<p style="margin-top:16px"><button class="btn ancho" data-instalar>Instalar en el celular</button></p>' : ''}
    ${botonIOS()}
    ${window.PublicKeyCredential ? `<h3>Ingreso rápido</h3><p><button class="btn linea ancho" data-bio>${guardado(claveBio()) ? 'Desactivar' : 'Activar'} huella, rostro o patrón</button></p>` : ''}
    <h3>Mi contraseña</h3><form id="f-clave"><label>Contraseña nueva<span style="display:flex;gap:8px"><input style="flex:1;min-width:0" name="clave" type="password" minlength="6" required autocomplete="new-password"><button type="button" class="btn linea chico" data-ver aria-label="Mostrar contraseña">👁</button></span></label><button class="btn linea">Cambiar contraseña</button></form>`;
  },
  cargar() {
    const manual = (cuadrilla((est(yo, hoyISO()) || {}).g) || {}).manual;
    return `${manual ? `<h2>Mi horario</h2><form id="f-horario">
      <label>Fecha<input type="date" name="fecha" value="${hoyISO()}" min="2026-12-01" required></label>
      <label>Horario<select name="turno">${[0, 6, 12, 18].map(h => `<option value="${h}">${rango(h)}</option>`).join('')}</select></label>
      <label>En qué condición<select name="motivo"><option value="normal">Guardia normal</option><option value="extras">Horas extras</option><option value="cambio">Cambio de guardia</option><option value="vacaciones">Cubriendo vacaciones</option></select></label>
      <button class="btn ancho">Guardar horario</button></form>` : ''}<h2>Cargar horas</h2><form id="f-carga">
      <label>Qué querés cargar<select name="modo"><option value="extra">Horas extras</option><option value="retiro">Franco compensatorio</option><option value="licencia">Licencia médica</option></select></label>
      <label>Fecha (inicio del turno o de la licencia)<input type="date" name="fecha" value="${hoyISO() < '2026-12-01' ? '2026-12-01' : hoyISO()}" min="2026-12-01" required></label>
      <label data-solo="licencia">Hasta (último día de licencia)<input type="date" name="hasta" min="2026-12-01"></label>
      <div data-solo="extra">
        <label>Guardia<select name="turno">${HORARIOS.map(h => `<option value="${h}">${h === 8 || h === 16 ? 'Rural' : 'Urbana'} ${rango(h)}</option>`).join('')}</select></label>
        <div data-cubre><label>A quién cubriste<select name="cubre"></select></label>
        <label>Cuánto cubriste<select name="parte"><option value="todo">El turno entero</option><option value="primeras">Las primeras 3 h</option><option value="ultimas">Las últimas 3 h</option></select></label></div>
        <div class="fila">${selHora('en', 'Entrada')}${selHora('sa', 'Salida')}</div>
        <div class="rapidos" data-propio><span>Me pasé</span>${[[30, '30 min'], [60, '1 h'], [90, '1 h 30']].map(([m, t]) => `<button type="button" class="btn linea chico" data-mas="${m}">+${t}</button>`).join('')}</div>
      </div>
      <div data-solo="retiro"><label>Qué usás<select name="uso"><option value="franco">1 franco compensatorio</option><option value="horas">Horas franco</option></select></label><label data-uso-horas>Cuántas horas franco usás<input type="number" name="horas" value="1" min="0.5" max="6" step="0.5" inputmode="decimal"></label></div>
      <label>Motivo<input name="motivo" maxlength="120" placeholder="Ej.: reclamo en curso"></label>
      <div class="previo" id="previo"></div>
      <button class="btn ancho">Guardar registro</button></form>`;
  },
  mes() {
    const [a, m] = mesVisto.split('-').map(Number), dias = new Date(a, m, 0).getDate(), hueco = (new Date(a, m - 1, 1).getDay() + 6) % 7;
    const celdas = Array.from({ length: dias }, (_, i) => {
      const f = `${mesVisto}-${String(i + 1).padStart(2, '0')}`, x = turno(yo, f), con = datos.registros.some(r => r.persona === yo.id && r.fecha === f);
      return `<div class="${clase(x)}${f === hoyISO() ? ' es-hoy' : ''}"><b class="${esFeriado(f) ? 'feriado' : ''}">${i + 1}</b><span>${typeof x === 'number' ? x + '-' + (x + 6) : x === null ? '' : corto(x)}</span>${con ? '<i title="Con horas cargadas"></i>' : ''}</div>`;
    });
    const calendario = `<div class="calendario">${['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map(d => `<em>${d}</em>`).join('')}${'<span></span>'.repeat(hueco)}${celdas.join('')}</div><p class="muted">El punto marca días con horas cargadas; el número rojo, feriado.</p>`;
    const rangoHoras = rangoPersonal(yo.id, mesVisto);
    const t = totales(yo.id, mesVisto, rangoHoras), c = cerrado(yo.id, mesVisto);
    const l = datos.registros.filter(r => r.persona === yo.id && dentroRango(r.fecha, rangoHoras)).sort((a, b) => b.fecha.localeCompare(a.fecha));
    return `<h2>Mi mes</h2>${selectorMes()}<div class="medidor" style="grid-template-columns:repeat(2,1fr)"><div><b>${fmt(t.h50)}</b><span>al 50%</span></div><div><b>${fmt(t.h100)}</b><span>al 100%</span></div></div>
    <p style="margin-top:12px"><button class="btn-wa" data-whatsapp><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11.8 11.8 0 0 0 2 17.7L.5 23.5l6-1.6A11.8 11.8 0 0 0 20.5 3.5ZM12 21a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.5.9.9-3.4-.2-.4A9.8 9.8 0 1 1 12 21Zm5.4-7.3c-.3-.2-1.7-.9-2-.9s-.5-.2-.7.2-.8.9-.9 1.1-.3.2-.6.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.4.3-.5.1-.2 0-.4 0-.6s-.7-1.7-1-2.3c-.2-.5-.5-.4-.7-.4h-.6c-.2 0-.6.1-.9.4s-1.2 1.2-1.2 2.8 1.2 3.2 1.4 3.4a11 11 0 0 0 4.3 3.8c.6.3 1.1.5 1.5.6.6.2 1.2.2 1.6.1.5-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4s-.2-.2-.5-.4Z"/></svg><span>Compartir resumen por WhatsApp</span></button></p>
    <details class="solapa-anual" data-k="periodo"><summary><span>✏️ ${fechaCorta(rangoHoras.desde)} – ${fechaCorta(rangoHoras.hasta)}</span><i>⌄</i></summary><section class="periodo-bloque"><form id="f-periodo" class="periodo-form"><label>Desde<input type="date" name="desde" value="${rangoHoras.desde}" required></label><label>Hasta<input type="date" name="hasta" value="${rangoHoras.hasta}" required></label><button class="btn periodo-guardar" type="button" data-guardar-periodo>Guardar período</button></form><p class="muted">Modificá las fechas para ajustar qué registros se incluyen en el resumen.</p></section></details>
    <p style="margin-top:12px"><button class="btn ancho" data-vista="cargar">+ Cargar horas</button></p>
    <details class="solapa-anual" data-k="grafico"><summary><span>Gráfico por período</span><i>⌄</i></summary>${graficoPeriodos()}</details>
    <details class="solapa-anual"><summary><span>Ver cálculo anual ${mesVisto.slice(0, 4)}</span><i>⌄</i></summary>${(() => { const a = totales(yo.id, mesVisto.slice(0, 4)); return `<div class="medidor" style="grid-template-columns:repeat(2,1fr)"><div><b>${fmt(a.h50)}</b><span>al 50%</span></div><div><b>${fmt(a.h100)}</b><span>al 100%</span></div></div>`; })()}</details>
    <h3>Calendario</h3>${leyenda()}${calendario}
    <h3>Registros</h3><div class="lista">${l.map(filaRegistro).join('') || '<div class="vacio">No hay registros este mes. Cargá el primero desde "Cargar".</div>'}</div>
    <p style="margin-top:14px"><button class="btn ${c ? 'linea' : ''}" data-cierre>${c ? 'Reabrir mes' : 'Cerrar mes'}</button>${c ? ' <button class="btn" data-pdf>Descargar PDF</button>' : ''} <button class="btn linea" data-historial>Descargar mi historial</button></p>
    <p class="muted">${c ? 'Mes cerrado: no se puede modificar.' : 'Al cerrarlo ya no se pueden agregar ni borrar registros.'}</p>`;
  },
  francos() {
    return `<h2>Francos</h2>${solapaFrancos()}`;
  },
  planilla() {
    const [a, m] = mesVisto.split('-').map(Number), dias = new Date(a, m, 0).getDate();
    const fechas = Array.from({ length: dias }, (_, i) => `${mesVisto}-${String(i + 1).padStart(2, '0')}`);
    const miembros = (g, f) => activos(f).filter(u => est(u, f).g === g).sort((x, y) => est(y, f).rol.localeCompare(est(x, f).rol));
    const miTel = (est(yo, hoyISO()) || {}).rol === 'telefonista', tel = miTel !== verOtra;
    const grupo = CUADRILLAS.filter(c => (c.zona === 'tel') === tel);
    // Quien está de vacaciones figura reemplazado por quien lo cubre; cada uno ve sus propias vacaciones
    const mostrados = (g, f) => {
      const propios = miembros(g, f);
      const vac = u => datos.vacaciones.find(v => v.titular === u.id && f >= v.desde && f <= v.hasta);
      if (propios.some(u => u.id === yo.id && vac(u))) return [yo];
      return propios.map(u => { const v = u.id !== yo.id && vac(u); return v ? persona(v.cubre) : u; });
    };
    const tramos = dd => dd.reduce((t, d) => { const u = t[t.length - 1]; if (u && u[1] === d - 1) u[1] = d; else t.push([d, d]); return t; }, []).map(([a, b]) => a === b ? a : `${a} a ${b}`).join(', ');
    const mia = (grupo.find(c => mostrados(c.id, hoyISO()).some(u => u.id === yo.id)) || {}).id || (est(yo, hoyISO()) || {}).g;
    const armarTabla = columnas => {
      const cabeza = columnas.map(c => {
        const porDia = fechas.map(f => mostrados(c.id, f));
        // oficial (primer puesto) arriba y ayudante abajo, también cuando hay reemplazo
        const puesto = u => Math.min(...porDia.map(l => l.findIndex(x => x.id === u.id)).filter(i => i >= 0));
        const gente = [...new Map(porDia.flat().map(u => [u.id, u])).values()].sort((a, b) => puesto(a) - puesto(b));
        return `<th class="${c.id === mia ? 'mia' : ''}">${c.zona === 'tel' ? '' : `<strong class="nombre-equipo">${esc(c.zona.toUpperCase())}</strong>`}<div class="nombres-equipo${c.zona === 'tel' ? ' solo' : ''}">${gente.map(u => {
          const d = porDia.flatMap((l, i) => l.some(x => x.id === u.id) ? [i + 1] : []);
          const cubre = c.id !== 'v' ? [] : [...new Set(datos.vacaciones.filter(v => v.cubre === u.id && v.desde <= fechas[fechas.length - 1] && v.hasta >= fechas[0]).map(v => persona(v.titular).nombre))];
          return esc(u.nombre) + (d.length < dias ? ` (${tramos(d)})` : '') + (cubre.length ? `<br><small>cubre ${esc(cubre.join(', '))}</small>` : '');
        }).join('<br>') || 'Sin personal'}</div></th>`;
      }).join('');
      const filas = fechas.map((f, i) => `<tr class="${f === hoyISO() ? 'hoy-fila' : ''}"><th class="${esFeriado(f) ? 'feriado' : ''}">${'DLMMJVS'[new Date(f + 'T12:00').getDay()]} ${i + 1}</th>${columnas.map(c => {
        const turnos = mostrados(c.id, f).map(u => turno(u, f)), unicos = [...new Set(turnos)];
        return `<td class="${clase(unicos.length ? unicos[0] : null)}${c.id === mia ? ' mia' : ''}${marcaFranco(c, f)}">${unicos.length ? unicos.map(corto).join(' / ') : '—'}${esCambioFranco(c, num(f)) ? '<small>Cambio</small>' : ''}</td>`;
      }).join('')}<td class="falta">${sinCubrir(f, tel).join(', ') || '—'}</td></tr>`).join('');
      return `<div class="tabla"><table><thead><tr><th>Día</th>${cabeza}<th>Sin cubrir</th></tr></thead><tbody>${filas}</tbody></table></div>`;
    };
    const columnasPantalla = soloMio && !verOtra ? grupo.filter(c => c.id === mia) : grupo;
    return `<h2 class="no-print">Planilla${tel ? ' de telefonistas' : ' de oficiales y ayudantes'}</h2>${selectorMes()}<p class="no-print"><button class="btn ancho" data-otra>${verOtra ? '← Volver a mi planilla' : miTel ? 'Ver planilla de oficiales y ayudantes' : 'Ver planilla de telefonistas'}</button></p>${verOtra ? '' : `<p class="no-print"><button class="btn linea chico" data-mio>${soloMio ? 'Ver todos los equipos' : 'Ver solo mi equipo'}</button></p>`}${leyenda()}<div class="solo-pantalla">${armarTabla(columnasPantalla)}</div>
    ${hojaImpresa(grupo, fechas, mostrados, tramos, tel)}
    <div class="acciones-planilla no-print"><button class="btn btn-descargar-planilla" data-descargar-planilla>Descargar planilla completa (PDF)</button><button class="btn linea" data-calendario>Agregar avisos al calendario</button><button class="btn linea" data-imprimir>Imprimir planilla</button></div>`;
  },
  guardias() {
    const gente = activos(), f = hoyISO(), personasHoy = activos(f), faltantes = [...sinCubrir(f, false), ...sinCubrir(f, true)];
    const agenda = Array.from({length:14},(_,i)=>iso(num(f)+i)).map(d=>{const activosDia=activos(d), licencias=datos.registros.filter(r=>r.tipo==='licencia'&&d>=r.fecha&&d<=r.hasta).map(r=>persona(r.persona).nombre), vacaciones=datos.vacaciones.filter(v=>d>=v.desde&&d<=v.hasta).map(v=>`${persona(v.titular).nombre} → ${persona(v.cubre).nombre}`), faltan=[...sinCubrir(d,false),...sinCubrir(d,true)];return `<div class="item"><div><strong>${fechaCorta(d)}</strong><small class="muted">${activosDia.length} integrantes activos · ${licencias.length} licencias · ${vacaciones.length} reemplazos</small>${licencias.length||vacaciones.length?`<small>${[...licencias.map(x=>'Licencia: '+x),...vacaciones.map(x=>'Vacaciones: '+x)].map(esc).join(' · ')}</small>`:''}</div><span class="pill">${faltan.length?faltan.length+' franjas sin cubrir':'Cobertura OK'}</span></div>`;}).join('');
    const grupos = CUADRILLAS.filter(c => c.id !== 'v').map(c => { const miembros = personasHoy.filter(u => est(u, f).g === c.id); return `<section class="premium-card"><div class="card-head"><strong>${esc(nombreGuardia(c.id))}</strong><span class="pill">${miembros.length} integrante${miembros.length === 1 ? '' : 's'}</span></div>${miembros.map(u => `<div class="item"><span>${esc(u.nombre)}<small class="muted">${esc(est(u, f).rol)}</small></span><b>${esc(textoTurno(turno(u, f)))}</b></div>`).join('') || '<p class="muted">Sin integrantes activos.</p>'}</section>`; }).join('');
    return `<div class="no-print"><h2>Guardias</h2>
    <div class="premium-card gestion"><strong>¿Quién falta?</strong>
    <form id="f-busqueda" autocomplete="off"><div class="buscador"><label for="buscar-persona">Nombre</label><input id="buscar-persona" name="q" value="${faltaSel.quien ? esc(persona(faltaSel.quien).nombre) : ''}" placeholder="Empezá a escribir…" role="combobox" aria-expanded="false" aria-controls="sugerencias" autocomplete="off" enterkeyhint="search"><div id="sugerencias" class="sugerencias" role="listbox" hidden></div></div>
    <label>Fecha en que falta<input type="date" name="fecha" value="${faltaSel.fecha || f}" min="2026-12-01"></label></form><div id="res-falta" aria-live="polite"></div></div>
    <div class="premium-card"><strong>Estado de cobertura · ${fechaCorta(f)}</strong><p>${faltantes.length ? 'Hay franjas sin cobertura detectadas: ' + faltantes.map(esc).join(', ') : 'No se detectan franjas descubiertas con la información actual.'}</p></div><details class="solapa-anual solapa-guardia" data-k="equipos"><summary><b aria-hidden="true">👷</b><span>Equipos de hoy<small>Quién trabaja y en qué horario</small></span><i>⌄</i></summary><div class="guardia-cuerpo"><div class="premium-grid">${grupos}</div></div></details>
    <details class="solapa-anual solapa-guardia" data-k="cambio"><summary><b aria-hidden="true">🔁</b><span>Cambio de guardia<small>Intercambiar un turno</small></span><i>⌄</i></summary><div class="guardia-cuerpo"><form id="f-cambio"><label>Fecha<input type="date" name="fecha" value="${hoyISO()}" min="2026-12-01" required></label><div class="fila"><label>Quién<select name="a">${opciones(gente, yo.id)}</select></label><label>Cambia con<select name="b">${opciones(gente.filter(u => u.id !== yo.id).sort((x, y) => (est(y, hoyISO()).rol === (est(yo, hoyISO()) || {}).rol) - (est(x, hoyISO()).rol === (est(yo, hoyISO()) || {}).rol)))}</select></label></div><button class="btn">Guardar cambio</button></form>
    <p class="muted">Ese día intercambian turno. Si devuelven la guardia otro día, cargá otro cambio.</p>
    <div class="lista" style="margin-top:12px">${datos.cambios.filter(c => c.fecha >= hoyISO()).sort((a, b) => a.fecha.localeCompare(b.fecha)).map(c => `<div class="item"><span>${esc(persona(c.a).nombre)} y ${esc(persona(c.b).nombre)}<br><span class="muted">${fechaCorta(c.fecha)}</span></span><button class="btn linea chico" data-cambio="${c.id}">Borrar</button></div>`).join('') || '<div class="vacio">No hay cambios próximos.</div>'}</div>
    </div></details><details class="solapa-anual solapa-guardia" data-k="vacaciones"><summary><b aria-hidden="true">🏖️</b><span>Vacaciones<small>Cargar quién cubre</small></span><i>⌄</i></summary><div class="guardia-cuerpo"><form id="f-vac"><label>Quién sale de vacaciones<select name="titular">${opciones(gente, yo.id)}</select></label><label>Quién lo cubre<select name="cubre">${opciones(gente, 'v-0')}</select></label><div class="fila"><label>Desde<input type="date" name="desde" required></label><label>Hasta<input type="date" name="hasta" required></label></div><button class="btn">Guardar vacaciones</button></form>
    <p class="muted">Quien cubre toma los turnos y francos del que está de vacaciones.</p>
    <div class="lista" style="margin-top:12px">${datos.vacaciones.map(v => `<div class="item"><span>${esc(persona(v.titular).nombre)}, cubre ${esc(persona(v.cubre).nombre)}<br><span class="muted">${fechaCorta(v.desde)} al ${fechaCorta(v.hasta)}</span></span><button class="btn linea chico" data-vac="${v.id}">Borrar</button></div>`).join('') || '<div class="vacio">No hay vacaciones cargadas.</div>'}</div>
    </div></details><details class="solapa-anual solapa-guardia" data-k="integrantes"><summary><b aria-hidden="true">👥</b><span>Integrantes<small>Altas, bajas y ascensos</small></span><i>⌄</i></summary><div class="guardia-cuerpo"><form id="f-mov"><label>Qué pasó<select name="tipo"><option value="baja">Se jubiló o se fue</option><option value="cambio">Ascenso o cambio de guardia</option><option value="alta">Ingresó alguien nuevo</option></select></label>
    <label data-mov="baja cambio">Persona<select name="persona">${opciones(todas())}</select></label>
    <label data-mov="baja">Si es oficial, quién asciende<select name="ascenso"><option value="auto">El ayudante de su guardia</option>${activos(hoyISO()).filter(u => est(u, hoyISO()).rol === 'ayudante').map(u => `<option value="${u.id}">${esc(u.nombre)}</option>`).join('')}<option value="">Nadie</option></select></label>
    <label data-mov="alta">Nombre<input name="nombre" maxlength="30"></label>
    <div class="fila" data-mov="alta cambio"><label>Puesto<select name="rol"><option>oficial</option><option>ayudante</option><option>telefonista</option></select></label><label>Guardia<select name="guardia">${CUADRILLAS.map(c => `<option value="${c.id}">${nombreGuardia(c.id)}</option>`).join('')}</select></label></div>
    <label>Desde (primer día con el cambio)<input type="date" name="desde" min="2026-12-01" required></label><button class="btn">Guardar en la planilla</button></form>
    <p class="muted">Los meses anteriores no cambian. Los turnos y francos quedan en la guardia, no en la persona.</p>
    <div class="lista" style="margin-top:12px">${[...datos.movimientos].sort((a, b) => b.desde.localeCompare(a.desde)).map(m => `<div class="item"><span>${esc(persona(m.persona).nombre)}: ${m.alta ? 'ingresa como ' + m.rol + ' en ' + nombreGuardia(m.guardia) : m.guardia === 'baja' ? 'baja' : m.rol + ' en ' + nombreGuardia(m.guardia)}<br><span class="muted">Desde ${fechaCorta(m.desde)} ${m.desde.slice(0, 4)}</span></span><button class="btn linea chico" data-mov-borrar="${m.id}">Borrar</button></div>`).join('') || '<div class="vacio">No hay cambios de personal.</div>'}</div>
    </div></details><details class="solapa-anual solapa-guardia" data-k="agenda"><summary><b aria-hidden="true">📆</b><span>Agenda<small>Próximos 14 días</small></span><i>⌄</i></summary><div class="guardia-cuerpo"><div class="lista">${agenda}</div></div></details></div>`;
  },
  notificaciones() {
    const items = [...datos.auditoria].sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||''))).slice(0,100);
    return `<h2>Notificaciones y actividad</h2><p class="muted">Actividad reciente registrada en la aplicación. Las notificaciones push requieren configurar Firebase Cloud Messaging.</p><div class="lista">${items.map(x=>`<div class="item"><div><strong>${esc(x.nombre||'Integrante')} ${esc(x.accion||'actualizó')}</strong><div>${esc(x.coleccion||'')} · ${esc(x.detalle||x.elemento||'')}</div><small class="muted">${x.fecha ? new Date(x.fecha).toLocaleString('es-AR') : 'Fecha sincronizada'}</small></div><span class="pill">${esc(x.accion||'Actividad')}</span></div>`).join('')||'<div class="vacio">Todavía no hay actividad registrada.</div>'}</div>`;
  },
  informes() {
    const n = datos.registros.filter(r => r.persona === yo.id && enPer(r.fecha, mesVisto)).length;
    return `<h2>Mis informes</h2>${selectorMes()}<div class="premium-card"><strong>Mi resumen · ${esc(nombreMes(mesVisto))}</strong><p>${n} registros personales en este período. Solo se incluyen tus propias horas y movimientos.</p><div class="acciones"><button class="btn" data-excel="completo">Exportar mi historial completo</button><button class="btn linea" data-excel="resumen">Exportar mi resumen de horas</button><button class="btn linea" data-pdf>Descargar mi PDF mensual</button></div></div><div class="premium-card"><strong>Privacidad</strong><p>Tu historial, horas extras y saldo de francos son personales. Los demás integrantes no pueden consultar tus registros.</p></div>`;
  },
  mas() {
    const b = (v, i, n) => `<button data-vista="${v}"><i aria-hidden="true">${i}</i>${n}</button>`;
    return `<h2>Más</h2><div class="mas-grilla">${b('cargar', '➕', 'Cargar horas')}${b('guardias', '🗓️', 'Guardias')}${b('notificaciones', '🔔', 'Avisos')}${b('informes', '📄', 'Informes')}${b('config', '⚙️', 'Configuración')}<button data-respaldo><i aria-hidden="true">💾</i>Respaldo</button></div>`;
  },
  config() {
    const tema = localStorage.getItem('guardia-tema') || 'oscuro';
    return `<h2>Configuración</h2><div class="premium-card"><strong>Apariencia</strong><p class="muted">Automática: sigue el modo claro u oscuro de tu celular.</p></div><div class="premium-card"><strong>Sincronización</strong><p>${NUBE ? 'Conectado a Firebase. Los cambios se sincronizan entre los integrantes.' : 'Modo local: no hay sincronización compartida configurada.'}</p><p class="muted">Estado: <span id="sync-config">${navigator.onLine===false?'Sin conexión':'En línea'}</span></p></div><div class="premium-card"><strong>Notificaciones del navegador</strong><p class="muted">Permite avisos locales cuando el navegador lo soporte. Las notificaciones push entre dispositivos necesitan VAPID y backend.</p><button class="btn linea" data-permiso-notif>Activar notificaciones</button></div><div class="premium-card"><strong>Cuenta</strong><p>${esc(yo.nombre)} · ${esc(yo.usuario)}</p><button class="btn linea" data-salir>Salir de la cuenta</button></div>`;
  }
};

let soloMio = false, verOtra = false;
const leyenda = () => `<div class="tabla ley" style="margin-bottom:8px"><table><tbody><tr>${[0, 6, 12, 18, 'F', 'V'].map(x => `<td class="${clase(x)}">${corto(x)}</td>`).join('')}<td class="cambio">Cambio de franco</td><td class="corta">Semana corta</td></tr></tbody></table></div>`;
function editar(id) {
  const x = datos.registros.find(y => y.id === id);
  if (!x) return;
  const n = { ...x }; delete n.id; delete n.autor; delete n.creadoPor; delete n.actualizado;
  if (x.entrada) {
    for (const [campo, nombre] of [['entrada', 'Hora de entrada'], ['salida', 'Hora de salida']]) {
      const v = prompt(nombre + ' (HH:MM)', x[campo]);
      if (v === null) return;
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return aviso('Escribí la hora como 06:00');
      n[campo] = v;
    }
  }
  const motivo = prompt('Motivo', x.motivo || '');
  if (motivo === null) return;
  n.motivo = motivo;
  actualizarDocumento('registros', id, n); aviso('Registro corregido');
}
const ICONOS = {
  mas: 'M4 6h16M4 12h16M4 18h16',
  francos: 'M5 3h14v18l-7-4-7 4z',
  inicio: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', cargar: 'M12 5v14M5 12h14', mes: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  planilla: 'M3 4h18v16H3zM3 10h18M3 15h18M9 4v16', equipo: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 010 7M18 15c2.5.5 4 2.5 4 6',
  guardias: 'M7 3v3m10-3v3M4 9h16M5 5h14v16H5z', personal: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2m8-10a4 4 0 100-8 4 4 0 000 8zm8-1a4 4 0 010 8m2 2h2v-2a4 4 0 00-3-3.87', horas: 'M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z', notificaciones: 'M18 8a6 6 0 00-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4', informes: 'M4 3h12l4 4v14H4zM16 3v5h4M8 13h8M8 17h8', config: 'M12 8a4 4 0 100 8 4 4 0 000-8zm0-6v3m0 14v3m10-10h-3M5 12H2m17.07-7.07-2.12 2.12M7.05 16.95l-2.12 2.12m14.14 0-2.12-2.12M7.05 7.05 4.93 4.93'
};
// Pronóstico del día (Open-Meteo, sin clave), según la ubicación del celular
let clima = { texto: '', hora: 0 };
const abiertos = new Set();
document.addEventListener('toggle', e => {
  const f = e.target.dataset && e.target.dataset.dia;
  if (!f) return;
  if (e.target.open) abiertos.add(f); else abiertos.delete(f);
  clima.texto = $('#clima').innerHTML;
}, true);
function mostrarClima() {
  const el = $('#clima');
  if (!el) return;
  el.innerHTML = clima.texto || 'Buscando el pronóstico…';
  if (Date.now() - clima.hora < 30 * 60000) return;
  const idUbic = yo && `ubic_${yo.id}`, guardada = datos.cierres.find(c => c.id === idUbic);
  if (NUBE && !guardada && !datos.cierresListos) return; // esperar la cuenta antes de pedir permiso
  clima.hora = Date.now();
  const poner = t => { clima.texto = t; const e = $('#clima'); if (e) e.innerHTML = t; const b = $('#bv-clima'); if (b) b.innerHTML = alertaClima(); };
  const fallo = t => { clima.hora = Date.now() - 29 * 60000; if (!clima.texto.includes('class="dia"')) poner(t); }; // si ya había datos, se conservan
  if (!guardada && !navigator.geolocation) return fallo('Este celular no permite ver la ubicación.');
  const conUbicacion = (ok, mal, op) => guardada ? ok({ coords: { latitude: guardada.lat, longitude: guardada.lon } }) : navigator.geolocation.getCurrentPosition(p => {
    if (NUBE && idUbic) db.collection('cierres').doc(idUbic).set({ id: idUbic, lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2), autor: auth.currentUser.email }).catch(() => {});
    ok(p);
  }, mal, op);
  conUbicacion(p => {
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.coords.latitude.toFixed(2)}&longitude=${p.coords.longitude.toFixed(2)}&current=temperature_2m,weather_code,wind_gusts_10m&hourly=temperature_2m,precipitation_probability,weather_code,wind_gusts_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max&timezone=auto&forecast_days=7`, { cache: 'no-store' })
      .then(x => { if (!x.ok) throw 0; return x.json(); }).then(j => {
        const d = j.daily, n = Math.round;
        const cielo = c => c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c >= 95 ? '⛈️' : c >= 71 && c <= 77 ? '❄️' : '🌧️';
        const tipo = c => c === 0 ? 'sol' : c <= 2 ? 'parcial' : c === 3 ? 'nube' : c <= 48 ? 'niebla' : c >= 95 ? 'tormenta' : c >= 71 && c <= 77 ? 'nieve' : 'lluvia';
        const icono = c => `<span class="ico ${tipo(c)}" aria-hidden="true"><b>${cielo(c)}</b><i></i><i></i><i></i></span>`;
        const h = j.hourly, avisos = [], ahora = new Date().getHours();
        const mojada = k => (h.precipitation_probability[k] || 0) >= 10 || h.weather_code[k] >= 51;
        const dias = d.time.map((f, i) => {
          const dia = i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : fechaCorta(f);
          // Hoy solo cuenta las horas que faltan: el ícono y el texto salen de los mismos datos
          const horas = h.time.map((t, k) => ({ f: t.slice(0, 10), h: +t.slice(11, 13), k })).filter(x => x.f === f && (i > 0 || x.h >= ahora));
          const c = horas.length ? Math.max(...horas.map(x => h.weather_code[x.k])) : d.weather_code[i];
          const ll = horas.length ? Math.max(...horas.map(x => h.precipitation_probability[x.k] || 0)) : d.precipitation_probability_max[i] || 0;
          const rafaga = n(d.wind_gusts_10m_max[i]);
          if (c >= 95) avisos.push(`⛈️ Tormenta: ${dia} (${ll}%)`); else if (ll >= 60) avisos.push(`🌧️ Lluvia: ${dia} (${ll}%)`);
          if (rafaga >= 60) avisos.push(`💨 Viento fuerte: ${dia} (ráfagas ${rafaga} km/h)`);
          const tramos = horas.filter(x => mojada(x.k)).reduce((t, x) => { const u = t[t.length - 1]; if (u && u[1] === x.h) u[1]++; else t.push([x.h, x.h + 1]); return t; }, []);
          const que = c >= 95 ? 'tormenta' : c >= 71 && c <= 77 ? 'nieve' : c >= 51 && c <= 57 ? 'llovizna' : 'lluvia';
          const chance = ll >= 70 ? 'Muy probable' : ll >= 40 ? 'Probable' : ll >= 10 ? 'Poco probable' : 'Muy poco probable';
          const resumen = tramos.length ? `${chance}: ${que} (${ll}%), de ${tramos.map(([a, b]) => `${a} a ${b} h`).join(' y de ')}` : 'Sin lluvias previstas';
          const filas = horas.map(x => `<tr class="${h.precipitation_probability[x.k] >= 40 ? 'llueve' : ''}"><td>${x.h} h</td><td>${cielo(h.weather_code[x.k])}</td><td>${n(h.temperature_2m[x.k])}°</td><td>${h.precipitation_probability[x.k] || 0}%</td><td>${n(h.wind_gusts_10m[x.k])}</td></tr>`).join('');
          return `<details class="dia" data-dia="${f}" ${abiertos.has(f) ? 'open' : ''}><summary>${icono(c)}<span><strong>${dia}${rafaga >= 40 ? ' <em class="viento" title="Ventoso">💨</em>' : ''}</strong><small>${resumen}</small></span><b>${n(d.temperature_2m_min[i])}° / ${n(d.temperature_2m_max[i])}°</b></summary><p>Lluvia ${ll}% · ráfagas hasta ${rafaga} km/h</p><table><tr><th>Hora</th><th>Cielo</th><th>Temp.</th><th>Lluvia</th><th>Ráfagas km/h</th></tr>${filas}</table></details>`;
        });
        // Escena animada con el tiempo de este momento
        const ya = j.current, t = tipo(ya.weather_code), viento = n(ya.wind_gusts_10m);
        const gotas = t === 'lluvia' || t === 'tormenta' || t === 'nieve' ? Array.from({ length: 22 }, (_, i) => `<i class="gota" style="left:${(i * 41) % 100}%;animation-delay:-${(i * 137 % 100) / 100}s"></i>`).join('') : '';
        const rafagas = viento >= 30 ? Array.from({ length: 4 }, (_, i) => `<i class="rafaga" style="top:${18 + i * 20}%;animation-delay:-${i * .45}s"></i>`).join('') : '';
        const hora = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
        const nombres = { sol: 'Despejado', parcial: 'Algo nublado', nube: 'Nublado', niebla: 'Niebla', lluvia: 'Lloviendo', tormenta: 'Tormenta', nieve: 'Nieve' };
        poner((avisos.length ? `<div class="alerta">⚠️ ${avisos.join('<br>')}</div>` : '') + `<div class="escena ${t}">${gotas}${rafagas}${icono(ya.weather_code)}<div class="ahora">${n(ya.temperature_2m)}° <small>${nombres[t]} · ráfagas ${viento} km/h</small></div></div><p class="muted actualizado">Actualizado ${hora}. Tocá un día para ver las horas.</p>` + dias.join(''));
      }).catch(() => fallo('No se pudo cargar el pronóstico.'));
  }, () => fallo('Permití la ubicación para ver el pronóstico.'), { timeout: 10000, maximumAge: 3600000 });
}
// Actualiza el pronóstico solo, con la app abierta o al volver a ella
const refrescarClima = () => { if (yo && !document.hidden && $('#clima')) mostrarClima(); };
setInterval(refrescarClima, 60000);
document.addEventListener('visibilitychange', refrescarClima);
let libre = false, authListo = false, pidiendoBio = false;
const claveBio = () => 'bio_' + yo.id;
const guardado = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const azar = () => crypto.getRandomValues(new Uint8Array(32));
async function activarBio() {
  if (guardado(claveBio())) { localStorage.removeItem(claveBio()); aviso('Desbloqueo desactivado'); return render(); }
  try {
    const c = await navigator.credentials.create({ publicKey: { challenge: azar(), rp: { name: 'Guardia Reclamos' }, user: { id: azar(), name: yo.usuario, displayName: yo.nombre }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
    localStorage.setItem(claveBio(), btoa(String.fromCharCode(...new Uint8Array(c.rawId))));
    libre = true; aviso('Desbloqueo activado'); render();
  } catch (e) { aviso('No se pudo activar en este celular'); }
}
async function desbloquear() {
  try {
    const id = Uint8Array.from(atob(guardado(claveBio())), x => x.charCodeAt(0));
    await navigator.credentials.get({ publicKey: { challenge: azar(), allowCredentials: [{ type: 'public-key', id }], userVerification: 'required', timeout: 60000 } });
    libre = true; render();
  } catch (e) { aviso('No se pudo desbloquear'); }
}
/* ---------- actualización de la app ---------- */
// El número de versión sale de index.html (script.js?v=NN). Para publicar una
// versión nueva hay que poner ese mismo número en index.html y en version.json.
const VERSION = new URL(document.currentScript.src).searchParams.get('v');
const INTENTO = 'guardia-actualizando';

const intentado = v => { try { return sessionStorage.getItem(INTENTO) === v; } catch (e) { return location.search.includes('act=' + v + '-'); } };

async function instalarVersion(v) {
  try { sessionStorage.setItem(INTENTO, v); } catch (e) { /* sin almacenamiento */ }
  const limpiar = async () => {
    if ('serviceWorker' in navigator) await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => r.unregister()));
    if (window.caches) await Promise.all((await caches.keys()).filter(k => k.startsWith('guardia')).map(k => caches.delete(k)));
    await Promise.all(['./', './index.html', `./script.js?v=${v}`, `./style.css?v=${v}`, './firebase-config.js'].map(u => fetch(u, { cache: 'reload' })));
  };
  // Como máximo 8 segundos: el aviso nunca se queda trabado en "Actualizando…"
  try { await Promise.race([limpiar(), new Promise(ok => setTimeout(ok, 8000))]); } catch (e) { /* se recarga igual */ }
  location.replace(`${location.pathname}?act=${v}-${Date.now()}`);
}

let avisoPendiente = true;
async function buscarVersion() {
  if (!VERSION || !location.protocol.startsWith('http')) return;
  try {
    const v = String((await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).version);
    if (!(Number(v) > Number(VERSION))) { $('.nueva')?.remove(); return; }
    if (intentado(v)) {
      // Ya se intentó y siguen llegando los archivos anteriores: no insistir
      if (avisoPendiente) aviso('La versión nueva todavía se está publicando. Probá en unos minutos.');
      avisoPendiente = false;
      return;
    }
    if ($('.nueva')) return;
    const d = document.createElement('div'); d.className = 'nueva no-print';
    d.innerHTML = '<span>Hay una versión nueva</span><button class="btn chico">Actualizar</button>';
    d.querySelector('button').onclick = e => { e.target.disabled = true; e.target.textContent = 'Actualizando…'; instalarVersion(v); };
    document.body.appendChild(d);
  } catch (e) { /* sin conexión */ }
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }, { once: true });
}
window.addEventListener('load', buscarVersion, { once: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) buscarVersion(); });

/* ---------- animaciones ---------- */
const quieto = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
let ultimaPantalla = '', ultimaVista = '';

// Solo anima cuando cambia la pantalla, no cada vez que se sincronizan los datos
function animarPantalla() {
  const pantalla = [yo.id, vista, mesVisto].join('|'), cambioPestana = [yo.id, vista].join('|') !== ultimaVista;
  if (pantalla === ultimaPantalla) return;
  ultimaPantalla = pantalla; ultimaVista = [yo.id, vista].join('|');
  if (quieto()) return;
  if (cambioPestana) {
    $('main')?.classList.add('entra');
    $('nav button.on')?.classList.add('salta');
    $('.reloj')?.classList.add('llena');
  }
  if (vista === 'mes') document.querySelectorAll('main > .medidor b').forEach(contar);
}

// Cuenta desde 0 hasta el valor que muestra el medidor
function contar(el) {
  const final = el.textContent, m = final.match(/\d+([.,]\d+)?/);
  if (!m || !Number(m[0].replace(',', '.'))) return;
  const meta = Number(m[0].replace(',', '.')), inicio = performance.now();
  const paso = ahora => {
    const p = Math.min(1, Math.max(0, (ahora - inicio) / 700));
    if (p === 1) { el.textContent = final; return; }
    const escalon = Number.isInteger(meta) ? 1 : 2;
    const v = Math.floor(meta * (1 - (1 - p) ** 3) * escalon) / escalon;
    el.textContent = final.replace(m[0], String(v).replace('.', m[1] ? m[1][0] : ','));
    requestAnimationFrame(paso);
  };
  paso(inicio);
}

// Cálculo anual: se abre y se cierra suave, y queda como estaba al redibujar
const solapasAbiertas = new Set();
const claveSolapa = d => d.dataset.k || d.classList.contains('solapa-francos') ? 'francos' : 'anual';
document.addEventListener('click', e => {
  const s = e.target.closest('.solapa-anual summary');
  if (!s) return;
  e.preventDefault();
  const d = s.parentElement;
  if (d.dataset.moviendo) return;
  const abrir = !d.open;
  abrir ? solapasAbiertas.add(claveSolapa(d)) : solapasAbiertas.delete(claveSolapa(d));
  if (quieto() || !d.animate) { d.open = abrir; return; }
  d.dataset.moviendo = '1';
  const desde = d.offsetHeight;
  if (abrir) d.open = true;
  const hasta = abrir ? d.offsetHeight : s.offsetHeight + 2;
  d.animate([{ height: desde + 'px' }, { height: hasta + 'px' }], { duration: 280, easing: 'ease' }).onfinish = () => {
    d.open = abrir; delete d.dataset.moviendo;
  };
});

// Brillo del botón de WhatsApp al tocarlo
document.addEventListener('click', e => {
  const b = e.target.closest('.btn-wa');
  if (!b || quieto()) return;
  b.classList.remove('brillo'); void b.offsetWidth; b.classList.add('brillo');
}, true);

// Tilde de confirmación al guardar horas
function exito() {
  $('.exito')?.remove();
  const d = document.createElement('div'); d.className = 'exito no-print'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l8 8 15-17"/></svg>';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1300);
}

/* ---------- carteles ---------- */
function cartel(html) {
  const d = document.createElement('div'); d.className = 'capa';
  d.innerHTML = `<div class="cartel" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(d);
  return d;
}
const preguntar = texto => new Promise(ok => {
  const d = cartel(`<p><strong>${esc(texto)}</strong></p><button class="btn" data-r="1">Aceptar</button><button class="btn linea">Cancelar</button>`);
  d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) { d.remove(); ok(!!b.dataset.r); } };
});
const alertaClima = () => (clima.texto.match(/<div class="alerta">([\s\S]*?)<\/div>/) || [])[1] || '';
let saludado = false;
function bienvenida() {
  if (!yo) return;
  const h = new Date().getHours(), hoy = hoyISO(), t = totales(yo.id, periodo(hoy));
  let franco = 'sin datos';
  for (let i = 0; i < 40; i++) { const f = iso(num(hoy) + i); if (turno(yo, f) === 'F') { franco = i ? fechaCorta(f) : 'hoy'; break; } }
  const d = cartel(`<img src="icon-192.png" alt=""><h2>${h >= 6 && h < 13 ? 'Buen día' : h >= 13 && h < 20 ? 'Buenas tardes' : 'Buenas noches'}</h2><p>¡Bienvenido, <strong>${esc(yo.nombre)}</strong>!</p>
    <p>Hoy: ${textoTurno(turno(yo, hoy))}<br>Próximo franco: ${franco}<br>Período: ${fmt(t.h50)} al 50% · ${fmt(t.h100)} al 100%</p><p id="bv-clima">${alertaClima()}</p><button class="btn">Continuar</button>`);
  d.onclick = e => { e.stopPropagation(); if (e.target === d || e.target.closest('button')) d.remove(); };
  setTimeout(() => d.remove(), 9000);
}
function historial() {
  const celda = x => `"${String(x == null ? '' : x).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const filas = datos.registros.filter(r => r.persona === yo.id).sort((a, b) => a.fecha.localeCompare(b.fecha)).map(r => { const c = calcular(r); return [r.fecha, periodo(r.fecha), r.tipo, r.entrada, r.salida, fmt(c.h50), fmt(c.h100), r.motivo]; });
  datos.vacaciones.filter(v => v.titular === yo.id).forEach(v => filas.push([v.desde, '', 'vacaciones', '', '', '', '', 'hasta ' + v.hasta]));
  if (francosPrevios(yo.id)) filas.push(['', '', 'francos anteriores', '', '', '', '', francosPrevios(yo.id)]);
  if (!filas.length) return aviso('Todavía no tenés nada cargado');
  const csv = '\ufeff' + [['Fecha', 'Período', 'Tipo', 'Entrada', 'Salida', '50%', '100%', 'Motivo'], ...filas].map(f => f.map(celda).join(';')).join('\r\n');
  descargarPDF(csv, `mis-horas-${hoyISO()}.csv`, 'text/csv');
}
function render() {
  if (!yo && NUBE && (!authListo || auth.currentUser)) return; // sin pantallas intermedias: queda lo que ya está
  if (!yo) { verOtra = false; saludado = false; libre = false; ultimaPantalla = ultimaVista = ''; solapasAbiertas.clear(); faltaSel.quien = faltaSel.fecha = ''; login(); const u = $('[name="usuario"]'); if (u && !u.value) u.value = guardado('usuario') || ''; return; }
  if (guardado(claveBio()) && !libre) {
    $('#app').innerHTML = `<div class="login"><div class="login-caja"><img src="icon-192.png" alt=""><h1>${esc(yo.nombre)}</h1><button class="btn ancho" data-desbloquear>Desbloquear con el celular</button><p><button class="btn linea ancho" data-salir>Entrar con contraseña</button></p></div></div>`;
    if (!pidiendoBio) { pidiendoBio = true; desbloquear(); }
    return;
  }
  const menu = [['inicio', 'Inicio'], ['mes', 'Mi mes'], ['francos', 'Francos'], ['planilla', 'Planilla'], ['mas', 'Más']];
  const e = est(yo, hoyISO());
  $('#app').innerHTML = `<header><div><strong>${esc(yo.nombre)}</strong><small>${e ? e.rol === 'telefonista' ? 'telefonista' : `${e.rol}, guardia ${cuadrilla(e.g).zona}` : 'sin guardia hoy'}${NUBE ? '' : ' · sin conexión compartida'}<span id="sync"></span></small></div><button class="btn linea chico" data-salir>Salir</button></header>
    <main>${vistas[vista]()}</main><nav>${menu.map(([id, n]) => `<button data-vista="${id}" class="${id === vista || (id === 'mas' && !['inicio', 'mes', 'francos', 'planilla'].includes(vista)) ? 'on' : ''}"><i aria-hidden="true">${{ inicio: '🏠', mes: '📅', francos: '🌴', planilla: '📋', mas: '🧰' }[id]}</i>${n}</button>`).join('')}</nav>`;
  estadoSync();
  mostrarClima();
  document.querySelectorAll('.solapa-anual').forEach(d => d.open = solapasAbiertas.has(claveSolapa(d)));
  mostrarSemanaCorta();
  animarPantalla();
  
  if (!saludado) { saludado = true; setTimeout(bienvenida, 300); }
  if (vista === 'cargar') completar('fecha');
  formTocado = false;
  if (vista === 'guardias') { actualizarFalta(); actualizarMov(); }
}

/* ---------- Carga con horario automático ---------- */
const campo = n => $('#f-carga').elements[n];
const ponerHora = (n, m) => { m = (m + 1440) % 1440; campo(n + 'H').value = String(Math.floor(m / 60)).padStart(2, '0'); campo(n + 'M').value = String(m % 60).padStart(2, '0'); };
function completar(cambio) {
  const f = campo('fecha').value; if (!f) return;
  const propio = turno(yo, f);
  if (cambio === 'fecha' && typeof propio === 'number') campo('turno').value = propio;
  const t = +campo('turno').value;
  if (cambio === 'fecha' || cambio === 'turno') {
    const rol = (est(yo, f) || {}).rol, mismos = activos(f).filter(u => est(u, f).rol === rol && u.id !== yo.id);
    const enTurno = mismos.filter(u => turnoProgramado(u, f) === t);
    campo('cubre').innerHTML = opciones([...enTurno, ...mismos.filter(u => !enTurno.includes(u))], null, f);
  }
  const esPropio = t === propio, parte = esPropio ? 'todo' : campo('parte').value;
  ponerHora('en', (t + (parte === 'ultimas' ? 3 : 0)) * 60);
  ponerHora('sa', (t + (parte === 'primeras' ? 3 : 6)) * 60);
  actualizarCarga();
}
function leerCarga() {
  const d = Object.fromEntries(new FormData($('#f-carga')));
  const r = { persona: yo.id, fecha: d.fecha, motivo: d.motivo.trim() };
  if (d.modo === 'licencia') return { ...r, tipo: 'licencia', hasta: d.hasta || d.fecha };
  if (d.modo === 'retiro') return { ...r, tipo: 'retiro', ...(d.uso === 'horas' ? { horas: +d.horas, francos: 0 } : { horas: 0, francos: 1 }) };
  Object.assign(r, { turno: +d.turno, entrada: `${d.enH}:${d.enM}`, salida: `${d.saH}:${d.saM}` });
  if (turno(yo, d.fecha) === r.turno) r.tipo = 'turno'; else Object.assign(r, { tipo: 'cobertura', cubre: d.cubre });
  return r;
}
function actualizarCarga() {
  if (!campo('fecha').value) return;
  const r = leerCarga(), t = turno(yo, r.fecha);
  document.querySelectorAll('[data-solo]').forEach(e => e.hidden = e.dataset.solo !== campo('modo').value);
  $('[data-cubre]').hidden = r.tipo !== 'cobertura';
  $('[data-propio]').hidden = r.tipo !== 'turno';
  $('[data-uso-horas]').hidden = campo('uso').value !== 'horas';
  let txt = `Tu turno ese día: <strong>${textoTurno(t)}</strong>.`;
  if (r.tipo === 'retiro') { const s = totales(yo.id); txt += `<br>Tenés <strong>${nFrancos(s.francos - s.francosUsados)}</strong> y <strong>${fmt(s.saldo - s.usado)}</strong> de horas franco.`; }
  else if (r.tipo === 'licencia') txt = `Licencia médica del <strong>${fechaCorta(r.fecha)}</strong> al <strong>${fechaCorta(r.hasta)}</strong>.`;
  else {
    const c = calcular(r);
    txt += c.h50 || c.h100 ? `<br>Se cargan <strong>${[c.h50 && fmt(c.h50) + ' al 50%', c.h100 && fmt(c.h100) + ' al 100%'].filter(Boolean).join(' y ')}</strong>${c.francos ? `, y sumás ${nFrancos(c.francos)}` : ''}${c.saldo ? `, y sumás ${fmt(c.saldo)} de horas franco` : ''}.` : '<br>Cambiá la salida para cargar lo que te pasaste.';
  }
  $('#previo').innerHTML = txt;
}
const faltaSel = { quien: '', fecha: '' };
const sinTildes = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function coincidencias(q) {
  const f = $('#f-busqueda [name=fecha]').value || hoyISO(), b = sinTildes(q.trim());
  const lista = activos(f).filter(u => !b || sinTildes(u.nombre + ' ' + nombreGuardia(est(u, f).g)).includes(b));
  // primero los que empiezan con lo escrito
  return lista.sort((x, y) => sinTildes(y.nombre).startsWith(b) - sinTildes(x.nombre).startsWith(b) || x.nombre.localeCompare(y.nombre)).slice(0, 6);
}
function verSugerencias(mostrar) {
  const caja = $('#sugerencias'), inp = $('#buscar-persona');
  if (!caja) return;
  const f = $('#f-busqueda [name=fecha]').value || hoyISO();
  caja.hidden = !mostrar;
  inp.setAttribute('aria-expanded', String(mostrar));
  if (mostrar) caja.innerHTML = coincidencias(inp.value).map(u => `<button type="button" role="option" data-sug="${u.id}"><strong>${esc(u.nombre)}</strong><small>${esc(est(u, f).rol)} · ${esc(nombreGuardia(est(u, f).g))}</small></button>`).join('') || '<p class="muted">No hay nadie con ese nombre.</p>';
}
function elegirPersona(id) {
  faltaSel.quien = id;
  $('#buscar-persona').value = persona(id).nombre;
  verSugerencias(false);
  $('#buscar-persona').blur();
  actualizarFalta();
}

function actualizarFalta() {
  const caja = $('#res-falta');
  if (!caja) return;
  faltaSel.fecha = $('#f-busqueda [name=fecha]').value;
  if (!faltaSel.quien || !faltaSel.fecha) return caja.innerHTML = '<p class="muted">Elegí una persona y la fecha para ver quién la cubre.</p>';
  const u = persona(faltaSel.quien), f = faltaSel.fecha, e = est(u, f);
  if (!e) return caja.innerHTML = `<div class="previo">${esc(u.nombre)} no está en la planilla en esa fecha.</div>`;
  const ficha = `<p class="muted">${esc(u.nombre)}, ${esc(e.rol)} · ${esc(nombreGuardia(e.g))} · ${fechaCorta(f)}</p>`;
  const r = reemplazos(u, f);
  if (!r) return caja.innerHTML = `${ficha}<div class="previo">No hace falta cubrir: ese día figura como <strong>${esc(textoTurno(turnoProgramado(u, f)))}</strong>.</div>`;
  const n = l => l.map(x => esc(x.nombre)).join(', ') || 'nadie disponible';
  const paso = (t, q) => `<div class="item"><div><strong>${t}</strong><div>${q}</div></div></div>`;
  let antes = r.antes, despues = r.despues;
  if (r.rural) { // rurales: se reparte entre los urbanos que están de turno en ese horario
    const pares = activos(f).filter(x => x.id !== u.id && est(x, f).rol === e.rol);
    antes = pares.filter(x => turno(x, f) === (r.t === 8 ? 6 : 12));
    despues = pares.filter(x => turno(x, f) === (r.t === 8 ? 12 : 18));
  }
  caja.innerHTML = `${ficha}<div class="previo">Turno a cubrir: <strong>${textoTurno(r.t)}</strong></div><div class="lista cubre">
    ${paso('1. El cruzado', n(r.cruzado))}
    ${paso('2. Repartir 3 h y 3 h', `De ${hh(r.t)} a ${hh(r.t + 3)}: ${n(antes)}<br>De ${hh(r.t + 3)} a ${hh(r.t + 6)}: ${n(despues)}`)}
    ${paso('3. Última opción, quien está de franco', n(r.francos))}</div>`;
}
function actualizarMov() {
  const tipo = $('#f-mov').elements.tipo.value;
  document.querySelectorAll('[data-mov]').forEach(x => x.hidden = !x.dataset.mov.includes(tipo));
}
function whatsapp() {
  const rango = rangoPersonal(yo.id, mesVisto), t = totales(yo.id, mesVisto, rango), s = totales(yo.id);
  const lineas = datos.registros.filter(r => r.persona === yo.id && dentroRango(r.fecha, rango)).sort((a, b) => a.fecha.localeCompare(b.fecha)).map(r => {
    const c = calcular(r);
    const motivo = r.motivo ? `\nMotivo: ${r.motivo}` : '';
    const dia = x => `${x.slice(8)}/${x.slice(5, 7)}`;
    return dia(r.fecha) + (r.tipo === 'licencia' && r.hasta !== r.fecha ? ' al ' + dia(r.hasta) : '') + ': ' + (r.tipo === 'licencia' ? 'licencia médica' : r.tipo === 'retiro' ? (c.francosUsados ? `usé ${nFrancos(c.francosUsados)}` : `usé ${fmt(c.usado)} de horas franco`) : [c.h50 && fmt(c.h50) + ' al 50%', c.h100 && fmt(c.h100) + ' al 100%', c.francos && '+ ' + nFrancos(c.francos), c.saldo && '+ ' + fmt(c.saldo) + ' de horas franco'].filter(Boolean).join(' y ').replace(/ y \+/g, ' +')) + motivo;
  });
  const texto = [`Horas extras de ${yo.nombre}, ${nombreMes(mesVisto)}`, ...lineas, `Total: ${fmt(t.h50)} al 50% y ${fmt(t.h100)} al 100%`, `Saldo: ${nFrancos(s.francos - s.francosUsados)} y ${fmt(s.saldo - s.usado)} de horas franco`].join('\n');
  window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
}
function pdfMes(mes) {
  const rango = rangoPersonal(yo.id, mes), t = totales(yo.id, mes, rango);
  const dia = x => x.split('-').reverse().join('/');
  const filas = datos.registros
    .filter(r => r.persona === yo.id && dentroRango(r.fecha, rango))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(r => {
      const c = calcular(r);
      const detalle = r.tipo === 'licencia'
        ? 'Licencia médica hasta ' + dia(r.hasta || r.fecha)
        : r.tipo === 'retiro'
          ? 'Usó ' + (c.francosUsados ? nFrancos(c.francosUsados) : fmt(c.usado) + ' de horas franco')
          : `${r.entrada || ''} a ${r.salida || ''}${r.cubre ? ', cubrió a ' + persona(r.cubre).nombre : ''}`;
      return { fecha: dia(r.fecha), detalle: detalle + (r.motivo ? ' · Motivo: ' + r.motivo : ''), h50: fmt(c.h50), h100: fmt(c.h100) };
    });
  const informe = {
    empleado: yo.nombre,
    mes: nombreMes(mes),
    periodo: `${dia(rango.desde)} al ${dia(rango.hasta)}`,
    filas,
    total50: fmt(t.h50),
    total100: fmt(t.h100),
    francoGanado: String(t.francos),
    francoUsado: `${nFrancos(t.francosUsados)}. Horas franco: ganadas ${fmt(t.saldo)}, usadas ${fmt(t.usado)}`
  };
  descargarPDF(crearPDF(informe), `horas-${mes}.pdf`);
}
function crearPDF(informe) {
  const paginas = [];
  let pagina = [], y = 0;
  const margen = 42;
  const wrap = (valor, max) => {
    const palabras = String(valor ?? '').split(/\s+/), lineas = [];
    let linea = '';
    palabras.forEach(p => {
      const prueba = linea ? linea + ' ' + p : p;
      if (prueba.length > max && linea) { lineas.push(linea); linea = p; }
      else linea = prueba;
    });
    if (linea || !lineas.length) lineas.push(linea);
    return lineas;
  };
  const nuevaPagina = () => {
    if (pagina.length) paginas.push(pagina);
    pagina = [];
    // Encabezado editorial, repetido en cada página.
    pagina.push('0.06 0.15 0.24 rg 0 690 595 152 re f');
    pagina.push('0.13 0.67 0.65 rg 42 682 5 8 re f');
    pagina.push(textoPDF('COOPERATIVA · GUARDIA DE RECLAMOS', 56, 796, 9, '1 1 1', true));
    pagina.push(textoPDF('REPORTE DE HORAS', 42, 754, 22, '1 1 1', true));
    pagina.push(textoPDF(informe.mes.toUpperCase(), 42, 729, 12, '0.55 0.88 0.84', true));
    pagina.push(textoPDF(informe.empleado, 42, 660, 14, '0.08 0.17 0.25', true));
    pagina.push(textoPDF('Período: ' + informe.periodo, 42, 640, 9, '0.35 0.42 0.49'));
    // Resumen de totales.
    const cards = [
      { x: 42, label: 'HORAS AL 50%', value: informe.total50, color: '0.90 0.95 0.98' },
      { x: 217, label: 'HORAS AL 100%', value: informe.total100, color: '0.88 0.95 0.93' },
      { x: 392, label: 'FRANCOS GANADOS', value: informe.francoGanado, color: '0.96 0.94 0.88' }
    ];
    cards.forEach(c => {
      pagina.push(`${c.color} rg ${c.x} 574 161 48 re f`);
      pagina.push(textoPDF(c.label, c.x + 10, 605, 7, '0.31 0.39 0.46', true));
      pagina.push(textoPDF(c.value, c.x + 10, 585, 14, '0.08 0.17 0.25', true));
    });
    pagina.push(textoPDF('Usado: ' + informe.francoUsado, 42, 558, 8, '0.35 0.42 0.49'));
    // Cabecera de tabla.
    pagina.push('0.08 0.23 0.34 rg 42 523 511 25 re f');
    pagina.push(textoPDF('FECHA', 52, 532, 8, '1 1 1', true));
    pagina.push(textoPDF('DETALLE', 122, 532, 8, '1 1 1', true));
    pagina.push(textoPDF('50%', 445, 532, 8, '1 1 1', true));
    pagina.push(textoPDF('100%', 500, 532, 8, '1 1 1', true));
    y = 523;
  };
  nuevaPagina();
  if (!informe.filas.length) {
    pagina.push(textoPDF('No hay registros cargados para este período.', 52, 500, 10, '0.40 0.47 0.53'));
    y = 478;
  }
  informe.filas.forEach((fila, idx) => {
    const detalle = wrap(fila.detalle, 53);
    const alto = Math.max(27, detalle.length * 11 + 14);
    if (y - alto < 95) { nuevaPagina(); }
    const top = y, bottom = y - alto;
    pagina.push(`${idx % 2 ? '0.95 0.97 0.98' : '0.91 0.95 0.96'} rg 42 ${bottom} 511 ${alto} re f`);
    pagina.push(`0.82 0.87 0.89 RG 0.45 w 42 ${bottom} m 553 ${bottom} l S`);
    pagina.push(textoPDF(fila.fecha, 52, top - 18, 8, '0.12 0.22 0.30', true));
    detalle.forEach((linea, j) => pagina.push(textoPDF(linea, 122, top - 16 - j * 11, 8, '0.20 0.28 0.35')));
    pagina.push(textoPDF(fila.h50, 445, top - 18, 8, '0.12 0.39 0.43', true));
    pagina.push(textoPDF(fila.h100, 500, top - 18, 8, '0.12 0.39 0.43', true));
    y = bottom;
  });
  // Fila de totales al final de la tabla, sin sección de firmas.
  if (y - 32 < 75) nuevaPagina();
  pagina.push('0.08 0.23 0.34 rg 42 ' + (y - 32) + ' 511 32 re f');
  pagina.push(textoPDF('TOTALES DEL PERÍODO', 52, y - 20, 8, '1 1 1', true));
  pagina.push(textoPDF(informe.total50, 445, y - 20, 8, '1 1 1', true));
  pagina.push(textoPDF(informe.total100, 500, y - 20, 8, '1 1 1', true));
  paginas.push(pagina);

  const objetos = [
    '<</Type/Catalog/Pages 2 0 R>>',
    `<</Type/Pages/Count ${paginas.length}/Kids[${paginas.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}]>>`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>',
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'
  ];
  paginas.forEach((comandos, i) => {
    const contenido = comandos.join('\n');
    objetos.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6 + i * 2} 0 R>>`);
    objetos.push(`<</Length ${contenido.length}>>stream\n${contenido}\nendstream`);
  });
  let pdf = '%PDF-1.4\n';
  const posiciones = objetos.map((o, i) => { const pos = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return pos; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${posiciones.map(pos => String(pos).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${objetos.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(pdf, ch => ch.charCodeAt(0));
}
function textoPDF(valor, x, y, size, color = '0 0 0', negrita = false) {
  const texto = String(valor).replace(/[^\x20-\xff]/g, '?').replace(/[\\()]/g, '\\$&');
  return `${color} rg BT /${negrita ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${texto}) Tj ET`;
}
function descargarPDF(bytes, nombre, tipo = 'application/pdf') {
  const blob = new Blob([bytes], { type: tipo });
  const bajar = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); };
  const archivo = new File([blob], nombre, { type: tipo });
  if (/iphone|ipad|ipod/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [archivo] }))
    navigator.share({ files: [archivo] }).catch(e => { if (e.name !== 'AbortError') bajar(); });
  else bajar();
}
// Semana corta: el franco se adelanta un día y llega después de 5 días de trabajo
const columnaFranco = c => c.id === 'v' ? cuadrilla('t6') : c;
function esCambioFranco(c, n) {
  const g = columnaFranco(c);
  return n - 6 >= INICIO && esFranco(g, n) && esFranco(g, n - 6);
}
const esSemanaCorta = (c, n) => [0, 1, 2, 3, 4, 5].some(d => esCambioFranco(c, n + d));
const marcaFranco = (c, f) => (esCambioFranco(c, num(f)) ? ' cambio' : '') + (esSemanaCorta(c, num(f)) ? ' corta' : '');
// Guardia que sigue una persona ese día (si cubre vacaciones, la del titular)
function guardiaDe(u, f) {
  const e = est(u, f);
  if (!e) return null;
  const v = datos.vacaciones.find(x => x.cubre === u.id && f >= x.desde && f <= x.hasta);
  return cuadrilla(v ? (est(persona(v.titular), f) || e).g : e.g);
}
const cambiaFranco = (u, n) => { const c = guardiaDe(u, iso(n)); return !!c && esCambioFranco(c, n); };
const diaLargo = n => new Date(iso(n) + 'T12:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
// Aviso del día: la víspera y el primer día de la semana corta
function avisoSemanaCorta() {
  const hoy = num(hoyISO());
  for (const [faltan, cuando] of [[6, 'Mañana empieza'], [5, 'Hoy empieza']]) {
    if (cambiaFranco(yo, hoy + faltan)) return `${cuando} tu semana corta. Cambia tu día de franco: pasa al ${diaLargo(hoy + faltan)}.`;
  }
  return '';
}
function mostrarSemanaCorta() {
  const texto = avisoSemanaCorta(), main = $('#app main');
  if (!texto || !main) return;
  if (vista === 'inicio') {
    const pedir = 'Notification' in window && Notification.permission === 'default';
    main.insertAdjacentHTML('afterbegin', `<div class="aviso-corta" role="status"><strong>Cambio de franco</strong><p>${texto}</p>${pedir ? '<button class="btn chico" data-permiso-notif>Activar notificaciones</button>' : ''}</div>`);
  }
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const clave = 'guardia-corta-' + yo.id;
  try { if (localStorage.getItem(clave) === hoyISO()) return; localStorage.setItem(clave, hoyISO()); } catch (e) { return; }
  const opciones = { body: texto, icon: 'icon-192.png', tag: 'semana-corta' };
  (navigator.serviceWorker ? navigator.serviceWorker.getRegistration() : Promise.resolve())
    .then(r => r ? r.showNotification('Semana corta', opciones) : new Notification('Semana corta', opciones))
    .catch(() => {});
}
// Recordatorios para el calendario del celular (avisan con la app cerrada)
function calendarioFrancos() {
  const hoy = num(hoyISO()), sello = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const eventos = [];
  for (let n = hoy; n <= hoy + 372; n++) {
    if (!cambiaFranco(yo, n)) continue;
    [[6, '200000', 'Mañana empieza tu semana corta'], [5, '070000', 'Hoy empieza tu semana corta']].forEach(([antes, hora, titulo]) => {
      const dia = n - antes;
      if (dia < hoy) return;
      const fecha = iso(dia).replace(/-/g, '');
      eventos.push('BEGIN:VEVENT', `UID:${yo.id}-${fecha}@guardia`, `DTSTAMP:${sello}`, `DTSTART:${fecha}T${hora}`, 'DURATION:PT30M',
        `SUMMARY:${titulo} (cambio de franco)`, `DESCRIPTION:El franco pasa al ${diaLargo(n).replace(/,/g, '\\,')}.`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${titulo}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
    });
  }
  if (!eventos.length) return aviso('No hay cambios de franco en los próximos 12 meses');
  descargarPDF(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Guardia Reclamos//ES', ...eventos, 'END:VCALENDAR', ''].join('\r\n'), 'avisos semana corta.ics', 'text/calendar');
  aviso('Abrí el archivo descargado y agregalo a tu calendario');
}
// Hoja que se imprime o se guarda en PDF (la planilla en pantalla no usa esto)
function hojaImpresa(grupo, fechas, mostrados, tramos, tel) {
  const dias = fechas.length, finde = f => [0, 6].includes(new Date(f + 'T12:00').getDay());
  const columnas = grupo.map(c => {
    const porDia = fechas.map(f => mostrados(c.id, f));
    const puesto = u => Math.min(...porDia.map(l => l.findIndex(x => x.id === u.id)).filter(i => i >= 0));
    const gente = [...new Map(porDia.flat().map(u => [u.id, u])).values()].sort((a, b) => puesto(a) - puesto(b));
    const nombres = gente.map(u => {
      const d = porDia.flatMap((l, i) => l.some(x => x.id === u.id) ? [i + 1] : []);
      const rol = (est(u, fechas[d[0] - 1]) || {}).rol || '';
      const cubre = c.id !== 'v' ? [] : [...new Set(datos.vacaciones.filter(v => v.cubre === u.id && v.desde <= fechas[dias - 1] && v.hasta >= fechas[0]).map(v => persona(v.titular).nombre))];
      const detalle = [rol === 'telefonista' ? '' : rol, d.length < dias ? 'días ' + tramos(d) : '', cubre.length ? 'cubre a ' + cubre.join(', ') : ''].filter(Boolean).join(', ');
      return `<span class="persona"><b>${esc(u.nombre)}</b>${detalle ? `<small>${esc(detalle)}</small>` : ''}</span>`;
    }).join('') || '<span class="persona"><small>Sin personal</small></span>';
    return `<th>${c.zona === 'tel' ? '' : `<span class="equipo">${esc(c.zona)}</span>`}${nombres}</th>`;
  }).join('');
  const filas = fechas.map((f, i) => {
    const dia = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][new Date(f + 'T12:00').getDay()];
    return `<tr class="${finde(f) ? 'finde' : ''}"><th class="${esFeriado(f) ? 'feriado' : ''}"><b>${i + 1}</b> ${dia}</th>${grupo.map(c => {
      const unicos = [...new Set(mostrados(c.id, f).map(u => turno(u, f)))];
      return `<td class="k-${unicos.length ? clase(unicos[0]) : 'nada'}${marcaFranco(c, f)}">${unicos.length ? unicos.map(t => t === 'F' ? (esCambioFranco(c, num(f)) ? 'Cambio franco' : 'Franco') : t === 'SG' ? 'Sin guardia' : corto(t)).join(' / ') : '—'}</td>`;
    }).join('')}<td class="falta">${esc(sinCubrir(f, tel).join(', '))}</td></tr>`;
  }).join('');
  const claves = (tel ? [...new Set(grupo.flatMap(c => fechas.flatMap(f => mostrados(c.id, f).map(u => turno(u, f)))))].filter(t => typeof t === 'number').sort((a, b) => a - b) : [0, 6, 8, 12, 16, 18]).concat('F', 'V');
  return `<section class="solo-impresion hoja">
    <div class="membrete"><h1>Planilla mensual${tel ? ' de telefonistas' : ' de oficiales y ayudantes'}</h1><h2>${esc(nombreMes(mesVisto))}</h2></div>
    <table><thead><tr><th class="col-dia">Día</th>${columnas}<th class="col-falta">Sin cubrir</th></tr></thead><tbody>${filas}</tbody></table>
    <footer><div>${claves.map(t => `<span><i class="k-${clase(t)}"></i>${t === 'F' ? 'Franco' : t === 'V' ? 'Vacaciones' : corto(t) + ' h'}</span>`).join('')}<span><i class="k-cambio"></i>Cambio de franco</span><span><i class="k-corta"></i>Semana corta</span><span><em>00</em> Feriado</span></div><span>Emitida el ${new Date().toLocaleDateString('es-AR')}</span></footer>
  </section>`;
}
// El nombre sugerido para el PDF sale del título de la página
function imprimirPlanilla() {
  const titulo = document.title, h1 = $('.solo-impresion h1');
  document.title = h1 && h1.textContent.includes('telefonistas') ? 'planilla mensual de telefonistas' : 'planilla mensual guardias urbanas y rural';
  window.print();
  // Se restaura en el próximo toque, para que el celular alcance a tomar el nombre
  setTimeout(() => document.addEventListener('pointerdown', () => { document.title = titulo; }, { once: true }), 0);
}
function excel(tipo) {
  const dec = v => String(v).replace('.', ',');
  let filas;
  if (tipo === 'planilla') {
    filas = [['Fecha', 'Integrante', 'Guardia', 'Puesto', 'Turno', 'Estado', 'Reemplazo / licencia']];
    const [aa, mm] = mesVisto.split('-').map(Number), cantidad = new Date(aa, mm, 0).getDate();
    for (let dia = 1; dia <= cantidad; dia++) { const fecha = `${mesVisto}-${String(dia).padStart(2, '0')}`; todas().forEach(u => { const e = est(u, fecha); if (!e) return; const t = turno(u, fecha); const vac = datos.vacaciones.find(v => (v.titular === u.id || v.cubre === u.id) && fecha >= v.desde && fecha <= v.hasta); const lic = datos.registros.find(r => r.persona === u.id && r.tipo === 'licencia' && fecha >= r.fecha && fecha <= r.hasta); filas.push([fecha.split('-').reverse().join('/'), u.nombre, nombreGuardia(e.g) || '', e.rol, typeof t === 'number' ? rango(t) : textoTurno(t), t === 'F' ? 'Franco' : t === 'V' ? 'Vacaciones' : t === 'L' ? 'Licencia' : 'Guardia', vac ? `${persona(vac.titular).nombre} / cubre ${persona(vac.cubre).nombre}` : lic ? 'Licencia médica' : '']); }); }
  } else if (tipo === 'resumen') {
    filas = [['Empleado', 'Puesto', 'Horas 50%', 'Horas 100%', 'Francos ganados', 'Francos usados', 'Horas franco ganadas', 'Horas franco usadas']];
    const t = totales(yo.id, mesVisto); filas.push([yo.nombre, (est(yo, mesVisto + '-01') || est(yo, mesVisto + '-28') || {}).rol || '', dec(t.h50), dec(t.h100), t.francos, t.francosUsados, dec(t.saldo), dec(t.usado)]);
  } else {
    filas = [['Fecha', 'Empleado', 'Tipo', 'Cubrió a', 'Entrada', 'Salida', 'Horas 50%', 'Horas 100%', 'Francos ganados', 'Francos usados', 'Horas franco ganadas', 'Horas franco usadas', 'Motivo']];
    datos.registros.filter(r => r.persona === yo.id && (tipo === 'completo' ? true : enPer(r.fecha, mesVisto))).sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach(r => {
      const c = calcular(r);
      const tipos = { turno: 'Turno propio', cobertura: 'Cobertura', retiro: 'Franco compensatorio', licencia: 'Licencia médica' + (r.hasta ? ' hasta ' + r.hasta.split('-').reverse().join('/') : '') };
      filas.push([r.fecha.split('-').reverse().join('/'), persona(r.persona).nombre, tipos[r.tipo], r.cubre ? persona(r.cubre).nombre : '', r.entrada || '', r.salida || '', dec(c.h50), dec(c.h100), c.francos, c.francosUsados, dec(c.saldo), dec(c.usado), r.motivo || '']);
    });
  }
  const csv = '\ufeff' + filas.map(f => f.map(x => `"${String(x).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `${tipo}-${mesVisto}.csv`; a.click();
}

/* ---------- Sesión ---------- */
const SESION = 'guardia-sesion';
function recordar(id) { try { id ? localStorage.setItem(SESION, id) : localStorage.removeItem(SESION); } catch (e) { /* sin almacenamiento */ } }
function entrar(u) { yo = u; vista = 'inicio'; mesVisto = mesActual(); if (!NUBE) recordar(u.id); render(); }
function identificar() {
  const user = auth.currentUser;
  if (yo || !user) return;
  const u = todas().find(p => correo(p.usuario) === user.email);
  if (u) entrar(u);
}
// si el inicio de sesión no responde, se muestra el ingreso en lugar de dejar la pantalla vacía
setTimeout(() => { if (!yo && !$('#app').innerHTML.trim()) { authListo = true; login(); } }, 6000);
if (NUBE) auth.onAuthStateChanged(user => {
  authListo = true;
  escuchas.forEach(f => f()); escuchas = []; yo = null; auditoriaInicializada = false;
  if (user) { escuchar(); identificar(); }
  if (!yo) render();
});

/* ========== Eventos ========== */
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f));
  if (f.id === 'f-busqueda') { const u = coincidencias($('#buscar-persona').value)[0]; if (u) elegirPersona(u.id); return; }
  if (f.id === 'f-login') {
    const usuario = d.usuario.trim().toLowerCase();
    try { localStorage.setItem('usuario', usuario); } catch (e) {}
    libre = true;
    const boton = f.querySelector('button:not([type=button])'), texto = boton && boton.textContent;
    if (boton) { boton.disabled = true; }
    if (NUBE) return auth.signInWithEmailAndPassword(correo(usuario), d.clave).then(() => { if (d.clave === '123456') aviso('Estás usando la contraseña inicial. Te recomendamos cambiarla en "Mi contraseña".'); }).catch(() => { if (boton) { boton.disabled = false; boton.textContent = texto; } aviso('No se pudo ingresar. Revisá usuario, contraseña y conexión.'); });
    return aviso('Sin conexión con la base de datos: no se puede ingresar. Revisá internet y volvé a abrir la app.');
  }
  if (f.id === 'f-clave') {
    if (NUBE) return auth.currentUser.updatePassword(d.clave).then(() => aviso('Contraseña cambiada')).catch(() => aviso('Salí, volvé a ingresar e intentá de nuevo'));
    datos.claves[yo.id] = d.clave; guardarLocal(); f.reset(); return aviso('Contraseña cambiada');
  }
  if (f.id === 'f-francos') {
    const cantidad = Number(f.elements.cantidad.value), id = idFrancosPrevios(yo.id);
    if (!Number.isInteger(cantidad) || cantidad < 0) return aviso('Poné un número entero de francos');
    if (datos.cierres.some(c => c.id === id)) actualizarDocumento('cierres', id, { cantidad });
    else agregar('cierres', { id, cantidad });
    aviso('Francos guardados'); render(); return;
  }
  if (f.id === 'f-horario') {
    const fecha = d.fecha, t = +d.turno, id = yo.id + '_' + fecha;
    if (cerrado(yo.id, periodo(fecha))) return aviso('Ese mes está cerrado');
    if (enLicencia(yo, fecha)) return aviso('Ese día estás con licencia médica');
    if (turnoSinCambios(yo, fecha) === 'F' && d.motivo === 'normal') return aviso('Ese día estás de franco: elegí extras, cambio o vacaciones');
    const otro = persona(yo.id === 't5-0' ? 't6-0' : 't5-0'), per = persona('t6-0');
    const vac = datos.vacaciones.some(v => v.cubre === per.id && fecha >= v.desde && fecha <= v.hasta)
      || (yo.id === per.id ? d.motivo === 'vacaciones' : datos.horarios.some(h => h.persona === per.id && h.fecha === fecha && h.motivo === 'vacaciones'));
    if (!vac && turno(otro, fecha) === t) return aviso(`No se puede: ${otro.nombre} ya está de ${rango(t)}`);
    datos.registros.filter(x => x.horario === id).forEach(x => quitar('registros', x.id));
    if (datos.horarios.some(x => x.id === id) && !NUBE) quitar('horarios', id);
    const h = { id, persona: yo.id, fecha, turno: t, motivo: d.motivo };
    agregar('horarios', h);
    if (NUBE) datos.horarios = [...datos.horarios.filter(x => x.id !== id), h];
    if (d.motivo === 'extras') agregar('registros', { persona: yo.id, fecha, tipo: 'cobertura', horario: id, turno: t, entrada: hh(t), salida: hh(t + 6), motivo: 'Guardia en extras' });
    aviso('Horario guardado'); exito();
  } else if (f.id === 'f-carga') {
    const r = leerCarga(), mes = periodo(r.fecha);
    if (cerrado(yo.id, mes)) return aviso('Ese mes está cerrado');
    if (r.tipo === 'licencia') {
      if (r.hasta < r.fecha) return aviso('La fecha "Hasta" es anterior a la de inicio');
      if (cerrado(yo.id, periodo(r.hasta))) return aviso('Ese mes está cerrado');
      const mios = datos.registros.filter(x => x.persona === yo.id);
      if (mios.some(x => x.tipo === 'licencia' && x.fecha <= r.hasta && x.hasta >= r.fecha)) return aviso('Ya tenés licencia cargada en esos días');
      if (mios.some(x => (x.tipo === 'turno' || x.tipo === 'cobertura') && x.fecha >= r.fecha && x.fecha <= r.hasta)) return aviso('Tenés horas extras cargadas en esos días');
    } else if (r.tipo === 'retiro') {
      const s = totales(yo.id);
      if (r.francos) { if (s.francos - s.francosUsados < 1) return aviso('No tenés francos compensatorios disponibles'); }
      else {
        if (!r.horas) return aviso('Indicá cuántas horas usaste');
        if (r.horas > s.saldo - s.usado) return aviso('No te alcanzan las horas franco');
      }
    } else {
      if (enLicencia(yo, r.fecha)) return aviso('Ese día estás con licencia médica');
      const c = calcular(r);
      if (!c.h50 && !c.h100) return aviso('Con ese horario no hay horas extras');
      if (datos.registros.some(x => x.persona === yo.id && x.fecha === r.fecha && x.tipo === r.tipo && x.entrada === r.entrada)) return aviso('Ese registro ya está cargado');
    }
    agregar('registros', r); vista = 'mes'; mesVisto = mes; aviso('Registro guardado'); exito();
  } else if (f.id === 'f-vac') {
    if (d.titular === d.cubre) return aviso('Elegí otra persona para cubrir');
    if (d.hasta < d.desde) return aviso('La fecha "Hasta" es anterior a "Desde"');
    if ((est(persona(d.titular), d.desde) || {}).rol !== (est(persona(d.cubre), d.desde) || {}).rol) return aviso('Oficial cubre oficial y ayudante cubre ayudante');
    agregar('vacaciones', d); aviso('Vacaciones guardadas');
  } else if (f.id === 'f-cambio') {
    const a = persona(d.a), b = persona(d.b);
    if (d.a === d.b) return aviso('Elegí dos personas distintas');
    if (!est(a, d.fecha) || !est(b, d.fecha) || est(a, d.fecha).rol !== est(b, d.fecha).rol) return aviso('Solo se puede cambiar entre dos del mismo puesto');
    if (datos.cambios.some(c => c.fecha === d.fecha && [c.a, c.b].some(x => x === d.a || x === d.b))) return aviso('Uno de los dos ya tiene un cambio ese día');
    agregar('cambios', d); aviso('Cambio guardado');
  } else if (f.id === 'f-mov') {
    if (d.tipo === 'alta') {
      const nombre = d.nombre.trim(), usuario = nombre.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();
      if (!usuario) return aviso('Escribí el nombre');
      if (todas().some(u => u.usuario === usuario)) return aviso('Ya hay alguien con ese usuario. Agregá la inicial.');
      agregar('movimientos', { persona: 'n-' + usuario, alta: true, nombre, usuario, desde: d.desde, guardia: d.guardia, rol: d.rol });
      if (NUBE) agregar('miembros', { id: correo(usuario) });
      aviso(NUBE ? `Creá ${correo(usuario)} en Firebase para que pueda entrar` : `Usuario: ${usuario}, clave 1234`);
    } else {
      const actual = est(persona(d.persona), d.desde);
      if (!actual) return aviso('Esa persona no está en la planilla en esa fecha');
      agregar('movimientos', { persona: d.persona, desde: d.desde, guardia: d.tipo === 'baja' ? 'baja' : d.guardia, rol: d.tipo === 'baja' ? actual.rol : d.rol });
      if (d.tipo === 'baja' && actual.rol === 'oficial' && d.ascenso) {
        const sube = todas().find(u => { const e = u.id !== d.persona && est(u, d.desde); return e && e.rol === 'ayudante' && (d.ascenso === 'auto' ? e.g === actual.g : u.id === d.ascenso); });
        if (sube) agregar('movimientos', { persona: sube.id, desde: d.desde, guardia: actual.g, rol: 'oficial' });
        else aviso('No se encontró ayudante para ascender: cargalo como "Ascenso"');
      }
      const repetidos = d.tipo === 'cambio' && activos(d.desde).filter(u => u.id !== d.persona && est(u, d.desde).g === d.guardia && est(u, d.desde).rol === d.rol);
      aviso(repetidos && repetidos.length ? `Guardado. Ojo: esa guardia ya tiene ${d.rol} (${repetidos[0].nombre})` : 'Planilla actualizada');
    }
  } else return;
  render();
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if ('ver' in d) { const i = b.previousElementSibling, ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; b.textContent = ver ? '🙈' : '👁'; b.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña'); return; }
  if (d.ingreso) { turnoIngreso = +d.ingreso; $('#horarios').innerHTML = selectorIngreso(); return; }
  if (d.usar) { const f = $('#f-login').elements; f.usuario.value = d.usar; f.clave.focus(); return; }
  if (d.mas) { ponerHora('sa', (+campo('turno').value + 6) * 60 + +d.mas); return actualizarCarga(); }
  if ('guardarPeriodo' in d) return guardarPeriodo();
  if (d.tema) { localStorage.setItem('guardia-tema', d.tema); document.documentElement.dataset.tema = d.tema; return render(); }
  if ('permisoNotif' in d) { if (!('Notification' in window)) return aviso('Este navegador no admite notificaciones.'); Notification.requestPermission().then(x=>aviso(x==='granted'?'Notificaciones habilitadas':'Permiso no concedido')); return; }
  if ('pdfEquipo' in d) { window.print(); return; }
  if ('whatsapp' in d) return whatsapp();
  if (d.cambio) { if (!await preguntar('¿Borrar este cambio?')) return; quitar('cambios', d.cambio); return render(); }
  if (d.movBorrar) { if (!await preguntar('¿Borrar este movimiento de personal?')) return; quitar('movimientos', d.movBorrar); return render(); }
  if ('instalar' in d) { instalador.prompt(); instalador = null; }
  else if ('bio' in d) return activarBio();
  else if ('desbloquear' in d) return desbloquear();
  else if ('salir' in d) { if (NUBE) return auth.signOut(); recordar(null); yo = null; }
  else if ('respaldo' in d) historial();
  else if (d.vista) { vista = d.vista; if (vista === 'planilla') mesVisto = hoyISO() < '2026-12-01' ? '2026-12' : hoyISO().slice(0, 7); else if (vista === 'mes') mesVisto = mesActual(); window.scrollTo(0, 0); }
  else if (d.mes) { const [a, m] = mesVisto.split('-').map(Number); const n = new Date(Date.UTC(a, m - 1 + +d.mes, 1)).toISOString().slice(0, 7); if (n >= '2026-11') mesVisto = n; }
  else if ('cierre' in d) {
    const id = yo.id + '_' + mesVisto;
    if (cerrado(yo.id, mesVisto)) { if (!await preguntar('¿Reabrir este mes?')) return; quitar('cierres', id); }
    else { if (!await preguntar('¿Cerrar ' + nombreMes(mesVisto) + '?')) return; agregar('cierres', { id }); pdfMes(mesVisto); }
  }
  else if (d.borrar) { if (!await preguntar('¿Borrar este registro?')) return; quitar('registros', d.borrar); }
  else if (d.vac) { if (!await preguntar('¿Borrar estas vacaciones?')) return; quitar('vacaciones', d.vac); }
  else if (d.editar) editar(d.editar);
  else if ('otra' in d) verOtra = !verOtra;
  else if ('mio' in d) soloMio = !soloMio;
  else if ('historial' in d) return historial();
  else if ('pdf' in d) return pdfMes(mesVisto);
  else if ('calendario' in d) return calendarioFrancos();
  else if ('imprimir' in d || 'descargarPlanilla' in d) { imprimirPlanilla(); return; }
  else if (d.excel) return excel(d.excel);
  else return;
  render();
  if (d.vista === 'planilla') { const h = $('.hoy-fila'); if (h) h.scrollIntoView({ block: 'center' }); }
});
document.addEventListener('input', e => {
  if (e.target.closest('main form')) formTocado = true;
  if (e.target.id === 'buscar-persona') { faltaSel.quien = ''; verSugerencias(true); actualizarFalta(); }
});
document.addEventListener('focusin', e => { if (e.target.id === 'buscar-persona') { e.target.select(); verSugerencias(true); } });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sug]');
  if (b) return elegirPersona(b.dataset.sug);
  if (!e.target.closest('.buscador')) verSugerencias(false);
});
document.addEventListener('change', e => {
  if (e.target.name === 'modo') actualizarCarga();
  else if (e.target.closest('#f-carga')) ['fecha', 'turno', 'parte'].includes(e.target.name) ? completar(e.target.name) : actualizarCarga();
  if (e.target.closest('#f-busqueda') && e.target.name === 'fecha') actualizarFalta();
  if (e.target.closest('#f-mov')) actualizarMov();
  if (e.target.id === 'sel-mes' || e.target.id === 'sel-anio') {
    const n = $('#sel-anio').value + '-' + $('#sel-mes').value;
    mesVisto = n < '2026-11' ? '2026-11' : n; render();
  }
});
/* Tema persistente: oscuro por defecto, con opción clara */
const modoOscuro = window.matchMedia('(prefers-color-scheme: dark)');
const aplicarTema = () => { document.documentElement.dataset.tema = modoOscuro.matches ? 'oscuro' : 'claro'; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = '#0f2338'; };
if (modoOscuro.addEventListener) modoOscuro.addEventListener('change', aplicarTema);
aplicarTema();
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalador = e; if (yo && vista === 'inicio') render(); });

/* Sesión guardada en este celular (con Firebase la guarda el propio servicio) */
let anterior = null;
if (false) try { anterior = todas().find(u => u.id === localStorage.getItem(SESION)); } catch (e) { /* sin almacenamiento */ }
if (anterior && est(anterior, hoyISO())) entrar(anterior); else render();