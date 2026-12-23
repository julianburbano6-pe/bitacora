// Mi Rumbo · arranque, navegación, recordatorios.
'use strict';

const NAV = [
  ['inicio', '🏠', 'Inicio', '#/'], ['dia', '☀️', 'Mi día', '#/dia'], ['semana', '🗓', 'Semana', '#/semana'], ['habitos', '🔥', 'Hábitos', '#/habitos'],
  ['metas', '🎯', 'Metas', '#/metas'], ['proyectos', '📁', 'Proyectos', '#/proyectos'], ['kanban', '▦', 'Kanban', '#/kanban'], ['agenda', '📅', 'Agenda', '#/agenda'],
  ['bandeja', '📥', 'Bandeja', '#/bandeja'], ['diario', '📖', 'Diario', '#/diario'], ['enfoque', '⏱', 'Enfoque', '#/enfoque'], ['stats', '📊', 'Estadísticas', '#/stats'],
  ['revisiones', '📝', 'Revisiones', '#/revisiones'], ['datos', '🗄', 'Base de datos', '#/datos'], ['ajustes', '⚙️', 'Ajustes', '#/ajustes'], ['ayuda', '❔', 'Ayuda', '#/ayuda'],
];
const BOTTOM = ['inicio', 'dia', 'habitos', 'metas'];
const PARENT = { habito: 'habitos', objetivo: 'metas', proyecto: 'proyectos' };

const App = {
  route() { const h = location.hash.replace(/^#\/?/, ''); const [p, qs] = h.split('?'); const q = Object.fromEntries(new URLSearchParams(qs || '')); return { name: p || 'inicio', q }; },
  render() {
    if (!S.onboarded) { $('#main').innerHTML = V.bienvenida(); document.body.classList.add('onb'); bindFields($('#main')); return; }
    document.body.classList.remove('onb'); document.body.dataset.tema = S.cfg.tema || 'cafe';
    const { name, q } = App.route(); const view = V[name] || V.inicio;
    const sc = window.scrollY; const same = App._last === location.hash;
    try { $('#main').innerHTML = view(q); } catch (e) { console.error(e); $('#main').innerHTML = `<div class="card"><h2>Ups, algo falló en esta pantalla</h2><p class="muted">${esc(e.message)}</p><a class="btn gold" href="#/">Ir al inicio</a></div>`; }
    bindFields($('#main'));
    const key = PARENT[name] || name;
    $$('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === key));
    $('#nav [data-nav="mas"]').classList.toggle('on', !BOTTOM.includes(key));
    if (same) window.scrollTo(0, sc); else window.scrollTo(0, 0);
    App._last = location.hash;
  },
};

function buildShell() {
  $('#side').innerHTML = `<div class="brand"><img src="icon-192.png" alt=""><div><b class="gold-t">Mi Rumbo</b><small>hábitos · planner · metas</small></div></div>
    ${NAV.map(([k, i, l, h]) => `<a data-nav="${k}" href="${h}"><span>${i}</span>${l}</a>`).join('')}`;
  $('#nav').innerHTML = BOTTOM.map(k => { const n = NAV.find(x => x[0] === k); return `<a data-nav="${k}" href="${n[3]}"><span>${n[1]}</span>${n[2]}</a>`; }).join('') + '<button data-nav="mas" data-a="mas"><span>☰</span>Más</button>';
}
ACT.mas = () => {
  Modal.open(`<div class="sheet-h"><h3>Menú</h3><button class="x" data-x="c">✕</button></div><div class="grid-nav">${NAV.filter(n => !BOTTOM.includes(n[0])).map(([k, i, l, h]) => `<a href="${h}" class="gn"><span>${i}</span>${l}</a>`).join('')}</div>`, el => {
    el.onclick = e => { if (e.target.closest('[data-x]') || e.target.closest('a')) Modal.close(); };
  });
};
ACT.fab = () => {
  Modal.open(`<div class="sheet-h"><h3>¿Qué quieres agregar?</h3><button class="x" data-x="c">✕</button></div><div class="grid-opts">
    <button class="opt" data-n="tarea">✅<b>Tarea</b><small>Con preguntas</small></button><button class="opt" data-n="habito">🔥<b>Hábito</b><small>Nuevo reto</small></button>
    <button class="opt" data-n="mes">🎯<b>Objetivo del mes</b></button><button class="opt" data-n="anual">🏆<b>Objetivo anual</b></button>
    <button class="opt" data-n="semana">🗓<b>Plan semanal</b></button><button class="opt" data-n="evento">📅<b>Compromiso</b></button>
    <button class="opt" data-n="proyecto">📁<b>Proyecto</b></button><button class="opt" data-n="nota">📥<b>Nota rápida</b></button>
    <button class="opt" data-n="diario">📖<b>Diario</b></button><button class="opt" data-n="decision">⚖️<b>Decisión</b></button></div>`, el => {
    el.onclick = async e => {
      if (e.target.closest('[data-x]')) return Modal.close();
      const n = e.target.closest('[data-n]')?.dataset.n; if (!n) return; Modal.close();
      ({ tarea: () => nuevaTarea(), habito: () => nuevoHabito(), mes: () => asistenteMensual(), anual: () => asistenteAnual(), semana: () => asistenteSemanal(D.weekKey(D.today())), evento: () => nuevoEvento(), proyecto: () => nuevoProyecto(), diario: () => nuevaEntradaDiario(), decision: () => nuevaDecision(),
        nota: async () => { const r = await promptBox('Nota rápida', [{ k: 't', l: 'Escribe lo que tengas en mente', t: 'area', req: true }], {}); if (r) capturar(r.t); } })[n]();
    };
  });
};

/* ---------- Eventos globales ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const fn = ACT[el.dataset.a]; if (!fn) return;
  e.preventDefault(); e.stopPropagation(); fn({ ...el.dataset }, el);
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  const kind = f.dataset.form; const fd = Object.fromEntries(new FormData(f));
  if (kind === 'rapida') { if (!fd.t.trim()) return; const t = parseRapida(fd.t, f.dataset.f || D.today()); upsert('tareas', t); toast(`✓ ${t.desc}${t.fecha !== D.today() ? ' · ' + D.long(t.fecha) : ''}${t.hIni ? ' · ' + t.hIni : ''}`); rerender(); setTimeout(() => { const i = $(`form[data-form=rapida] input`); i && i.focus(); }, 30); }
  if (kind === 'captura') { capturar(fd.t); }
  if (kind === 'buscarDiario') location.hash = `#/diario?s=${encodeURIComponent(fd.s)}&t=${encodeURIComponent(fd.t)}`;
  if (kind === 'buscarDatos') location.hash = `#/datos?t=${fd.t}&s=${encodeURIComponent(fd.s)}`;
  if (kind === 'stats') location.hash = `#/stats?r=${fd.r}&c=${encodeURIComponent(fd.c)}&p=${fd.p}`;
  if (kind === 'revGen') generarRevision(fd.tipo, fd.per);
  if (kind === 'cfg') {
    const d = readFields(f, CFG_F.filter(x => x.k));
    for (const [k, v] of Object.entries(d)) { if (v === '' && typeof DEFAULT_CFG[k] === 'number') continue; S.cfg[k] = typeof DEFAULT_CFG[k] === 'number' ? Number(v) : v; }
    save(); toast('Ajustes guardados ✓'); rerender();
  }
  if (kind === 'bienvenida') {
    const modo = e.submitter ? e.submitter.value : 'asistente';
    S.cfg.nombre = (fd.nombre || '').trim(); S.cfg.anio = Number(fd.anio) || new Date().getFullYear(); S.cfg.horaIni = fd.horaIni || '08:00'; S.cfg.horaFin = fd.horaFin || '18:00';
    S.cfg.diasLab = (fd.diasLab || '').split(',').filter(Boolean);
    S.onboarded = true; await saveNow(); location.hash = '#/'; rerender();
    if (modo === 'excel') IO.pick('.xlsx,.xlsm,.xls', IO.importExcel);
    if (modo === 'demo') { cargarDemo(); rerender(); }
    if (modo === 'asistente') setTimeout(async () => {
      asistenteAnualOnb();
    }, 200);
  }
});
function asistenteAnualOnb() {
  Wizard.open(`Objetivo anual ${S.cfg.anio}`, WIZ_ANUAL, {}, async d => {
    d.nivel = 'Anual'; d.periodo = String(S.cfg.anio); d.tipo = 'Principal'; d.estado = 'En curso'; d.inicio = `${S.cfg.anio}-01-01`; if (d.medicion === 'Cuantitativo') d.vAct = d.vIni;
    const o = upsert('objetivos', d); registrarAvance(o, d.vAct); rerender();
    await ofrecerTarea(o);
    if (await confirmBox(`¡Excelente! Ahora, ¿definimos el objetivo de ${D.monthName(D.monthKey(D.today()))} para empezar a avanzar?`, 'Sí')) { asistenteMensualThen(() => preguntarHabito()); }
    else preguntarHabito();
  }, { okTxt: 'Guardar objetivo', onCancel: () => preguntarHabito() });
}
function asistenteMensualThen(next) {
  const per = D.monthKey(D.today());
  Wizard.open('Objetivo del mes', WIZ_MES(per), { padreId: O.principalAnual()?.id || '', tipo: 'Principal' }, async d => {
    d.nivel = 'Mensual'; d.estado = 'En curso'; const [a, b] = D.monthRange(d.periodo); d.inicio = a; d.limite = b; if (d.medicion === 'Cuantitativo') d.vAct = d.vIni;
    const o = upsert('objetivos', d); rerender(); await ofrecerTarea(o); next();
  }, { onCancel: next });
}
async function preguntarHabito() { if (await confirmBox('¿Quieres crear tu primer hábito? (leer, ejercicio, ahorrar, estudiar…)', 'Sí, crear hábito')) nuevoHabito(); }
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]'); if (!el) return;
  if (el.dataset.change === 'goDia') location.hash = `#/dia?f=${el.value}`;
  if (el.dataset.change === 'kanbanP') location.hash = `#/kanban?p=${el.value}`;
});
// Kanban: arrastrar y soltar en computador
document.addEventListener('dragstart', e => { const c = e.target.closest('[data-drag]'); if (c) e.dataTransfer.setData('text/plain', c.dataset.drag); });
document.addEventListener('dragover', e => { if (e.target.closest('[data-drop]')) e.preventDefault(); });
document.addEventListener('drop', e => { const col = e.target.closest('[data-drop]'); if (!col) return; e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (id) ACT.kMove({ id, c: col.dataset.drop }); });
window.addEventListener('hashchange', () => { Modal.close(); App.render(); });

/* ---------- Recordatorios (con la app abierta) ---------- */
const avisados = new Set(JSON.parse(sessionStorage.getItem('mr_avisados') || '[]'));
async function notificar(txt, esRecordatorio = false) {
  toast(txt, 6000);
  if (window.MiRumboAndroid) { if (esRecordatorio) return; try { MiRumboAndroid.notificar(txt); } catch (e) { /* nada */ } if (navigator.vibrate) navigator.vibrate([120, 60, 120]); return; }
  try { if ('Notification' in window && Notification.permission === 'granted') { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) reg.showNotification('Mi Rumbo', { body: txt, icon: 'icon-192.png', badge: 'icon-192.png', tag: txt.slice(0, 40) }); else new Notification('Mi Rumbo', { body: txt, icon: 'icon-192.png' }); } } catch (e) { /* sin notificación */ }
  if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
}
function revisarRecordatorios() {
  if (!S.onboarded || S.cfg.recordatorios !== 'Sí') return;
  const hoy = D.today(), ahora = D.nowMin();
  const aviso = (key, txt) => { if (avisados.has(key)) return; avisados.add(key); sessionStorage.setItem('mr_avisados', JSON.stringify([...avisados])); notificar(txt, true); };
  for (const e of S.eventos.filter(x => x.estado === 'Programado' && x.hIni)) {
    const ini = D.tmin(e.hIni) + D.diff(e.fecha, hoy) * 1440; const rec = Number(e.recordatorio || 15);
    if (ahora >= ini - rec && ahora < ini + 5) aviso(`ev${e.id}${e.fecha}`, `📅 ${e.titulo} a las ${e.hIni}${e.lugar ? ' · ' + e.lugar : ''}`);
  }
  for (const t of S.tareas.filter(x => x.fecha === hoy && x.hIni && T.abierta(x))) { const ini = D.tmin(t.hIni); if (ahora >= ini - 5 && ahora < ini + 10) aviso(`t${t.id}${hoy}`, `✅ Es hora de: ${t.desc}`); }
  for (const h of H.hoyProgramados()) { if (!h.hora || H.reg(h, hoy)) continue; const ini = D.tmin(h.hora); if (ahora >= ini && ahora < ini + 30) aviso(`h${h.id}${hoy}`, `🔥 Hora de tu hábito: ${h.nombre}${h.minima ? ` (mínimo: ${h.minima})` : ''}`); }
  if (ahora >= D.tmin(S.cfg.horaFin) + 120 && ahora < D.tmin(S.cfg.horaFin) + 125 && !(S.dias[hoy] || {}).cerrado) aviso(`cierre${hoy}`, '🌙 ¿Cerramos el día? 3 minutos para revisar y dejar listo mañana.');
}

/* ---------- Recordatorios con la app cerrada (solo en el APK de Android) ---------- */
function listaRecordatorios() {
  const out = []; const ahora = Date.now(); const hasta = ahora + 3 * 864e5;
  const at = (f, hm, menos = 0) => { const [y, m, d] = f.split('-').map(Number); const [h, mi] = hm.split(':').map(Number); return new Date(y, m - 1, d, h, mi).getTime() - menos * 60000; };
  if (S.cfg.recordatorios !== 'Sí') return out;
  for (let i = 0; i < 3; i++) {
    const f = D.add(D.today(), i);
    for (const h of H.hoyProgramados(f)) if (h.hora && !H.reg(h, f)) out.push({ t: at(f, h.hora), x: `🔥 Hora de tu hábito: ${h.nombre}${h.minima ? ` (mínimo: ${h.minima})` : ''}` });
    for (const t of S.tareas.filter(x => x.fecha === f && x.hIni && T.abierta(x))) out.push({ t: at(f, t.hIni, 5), x: `✅ En 5 minutos: ${t.desc}` });
    for (const e of S.eventos.filter(x => x.fecha === f && x.hIni && x.estado === 'Programado')) out.push({ t: at(f, e.hIni, Number(e.recordatorio || 15)), x: `📅 ${e.titulo} a las ${e.hIni}${e.lugar ? ' · ' + e.lugar : ''}` });
    if (!(S.dias[f] || {}).p) out.push({ t: at(f, S.cfg.horaIni || '08:00', 15), x: '☀️ Buenos días. Planea tu día: elige tus 3 prioridades.' });
    if (!(S.dias[f] || {}).cerrado) out.push({ t: at(f, D.mtime((D.tmin(S.cfg.horaFin) || 1080) + 120)), x: '🌙 ¿Cerramos el día? 3 minutos para revisar y dejar listo mañana.' });
  }
  return out.filter(x => x.t > ahora && x.t < hasta).sort((a, b) => a.t - b.t).slice(0, 60);
}
let alarmTimer = null;
function programarAlarmas() {
  if (!window.MiRumboAndroid || !S.onboarded) return;
  clearTimeout(alarmTimer); alarmTimer = setTimeout(() => { try { MiRumboAndroid.programarRecordatorios(JSON.stringify(listaRecordatorios())); } catch (e) { console.error(e); } }, 800);
}
window.alVolver = () => { if (S.onboarded) { revisarRecordatorios(); programarAlarmas(); } };

/* ---------- Tareas automáticas al abrir ---------- */
function mantenimientoDiario() {
  const hoy = D.today(); if (S.ultimoMant === hoy) return; S.ultimoMant = hoy;
  // instantánea de avance para las gráficas
  S.avanceHist = S.avanceHist.filter(x => D.diff(hoy, x.f) < 400);
  S.proyectos.filter(p => p.estado === 'Activo').forEach(p => S.avanceHist.push({ f: hoy, id: p.id, av: P.avance(p), pr: P.previsto(p) }));
  S.objetivos.filter(O.abierto).forEach(o => S.avanceHist.push({ f: hoy, id: o.id, av: O.avance(o), pr: O.previsto(o) }));
  // objetivos vencidos sin cerrar: pasarlos a "No alcanzado" lo decide el usuario; solo se marcan como En curso los iniciados
  S.objetivos.filter(o => o.estado === 'No iniciado' && O.avance(o) > 0).forEach(o => { o.estado = 'En curso'; });
  // eventos de días pasados sin marcar → "Reprogramar"? Se dejan como alerta.
  save();
}

async function start() {
  buildShell();
  try { await loadState(); } catch (e) { console.error(e); toast('No se pudo abrir el almacenamiento del navegador.'); }
  mantenimientoDiario(); App.render();
  setInterval(revisarRecordatorios, 30000); setTimeout(revisarRecordatorios, 3000);
  setInterval(pomoTick, 1000);
  let dia = D.today(); setInterval(() => { if (D.today() !== dia) { dia = D.today(); mantenimientoDiario(); App.render(); } }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { revisarRecordatorios(); if (D.today() !== dia) { dia = D.today(); mantenimientoDiario(); App.render(); } } });
  if (window.MiRumboAndroid) { const s0 = save; save = () => { s0(); programarAlarmas(); }; programarAlarmas(); }
  else if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
}
start();
