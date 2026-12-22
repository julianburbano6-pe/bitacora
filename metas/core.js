// Mi Rumbo · núcleo: datos, fechas, cálculos automáticos.
// Todo se guarda en el dispositivo (IndexedDB). Nada sale del teléfono.
'use strict';

/* ---------- Almacenamiento ---------- */
const Store = (() => {
  const NAME = 'mi-rumbo-metas';
  let db;
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => { db = r.result; res(); };
    r.onerror = () => rej(r.error);
  });
  const get = k => new Promise((res, rej) => {
    const q = db.transaction('kv').objectStore('kv').get(k);
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
  const put = (k, v) => new Promise((res, rej) => {
    const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k);
    t.oncomplete = () => res(); t.onerror = () => rej(t.error);
  });
  return { open, get, put };
})();

/* ---------- Fechas ---------- */
const pad = n => String(n).padStart(2, '0');
const D = {
  iso: d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  parse: s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); },
  today: () => D.iso(new Date()),
  add: (s, n) => { const d = D.parse(s); d.setDate(d.getDate() + n); return D.iso(d); },
  diff: (a, b) => Math.round((D.parse(a) - D.parse(b)) / 864e5), // a - b en días
  dow: s => { const w = D.parse(s).getDay(); return w === 0 ? 7 : w; }, // 1=lunes … 7=domingo
  mondayOf: s => D.add(s, 1 - D.dow(s)),
  weekKey: s => { // ISO semana: 2026-W52
    const d = D.parse(s); const th = new Date(d); th.setDate(d.getDate() + 4 - (D.dow(s)));
    const y = th.getFullYear(); const y1 = new Date(y, 0, 1);
    const w = Math.ceil(((th - y1) / 864e5 + 1) / 7);
    return `${y}-W${pad(w)}`;
  },
  monthKey: s => s.slice(0, 7),
  quarterKey: s => `${s.slice(0, 4)}-T${Math.ceil(Number(s.slice(5, 7)) / 3)}`,
  nowMin: () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); },
  tmin: t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); },
  mtime: m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`,
  MESES: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  DIAS: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
  LETRAS: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
  long: s => { const d = D.parse(s); return `${D.DIAS[D.dow(s) - 1]} ${d.getDate()} de ${D.MESES[d.getMonth()]}`; },
  short: s => { if (!s) return ''; const d = D.parse(s); return `${d.getDate()} ${D.MESES[d.getMonth()].slice(0, 3)}`; },
  monthName: k => { const [y, m] = k.split('-'); return `${D.MESES[Number(m) - 1]} ${y}`; },
  weekRange: k => { // desde clave ISO
    const [y, w] = k.split('-W').map(Number); const j4 = D.iso(new Date(y, 0, 4));
    const mon = D.add(D.mondayOf(j4), (w - 1) * 7); return [mon, D.add(mon, 6)];
  },
  monthRange: k => { const [y, m] = k.split('-').map(Number); return [D.iso(new Date(y, m - 1, 1)), D.iso(new Date(y, m, 0))]; },
  inRange: (s, a, b) => s && s >= a && s <= b,
};

/* ---------- Listas y configuración por defecto (tomadas de la plantilla) ---------- */
const DEFAULT_LISTAS = {
  categorias: ['Laboral', 'Personal', 'Aprendizaje', 'Salud', 'Administración', 'Otra'],
  areas: ['Trabajo', 'Finanzas', 'Salud', 'Familia', 'Relaciones', 'Aprendizaje', 'Personal', 'Hogar', 'Ocio', 'Espiritual'],
  prioridades: ['Crítica', 'Alta', 'Media', 'Baja'],
  motivos: ['Falta de tiempo', 'Imprevisto', 'Dependencia de terceros', 'Baja energía', 'Mala estimación', 'Cambio de prioridades', 'Falta de información', 'Otro'],
  tiposBandeja: ['Tarea', 'Idea', 'Compromiso', 'Proyecto', 'Objetivo', 'Referencia'],
  tiposEvento: ['Reunión', 'Cita', 'Entrega', 'Personal', 'Formación', 'Fecha límite', 'Otro'],
  tiposDiario: ['Aprendizaje', 'Logro', 'Error', 'Reflexión', 'Idea', 'Decisión importante', 'Retroalimentación recibida', 'Habilidad nueva', 'Lección profesional', 'Gratitud'],
  duracionesReto: ['21', '30', '60', '66', '90'],
};
const SYS = {
  estadosTarea: ['Pendiente', 'En curso', 'Bloqueada', 'Pospuesta', 'Completada', 'Cancelada'],
  estadosProyecto: ['Propuesto', 'Activo', 'En pausa', 'Completado', 'Cancelado'],
  estadosHabito: ['Activo', 'Pausado', 'Completado', 'Abandonado'],
  estadosObjetivo: ['No iniciado', 'En curso', 'Alcanzado', 'No alcanzado', 'Cancelado', 'Trasladado'],
  estadosHito: ['Pendiente', 'En curso', 'Completado', 'Cancelado'],
  estadosEvento: ['Programado', 'Realizado', 'Cancelado', 'Reprogramar'],
  estadosBandeja: ['Sin procesar', 'Procesado', 'Descartado'],
  estadosDecision: ['Abierta', 'En evaluación', 'Evaluada'],
  niveles: ['Anual', 'Trimestral', 'Mensual', 'Semanal'],
  tipoObjetivo: ['Principal', 'Secundario'],
  mediciones: ['Cuantitativo', 'Tareas', 'Hitos', 'Hijos'],
  modalidades: ['Tareas', 'Hitos', 'Mixto'],
  frecuencias: ['Diaria', 'Días de la semana', 'Cada N días'],
  siNo: ['Sí', 'No'],
  nivel15: ['1', '2', '3', '4', '5'],
};
const DEFAULT_CFG = {
  nombre: '', anio: new Date().getFullYear(),
  horaIni: '08:00', horaFin: '18:00', descanso: 90, diasLab: ['L', 'M', 'X', 'J', 'V'], horasNoLab: 4,
  durDef: 30, pedirDurReal: 'No',
  pesoParcial: 0.5, sinRegistroIncumple: 'Sí', parcialRacha: 'Sí', umbralAtencion: 0.6, retoDef: 21,
  diasEstanc: 14, umbralRiesgo: 0.15, umbralSobrecarga: 1, diasAlertaEvento: 2, diasBandeja: 7,
  pesoIdxTareas: 0.3, pesoIdxHabitos: 0.3, pesoIdxObjetivos: 0.4,
  recordatorios: 'Sí', cierreAuto: 'Sí', ultimoRespaldo: '', tema: 'cafe',
};
const ENT = { // prefijos de ID como en la plantilla
  tareas: 'TAR', proyectos: 'PRY', hitos: 'HIT', objetivos: 'OBJ', habitos: 'HAB', eventos: 'EVT',
  diario: 'DIA', decisiones: 'DEC', bandeja: 'BAN', revisiones: 'REV', estrategia: 'EST',
};

const blankState = () => ({
  v: 1, onboarded: false, cfg: { ...DEFAULT_CFG }, listas: JSON.parse(JSON.stringify(DEFAULT_LISTAS)), cont: {},
  tareas: [], proyectos: [], hitos: [], objetivos: [], habitos: [], regHab: {}, eventos: [], diario: [], decisiones: [],
  bandeja: [], revisiones: [], estrategia: [], dias: {}, avanceHist: [], hist: [],
});

let S = blankState();
let saveTimer = null;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => Store.put('state', S).catch(e => console.error(e)), 150); };
const saveNow = () => Store.put('state', S);
async function loadState() {
  await Store.open();
  const s = await Store.get('state');
  if (s) S = migrate(s);
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* sin persistencia */ }
}
function migrate(s) {
  const b = blankState();
  for (const k of Object.keys(b)) if (s[k] === undefined) s[k] = b[k];
  s.cfg = { ...DEFAULT_CFG, ...s.cfg };
  for (const k of Object.keys(DEFAULT_LISTAS)) if (!s.listas[k]) s.listas[k] = [...DEFAULT_LISTAS[k]];
  return s;
}

const nowStamp = () => { const d = new Date(); return `${D.iso(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function newId(ent) {
  const p = ENT[ent]; S.cont[ent] = (S.cont[ent] || 0) + 1;
  let id; do { id = `${p}-${String(S.cont[ent]).padStart(6, '0')}`; if (byId(ent, id)) S.cont[ent]++; else break; } while (true);
  return id;
}
const byId = (ent, id) => id ? S[ent].find(x => x.id === id) : null;
function upsert(ent, obj) {
  const st = nowStamp();
  if (obj.id && byId(ent, obj.id)) {
    const cur = byId(ent, obj.id); Object.assign(cur, obj, { mod: st }); log(ent, obj.id, 'Edición'); save(); return cur;
  }
  obj.id = obj.id || newId(ent); obj.creado = st; obj.mod = st;
  S[ent].push(obj); log(ent, obj.id, 'Creación'); save(); return obj;
}
function remove(ent, id) {
  S[ent] = S[ent].filter(x => x.id !== id);
  if (ent === 'habitos') delete S.regHab[id];
  log(ent, id, 'Eliminación'); save();
}
function log(ent, id, accion, det = '') {
  S.hist.unshift({ f: nowStamp(), ent, id, accion, det });
  if (S.hist.length > 400) S.hist.length = 400;
}

/* ---------- Utilidades numéricas ---------- */
const clamp01 = x => Math.max(0, Math.min(1, x));
const pct = x => (x == null || isNaN(x)) ? '—' : `${Math.round(x * 100)}%`;
const num = v => (v === '' || v == null || isNaN(Number(v))) ? null : Number(v);
const fmtNum = v => v == null ? '—' : Number(v).toLocaleString('es-CO', { maximumFractionDigits: 2 });

/* ---------- Tareas ---------- */
const PRIO_IMP = { 'Crítica': 5, 'Alta': 4, 'Media': 3, 'Baja': 2 };
const PRIO_PESO = { 'Crítica': 4, 'Alta': 3, 'Media': 2, 'Baja': 1 };
const T = {
  abierta: t => !['Completada', 'Cancelada'].includes(t.estado),
  vence: t => t.limite || t.fecha || '',
  vencida: (t, hoy = D.today()) => T.abierta(t) && T.vence(t) && T.vence(t) < hoy,
  dur: t => num(t.dur) ?? ((t.hIni && t.hFin) ? Math.max(0, D.tmin(t.hFin) - D.tmin(t.hIni)) : S.cfg.durDef),
  imp: t => num(t.imp) ?? PRIO_IMP[t.prio] ?? 3,
  urg: (t, hoy = D.today()) => {
    if (num(t.urg) != null) return num(t.urg);
    const v = T.vence(t); if (!v) return 2; const d = D.diff(v, hoy);
    return d <= 1 ? 5 : d <= 3 ? 4 : d <= 7 ? 3 : 2;
  },
  cuadrante: t => { const i = T.imp(t) >= 4, u = T.urg(t) >= 4; return i && u ? 'Hacer ya' : i ? 'Programar' : u ? 'Delegar o agilizar' : 'Reconsiderar'; },
  delDia: f => S.tareas.filter(t => t.fecha === f && t.estado !== 'Cancelada').sort((a, b) => (a.hIni || '99').localeCompare(b.hIni || '99') || (PRIO_IMP[b.prio] || 0) - (PRIO_IMP[a.prio] || 0)),
  completar(t, durReal) {
    t.estado = 'Completada'; t.finalizada = D.today(); if (durReal != null) t.durReal = durReal; t.mod = nowStamp();
    log('tareas', t.id, 'Completada'); save();
  },
  reabrir(t) { t.estado = 'Pendiente'; t.finalizada = ''; t.mod = nowStamp(); log('tareas', t.id, 'Reabierta'); save(); },
  aplazar(t, nueva, motivo) {
    if (!t.fechaOrig) t.fechaOrig = t.fecha;
    if (t.fecha && nueva > t.fecha) { t.aplaz = (t.aplaz || 0) + 1; t.motivoAplaz = motivo || t.motivoAplaz; }
    t.fecha = nueva; if (t.limite && t.limite < nueva) t.limite = nueva;
    if (t.estado === 'Pospuesta') t.estado = 'Pendiente';
    t.mod = nowStamp(); log('tareas', t.id, 'Reprogramada', `${nueva} · ${motivo || ''}`); save();
  },
  conflictos(f) { // solapamientos de horario en el día
    const ts = T.delDia(f).filter(t => t.hIni && t.hFin && T.abierta(t)); const out = new Set();
    for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
      if (D.tmin(ts[i].hIni) < D.tmin(ts[j].hFin) && D.tmin(ts[j].hIni) < D.tmin(ts[i].hFin)) { out.add(ts[i].id); out.add(ts[j].id); }
    }
    return out;
  },
};

/* ---------- Jornada ---------- */
function horasDisponibles(f) {
  const d = S.dias[f]; if (d && num(d.horas) != null) return num(d.horas);
  const lab = S.cfg.diasLab.includes(D.LETRAS[D.dow(f) - 1]);
  if (!lab) return num(S.cfg.horasNoLab) || 0;
  return Math.max(0, (D.tmin(S.cfg.horaFin) - D.tmin(S.cfg.horaIni) - (num(S.cfg.descanso) || 0)) / 60);
}
function resumenDia(f) {
  const ts = T.delDia(f); const prev = ts.length; const comp = ts.filter(t => t.estado === 'Completada').length;
  const planMin = ts.filter(T.abierta).reduce((a, t) => a + T.dur(t), 0) + ts.filter(t => t.estado === 'Completada').reduce((a, t) => a + T.dur(t), 0);
  const disp = horasDisponibles(f);
  return { prev, comp, pend: prev - comp, cumpl: prev ? comp / prev : null, planH: planMin / 60, disp, carga: disp ? planMin / 60 / disp : null };
}

/* ---------- Hábitos ---------- */
const H = {
  reg: (h, f) => (S.regHab[h.id] || {})[f],
  setReg(h, f, e, extra = {}) {
    S.regHab[h.id] = S.regHab[h.id] || {};
    if (!e) delete S.regHab[h.id][f]; else S.regHab[h.id][f] = { e, ...extra, t: nowStamp() };
    log('habitos', h.id, 'Registro', `${f} ${e || 'borrado'}`); save();
  },
  programado(h, f) {
    if (!h.inicio || f < h.inicio) return false;
    if (h.pausadoDesde && h.estado === 'Pausado' && f >= h.pausadoDesde) return false;
    if (h.cierre && f > h.cierre) return false;
    if (h.frec === 'Días de la semana') return (h.dias || []).includes(D.LETRAS[D.dow(f) - 1]);
    if (h.frec === 'Cada N días') { const n = Math.max(1, num(h.cadaN) || 1); return D.diff(f, h.inicio) % n === 0; }
    return true;
  },
  activo: h => h.estado === 'Activo',
  estadoDia(h, f, hoy = D.today()) { // C P N J ? (sin registro) · - (no programado) · F (futuro)
    const r = H.reg(h, f); if (r) return r.e;
    if (!H.programado(h, f)) return '-';
    if (f > hoy) return 'F'; if (f === hoy) return 'O';
    return S.cfg.sinRegistroIncumple === 'Sí' ? 'N' : '?';
  },
  stats(h, desde, hasta) {
    const hoy = D.today(); let prev = 0, c = 0, p = 0, n = 0, j = 0;
    const fin = hasta > hoy ? hoy : hasta;
    for (let f = desde < h.inicio ? h.inicio : desde; f <= fin; f = D.add(f, 1)) {
      const e = H.estadoDia(h, f, hoy);
      if (e === '-' || e === 'F') continue;
      if (e === 'O') continue; // hoy sin registrar no cuenta todavía
      if (e === 'J' || e === 'X') { j++; continue; }
      prev++; if (e === 'C') c++; else if (e === 'P') p++; else if (e === 'N') n++;
    }
    const cumpl = prev ? (c + (num(S.cfg.pesoParcial) ?? 0.5) * p) / prev : null;
    return { prev, c, p, n, j, cumpl };
  },
  racha(h) {
    const hoy = D.today(); let f = hoy; let r = 0; let guard = 0;
    if (!H.reg(h, hoy)) f = D.add(hoy, -1);
    const ok = e => e === 'C' || (e === 'P' && S.cfg.parcialRacha === 'Sí');
    while (f >= (h.inicio || hoy) && guard++ < 2000) {
      const e = H.estadoDia(h, f, hoy);
      if (e === '-' || e === 'J' || e === 'X') { f = D.add(f, -1); continue; }
      if (ok(e)) { r++; f = D.add(f, -1); } else break;
    }
    return r;
  },
  mejorRacha(h) {
    const hoy = D.today(); let best = 0, cur = 0;
    if (!h.inicio) return 0;
    const ok = e => e === 'C' || (e === 'P' && S.cfg.parcialRacha === 'Sí');
    for (let f = h.inicio; f <= hoy; f = D.add(f, 1)) {
      const e = H.estadoDia(h, f, hoy);
      if (e === '-' || e === 'J' || e === 'X' || e === 'O') continue;
      if (ok(e)) { cur++; best = Math.max(best, cur); } else cur = 0;
    }
    return best;
  },
  reto(h) {
    const dur = num(h.reto) || num(S.cfg.retoDef) || 21; const hoy = D.today();
    const dia = Math.min(dur, Math.max(0, D.diff(hoy, h.inicio) + 1));
    return { dur, dia, prog: dia / dur, fin: D.add(h.inicio, dur - 1), restan: Math.max(0, dur - dia) };
  },
  hoyProgramados: (f = D.today()) => S.habitos.filter(h => H.activo(h) && H.programado(h, f)),
  atencion(h) { const s = H.stats(h, D.add(D.today(), -6), D.today()); return s.cumpl != null && s.prev >= 3 && s.cumpl < (num(S.cfg.umbralAtencion) ?? 0.6); },
  global(desde, hasta) {
    let prev = 0, val = 0;
    for (const h of S.habitos.filter(x => x.estado !== 'Abandonado')) {
      const s = H.stats(h, desde, hasta); prev += s.prev; val += s.c + (num(S.cfg.pesoParcial) ?? 0.5) * s.p;
    }
    return prev ? val / prev : null;
  },
};

/* ---------- Proyectos e hitos ---------- */
const P = {
  tareas: p => S.tareas.filter(t => t.proyectoId === p.id && t.estado !== 'Cancelada'),
  hitos: p => S.hitos.filter(h => h.proyectoId === p.id && h.estado !== 'Cancelado'),
  avance(p) {
    if (p.estado === 'Completado') return 1;
    const ts = P.tareas(p), hs = P.hitos(p);
    const peso = t => num(t.peso) || 1;
    const avT = ts.length ? ts.filter(t => t.estado === 'Completada').reduce((a, t) => a + peso(t), 0) / ts.reduce((a, t) => a + peso(t), 0) : null;
    const avH = hs.length ? hs.filter(h => h.estado === 'Completado').reduce((a, h) => a + peso(h), 0) / hs.reduce((a, h) => a + peso(h), 0) : null;
    let av;
    const m = p.modalidad || 'Tareas';
    if (m === 'Hitos') av = avH ?? avT; else if (m === 'Mixto') av = (avT != null && avH != null) ? (avT + avH) / 2 : (avT ?? avH); else av = avT ?? avH;
    av = av ?? 0;
    if (hs.some(h => h.obligatorio === 'Sí' && h.estado !== 'Completado') && av >= 1) av = 0.99;
    return av;
  },
  previsto(p, hoy = D.today()) {
    if (!p.inicio || !p.limite) return null; const tot = D.diff(p.limite, p.inicio); if (tot <= 0) return hoy >= p.limite ? 1 : 0;
    return clamp01(D.diff(hoy, p.inicio) / tot);
  },
  ultimaActividad(p) {
    const fs = [p.mod, ...P.tareas(p).map(t => t.mod), ...P.hitos(p).map(h => h.mod)].filter(Boolean).map(x => x.slice(0, 10));
    return fs.sort().pop() || p.creado?.slice(0, 10);
  },
  salud(p) {
    if (p.estado === 'Completado') return 'Completado';
    if (p.estado !== 'Activo') return p.estado;
    const hoy = D.today(); const av = P.avance(p); const pr = P.previsto(p);
    if (p.limite && hoy > p.limite && av < 1) return 'Atrasado';
    const ua = P.ultimaActividad(p); if (ua && D.diff(hoy, ua) >= (num(S.cfg.diasEstanc) || 14)) return 'Estancado';
    if (pr != null && av - pr < -(num(S.cfg.umbralRiesgo) ?? 0.15)) return 'En riesgo';
    return 'Al día';
  },
  hitoAvance(h) {
    if (h.estado === 'Completado') return 1;
    const ts = S.tareas.filter(t => t.hitoId === h.id && t.estado !== 'Cancelada');
    return ts.length ? ts.filter(t => t.estado === 'Completada').length / ts.length : 0;
  },
};

/* ---------- Objetivos ---------- */
const O = {
  hijos: o => S.objetivos.filter(x => x.padreId === o.id && x.estado !== 'Cancelado'),
  tareas: o => { const ids = new Set([o.id, ...O.descendientes(o).map(x => x.id)]); return S.tareas.filter(t => ids.has(t.objetivoId) && t.estado !== 'Cancelada'); },
  descendientes(o, seen = new Set()) {
    const out = []; for (const h of S.objetivos.filter(x => x.padreId === o.id)) { if (seen.has(h.id)) continue; seen.add(h.id); out.push(h, ...O.descendientes(h, seen)); }
    return out;
  },
  raiz(o) { let c = o, g = 0; while (c && c.padreId && g++ < 10) { const p = byId('objetivos', c.padreId); if (!p) break; c = p; } return c; },
  avance(o, depth = 0) {
    if (o.estado === 'Alcanzado') return 1;
    const m = o.medicion || 'Cuantitativo';
    if (m === 'Cuantitativo') {
      const i = num(o.vIni) ?? 0, a = num(o.vAct), mt = num(o.meta);
      if (a == null || mt == null || mt === i) return 0; return clamp01((a - i) / (mt - i));
    }
    if (m === 'Tareas') { const ts = S.tareas.filter(t => t.objetivoId === o.id && t.estado !== 'Cancelada'); return ts.length ? ts.filter(t => t.estado === 'Completada').length / ts.length : 0; }
    if (m === 'Hitos') { const hs = S.hitos.filter(h => h.objetivoId === o.id && h.estado !== 'Cancelado'); return hs.length ? hs.reduce((a, h) => a + P.hitoAvance(h), 0) / hs.length : 0; }
    if (m === 'Hijos') { const hs = O.hijos(o); if (!hs.length || depth > 6) return 0; return hs.reduce((a, h) => a + O.avance(h, depth + 1), 0) / hs.length; }
    return 0;
  },
  previsto(o, hoy = D.today()) {
    const [a, b] = O.rango(o); if (!a || !b) return null; const tot = D.diff(b, a); if (tot <= 0) return hoy >= b ? 1 : 0;
    return clamp01(D.diff(hoy, a) / tot);
  },
  rango(o) {
    if (o.inicio && o.limite) return [o.inicio, o.limite];
    const p = o.periodo || ''; let r = [o.inicio, o.limite];
    if (o.nivel === 'Anual' && /^\d{4}$/.test(p)) r = [`${p}-01-01`, `${p}-12-31`];
    else if (o.nivel === 'Mensual' && /^\d{4}-\d{2}$/.test(p)) r = D.monthRange(p);
    else if (o.nivel === 'Semanal' && /W/.test(p)) r = D.weekRange(p);
    else if (o.nivel === 'Trimestral' && /T\d/.test(p)) { const [y, q] = p.split('-T').map(Number); r = [D.iso(new Date(y, (q - 1) * 3, 1)), D.iso(new Date(y, q * 3, 0))]; }
    return [o.inicio || r[0], o.limite || r[1]];
  },
  situacion(o) {
    if (['Alcanzado', 'No alcanzado', 'Cancelado', 'Trasladado'].includes(o.estado)) return o.estado;
    const av = O.avance(o), pr = O.previsto(o); const [, fin] = O.rango(o);
    if (av >= 1) return 'Meta lograda';
    if (fin && D.today() > fin) return 'Vencido';
    if (o.estado === 'No iniciado' && av === 0) return 'No iniciado';
    if (pr != null && av - pr < -0.25) return 'Atrasado';
    if (pr != null && av - pr < -(num(S.cfg.umbralRiesgo) ?? 0.15)) return 'En riesgo';
    return 'Al día';
  },
  ritmo(o) { const pr = O.previsto(o); return pr ? O.avance(o) / pr : null; },
  periodoActual(nivel, f = D.today()) {
    return nivel === 'Anual' ? f.slice(0, 4) : nivel === 'Trimestral' ? D.quarterKey(f) : nivel === 'Mensual' ? D.monthKey(f) : D.weekKey(f);
  },
  delPeriodo: (nivel, per) => S.objetivos.filter(o => o.nivel === nivel && o.periodo === per && o.estado !== 'Cancelado')
    .sort((a, b) => (a.tipo === 'Principal' ? 0 : 1) - (b.tipo === 'Principal' ? 0 : 1)),
  principalAnual: (anio = String(S.cfg.anio)) => S.objetivos.find(o => o.nivel === 'Anual' && o.periodo === anio && o.tipo === 'Principal' && o.estado !== 'Cancelado')
    || S.objetivos.find(o => o.nivel === 'Anual' && o.periodo === anio && o.estado !== 'Cancelado'),
  etiqueta: o => o ? `${o.nivel} · ${o.titulo}` : '',
  abierto: o => ['No iniciado', 'En curso'].includes(o.estado),
};

/* ---------- Índices y alertas ---------- */
function indiceEjecucion(desde, hasta) {
  const ts = S.tareas.filter(t => D.inRange(t.fecha, desde, hasta) && t.estado !== 'Cancelada');
  const ct = ts.length ? ts.filter(t => t.estado === 'Completada').length / ts.length : null;
  const ch = H.global(desde, hasta);
  const objs = S.objetivos.filter(o => O.abierto(o) && O.previsto(o) != null);
  const ro = objs.length ? objs.reduce((a, o) => a + Math.min(1.2, O.ritmo(o) ?? 0), 0) / objs.length : null;
  const parts = [[ct, S.cfg.pesoIdxTareas], [ch, S.cfg.pesoIdxHabitos], [ro == null ? null : Math.min(1, ro), S.cfg.pesoIdxObjetivos]].filter(x => x[0] != null);
  const w = parts.reduce((a, x) => a + Number(x[1]), 0); if (!w) return { idx: null, ct, ch, ro };
  return { idx: parts.reduce((a, x) => a + x[0] * x[1], 0) / w, ct, ch, ro };
}
function alertas() {
  const hoy = D.today(); const out = [];
  const venc = S.tareas.filter(t => T.vencida(t, hoy));
  if (venc.length) out.push({ n: 'rojo', t: `${venc.length} tarea(s) vencida(s). Reprográmalas o ciérralas.`, go: '#/dia?vencidas=1' });
  const vh = S.tareas.filter(t => T.abierta(t) && t.limite === hoy);
  if (vh.length) out.push({ n: 'oro', t: `${vh.length} tarea(s) vencen hoy.`, go: '#/dia' });
  const r = resumenDia(hoy); if (r.carga != null && r.carga > (num(S.cfg.umbralSobrecarga) || 1)) out.push({ n: 'oro', t: `Hoy tienes ${r.planH.toFixed(1)} h planeadas para ${r.disp.toFixed(1)} h disponibles. Sobrecarga.`, go: '#/dia' });
  const pendH = H.hoyProgramados().filter(h => !H.reg(h, hoy)); if (pendH.length) out.push({ n: 'info', t: `${pendH.length} hábito(s) por registrar hoy.`, go: '#/habitos' });
  const at = S.habitos.filter(h => H.activo(h) && H.atencion(h)); if (at.length) out.push({ n: 'rojo', t: `Hábitos que necesitan atención: ${at.map(h => h.nombre).join(', ')}.`, go: '#/habitos' });
  const pr = S.proyectos.filter(p => p.estado === 'Activo' && ['Atrasado', 'En riesgo', 'Estancado'].includes(P.salud(p)));
  if (pr.length) out.push({ n: 'rojo', t: `Proyectos con problemas: ${pr.map(p => `${p.nombre} (${P.salud(p)})`).join(', ')}.`, go: '#/proyectos' });
  const sinProx = S.objetivos.filter(o => O.abierto(o) && !o.proxima && ['Anual', 'Mensual', 'Trimestral'].includes(o.nivel));
  if (sinProx.length) out.push({ n: 'info', t: `${sinProx.length} objetivo(s) sin próxima acción definida.`, go: '#/metas' });
  const ban = S.bandeja.filter(b => b.estado === 'Sin procesar' && D.diff(hoy, (b.fecha || hoy)) >= (num(S.cfg.diasBandeja) || 7));
  if (ban.length) out.push({ n: 'info', t: `${ban.length} nota(s) llevan más de ${S.cfg.diasBandeja} días en la bandeja.`, go: '#/bandeja' });
  const prox = S.eventos.filter(e => e.estado === 'Programado' && e.fecha >= hoy && D.diff(e.fecha, hoy) <= (num(S.cfg.diasAlertaEvento) || 2));
  if (prox.length) out.push({ n: 'oro', t: `Próximos compromisos: ${prox.slice(0, 3).map(e => `${e.titulo} (${D.short(e.fecha)}${e.hIni ? ' ' + e.hIni : ''})`).join(', ')}.`, go: '#/agenda' });
  const pas = S.eventos.filter(e => e.estado === 'Programado' && e.fecha < hoy); if (pas.length) out.push({ n: 'info', t: `${pas.length} evento(s) pasados sin marcar como realizados.`, go: '#/agenda' });
  const dec = S.decisiones.filter(d => d.estado !== 'Evaluada' && d.revision && d.revision <= hoy); if (dec.length) out.push({ n: 'info', t: `${dec.length} decisión(es) para evaluar su resultado.`, go: '#/diario?tab=decisiones' });
  const an = O.principalAnual(); if (!an) out.push({ n: 'oro', t: `Aún no has definido tu objetivo anual ${S.cfg.anio}.`, go: '#/metas?wiz=anual' });
  else if (D.monthKey(hoy).slice(0, 4) === String(S.cfg.anio) && !S.objetivos.some(o => o.nivel === 'Mensual' && o.periodo === D.monthKey(hoy) && o.estado !== 'Cancelado'))
    out.push({ n: 'oro', t: `No tienes objetivo para ${D.monthName(D.monthKey(hoy))}.`, go: '#/metas?wiz=mensual' });
  if (!S.objetivos.some(o => o.nivel === 'Semanal' && o.periodo === D.weekKey(hoy) && o.estado !== 'Cancelado')) out.push({ n: 'info', t: 'Esta semana no tiene objetivo semanal.', go: '#/semana' });
  if (!S.cfg.ultimoRespaldo || D.diff(hoy, S.cfg.ultimoRespaldo.slice(0, 10)) >= 7) out.push({ n: 'info', t: 'Haz una copia de seguridad (más de 7 días sin copia).', go: '#/ajustes' });
  return out;
}
