/* Bitácora de Obra y Cuentas — app principal */
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoyISO = () => iso(new Date());
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const num = v => { if (typeof v === 'number') return v; if (v == null || v === '') return 0; const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };
const fmtN = (n, d = 2) => Number(n || 0).toLocaleString('es-CO', { maximumFractionDigits: d });
const cop = n => '$ ' + Math.round(n || 0).toLocaleString('es-CO');
const money = v => parseInt(String(v ?? '').replace(/\D/g, ''), 10) || 0;
const fechaLarga = s => { const d = pd(s); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`; };
const fechaCorta = s => { const d = pd(s); return `${d.getDate()} ${MES3[d.getMonth()]} ${d.getFullYear()}`; };
const semanaDeMes = s => { const d = pd(s); const off = (new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 6) % 7; return Math.floor((d.getDate() + off - 1) / 7) + 1; };
const rangoSemana = (y, m, w) => { const off = (new Date(y, m, 1).getDay() + 6) % 7; const dim = new Date(y, m + 1, 0).getDate(); return [Math.max(1, (w - 1) * 7 - off + 1), Math.min(dim, w * 7 - off)]; };
const diasEntre = (a, b) => Math.round((pd(b) - pd(a)) / 86400000);
const clone = o => JSON.parse(JSON.stringify(o));

const S = { cfg: null, dias: {}, movs: {}, view: 'hoy', p: {}, stack: [], dia: null, fotos: [], mov: null, ed: null, modalOpen: false,
  cuentasTab: 'mov', filtro: 'Todos', buscar: '', urls: [], repTipo: 'dia', installEvt: null };

function defCfg() {
  return { obras: [{ id: 'o1', nombre: 'Mi obra', contrato: '', contratante: '', contratista: '', interventoria: '', ubicacion: '', inicio: '', plazo: '' }],
    obraActiva: 'o1', residente: '', cargo: 'Residente de obra', director: '', tema: 'light', listas: clone(LISTAS_BASE), actsCustom: [], lastBackup: 0 };
}
const obra = (id = S.cfg.obraActiva) => S.cfg.obras.find(o => o.id === id) || S.cfg.obras[0];
const saveCfg = () => DB.put('kv', { k: 'cfg', v: S.cfg });
const L = k => S.cfg.listas[k] || [];

function toast(msg, ms = 2200) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, ms); }

/* ---------- Cálculos ---------- */
function horasJornada(d) {
  if (!d.hIni || !d.hFin) return 0;
  const [a, b] = [d.hIni, d.hFin].map(h => { const [x, y] = h.split(':').map(Number); return x + y / 60; });
  return Math.max(0, b - a);
}
function totDia(d) {
  const personas = d.personal.reduce((s, r) => s + num(r.cant), 0);
  const hh = d.personal.reduce((s, r) => s + num(r.cant) * num(r.horas), 0);
  const hEq = d.equipos.reduce((s, r) => s + num(r.horas), 0);
  const hSb = d.equipos.reduce((s, r) => s + num(r.standby), 0);
  return { personas, hh, hEq, hSb, nEq: d.equipos.length, nMat: d.mats.length, nAct: d.acts.length, nSst: d.sst.length, nVis: d.visitas.length, hJor: horasJornada(d) };
}
function diasObra(oid = S.cfg.obraActiva) { return Object.values(S.dias).filter(d => d.obra === oid).sort((a, b) => a.fecha.localeCompare(b.fecha)); }
function acumulado(nombre, unidad, hasta, oid) {
  let t = 0;
  for (const d of diasObra(oid)) {
    const dd = (S.dia && S.dia.id === d.id) ? S.dia : d;
    if (dd.fecha <= hasta) dd.acts.forEach(a => { if (a.nombre === nombre && a.unidad === unidad) t += num(a.cant); });
  }
  if (S.dia && !S.dias[S.dia.id] && S.dia.obra === oid && S.dia.fecha <= hasta) S.dia.acts.forEach(a => { if (a.nombre === nombre && a.unidad === unidad) t += num(a.cant); });
  return t;
}
function reporteN(d) { return diasObra(d.obra).filter(x => x.fecha <= d.fecha).length + (S.dias[d.id] ? 0 : 1); }
function diaPlazo(d) { const o = obra(d.obra); return o && o.inicio ? diasEntre(o.inicio, d.fecha) + 1 : ''; }
function movCalc(m) {
  const dev = (m.abonos || []).reduce((s, a) => s + money(a.valor), 0);
  const saldo = Math.max(0, money(m.valor) - dev);
  const estado = money(m.valor) > 0 && saldo === 0 ? 'Pagado' : dev > 0 ? 'Abonado' : 'Pendiente';
  return { dev, saldo, estado, dias: estado === 'Pagado' ? 0 : diasEntre(m.fecha, hoyISO()) };
}
function nuevoDia(fecha, oid = S.cfg.obraActiva) {
  return { id: oid + '|' + fecha, obra: oid, fecha, frente: '', climaM: '', climaT: '', jornada: 'Normal', hIni: '07:00', hFin: '17:00',
    personal: [], acts: [], equipos: [], mats: [], calidad: [], sst: [], visitas: [], resumen: '', obs: '', elaboro: S.cfg.residente, reviso: S.cfg.director, firma: '', nFotos: 0, updated: 0 };
}
function resumenAuto(d) {
  const t = totDia(d), p = [];
  if (d.acts.length) p.push('Actividades ejecutadas: ' + d.acts.map(a => `${a.nombre} (${fmtN(a.cant)} ${a.unidad}${a.frente ? ', ' + a.frente : ''})`).join('; ') + '.');
  if (t.personas) p.push(`Personal en obra: ${fmtN(t.personas, 0)} personas, ${fmtN(t.hh, 1)} horas-hombre.`);
  if (d.equipos.length) p.push('Equipos: ' + d.equipos.map(e => `${e.equipo}${e.placa ? ' ' + e.placa : ''} (${fmtN(e.horas, 1)} h${num(e.standby) ? ', standby ' + fmtN(e.standby, 1) + ' h' : ''})`).join('; ') + '.');
  if (d.mats.length) p.push('Materiales recibidos: ' + d.mats.map(m => `${m.material} ${fmtN(m.cant)} ${m.unidad}${m.calidad && m.calidad !== 'Conforme' ? ' [' + m.calidad + ']' : ''}`).join('; ') + '.');
  if (d.calidad.length) p.push('Control de calidad: ' + d.calidad.map(c => `${c.tipo}${c.elemento ? ' en ' + c.elemento : ''}${c.cant ? ' (' + c.cant + ')' : ''}`).join('; ') + '.');
  if (d.sst.length) p.push('SST: ' + d.sst.map(s => s.tipo + (s.desc ? ': ' + s.desc : '')).join('; ') + '.');
  if (d.visitas.length) p.push('Visitas: ' + d.visitas.map(v => `${v.entidad}${v.nombre ? ' (' + v.nombre + ')' : ''}`).join('; ') + '.');
  const cl = [d.climaM, d.climaT].filter(Boolean).map(c => c.replace(/^\S+\s/, ''));
  if (cl.length) p.push(`Clima: ${cl.join(' en la mañana, ')}${cl.length > 1 ? ' en la tarde' : ''}. Jornada ${d.jornada.toLowerCase()}.`);
  return p.join('\n');
}

/* ---------- Navegación ---------- */
const TITLES = { hoy: 'Bitácora de Obra', bitacora: 'Bitácora', dia: 'Día de obra', cuentas: 'Préstamos y gastos', mov: 'Movimiento', persona: 'Estado de cuenta', reportes: 'Reportes', ajustes: 'Ajustes' };
function go(view, p = {}, root = false) {
  leaveView();
  if (root) S.stack = []; else { S.stack.push({ view: S.view, p: S.p }); history.pushState({ v: view }, ''); }
  S.view = view; S.p = p; render(); window.scrollTo(0, 0);
}
function back() { history.back(); }
window.addEventListener('popstate', () => {
  if (S.modalOpen) { S.modalOpen = false; $('#modal').hidden = true; $('#modal').innerHTML = ''; return; }
  if (S.stack.length) { leaveView(); const s = S.stack.pop(); S.view = s.view; S.p = s.p; render(); }
});
function leaveView() {
  if (S.view === 'dia' && S.dia) { flushSave(); aprenderListas(S.dia); S.urls.forEach(u => URL.revokeObjectURL(u)); S.urls = []; }
  if (S.view === 'mov' && S.mov) {
    const m = S.mov;
    if (!money(m.valor) && !m.persona && !m.desc) { delete S.movs[m.id]; DB.del('movs', m.id); }
    else { flushSave(); if (m.persona && !L('personas').includes(m.persona)) { L('personas').push(m.persona); saveCfg(); } }
  }
}
function aprenderListas(d) {
  let ch = false;
  const add = (k, v) => { v = (v || '').trim(); if (v && !L(k).includes(v)) { L(k).push(v); ch = true; } };
  d.personal.forEach(r => { add('cuadrillas', r.cuadrilla); add('cargos', r.cargo); });
  d.equipos.forEach(r => add('equipos', r.equipo));
  if (ch) saveCfg();
}

function setHeader(t, sub) {
  $('#hTitle').textContent = t; $('#hSub').innerHTML = sub || '';
  $('#btnBack').hidden = !S.stack.length;
  $('#btnObra').textContent = '🏗️ ' + obra().nombre; $('#btnObra').hidden = ['dia', 'mov', 'persona'].includes(S.view);
  const navv = { dia: 'bitacora', mov: 'cuentas', persona: 'cuentas' }[S.view] || S.view;
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.nav === navv));
}
function render() {
  const v = S.view;
  setHeader(TITLES[v] || '', '');
  const fn = { hoy: vHoy, bitacora: vBitacora, dia: vDia, cuentas: vCuentas, mov: vMov, persona: vPersona, reportes: vReportes, ajustes: vAjustes }[v];
  $('#main').innerHTML = fn();
  if (v === 'dia') afterDia();
  if (v === 'mov') afterMov();
}

/* ---------- Modal ---------- */
function openModal(title, body, foot = '') {
  const m = $('#modal');
  m.innerHTML = `<div class="sheet"><div class="sheet-h"><b>${esc(title)}</b><button class="btn sm line" data-a="closeModal">Cerrar</button></div>${body}${foot}</div>`;
  m.hidden = false;
  if (!S.modalOpen) { S.modalOpen = true; history.pushState({ m: 1 }, ''); }
}
function closeModal() { if (S.modalOpen) history.back(); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* ---------- Vista: Inicio ---------- */
function vHoy() {
  const hoy = hoyISO(), o = obra();
  const dHoy = S.dias[o.id + '|' + hoy];
  const mes = hoy.slice(0, 7);
  const delMes = diasObra().filter(d => d.fecha.startsWith(mes));
  const movs = Object.values(S.movs);
  const saldo = movs.reduce((s, m) => s + movCalc(m).saldo, 0);
  const pend = movs.filter(m => movCalc(m).estado !== 'Pagado').length;
  const ult = diasObra().slice(-3).reverse();
  const dp = o.inicio ? diasEntre(o.inicio, hoy) + 1 : null;
  const plazoTxt = dp ? `Día ${dp}${o.plazo ? ' de ' + o.plazo : ''} de plazo` : 'Configura la fecha de inicio en Ajustes para ver el día de plazo';
  const sinBackup = Date.now() - (S.cfg.lastBackup || 0) > 7 * 86400000 && (Object.keys(S.dias).length || movs.length);
  return `
  <div class="card" style="background:var(--ng);color:#fff;border:0">
    <div class="muted" style="color:#CFC9B8">${fechaLarga(hoy)}</div>
    <div style="font-size:22px;font-weight:800;color:var(--am);margin:2px 0">${esc(o.nombre)}</div>
    <div style="font-size:13px;color:#E8E2D0">${esc(plazoTxt)}</div>
    ${o.plazo && dp ? `<div class="bar"><i style="width:${Math.min(100, dp / num(o.plazo) * 100)}%"></i></div>` : ''}
  </div>
  <button class="btn big block" data-a="abrirDia" data-f="${hoy}">📒 ${dHoy ? 'Continuar bitácora de hoy' : 'Registrar bitácora de hoy'}</button>
  <div class="btns" style="margin:10px 0 14px">
    <button class="btn dark" data-a="nuevoMov" data-t="prestamo">💸 Préstamo</button>
    <button class="btn dark" data-a="nuevoMov" data-t="gasto">🧾 Gasto</button>
  </div>
  ${sinBackup ? `<div class="hint">💾 Han pasado más de 7 días sin copia de seguridad. <a href="#" data-a="nav" data-v="ajustes">Hacer copia ahora</a></div>` : ''}
  <div class="kpis">
    <div class="kpi"><small>Días registrados en ${MESES[new Date().getMonth()].toLowerCase()}</small><b>${delMes.length}</b></div>
    <div class="kpi"><small>Personal hoy</small><b>${dHoy ? fmtN(totDia(dHoy).personas, 0) : '—'}</b></div>
    <div class="kpi hl full"><small>Saldo que te deben (préstamos y gastos)</small><b>${cop(saldo)}</b><small>${pend} movimiento(s) sin pagar completo</small></div>
  </div>
  <div class="card"><h3>🕒 Últimos días registrados</h3>
    ${ult.length ? ult.map(dayRow).join('') : '<div class="empty">Aún no hay días. Toca “Registrar bitácora de hoy”.</div>'}
  </div>`;
}
function dayRow(d) {
  const t = totDia(d), f = pd(d.fecha);
  return `<div class="dayrow" data-a="abrirDia" data-f="${d.fecha}" style="margin-left:0">
    <div class="dnum">${f.getDate()}<small>${DIAS[f.getDay()].slice(0, 3)}</small></div>
    <div class="dinfo"><b>${esc(d.frente || d.acts[0]?.nombre || 'Sin frente indicado')}</b>
    <span>${t.nAct} actividades · ${fmtN(t.personas, 0)} personas · 📷 ${d.nFotos || 0}${d.jornada && d.jornada !== 'Normal' ? ' · ' + esc(d.jornada) : ''}</span></div><span class="chev">›</span></div>`;
}

/* ---------- Vista: Bitácora (Mes › Semana › Día) ---------- */
function vBitacora() {
  const q = S.buscar.toLowerCase();
  let ds = diasObra().slice().reverse();
  if (q) ds = ds.filter(d => JSON.stringify([d.frente, d.acts, d.obs, d.resumen, d.mats, d.equipos]).toLowerCase().includes(q));
  const hoy = hoyISO(), mesHoy = hoy.slice(0, 7), semHoy = semanaDeMes(hoy);
  const tree = {};
  ds.forEach(d => { const k = d.fecha.slice(0, 7), w = semanaDeMes(d.fecha); ((tree[k] ||= {})[w] ||= []).push(d); });
  const meses = Object.keys(tree).sort().reverse();
  let html = `<div class="row" style="margin-bottom:10px"><input id="buscarDia" placeholder="🔎 Buscar actividad, frente, material…" value="${esc(S.buscar)}"></div>
  <div class="btns" style="margin-bottom:12px"><button class="btn" data-a="abrirDia" data-f="${hoy}">＋ Hoy</button><button class="btn line" data-a="elegirFecha">📅 Otro día</button></div>`;
  if (!meses.length) html += `<div class="empty">${q ? 'Sin resultados.' : 'Todavía no hay registros en esta obra.'}</div>`;
  html += '<div class="tree">' + meses.map((k, i) => {
    const [y, m] = k.split('-').map(Number);
    const semanas = Object.keys(tree[k]).map(Number).sort((a, b) => b - a);
    const nd = semanas.reduce((s, w) => s + tree[k][w].length, 0);
    return `<details class="mes" ${k === mesHoy || i === 0 || q ? 'open' : ''}><summary>📁 ${MESES[m - 1]} ${y}<span class="badge">${nd} día(s)</span></summary>` +
      semanas.map(w => {
        const [a, b] = rangoSemana(y, m - 1, w);
        return `<details class="sem" ${(k === mesHoy && w === semHoy) || (i === 0 && w === semanas[0]) || q ? 'open' : ''}><summary>🗂️ Semana ${w} <span class="muted">· ${a} al ${b} ${MES3[m - 1]}</span><span class="badge">${tree[k][w].length}</span></summary>
        ${tree[k][w].map(dayRow).join('').replaceAll('style="margin-left:0"', '')}
        <div style="margin:4px 0 0 18px"><button class="btn sm line" data-a="pdfSemana" data-k="${k}" data-w="${w}">📄 PDF de la semana ${w}</button></div></details>`;
      }).join('') + `<div style="margin:4px 0 8px"><button class="btn sm dark" data-a="pdfMes" data-k="${k}">📄 PDF del mes de ${MESES[m - 1].toLowerCase()}</button></div></details>`;
  }).join('') + '</div>';
  return html;
}

/* ---------- Vista: Día ---------- */
const LS = {
  personal: { t: 'Personal en obra', ico: '👷', copiar: true, rows: [[['cuadrilla', 'Cuadrilla / contratista', 'dl:cuadrillas']], [['cargo', 'Cargo', 'dl:cargos']], [['cant', 'N° personas', 'num'], ['horas', 'Horas c/u', 'num']]],
    nuevo: d => ({ cuadrilla: '', cargo: '', cant: '', horas: horasJornada(d) || 8 }), calc: r => `Horas-hombre: <b>${fmtN(num(r.cant) * num(r.horas), 1)}</b>` },
  equipos: { t: 'Maquinaria y equipos', ico: '🚜', copiar: true, rows: [[['equipo', 'Equipo', 'dl:equipos'], ['placa', 'Placa / ID', 'txt']], [['prop', 'Propiedad', 'sel:Propio,Alquilado'], ['estado', 'Estado', 'sel:@estadoEquipo']], [['horas', 'Horas trabajadas', 'num'], ['standby', 'Horas standby / varado', 'num']]],
    nuevo: d => ({ equipo: '', placa: '', prop: 'Alquilado', estado: 'Operativo', horas: horasJornada(d) || 8, standby: '' }) },
  mats: { t: 'Materiales recibidos', ico: '🧱', rows: [[['material', 'Material', 'dl:@mat']], [['cant', 'Cantidad', 'num'], ['unidad', 'Unidad', 'sel:@umat']], [['proveedor', 'Proveedor', 'txt'], ['remision', 'N° remisión', 'txt']], [['calidad', 'Calidad', 'sel:@calidadMat']]],
    nuevo: () => ({ material: '', cant: '', unidad: 'm³', proveedor: '', remision: '', calidad: 'Conforme' }) },
  calidad: { t: 'Ensayos y control de calidad', ico: '🧪', rows: [[['tipo', 'Ensayo', 'sel:@ensayos']], [['elemento', 'Elemento / ubicación', 'txt'], ['cant', 'Cantidad o resultado', 'txt']], [['obs', 'Observación', 'txt']]],
    nuevo: () => ({ tipo: 'Cilindros de concreto', elemento: '', cant: '', obs: '' }) },
  sst: { t: 'Seguridad y salud (SST)', ico: '⛑️', rows: [[['tipo', 'Tipo de evento', 'sel:@sst'], ['hora', 'Hora', 'time']], [['desc', 'Descripción', 'area']], [['accion', 'Acción tomada', 'txt']]],
    nuevo: () => ({ tipo: 'Charla de seguridad', hora: '', desc: '', accion: '' }) },
  visitas: { t: 'Visitas e instrucciones', ico: '🤝', rows: [[['entidad', 'Entidad', 'sel:@entidades'], ['nombre', 'Nombre y cargo', 'txt']], [['temas', 'Temas / instrucciones', 'area']], [['compromiso', 'Compromiso', 'txt'], ['fechaLim', 'Fecha límite', 'date']]],
    nuevo: () => ({ entidad: 'Interventoría', nombre: '', temas: '', compromiso: '', fechaLim: '' }) },
};
function fieldHTML(spec, val, attrs) {
  const [f, label, type] = spec;
  let inp;
  if (type === 'num') inp = `<input ${attrs} inputmode="decimal" value="${esc(val)}" placeholder="0">`;
  else if (type === 'txt') inp = `<input ${attrs} value="${esc(val)}">`;
  else if (type === 'time' || type === 'date') inp = `<input type="${type}" ${attrs} value="${esc(val)}">`;
  else if (type === 'area') inp = `<textarea ${attrs} rows="2">${esc(val)}</textarea>`;
  else if (type.startsWith('dl:')) { const k = type.slice(3); inp = `<input ${attrs} list="dl-${k}" value="${esc(val)}" placeholder="Escribe o elige">`; }
  else if (type.startsWith('sel:')) {
    const k = type.slice(4);
    const opts = k === '@umat' ? UNIDADES_MAT : k.startsWith('@') ? L(k.slice(1)) : k.split(',');
    const all = val && !opts.includes(val) ? [val, ...opts] : opts;
    inp = `<select ${attrs}>${all.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  }
  return `<label class="f"><span>${esc(label)}</span>${inp}</label>`;
}
function datalists() {
  const dl = (k, arr) => `<datalist id="dl-${k}">${arr.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
  return dl('cuadrillas', L('cuadrillas')) + dl('cargos', L('cargos')) + dl('equipos', L('equipos')) + dl('@mat', Object.keys(MATERIALES)) + dl('personas', L('personas'));
}
function listHTML(key) {
  const d = S.dia, sch = LS[key], arr = d[key];
  const items = arr.map((r, i) => `<div class="item"><button class="x del" data-a="delRow" data-l="${key}" data-i="${i}" aria-label="Eliminar">✕</button>
    <span class="n">${i + 1}</span>
    ${sch.rows.map(row => `<div class="${row.length > 1 ? 'g2' : ''}">${row.map(sp => fieldHTML(sp, r[sp[0]] ?? '', `data-l="${key}" data-i="${i}" data-f="${sp[0]}"`)).join('')}</div>`).join('')}
    ${sch.calc ? `<div class="muted" data-calc="${key}-${i}">${sch.calc(r)}</div>` : ''}</div>`).join('');
  return `${items || `<div class="empty">Sin registros</div>`}
    <div class="btns"><button class="btn ghost" data-a="addRow" data-l="${key}">＋ Agregar</button>
    ${sch.copiar ? `<button class="btn line sm" data-a="copiarAnterior" data-l="${key}">↺ Copiar del día anterior</button>` : ''}</div>
    <div class="tot" data-calc="tot-${key}"></div>`;
}
function secHTML(key, ico, title, body, open = false, cnt = '') {
  return `<details class="sec card" data-sec="${key}" ${open ? 'open' : ''}><summary class="sec-h"><span class="ico">${ico}</span>${esc(title)}<span class="cnt" data-cnt="${key}" style="font-size:12px;background:var(--am);color:var(--ng);border-radius:10px;padding:2px 8px">${cnt}</span><span class="chev">›</span></summary><div data-body="${key}">${body}</div></details>`;
}
function chipsHTML(field, opts, val) {
  return `<div class="chips" data-chips="${field}">${opts.map(o => `<button class="chip ${o === val ? 'on' : ''}" data-a="chip" data-f="${field}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
}
function vDia() {
  const fecha = S.p.fecha, id = S.cfg.obraActiva + '|' + fecha;
  if (!S.dia || S.dia.id !== id) { S.dia = S.dias[id] ? clone(S.dias[id]) : nuevoDia(fecha); S.fotos = []; }
  const d = S.dia, o = obra(d.obra), dp = diaPlazo(d);
  setHeader(fechaLarga(fecha), `${esc(o.nombre)} · Reporte N° ${reporteN(d)}${dp ? ' · Día ' + dp + ' de plazo' : ''} · <span id="saveInd" class="saved">${S.dias[id] ? 'Guardado ✓' : 'Nuevo'}</span>`);
  const general = `
    <label class="f"><span>Frente(s) de trabajo / abscisa / eje</span><input data-f="frente" value="${esc(d.frente)}" placeholder="Ej: Bloque A ejes 1-4 · K0+100 a K0+250"></label>
    <span class="muted">Clima en la mañana</span>${chipsHTML('climaM', L('clima'), d.climaM)}
    <span class="muted">Clima en la tarde</span>${chipsHTML('climaT', L('clima'), d.climaT)}
    <span class="muted">Jornada</span>${chipsHTML('jornada', L('jornada'), d.jornada)}
    <div class="g3"><label class="f"><span>Hora inicio</span><input type="time" data-f="hIni" value="${esc(d.hIni)}"></label>
    <label class="f"><span>Hora fin</span><input type="time" data-f="hFin" value="${esc(d.hFin)}"></label>
    <label class="f"><span>Horas jornada</span><input readonly data-calc="hJor" value="${fmtN(horasJornada(d), 1)}"></label></div>`;
  const acts = `<div data-acts>${actsHTML()}</div><button class="btn block" data-a="nuevaAct">＋ Agregar actividad</button><div class="tot" data-calc="tot-acts"></div>`;
  const fotos = `<div class="hint">Las fotos se numeran solas y llevan la fecha y la obra impresas. Escribe la descripción debajo de cada una (toca una actividad para usarla como descripción).</div>
    <div class="fotos" data-fotos></div>
    <div class="btns" style="margin-top:10px"><label class="btn">📷 Tomar foto<input type="file" accept="image/*" capture="environment" data-a="fotoIn" hidden></label>
    <label class="btn dark">🖼️ Galería<input type="file" accept="image/*,.heic,.heif" multiple data-a="fotoIn" hidden></label></div>`;
  const cierre = `
    <label class="f"><span>Resumen del día</span><textarea data-f="resumen" rows="5" placeholder="Toca “Generar resumen automático”">${esc(d.resumen)}</textarea></label>
    <button class="btn line sm" data-a="resumenAuto" style="margin-bottom:12px">✨ Generar resumen automático</button>
    <label class="f"><span>Observaciones, instrucciones y pendientes</span><textarea data-f="obs" rows="3">${esc(d.obs)}</textarea></label>
    <div class="g2"><label class="f"><span>Elaboró</span><input data-f="elaboro" value="${esc(d.elaboro)}"></label>
    <label class="f"><span>Revisó / Vo.Bo.</span><input data-f="reviso" value="${esc(d.reviso)}"></label></div>
    <span class="muted">Firma de quien elabora (dibuja con el dedo)</span>
    <canvas class="sig" id="sig"></canvas>
    <button class="btn sm line" data-a="borrarFirma" style="margin-top:6px">Borrar firma</button>`;
  return datalists() +
    secHTML('general', '🌤️', 'Datos generales y clima', general, !d.updated) +
    secHTML('acts', '🏗️', 'Actividades ejecutadas', acts, true, d.acts.length || '') +
    secHTML('personal', '👷', LS.personal.t, listHTML('personal'), false, d.personal.length || '') +
    secHTML('equipos', '🚜', LS.equipos.t, listHTML('equipos'), false, d.equipos.length || '') +
    secHTML('mats', '🧱', LS.mats.t, listHTML('mats'), false, d.mats.length || '') +
    secHTML('fotos', '📷', 'Registro fotográfico', fotos, true, '') +
    secHTML('calidad', '🧪', LS.calidad.t, listHTML('calidad'), false, d.calidad.length || '') +
    secHTML('sst', '⛑️', LS.sst.t, listHTML('sst'), false, d.sst.length || '') +
    secHTML('visitas', '🤝', LS.visitas.t, listHTML('visitas'), false, d.visitas.length || '') +
    secHTML('cierre', '✍️', 'Resumen, observaciones y firma', cierre, false) +
    `<div class="btns" style="margin-top:6px"><button class="btn" data-a="pdfDia">📄 Ver PDF</button><button class="btn dark" data-a="enviarDia">📤 Enviar reporte</button></div>
     <button class="btn red sm" data-a="borrarDia" style="margin-top:18px">🗑️ Eliminar este día</button>`;
}
function actsHTML() {
  const d = S.dia;
  if (!d.acts.length) return '<div class="empty">Toca “Agregar actividad”: eliges la actividad y la app ya sabe su unidad de medida.</div>';
  return d.acts.map((a, i) => `<div class="item" data-a="editAct" data-i="${i}" style="cursor:pointer">
    <span class="n">${i + 1}</span><b>${esc(a.nombre)}</b>
    <div style="font-size:20px;font-weight:800;margin:4px 0">${fmtN(a.cant, 3)} ${esc(a.unidad)}</div>
    <div class="muted">${esc(a.cap || '')}${a.frente ? ' · ' + esc(a.frente) : ''} · Acumulado: <b>${fmtN(acumulado(a.nombre, a.unidad, d.fecha, d.obra), 2)} ${esc(a.unidad)}</b></div>
    ${a.obs ? `<div class="muted">📝 ${esc(a.obs)}</div>` : ''}</div>`).join('');
}
function recalcDia() {
  const d = S.dia, t = totDia(d), set = (k, h) => { const el = document.querySelector(`[data-calc="${k}"]`); if (el) { if (el.tagName === 'INPUT') el.value = h; else el.innerHTML = h; } };
  set('hJor', fmtN(t.hJor, 1));
  d.personal.forEach((r, i) => set('personal-' + i, LS.personal.calc(r)));
  set('tot-personal', d.personal.length ? `<div>Total personas: <b>${fmtN(t.personas, 0)}</b></div><div>Horas-hombre: <b>${fmtN(t.hh, 1)}</b></div>` : '');
  set('tot-equipos', d.equipos.length ? `<div>Equipos: <b>${t.nEq}</b></div><div>Horas trabajadas: <b>${fmtN(t.hEq, 1)}</b></div><div>Standby: <b>${fmtN(t.hSb, 1)} h</b></div>` : '');
  const porU = {}; d.acts.forEach(a => porU[a.unidad] = (porU[a.unidad] || 0) + num(a.cant));
  set('tot-acts', Object.entries(porU).map(([u, v]) => `<div>${esc(u)}: <b>${fmtN(v)}</b></div>`).join(''));
  const porUm = {}; d.mats.forEach(m => { const k = (m.material || '—') + ' (' + m.unidad + ')'; porUm[k] = (porUm[k] || 0) + num(m.cant); });
  set('tot-mats', Object.entries(porUm).map(([u, v]) => `<div>${esc(u)}: <b>${fmtN(v)}</b></div>`).join(''));
  ['acts', 'personal', 'equipos', 'mats', 'calidad', 'sst', 'visitas'].forEach(k => { const el = document.querySelector(`[data-cnt="${k}"]`); if (el) el.textContent = d[k].length || ''; });
  const fc = document.querySelector('[data-cnt="fotos"]'); if (fc) fc.textContent = S.fotos.length || '';
}
let saveT = null, saveFn = null;
function scheduleSave(fn) { saveFn = fn; clearTimeout(saveT); const si = $('#saveInd'); if (si) si.textContent = 'Guardando…'; saveT = setTimeout(flushSave, 500); }
function flushSave() { clearTimeout(saveT); if (saveFn) { const f = saveFn; saveFn = null; f(); } }
const saveDia = () => scheduleSave(() => { const d = S.dia; d.updated = Date.now(); S.dias[d.id] = clone(d); DB.put('dias', S.dias[d.id]); const si = $('#saveInd'); if (si) si.textContent = 'Guardado ✓'; });
async function afterDia() {
  recalcDia(); initFirma();
  const fs = await DB.byOwner(S.dia.id);
  for (const f of fs.filter(f => !f.blob || !f.blob.size)) await DB.del('fotos', f.id);
  S.fotos = fs.filter(f => f.blob && f.blob.size).sort((a, b) => a.n - b.n);
  S.fotos.forEach((f, i) => { if (f.n !== i + 1) { f.n = i + 1; DB.put('fotos', f); } });
  if (S.dia.nFotos !== S.fotos.length && S.dias[S.dia.id]) { S.dia.nFotos = S.fotos.length; saveDia(); }
  renderFotos();
}
function renderFotos() {
  const box = document.querySelector('[data-fotos]'); if (!box) return;
  S.urls.forEach(u => URL.revokeObjectURL(u)); S.urls = [];
  const sug = [...new Set(S.dia.acts.map(a => a.nombre + (a.frente ? ' – ' + a.frente : '')))];
  box.innerHTML = S.fotos.length ? S.fotos.map(f => { const u = URL.createObjectURL(f.blob); S.urls.push(u);
    return `<div class="foto"><div class="img"><img src="${u}" alt="Foto ${f.n}" loading="lazy"><span class="num">Foto ${f.n}</span><button class="fdel" data-a="delFoto" data-id="${f.id}">✕</button></div>
    <div class="fb"><textarea data-foto="${f.id}" placeholder="Descripción de la foto ${f.n}">${esc(f.desc)}</textarea>
    ${sug.length ? `<div class="chips" style="margin:6px 0 0">${sug.map(s => `<button class="chip sm" data-a="fotoSug" data-id="${f.id}" data-v="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}</div></div>`; }).join('')
    : '<div class="empty">Sin fotos todavía</div>';
  recalcDia();
}
// Mide la foto sin decodificarla completa (las de 48/64 MP del celular agotan la memoria si se abren enteras).
function medirFoto(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { URL.revokeObjectURL(u); res({ w: im.naturalWidth, h: im.naturalHeight, im }); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('formato')); };
    im.src = u;
  });
}
async function abrirReducida(file, max) {
  let dim = null;
  try { dim = await medirFoto(file); } catch (e) { /* se intenta igual con createImageBitmap */ }
  if (dim && dim.w && dim.h) {
    const k = Math.min(1, max / Math.max(dim.w, dim.h));
    // Solo se da el ancho: el navegador conserva la proporción y reduce la foto mientras la abre.
    try { return await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: Math.max(1, Math.round(dim.w * k)), resizeQuality: 'high' }); }
    catch (e) { /* sigue con la siguiente forma */ }
  }
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { if (dim) return dim.im; throw e; }
}
// Fotos HEIC/HEIF (formato de alta eficiencia de Samsung y iPhone): Chrome no las abre, así que se convierten a JPG.
let heicLib;
const cargarHeic = () => heicLib ||= new Promise((res, rej) => {
  const sc = document.createElement('script'); sc.src = 'heic2any.min.js';
  sc.onload = () => res(window.heic2any); sc.onerror = () => { heicLib = null; rej(new Error('heic')); };
  document.head.appendChild(sc);
});
async function esHeic(file) {
  if (/heic|heif/i.test(file.type) || /\.(heic|heif|hif)$/i.test(file.name || '')) return true;
  try { const t = new TextDecoder().decode(await file.slice(4, 12).arrayBuffer()); return /^ftyp(heic|heix|heim|heis|hevc|hevx|mif1|msf1)/.test(t); } catch (e) { return false; }
}
async function heicAJpg(file) {
  const h2a = await cargarHeic();
  let out = await h2a({ blob: file, toType: 'image/jpeg', quality: 0.9 });
  if (Array.isArray(out)) out = out[0];
  return out;
}
// Soportes en PDF: cada página se convierte en imagen para verla en la app e incluirla en el estado de cuenta.
const esPDF = f => /pdf/i.test(f.type) || /\.pdf$/i.test(f.name || '');
let pdfLib;
const cargarPDF = () => pdfLib ||= import('./pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('pdfjs/pdf.worker.min.mjs', location.href).href; return m; }).catch(e => { pdfLib = null; throw e; });
async function pdfAImagenes(file, maxPag = 10) {
  const lib = await cargarPDF(), base = new URL('pdfjs/', location.href).href;
  let pdf, tarea;
  try { tarea = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', isEvalSupported: false }); pdf = await tarea.promise; }
  catch (e) { console.error('PDF', e); throw new Error('pdf'); }
  const out = [], n = Math.min(pdf.numPages, maxPag);
  for (let i = 1; i <= n; i++) {
    const pg = await pdf.getPage(i), v1 = pg.getViewport({ scale: 1 });
    const vp = pg.getViewport({ scale: Math.min(3, 2000 / Math.max(v1.width, v1.height)) });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: x, canvas: c, viewport: vp }).promise;
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)); c.width = c.height = 0; pg.cleanup();
    if (!b || !b.size) throw new Error('memoria');
    out.push(b);
  }
  const total = pdf.numPages; tarea.destroy();
  if (total > maxPag) toast(`El PDF tiene ${total} páginas: se guardaron las primeras ${maxPag}`, 4000);
  return out;
}
async function procesarFoto(file, d) {
  const max = 1600; let bmp;
  try { bmp = await abrirReducida(file, max); }
  catch (e) {
    if (!(await esHeic(file))) throw e;
    let jpg; try { jpg = await heicAJpg(file); } catch (e2) { console.error('HEIC', e2); throw new Error('heic'); }
    bmp = await abrirReducida(jpg, max);
  }
  const bw = bmp.width || bmp.naturalWidth, bh = bmp.height || bmp.naturalHeight;
  if (!bw || !bh) throw new Error('formato');
  const k = Math.min(1, max / Math.max(bw, bh));
  const w = Math.round(bw * k), h = Math.round(bh * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(bmp, 0, 0, w, h);
  if (bmp.close) bmp.close();
  const now = new Date(), txt = `${fechaCorta(d.fecha)} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} · ${obra(d.obra).nombre}${d.frente ? ' · ' + d.frente : ''}`;
  const fs = Math.max(14, Math.round(w / 45));
  x.font = `bold ${fs}px sans-serif`;
  x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, h - fs * 1.8, w, fs * 1.8);
  x.fillStyle = '#F2B705'; x.fillRect(0, h - fs * 1.8, fs * 0.4, fs * 1.8);
  x.fillStyle = '#fff'; x.fillText(txt, fs * 0.8, h - fs * 0.6, w - fs * 1.2);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.78));
  c.width = c.height = 0;
  if (!blob || !blob.size) throw new Error('memoria');
  return blob;
}
const motivoFoto = e => e && e.message === 'heic' ? 'foto HEIC que no se pudo convertir' : e && e.message === 'formato' ? 'formato no reconocido' : e && e.name === 'QuotaExceededError' ? 'el celular no tiene espacio' : 'muy pesada o dañada';
function initFirma() {
  const c = $('#sig'); if (!c) return;
  const r = c.getBoundingClientRect(); c.width = r.width * 2; c.height = r.height * 2;
  const x = c.getContext('2d'); x.lineWidth = 4; x.lineCap = 'round'; x.strokeStyle = '#111';
  if (S.dia.firma) { const im = new Image(); im.onload = () => x.drawImage(im, 0, 0, c.width, c.height); im.src = S.dia.firma; }
  let dr = false;
  const pos = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * 2, (e.clientY - b.top) * 2]; };
  c.onpointerdown = e => { dr = true; c.setPointerCapture(e.pointerId); x.beginPath(); x.moveTo(...pos(e)); };
  c.onpointermove = e => { if (!dr) return; x.lineTo(...pos(e)); x.stroke(); };
  c.onpointerup = () => { if (!dr) return; dr = false; S.dia.firma = c.toDataURL('image/png'); saveDia(); };
}

/* ---- Editor de actividad (base de datos de actividades) ---- */
function catalogoCompleto() {
  const cat = CATALOGO.map(([c, a]) => [c, a.map(([n, m]) => ({ cap: c, nombre: n, mag: m }))]);
  if (S.cfg.actsCustom.length) cat.unshift(['Mis actividades', S.cfg.actsCustom.map(a => ({ ...a, cap: a.cap || 'Mis actividades' }))]);
  const rec = {}; diasObra().slice(-15).forEach(d => d.acts.forEach(a => rec[a.nombre] = a));
  const r = Object.values(rec).slice(-6).reverse().map(a => ({ cap: a.cap, nombre: a.nombre, mag: a.mag, unidad: a.unidad }));
  if (r.length) cat.unshift(['Usadas recientemente', r]);
  return cat;
}
function abrirCatalogo() {
  S.ed = { i: null };
  openModal('Elige la actividad', `<input id="catQ" placeholder="🔎 Buscar (ej: excavación, concreto, tubería)" autocomplete="off"><div class="catlist" id="catList">${catListHTML('')}</div>`);
  setTimeout(() => $('#catQ')?.focus(), 150);
}
function catListHTML(q) {
  q = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let out = '', idx = 0; S.catTmp = [];
  for (const [cap, arr] of catalogoCompleto()) {
    const f = arr.filter(a => !q || norm(a.nombre).includes(q) || norm(cap).includes(q));
    if (!f.length) continue;
    out += `<div class="cap">${esc(cap)}</div>` + f.map(a => { S.catTmp[idx] = a; return `<button data-a="pickAct" data-k="${idx++}">${esc(a.nombre)}<small>${MAG[a.mag]?.label || ''} · ${esc(a.unidad || MAG[a.mag]?.def || '')}</small></button>`; }).join('');
  }
  out += `<div class="cap">¿No está en la lista?</div><div class="item"><label class="f"><span>Nombre de la actividad nueva</span><input id="newActName" value="${esc(q ? $('#catQ')?.value || '' : '')}"></label>
    <span class="muted">¿Cómo se mide?</span><div class="chips">${Object.entries(MAG).map(([k, m]) => `<button class="chip" data-a="crearAct" data-m="${k}">${m.label}</button>`).join('')}</div></div>`;
  return out;
}
function editorAct(a, i) {
  S.ed = { i, a: clone(a) };
  const e = S.ed.a; e.calc ||= {}; e.unidad ||= MAG[e.mag].def; if (!e.frente && S.dia.frente) e.frente = S.dia.frente;
  const m = MAG[e.mag];
  const dims = m.dims ? `<div class="calc"><b>🧮 Calculadora de ${m.label.toLowerCase()}</b><div class="muted" style="margin-bottom:8px">Escribe las medidas y la cantidad se calcula sola.</div>
    <div class="${m.dims.length === 3 ? 'g3' : m.dims.length === 2 ? 'g2' : ''}">${m.dims.map((lab, k) => `<label class="f"><span>${lab}</span><input inputmode="decimal" data-e="dim${k}" value="${esc(e.calc['dim' + k] ?? '')}"></label>`).join('')}</div>
    <label class="f"><span>N° de elementos iguales (veces)</span><input inputmode="decimal" data-e="veces" value="${esc(e.calc.veces ?? 1)}"></label>
    <div>Resultado: <span class="res" id="calcRes">—</span></div></div>` : '';
  const acero = m.acero ? `<div class="calc"><b>🧮 Calculadora de acero (NSR-10)</b>
    <label class="f"><span>Diámetro de la barra</span><select data-e="barra">${Object.keys(BARRAS).map(b => `<option ${b === (e.calc.barra || '#4 (1/2")') ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
    <div class="g2"><label class="f"><span>Longitud por barra (m)</span><input inputmode="decimal" data-e="long" value="${esc(e.calc.long ?? '')}"></label>
    <label class="f"><span>N° de barras</span><input inputmode="decimal" data-e="nbar" value="${esc(e.calc.nbar ?? '')}"></label></div>
    <div>Resultado: <span class="res" id="calcRes">—</span> <span class="muted" id="kgm"></span></div></div>` : '';
  openModal(e.nombre, `
    <div class="muted" style="margin-bottom:6px">${esc(e.cap || '')} · se mide en <b>${m.label.toLowerCase()}</b></div>
    <span class="muted">Unidad de medida</span><div class="chips" data-chips-ed>${m.units.map(u => `<button class="chip ${u === e.unidad ? 'on' : ''}" data-a="edUnidad" data-v="${esc(u)}">${esc(u)}</button>`).join('')}</div>
    ${dims}${acero}
    <label class="f"><span>Cantidad ejecutada hoy (${esc(e.unidad)})</span><input inputmode="decimal" data-e="cant" id="edCant" value="${esc(String(e.cant ?? '').replace('.', ','))}" style="font-size:22px;font-weight:800"></label>
    <div class="muted" id="edAcum" style="margin:-4px 0 10px"></div>
    <label class="f"><span>Frente / abscisa / eje</span><input data-e="frente" value="${esc(e.frente || S.dia.frente || '')}"></label>
    <label class="f"><span>Observación</span><input data-e="obs" value="${esc(e.obs || '')}"></label>`,
    `<div class="btns"><button class="btn" data-a="guardarAct">✔ Guardar actividad</button>${i != null ? '<button class="btn red" data-a="delAct">Eliminar</button>' : ''}</div>`);
  calcEd(false);
}
function calcEd(apply = true) {
  const e = S.ed.a, m = MAG[e.mag]; let res = null;
  if (m.dims) {
    const vals = m.dims.map((_, k) => e.calc['dim' + k]);
    if (vals.some(v => v !== undefined && v !== '')) res = vals.reduce((p, v) => p * (v === '' || v == null ? 0 : num(v)), 1) * (num(e.calc.veces) || 1) * m.conv[e.unidad];
  }
  if (m.acero) {
    const kgm = BARRAS[e.calc.barra || '#4 (1/2")']; const k = $('#kgm'); if (k) k.textContent = `(${kgm} kg/m)`;
    if (e.calc.long || e.calc.nbar) res = kgm * num(e.calc.long) * num(e.calc.nbar) * m.conv[e.unidad];
  }
  const r = $('#calcRes'); if (r) r.textContent = res == null ? '—' : `${fmtN(res, 3)} ${e.unidad}`;
  if (apply && res != null) { e.cant = String(+res.toFixed(3)).replace('.', ','); const c = $('#edCant'); if (c) c.value = e.cant; }
  const ac = $('#edAcum'); if (ac) { const prev = acumulado(e.nombre, e.unidad, S.dia.fecha, S.dia.obra) - (S.ed.i != null && S.dia.acts[S.ed.i].unidad === e.unidad ? num(S.dia.acts[S.ed.i].cant) : 0); ac.innerHTML = `Acumulado en la obra con esta cantidad: <b>${fmtN(prev + num(e.cant))} ${esc(e.unidad)}</b>`; }
  const lab = $('#edCant')?.previousElementSibling; if (lab) lab.textContent = `Cantidad ejecutada hoy (${e.unidad})`;
}

/* ---------- Vista: Cuentas ---------- */
function vCuentas() {
  const movs = Object.values(S.movs).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const tot = movs.reduce((t, m) => { const c = movCalc(m); t.v += money(m.valor); t.d += c.dev; t.s += c.saldo; if (c.estado !== 'Pagado') t.p++; return t; }, { v: 0, d: 0, s: 0, p: 0 });
  const tab = S.cuentasTab;
  let body = '';
  if (tab === 'mov') {
    const q = S.buscar.toLowerCase();
    const f = movs.filter(m => (S.filtro === 'Todos' || movCalc(m).estado === S.filtro || (S.filtro === 'Préstamos' && m.tipo === 'prestamo') || (S.filtro === 'Gastos' && m.tipo === 'gasto'))
      && (!q || JSON.stringify([m.persona, m.desc, m.categoria]).toLowerCase().includes(q)));
    const g = {}; f.forEach(m => (g[m.fecha.slice(0, 7)] ||= []).push(m));
    body = `<input id="buscarMov" placeholder="🔎 Buscar persona, concepto…" value="${esc(S.buscar)}" style="margin-bottom:8px">
      <div class="chips">${['Todos', 'Pendiente', 'Abonado', 'Pagado', 'Préstamos', 'Gastos'].map(x => `<button class="chip ${S.filtro === x ? 'on' : ''}" data-a="filtro" data-v="${x}">${x}</button>`).join('')}</div>
      <div class="tree">${Object.keys(g).sort().reverse().map((k, i) => { const [y, mm] = k.split('-').map(Number); const sub = g[k].reduce((s, m) => s + money(m.valor), 0);
        return `<details class="mes" ${i < 2 ? 'open' : ''}><summary>📁 ${MESES[mm - 1]} ${y}<span class="badge">${cop(sub)}</span></summary><div style="padding-top:8px">${g[k].map(movRow).join('')}</div></details>`; }).join('') || '<div class="empty">No hay movimientos. Usa los botones de abajo para registrar el primero.</div>'}</div>`;
  } else {
    const key = { per: 'persona', obra: 'obra', cat: 'categoria' }[tab];
    const g = {};
    movs.forEach(m => { const k = key === 'obra' ? (obra(m.obra)?.nombre || '—') : (m[key] || '—'); const c = movCalc(m); const x = g[k] ||= { v: 0, d: 0, s: 0, n: 0 }; x.v += money(m.valor); x.d += c.dev; x.s += c.saldo; x.n++; });
    body = Object.entries(g).sort((a, b) => b[1].s - a[1].s).map(([k, x]) => `<div class="movrow" ${key === 'persona' ? `data-a="verPersona" data-v="${esc(k)}"` : ''}>
      <div class="mi"><b>${esc(k)}</b><span>${x.n} mov. · Total ${cop(x.v)} · Devuelto ${cop(x.d)}</span><div class="bar"><i style="width:${x.v ? x.d / x.v * 100 : 0}%"></i></div></div>
      <div class="mv">${cop(x.s)}<div class="muted">saldo</div></div></div>`).join('') || '<div class="empty">Sin datos</div>';
  }
  return `<div class="kpis">
    <div class="kpi"><small>Total prestado / pagado</small><b>${cop(tot.v)}</b></div>
    <div class="kpi"><small>Ya me devolvieron</small><b>${cop(tot.d)}</b></div>
    <div class="kpi hl full"><small>Saldo por cobrar</small><b>${cop(tot.s)}</b><small>${tot.p} pendiente(s)</small></div></div>
    <div class="btns" style="margin-bottom:12px"><button class="btn" data-a="nuevoMov" data-t="prestamo">💸 Nuevo préstamo</button><button class="btn dark" data-a="nuevoMov" data-t="gasto">🧾 Nuevo gasto</button></div>
    <div class="seg">${[['mov', 'Movimientos'], ['per', 'Por persona'], ['obra', 'Por obra'], ['cat', 'Categoría']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-a="cTab" data-v="${k}">${l}</button>`).join('')}</div>
    ${body}`;
}
function movRow(m) {
  const c = movCalc(m);
  return `<div class="movrow" data-a="abrirMov" data-id="${m.id}"><div class="mi"><b>${m.tipo === 'prestamo' ? '💸' : '🧾'} ${esc(m.persona || 'Sin persona')} · ${esc(m.categoria || '')}</b>
    <span>${fechaCorta(m.fecha)}${m.desc ? ' · ' + esc(m.desc) : ''}</span><br><span class="st ${c.estado}">${c.estado}${c.estado !== 'Pagado' ? ' · ' + c.dias + ' días' : ''}</span></div>
    <div class="mv">${cop(money(m.valor))}${c.estado !== 'Pagado' && c.dev ? `<div class="muted">debe ${cop(c.saldo)}</div>` : ''}</div></div>`;
}
function vMov() {
  const m = S.mov, c = movCalc(m), pres = m.tipo === 'prestamo';
  setHeader(pres ? 'Préstamo' : 'Gasto pagado por mí', `<span id="saveInd" class="saved">${S.movs[m.id] ? 'Guardado ✓' : 'Nuevo'}</span>`);
  return datalists() + `<div class="seg">${[['prestamo', '💸 Préstamo a ingeniero'], ['gasto', '🧾 Gasto que pagué']].map(([k, l]) => `<button class="${m.tipo === k ? 'on' : ''}" data-a="movTipo" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="card">
    <div class="g2"><label class="f"><span>Fecha</span><input type="date" data-m="fecha" value="${esc(m.fecha)}"></label>
    <label class="f"><span>Valor (COP)</span><input inputmode="numeric" data-m="valor" value="${money(m.valor) ? money(m.valor).toLocaleString('es-CO') : ''}" placeholder="$ 0" style="font-weight:800;font-size:19px"></label></div>
    <label class="f"><span>${pres ? '¿A quién le prestaste?' : '¿Quién te lo debe devolver? (consorcio, empresa, ingeniero)'}</span><input data-m="persona" list="dl-personas" value="${esc(m.persona)}" placeholder="Escribe o elige"></label>
    ${L('personas').length ? `<div class="chips">${L('personas').slice(0, 8).map(p => `<button class="chip sm ${p === m.persona ? 'on' : ''}" data-a="movChip" data-f="persona" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div>` : ''}
    <label class="f"><span>Obra</span><select data-m="obra">${S.cfg.obras.map(o => `<option value="${o.id}" ${o.id === m.obra ? 'selected' : ''}>${esc(o.nombre)}</option>`).join('')}</select></label>
    <span class="muted">Concepto</span><div class="chips" data-chips="categoria">${L('categorias').map(x => `<button class="chip ${x === m.categoria ? 'on' : ''}" data-a="movChip" data-f="categoria" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <label class="f"><span>Descripción (qué se transportó / compró)</span><input data-m="desc" value="${esc(m.desc)}" placeholder="Ej: Flete de 2 viajes de arena a la obra"></label>
    <span class="muted">Medio de pago</span><div class="chips" data-chips="medio">${L('medios').map(x => `<button class="chip ${x === m.medio ? 'on' : ''}" data-a="movChip" data-f="medio" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <span class="muted">Soporte (foto o PDF del recibo, factura o comprobante)</span>
    <div id="soporte" style="margin:6px 0 10px"></div>
    <div class="btns"><label class="btn sm">📷 Foto<input type="file" accept="image/*" capture="environment" data-a="soporteIn" hidden></label><label class="btn sm dark">🖼️ Galería<input type="file" accept="image/*,.heic,.heif" multiple data-a="soporteIn" hidden></label><label class="btn sm line">📄 PDF<input type="file" accept="application/pdf,.pdf" multiple data-a="soporteIn" hidden></label></div>
    <label class="f" style="margin-top:10px"><span>Observaciones</span><input data-m="obs" value="${esc(m.obs || '')}"></label>
  </div>
  <div class="card"><h3>💵 Devoluciones / abonos</h3>
    <div class="tot" id="movTot"></div>
    <div id="abonos" style="margin-top:10px"></div>
    <div class="btns"><button class="btn" data-a="abonar">＋ Registrar abono</button><button class="btn dark" data-a="pagarTodo">✔ Pagó todo</button></div>
  </div>
  <div class="btns"><button class="btn line" data-a="pdfPersona" data-v="${esc(m.persona)}">📄 Estado de cuenta de ${esc(m.persona || 'la persona')}</button></div>
  <button class="btn red sm" data-a="borrarMov" style="margin-top:18px">🗑️ Eliminar movimiento</button>`;
}
function afterMov() { renderAbonos(); renderSoporte(); }
function renderAbonos() {
  const m = S.mov, c = movCalc(m);
  $('#movTot').innerHTML = `<div>Valor: <b>${cop(money(m.valor))}</b></div><div>Devuelto: <b>${cop(c.dev)}</b></div><div>Saldo: <b>${cop(c.saldo)}</b></div><div><span class="st ${c.estado}">${c.estado}</span>${c.estado !== 'Pagado' ? ' · ' + c.dias + ' días' : ''}</div>`;
  $('#abonos').innerHTML = (m.abonos || []).map((a, i) => `<div class="list-line"><span>${fechaCorta(a.fecha)} · ${esc(a.medio || '')}${a.nota ? ' · ' + esc(a.nota) : ''}</span><b>${cop(money(a.valor))}</b><button class="x" data-a="delAbono" data-i="${i}">✕</button></div>`).join('') || '<div class="muted" style="margin-bottom:8px">Sin abonos todavía.</div>';
}
async function renderSoporte() {
  const box = $('#soporte'); if (!box) return;
  const fs = await DB.byOwner('mov:' + S.mov.id);
  box.innerHTML = fs.length ? fs.map((f, i) => { const u = URL.createObjectURL(f.blob); S.urls.push(u); return `<div class="foto" style="margin-bottom:8px"><div class="img"><img src="${u}"><span class="num">Soporte ${i + 1}</span><button class="fdel" data-a="delSoporte" data-id="${f.id}">✕</button></div></div>`; }).join('') : '<div class="muted">Sin soporte adjunto.</div>';
}
const saveMov = () => scheduleSave(() => { const m = S.mov; S.movs[m.id] = clone(m); DB.put('movs', S.movs[m.id]); const si = $('#saveInd'); if (si) si.textContent = 'Guardado ✓'; });
function vPersona() {
  const p = S.p.persona, ms = Object.values(S.movs).filter(m => m.persona === p).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const t = ms.reduce((t, m) => { const c = movCalc(m); t.v += money(m.valor); t.d += c.dev; t.s += c.saldo; return t; }, { v: 0, d: 0, s: 0 });
  setHeader(p, 'Estado de cuenta');
  return `<div class="kpis"><div class="kpi"><small>Total</small><b>${cop(t.v)}</b></div><div class="kpi"><small>Devuelto</small><b>${cop(t.d)}</b></div>
    <div class="kpi hl full"><small>Saldo pendiente de ${esc(p)}</small><b>${cop(t.s)}</b></div></div>
    <div class="btns" style="margin-bottom:12px"><button class="btn" data-a="abonoGlobal">💵 Registrar pago</button><button class="btn dark" data-a="enviarPersona" data-v="${esc(p)}">📤 Enviar estado de cuenta</button></div>
    <div class="hint">“Registrar pago” reparte el dinero automáticamente, abonando primero a lo más antiguo.</div>
    ${ms.map(movRow).join('')}`;
}

/* ---------- Vista: Reportes ---------- */
function vReportes() {
  const ds = diasObra(), meses = [...new Set(ds.map(d => d.fecha.slice(0, 7)))].reverse();
  const sems = [...new Set(ds.map(d => d.fecha.slice(0, 7) + '|' + semanaDeMes(d.fecha)))].reverse();
  const t = S.repTipo;
  const sel = t === 'dia' ? `<label class="f"><span>Fecha</span><input type="date" id="repFecha" value="${S.p.fecha || hoyISO()}"></label>`
    : t === 'sem' ? `<label class="f"><span>Semana</span><select id="repSem">${sems.map(s => { const [k, w] = s.split('|'); const [y, m] = k.split('-').map(Number); const [a, b] = rangoSemana(y, m - 1, +w); return `<option value="${s}">${MESES[m - 1]} ${y} · Semana ${w} (${a} al ${b})</option>`; }).join('') || '<option value="">Sin registros</option>'}</select></label>`
    : `<label class="f"><span>Mes</span><select id="repMes">${meses.map(k => { const [y, m] = k.split('-').map(Number); return `<option value="${k}">${MESES[m - 1]} ${y}</option>`; }).join('') || '<option value="">Sin registros</option>'}</select></label>`;
  return `<div class="card"><h3>📒 Informe de bitácora</h3>
    <div class="seg">${[['dia', 'Día'], ['sem', 'Semana'], ['mes', 'Mes']].map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-a="repTipo" data-v="${k}">${l}</button>`).join('')}</div>
    ${sel}
    <label style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input type="checkbox" id="repFotos" ${t === 'dia' ? 'checked' : ''} style="width:22px;min-height:22px"> Incluir registro fotográfico</label>
    <div class="btns"><button class="btn" data-a="repPdf">📄 Ver / descargar PDF</button><button class="btn dark" data-a="repEnviar">📤 Enviar</button></div></div>
  <div class="card"><h3>💰 Préstamos y gastos</h3>
    <div class="btns"><button class="btn" data-a="pdfCuentas">📄 Resumen PDF</button><button class="btn dark" data-a="enviarCuentas">📤 Enviar PDF</button></div>
    <button class="btn line block" data-a="xlsCuentas" style="margin-top:8px">📊 Exportar a Excel</button></div>
  <div class="card"><h3>📊 Bitácora a Excel</h3><div class="muted" style="margin-bottom:8px">Todas las hojas: diario, personal, actividades, equipos, materiales, calidad, SST, visitas y fotos.</div>
    <button class="btn line block" data-a="xlsBitacora">📊 Exportar bitácora de ${esc(obra().nombre)}</button></div>
  <div class="hint">“Enviar” abre el menú de compartir del celular: elige WhatsApp, Gmail, Drive o el que quieras.</div>`;
}

/* ---------- Vista: Ajustes ---------- */
const LISTAS_LBL = { personas: 'Personas (ingenieros / a quién presto)', cuadrillas: 'Cuadrillas y contratistas', cargos: 'Cargos', equipos: 'Equipos y maquinaria',
  categorias: 'Conceptos de préstamos y gastos', medios: 'Medios de pago', clima: 'Clima', jornada: 'Tipos de jornada', estadoEquipo: 'Estados de equipo', ensayos: 'Ensayos', sst: 'Eventos SST', entidades: 'Entidades visitantes', calidadMat: 'Calidad de material' };
function vAjustes() {
  return `<div class="card"><h3>🏗️ Obras</h3>
    ${S.cfg.obras.map(o => `<div class="movrow" data-a="editObra" data-id="${o.id}"><div class="mi"><b>${o.id === S.cfg.obraActiva ? '✅ ' : ''}${esc(o.nombre)}</b><span>${esc(o.contrato || 'Sin contrato')} · ${esc(o.ubicacion || '')}</span></div><span>✏️</span></div>`).join('')}
    <button class="btn ghost block" data-a="nuevaObra">＋ Agregar obra</button></div>
  <div class="card"><h3>👤 Mis datos</h3>
    <label class="f"><span>Nombre del residente (sale en “Elaboró”)</span><input data-c="residente" value="${esc(S.cfg.residente)}"></label>
    <label class="f"><span>Cargo</span><input data-c="cargo" value="${esc(S.cfg.cargo)}"></label>
    <label class="f"><span>Quién revisa / Vo.Bo. (director o interventor)</span><input data-c="director" value="${esc(S.cfg.director)}"></label>
    <span class="muted">Tema</span><div class="chips">${[['light', '☀️ Claro'], ['dark', '🌙 Oscuro']].map(([k, l]) => `<button class="chip ${S.cfg.tema === k ? 'on' : ''}" data-a="tema" data-v="${k}">${l}</button>`).join('')}</div></div>
  <div class="card"><h3>💾 Copia de seguridad</h3>
    <div class="muted" style="margin-bottom:8px">Tus datos viven solo en este celular. Haz una copia cada semana y guárdala en Drive o envíatela por WhatsApp. Última copia: <b>${S.cfg.lastBackup ? new Date(S.cfg.lastBackup).toLocaleString('es-CO') : 'nunca'}</b></div>
    <div class="btns"><button class="btn" data-a="backup">💾 Hacer copia</button><label class="btn line">📂 Restaurar<input type="file" accept=".json,application/json" data-a="restore" hidden></label></div>
    <div class="muted" id="storageInfo" style="margin-top:8px"></div></div>
  <div class="card"><h3>📋 Listas (se aprenden solas al escribir)</h3>
    ${Object.keys(LISTAS_LBL).map(k => `<details class="sec" style="margin-bottom:6px"><summary class="sec-h" style="font-size:14.5px;padding:8px 0">${LISTAS_LBL[k]} <span class="muted">(${L(k).length})</span><span class="chev">›</span></summary>
      ${L(k).map((v, i) => `<div class="list-line"><span>${esc(v)}</span><button class="x" data-a="delLista" data-k="${k}" data-i="${i}">✕</button></div>`).join('')}
      <div class="row" style="margin-top:6px"><input id="add-${k}" placeholder="Agregar…"><button class="btn sm" style="flex:none" data-a="addLista" data-k="${k}">＋</button></div></details>`).join('')}</div>
  <div class="card"><h3>🏗️ Mis actividades creadas</h3>
    ${S.cfg.actsCustom.map((a, i) => `<div class="list-line"><span>${esc(a.nombre)} <span class="muted">· ${MAG[a.mag].label}</span></span><button class="x" data-a="delActC" data-i="${i}">✕</button></div>`).join('') || '<div class="muted">Las actividades que crees desde la bitácora aparecerán aquí.</div>'}</div>
  ${S.installEvt ? '<button class="btn big block" data-a="instalar" style="margin-bottom:12px">📲 Instalar la app en el celular</button>' : ''}
  <button class="btn red sm" data-a="borrarTodo">⚠️ Borrar todos los datos</button>
  <p class="muted" style="text-align:center;margin-top:18px">Bitácora de Obra v1 · funciona sin internet</p>`;
}
function editObraModal(o, nueva) {
  S.ed = { obra: clone(o), nueva };
  const F = (k, l, t = 'text') => `<label class="f"><span>${l}</span><input type="${t}" data-o="${k}" value="${esc(o[k] || '')}"></label>`;
  openModal(nueva ? 'Nueva obra' : 'Editar obra', F('nombre', 'Nombre de la obra / proyecto') + F('contrato', 'Contrato N°') + F('contratante', 'Contratante / entidad') + F('contratista', 'Contratista (consorcio)') +
    F('interventoria', 'Interventoría / supervisión') + F('ubicacion', 'Ubicación') + `<div class="g2">${F('inicio', 'Fecha de inicio', 'date')}${F('plazo', 'Plazo (días)', 'number')}</div>`,
    `<div class="btns"><button class="btn" data-a="guardarObra">✔ Guardar</button>${!nueva ? `<button class="btn dark" data-a="activarObra">Usar esta obra</button>` : ''}</div>
     ${!nueva && S.cfg.obras.length > 1 ? '<button class="btn red sm" data-a="borrarObra" style="margin-top:10px">Eliminar obra</button>' : ''}`);
}

/* ---------- Eventos de entrada ---------- */
$('#main').addEventListener('input', e => {
  const el = e.target, d = S.dia;
  if (el.id === 'buscarDia' || el.id === 'buscarMov') { S.buscar = el.value; const pos = el.selectionStart; render(); const n = $('#' + el.id); n.focus(); n.setSelectionRange(pos, pos); return; }
  if (S.view === 'dia') {
    if (el.dataset.foto) { const f = S.fotos.find(x => x.id === el.dataset.foto); f.desc = el.value; clearTimeout(f._t); f._t = setTimeout(() => { const { _t, ...rest } = f; DB.put('fotos', rest); }, 400); return; }
    if (el.dataset.l) {
      const r = d[el.dataset.l][+el.dataset.i]; r[el.dataset.f] = el.value;
      if (el.dataset.f === 'material' && MATERIALES[el.value]) { r.unidad = MATERIALES[el.value]; const s = document.querySelector(`[data-l="mats"][data-i="${el.dataset.i}"][data-f="unidad"]`); if (s) s.value = r.unidad; }
    } else if (el.dataset.f) d[el.dataset.f] = el.value;
    else return;
    recalcDia(); saveDia();
  } else if (S.view === 'mov' && el.dataset.m) {
    const m = S.mov;
    if (el.dataset.m === 'valor') { const v = money(el.value); m.valor = v; el.value = v ? v.toLocaleString('es-CO') : ''; }
    else m[el.dataset.m] = el.value;
    renderAbonos(); saveMov();
  } else if (S.view === 'ajustes' && el.dataset.c) { S.cfg[el.dataset.c] = el.value; clearTimeout(S.cfgT); S.cfgT = setTimeout(saveCfg, 400); }
});
$('#main').addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.a === 'fotoIn') {
    const files = [...el.files]; if (!files.length) return; toast(`Procesando ${files.length} foto(s)…`);
    if (!S.dias[S.dia.id]) { S.dia.updated = Date.now(); S.dias[S.dia.id] = clone(S.dia); await DB.put('dias', S.dias[S.dia.id]); }
    const fallas = []; let ok = 0;
    for (const [i, file] of files.entries()) {
      if (files.length > 1) toast(`Procesando foto ${i + 1} de ${files.length}…`, 60000);
      try { const blob = await procesarFoto(file, S.dia); const f = { id: uid(), owner: S.dia.id, n: S.fotos.length + 1, desc: '', blob, ts: Date.now() }; await DB.put('fotos', f); S.fotos.push(f); ok++; }
      catch (err) { console.error('Foto', file.name, err); fallas.push(`${file.name || 'foto ' + (i + 1)}: ${motivoFoto(err)}`); }
    }
    el.value = '';
    S.dia.nFotos = S.fotos.length; saveDia(); renderFotos();
    if (!fallas.length) toast(`📷 ${ok} foto(s) agregada(s)`);
    else { toast(`📷 ${ok} de ${files.length} foto(s) agregada(s)`, 4000); alert(`No se pudieron guardar ${fallas.length} foto(s):\n\n${fallas.join('\n')}\n\nLas demás sí quedaron guardadas.`); }
  }
  if (el.dataset.a === 'soporteIn') {
    const files = [...el.files]; if (!files.length) return;
    if (!S.movs[S.mov.id]) { S.movs[S.mov.id] = clone(S.mov); await DB.put('movs', S.movs[S.mov.id]); }
    const fallas = []; let ok = 0;
    for (const file of files) {
      try {
        let blobs;
        if (esPDF(file)) { toast('Leyendo el PDF…', 60000); blobs = await pdfAImagenes(file); }
        else blobs = [await procesarFoto(file, { fecha: S.mov.fecha, obra: S.mov.obra, frente: 'Soporte ' + (S.mov.persona || '') })];
        for (const [i, blob] of blobs.entries()) await DB.put('fotos', { id: uid(), owner: 'mov:' + S.mov.id, n: 1, desc: blobs.length > 1 ? `Soporte (${file.name || 'PDF'}, pág. ${i + 1})` : 'Soporte', blob, ts: Date.now() + i });
        ok += blobs.length;
      } catch (err) { console.error('Soporte', file.name, err); fallas.push(`${file.name || 'archivo'}: ${err && err.message === 'pdf' ? 'PDF dañado o con clave' : motivoFoto(err)}`); }
    }
    el.value = ''; renderSoporte();
    if (ok) toast(ok > 1 ? `Soporte guardado (${ok} páginas o fotos)` : 'Soporte guardado');
    if (fallas.length) alert(`No se pudo guardar:\n\n${fallas.join('\n')}`);
  }
  if (el.dataset.a === 'restore') restaurar(el.files[0]);
  if (el.id === 'repFecha') S.p.fecha = el.value;
});
$('#modal').addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'catQ') { $('#catList').innerHTML = catListHTML(el.value); return; }
  if (el.dataset.e && S.ed?.a) {
    const a = S.ed.a, k = el.dataset.e;
    if (k === 'cant' || k === 'frente' || k === 'obs') { a[k] = el.value; calcEd(false); }
    else { a.calc[k] = el.value; calcEd(true); }
  }
  if (el.dataset.o && S.ed?.obra) S.ed.obra[el.dataset.o] = el.value;
});
$('#modal').addEventListener('change', e => { const el = e.target; if (el.dataset.e === 'barra') { S.ed.a.calc.barra = el.value; calcEd(true); } });

/* ---------- Acciones (clics) ---------- */
const A = {
  nav: el => go(el.dataset.v, {}, true),
  closeModal,
  abrirDia: el => { S.dia = null; go('dia', { fecha: el.dataset.f }); },
  elegirFecha: () => openModal('¿Qué día quieres registrar?', `<label class="f"><span>Fecha</span><input type="date" id="fechaSel" value="${hoyISO()}" max="${hoyISO()}"></label><button class="btn block" data-a="irFecha">Abrir día</button>`),
  irFecha: () => { const f = $('#fechaSel').value; if (!f) return; closeModal(); setTimeout(() => { S.dia = null; go('dia', { fecha: f }); }, 50); },
  chip: el => { const f = el.dataset.f; S.dia[f] = S.dia[f] === el.dataset.v && f !== 'jornada' ? '' : el.dataset.v; el.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.v === S.dia[f])); saveDia(); },
  addRow: el => { const k = el.dataset.l; S.dia[k].push(LS[k].nuevo(S.dia)); document.querySelector(`[data-body="${k}"]`).innerHTML = listHTML(k); recalcDia(); saveDia(); },
  delRow: el => { const k = el.dataset.l; S.dia[k].splice(+el.dataset.i, 1); document.querySelector(`[data-body="${k}"]`).innerHTML = listHTML(k); recalcDia(); saveDia(); },
  copiarAnterior: el => {
    const k = el.dataset.l, prev = diasObra().filter(d => d.fecha < S.dia.fecha && d[k].length).pop();
    if (!prev) return toast('No hay un día anterior con datos');
    S.dia[k] = clone(prev[k]); document.querySelector(`[data-body="${k}"]`).innerHTML = listHTML(k); recalcDia(); saveDia(); toast(`Copiado del ${fechaCorta(prev.fecha)}`);
  },
  resumenAuto: () => { S.dia.resumen = resumenAuto(S.dia); document.querySelector('[data-f="resumen"]').value = S.dia.resumen; saveDia(); toast('Resumen generado ✨'); },
  borrarFirma: () => { const c = $('#sig'); c.getContext('2d').clearRect(0, 0, c.width, c.height); S.dia.firma = ''; saveDia(); },
  nuevaAct: abrirCatalogo,
  pickAct: el => { const a = S.catTmp[+el.dataset.k]; editorAct({ cap: a.cap, nombre: a.nombre, mag: a.mag, unidad: a.unidad || MAG[a.mag].def, cant: '', calc: {} }, null); },
  crearAct: el => {
    const n = ($('#newActName').value || $('#catQ').value || '').trim(); if (!n) return toast('Escribe el nombre de la actividad');
    const a = { cap: 'Mis actividades', nombre: n, mag: el.dataset.m };
    if (!S.cfg.actsCustom.some(x => x.nombre === n)) { S.cfg.actsCustom.push(a); saveCfg(); }
    editorAct({ ...a, unidad: MAG[a.mag].def, cant: '', calc: {} }, null);
  },
  editAct: el => editorAct(S.dia.acts[+el.dataset.i], +el.dataset.i),
  edUnidad: el => { S.ed.a.unidad = el.dataset.v; el.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.v === el.dataset.v)); calcEd(true); },
  guardarAct: () => {
    const a = S.ed.a; if (!num(a.cant)) return toast('Escribe la cantidad (o usa la calculadora)');
    a.cant = num(a.cant); if (S.ed.i == null) S.dia.acts.push(a); else S.dia.acts[S.ed.i] = a;
    if (!S.dia.frente && a.frente) S.dia.frente = a.frente;
    closeModal(); document.querySelector('[data-acts]').innerHTML = actsHTML(); recalcDia(); saveDia(); renderFotos();
  },
  delAct: () => { if (!confirm('¿Eliminar esta actividad?')) return; S.dia.acts.splice(S.ed.i, 1); closeModal(); document.querySelector('[data-acts]').innerHTML = actsHTML(); recalcDia(); saveDia(); },
  delFoto: async el => {
    if (!confirm('¿Eliminar esta foto? Las demás se renumeran solas.')) return;
    await DB.del('fotos', el.dataset.id); S.fotos = S.fotos.filter(f => f.id !== el.dataset.id);
    S.fotos.forEach((f, i) => { f.n = i + 1; const { _t, ...r } = f; DB.put('fotos', r); });
    S.dia.nFotos = S.fotos.length; saveDia(); renderFotos();
  },
  fotoSug: el => { const f = S.fotos.find(x => x.id === el.dataset.id); f.desc = el.dataset.v; const { _t, ...r } = f; DB.put('fotos', r); document.querySelector(`[data-foto="${f.id}"]`).value = f.desc; },
  borrarDia: async () => {
    if (!confirm('¿Eliminar todo el registro de este día, incluidas las fotos?')) return;
    const id = S.dia.id; for (const f of await DB.byOwner(id)) await DB.del('fotos', f.id);
    await DB.del('dias', id); delete S.dias[id]; saveFn = null; S.dia = null; toast('Día eliminado'); S.view = 'bitacora'; S.stack = []; render();
  },
  pdfDia: async () => { flushSave(); const doc = await REP.pdfDia(S.dia, S.fotos); REP.abrir(doc, nombreDia(S.dia)); },
  enviarDia: async () => { flushSave(); const doc = await REP.pdfDia(S.dia, S.fotos); REP.compartir(doc, nombreDia(S.dia), `Bitácora de obra ${obra().nombre} – ${fechaLarga(S.dia.fecha)}`); },
  pdfSemana: async el => { const [y, m] = el.dataset.k.split('-').map(Number), w = +el.dataset.w; const ds = diasObra().filter(d => d.fecha.startsWith(el.dataset.k) && semanaDeMes(d.fecha) === w); const [a, b] = rangoSemana(y, m - 1, w);
    const doc = await REP.pdfPeriodo(ds, `INFORME SEMANAL · SEMANA ${w} DE ${MESES[m - 1].toUpperCase()} ${y}`, `Del ${a} al ${b} de ${MESES[m - 1].toLowerCase()} de ${y}`, false); REP.abrir(doc, `Informe_semana${w}_${MESES[m - 1]}_${y}.pdf`); },
  pdfMes: async el => { const [y, m] = el.dataset.k.split('-').map(Number); const ds = diasObra().filter(d => d.fecha.startsWith(el.dataset.k));
    const doc = await REP.pdfPeriodo(ds, `INFORME MENSUAL · ${MESES[m - 1].toUpperCase()} ${y}`, `${MESES[m - 1]} de ${y}`, false); REP.abrir(doc, `Informe_${MESES[m - 1]}_${y}.pdf`); },
  repTipo: el => { S.repTipo = el.dataset.v; render(); },
  repPdf: () => reporteSel(false), repEnviar: () => reporteSel(true),
  pdfCuentas: async () => REP.abrir(await REP.pdfCuentas(Object.values(S.movs)), 'Resumen_prestamos_y_gastos.pdf'),
  enviarCuentas: async () => REP.compartir(await REP.pdfCuentas(Object.values(S.movs)), 'Resumen_prestamos_y_gastos.pdf', 'Resumen de préstamos y gastos de obra'),
  xlsCuentas: () => REP.xlsxCuentas(Object.values(S.movs)),
  xlsBitacora: async () => REP.xlsxBitacora(diasObra(), obra()),
  // cuentas
  cTab: el => { S.cuentasTab = el.dataset.v; render(); },
  filtro: el => { S.filtro = el.dataset.v; render(); },
  nuevoMov: el => { S.mov = { id: uid(), tipo: el.dataset.t, fecha: hoyISO(), persona: '', obra: S.cfg.obraActiva, categoria: el.dataset.t === 'prestamo' ? 'Transporte de materiales' : 'Materiales', desc: '', valor: 0, medio: 'Efectivo', abonos: [], obs: '' }; go('mov'); },
  abrirMov: el => { S.mov = clone(S.movs[el.dataset.id]); go('mov'); },
  movTipo: el => { S.mov.tipo = el.dataset.v; saveMov(); render(); },
  movChip: el => { const f = el.dataset.f; S.mov[f] = el.dataset.v; if (f === 'persona') { $('[data-m="persona"]').value = el.dataset.v; } el.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.v === el.dataset.v)); saveMov(); },
  abonar: () => { const c = movCalc(S.mov); openModal('Registrar abono / devolución', abonoForm(c.saldo), `<button class="btn block" data-a="guardarAbono">✔ Guardar abono</button>`); },
  guardarAbono: () => { const v = money($('#abV').value); if (!v) return toast('Escribe el valor'); S.mov.abonos.push({ id: uid(), fecha: $('#abF').value, valor: v, medio: $('#abM').value, nota: $('#abN').value }); closeModal(); renderAbonos(); saveMov(); toast('Abono registrado'); },
  pagarTodo: () => { const c = movCalc(S.mov); if (!c.saldo) return toast('Ya está pagado'); S.mov.abonos.push({ id: uid(), fecha: hoyISO(), valor: c.saldo, medio: S.mov.medio, nota: 'Pago total' }); renderAbonos(); saveMov(); toast('✔ Marcado como pagado'); },
  delAbono: el => { if (!confirm('¿Eliminar este abono?')) return; S.mov.abonos.splice(+el.dataset.i, 1); renderAbonos(); saveMov(); },
  delSoporte: async el => { if (!confirm('¿Eliminar el soporte?')) return; await DB.del('fotos', el.dataset.id); renderSoporte(); },
  borrarMov: async () => { if (!confirm('¿Eliminar este movimiento?')) return; const id = S.mov.id; for (const f of await DB.byOwner('mov:' + id)) await DB.del('fotos', f.id); await DB.del('movs', id); delete S.movs[id]; saveFn = null; S.mov = null; S.view = 'cuentas'; S.stack = []; render(); },
  verPersona: el => go('persona', { persona: el.dataset.v }),
  pdfPersona: async el => { flushSave(); const p = el.dataset.v || S.mov.persona; if (!p) return toast('Primero escribe la persona'); REP.abrir(await REP.pdfCuentas(Object.values(S.movs).filter(m => m.persona === p), p), `Estado_de_cuenta_${p}.pdf`); },
  enviarPersona: async el => { const p = el.dataset.v; REP.compartir(await REP.pdfCuentas(Object.values(S.movs).filter(m => m.persona === p), p), `Estado_de_cuenta_${p}.pdf`, `Estado de cuenta de ${p}`); },
  abonoGlobal: () => { const p = S.p.persona, s = Object.values(S.movs).filter(m => m.persona === p).reduce((t, m) => t + movCalc(m).saldo, 0); openModal(`Pago de ${p}`, abonoForm(s), `<button class="btn block" data-a="guardarAbonoGlobal">✔ Repartir pago</button>`); },
  guardarAbonoGlobal: () => {
    let v = money($('#abV').value); if (!v) return toast('Escribe el valor');
    const p = S.p.persona, ms = Object.values(S.movs).filter(m => m.persona === p && movCalc(m).saldo > 0).sort((a, b) => a.fecha.localeCompare(b.fecha));
    for (const m of ms) { if (!v) break; const x = Math.min(v, movCalc(m).saldo); m.abonos.push({ id: uid(), fecha: $('#abF').value, valor: x, medio: $('#abM').value, nota: $('#abN').value || 'Pago repartido' }); v -= x; DB.put('movs', m); }
    closeModal(); setTimeout(render, 60); toast(v ? `Pago registrado. Sobran ${cop(v)} sin aplicar` : 'Pago repartido ✔');
  },
  // ajustes
  tema: el => { S.cfg.tema = el.dataset.v; document.body.classList.toggle('dark', S.cfg.tema === 'dark'); saveCfg(); render(); },
  addLista: el => { const k = el.dataset.k, i = $('#add-' + k), v = i.value.trim(); if (!v) return; L(k).push(v); saveCfg(); render(); },
  delLista: el => { L(el.dataset.k).splice(+el.dataset.i, 1); saveCfg(); render(); },
  delActC: el => { S.cfg.actsCustom.splice(+el.dataset.i, 1); saveCfg(); render(); },
  editObra: el => editObraModal(S.cfg.obras.find(o => o.id === el.dataset.id), false),
  nuevaObra: () => editObraModal({ id: uid(), nombre: '' }, true),
  guardarObra: () => { const o = S.ed.obra; if (!o.nombre) return toast('Escribe el nombre de la obra'); const i = S.cfg.obras.findIndex(x => x.id === o.id); if (i < 0) { S.cfg.obras.push(o); S.cfg.obraActiva = o.id; } else S.cfg.obras[i] = o; saveCfg(); closeModal(); setTimeout(render, 60); },
  activarObra: () => { S.cfg.obraActiva = S.ed.obra.id; saveCfg(); closeModal(); setTimeout(render, 60); toast('Obra activa: ' + S.ed.obra.nombre); },
  borrarObra: () => { if (!confirm('¿Eliminar la obra de la lista? Sus registros quedan guardados.')) return; S.cfg.obras = S.cfg.obras.filter(o => o.id !== S.ed.obra.id); if (!obra(S.cfg.obraActiva) || S.cfg.obraActiva === S.ed.obra.id) S.cfg.obraActiva = S.cfg.obras[0].id; saveCfg(); closeModal(); setTimeout(render, 60); },
  elegirObra: el => { leaveView(); S.cfg.obraActiva = el.dataset.id; saveCfg(); S.dia = null; closeModal(); setTimeout(() => { if (S.view === 'dia') { S.view = 'bitacora'; S.stack = []; } render(); }, 60); },
  backup, borrarTodo,
  instalar: async () => { S.installEvt.prompt(); await S.installEvt.userChoice; S.installEvt = null; render(); },
};
function abonoForm(saldo) {
  return `<div class="muted" style="margin-bottom:8px">Saldo pendiente: <b>${cop(saldo)}</b></div>
    <div class="g2"><label class="f"><span>Fecha</span><input type="date" id="abF" value="${hoyISO()}"></label>
    <label class="f"><span>Valor (COP)</span><input id="abV" inputmode="numeric" value="${saldo ? saldo.toLocaleString('es-CO') : ''}" oninput="const v=parseInt(this.value.replace(/\\D/g,''))||0;this.value=v?v.toLocaleString('es-CO'):''"></label></div>
    <label class="f"><span>Medio</span><select id="abM">${L('medios').map(m => `<option>${esc(m)}</option>`).join('')}</select></label>
    <label class="f"><span>Nota</span><input id="abN" placeholder="Opcional"></label>`;
}
const nombreDia = d => `Bitacora_${obra(d.obra).nombre.replace(/\W+/g, '_')}_${d.fecha}.pdf`;
async function reporteSel(enviar) {
  const t = S.repTipo, fotos = $('#repFotos').checked; let ds = [], titulo, sub, nombre;
  if (t === 'dia') {
    const f = $('#repFecha').value, d = S.dias[S.cfg.obraActiva + '|' + f]; if (!d) return toast('Ese día no tiene registro');
    const fs = fotos ? (await DB.byOwner(d.id)).sort((a, b) => a.n - b.n) : [];
    const doc = await REP.pdfDia(d, fs); return enviar ? REP.compartir(doc, nombreDia(d), `Bitácora ${fechaLarga(f)}`) : REP.abrir(doc, nombreDia(d));
  }
  if (t === 'sem') { const v = $('#repSem').value; if (!v) return toast('No hay registros'); const [k, w] = v.split('|'); const [y, m] = k.split('-').map(Number); const [a, b] = rangoSemana(y, m - 1, +w);
    ds = diasObra().filter(d => d.fecha.startsWith(k) && semanaDeMes(d.fecha) === +w); titulo = `INFORME SEMANAL · SEMANA ${w} DE ${MESES[m - 1].toUpperCase()} ${y}`; sub = `Del ${a} al ${b} de ${MESES[m - 1].toLowerCase()} de ${y}`; nombre = `Informe_semana${w}_${MESES[m - 1]}_${y}.pdf`; }
  else { const k = $('#repMes').value; if (!k) return toast('No hay registros'); const [y, m] = k.split('-').map(Number); ds = diasObra().filter(d => d.fecha.startsWith(k)); titulo = `INFORME MENSUAL · ${MESES[m - 1].toUpperCase()} ${y}`; sub = `${MESES[m - 1]} de ${y}`; nombre = `Informe_${MESES[m - 1]}_${y}.pdf`; }
  toast('Generando informe…');
  const doc = await REP.pdfPeriodo(ds, titulo, sub, fotos);
  enviar ? REP.compartir(doc, nombre, titulo) : REP.abrir(doc, nombre);
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  if (el.tagName === 'INPUT' || el.tagName === 'LABEL') return;
  const fn = A[el.dataset.a]; if (fn) { e.preventDefault(); fn(el); }
});
$('#nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.buscar = ''; go(b.dataset.nav, {}, true); } });
$('#btnBack').addEventListener('click', back);
$('#btnObra').addEventListener('click', () => openModal('Obra activa', S.cfg.obras.map(o => `<div class="movrow" data-a="elegirObra" data-id="${o.id}"><div class="mi"><b>${o.id === S.cfg.obraActiva ? '✅ ' : ''}${esc(o.nombre)}</b><span>${esc(o.contrato || '')}</span></div></div>`).join('') + `<button class="btn ghost block" data-a="nuevaObraM">＋ Agregar obra</button>`));
A.nuevaObraM = () => { closeModal(); setTimeout(() => editObraModal({ id: uid(), nombre: '' }, true), 80); };

/* ---------- Copia de seguridad ---------- */
const b2d = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
async function backup() {
  toast('Preparando copia…', 4000);
  const fotos = await DB.all('fotos');
  const data = { app: 'bitacora-obra', v: 1, fecha: new Date().toISOString(), cfg: S.cfg, dias: Object.values(S.dias), movs: Object.values(S.movs),
    fotos: await Promise.all(fotos.map(async f => ({ ...f, blob: await b2d(f.blob) }))) };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const name = `Copia_bitacora_${hoyISO()}.json`;
  S.cfg.lastBackup = Date.now(); saveCfg();
  await REP.guardarArchivo(blob, name, 'Copia de seguridad de la bitácora');
}
async function restaurar(file) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text()); if (data.app !== 'bitacora-obra') throw 0;
    if (!confirm(`¿Restaurar la copia del ${new Date(data.fecha).toLocaleString('es-CO')}? Se reemplazarán los datos actuales.`)) return;
    for (const s of ['dias', 'movs', 'fotos']) await DB.clear(s);
    S.cfg = data.cfg; await saveCfg();
    for (const d of data.dias) await DB.put('dias', d);
    for (const m of data.movs) await DB.put('movs', m);
    for (const f of data.fotos) await DB.put('fotos', { ...f, blob: await (await fetch(f.blob)).blob() });
    await cargar(); toast('✔ Copia restaurada'); go('hoy', {}, true);
  } catch (e) { alert('El archivo no es una copia válida de esta app.'); }
}
async function borrarTodo() {
  if (!confirm('¿Borrar TODOS los datos de la app? Esto no se puede deshacer.')) return;
  if (prompt('Escribe BORRAR para confirmar') !== 'BORRAR') return;
  for (const s of ['dias', 'movs', 'fotos', 'kv']) await DB.clear(s);
  await cargar(); go('hoy', {}, true);
}

/* ---------- Inicio de la app ---------- */
async function cargar() {
  const c = await DB.get('kv', 'cfg');
  S.cfg = c ? c.v : defCfg();
  for (const k in LISTAS_BASE) S.cfg.listas[k] ||= clone(LISTAS_BASE[k]);
  S.cfg.actsCustom ||= [];
  if (!c) await saveCfg();
  S.dias = {}; (await DB.all('dias')).forEach(d => S.dias[d.id] = d);
  S.movs = {}; (await DB.all('movs')).forEach(m => S.movs[m.id] = m);
  document.body.classList.toggle('dark', S.cfg.tema === 'dark');
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvt = e; if (S.view === 'ajustes') render(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
(async () => {
  await DB.open(); await cargar();
  if (navigator.storage?.persist) navigator.storage.persist();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
  history.replaceState({ root: 1 }, '');
  render();
  const si = () => { const el = $('#storageInfo'); if (el && navigator.storage?.estimate) navigator.storage.estimate().then(e => el.textContent = `Espacio usado: ${(e.usage / 1048576).toFixed(1)} MB`); };
  new MutationObserver(si).observe($('#main'), { childList: true });
})();
