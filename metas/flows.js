// Mi Rumbo · flujos automáticos: crear/editar con preguntas, rituales del día, semana y año.
'use strict';

const SCHEMA_OF = { tareas: 'tarea', habitos: 'habito', objetivos: 'objetivo', proyectos: 'proyecto', hitos: 'hito', eventos: 'evento', bandeja: 'bandeja', diario: 'diario', decisiones: 'decision', estrategia: 'estrategia' };
const NOMBRE_ENT = { tareas: 'tarea', habitos: 'hábito', objetivos: 'objetivo', proyectos: 'proyecto', hitos: 'hito', eventos: 'compromiso', bandeja: 'nota', diario: 'entrada del diario', decisiones: 'decisión', estrategia: 'cambio de estrategia' };
const rerender = () => App.render();

/* ---------- Edición genérica ---------- */
function editRecord(ent, id, after) {
  const r = byId(ent, id); if (!r) return toast('No encontrado.');
  const fields = F[SCHEMA_OF[ent]];
  Form.open(`Editar ${NOMBRE_ENT[ent]}`, fields, r, d => {
    if (ent === 'tareas') normalizarTarea(d, r);
    if (ent === 'objetivos' && d.medicion === 'Cuantitativo' && String(d.vAct) !== String(r.vAct)) registrarAvance(r, d.vAct, true);
    if (ent === 'habitos' && d.estado === 'Pausado' && r.estado !== 'Pausado') d.pausadoDesde = D.today();
    if (ent === 'habitos' && ['Completado', 'Abandonado'].includes(d.estado) && !r.cierre) d.cierre = D.today();
    if (ent === 'habitos' && d.estado === 'Activo') { d.pausadoDesde = ''; d.cierre = ''; }
    upsert(ent, { ...d, id }); toast('Guardado ✓'); after ? after() : rerender();
  }, { onDelete: () => { remove(ent, id); toast('Eliminado'); after ? after() : rerender(); } });
}
function newRecordForm(ent, preset = {}, after) {
  const fields = F[SCHEMA_OF[ent]];
  Form.open(`Nuevo: ${NOMBRE_ENT[ent]}`, fields, { ...defaults(fields), ...preset }, d => {
    if (ent === 'tareas') normalizarTarea(d);
    const o = upsert(ent, d); toast('Guardado ✓'); after ? after(o) : rerender();
  });
}

/* ---------- Tareas ---------- */
function normalizarTarea(d, prev = {}) {
  if (!d.estado) d.estado = 'Pendiente';
  if (d.hIni && (d.dur !== '' && d.dur != null) && (!d.hFin || (prev.hFin === d.hFin && (prev.dur !== d.dur || prev.hIni !== d.hIni)))) d.hFin = D.mtime(D.tmin(d.hIni) + Number(d.dur));
  if (d.hIni && d.hFin && (d.dur === '' || d.dur == null)) d.dur = Math.max(0, D.tmin(d.hFin) - D.tmin(d.hIni));
  if (!d.fechaOrig) d.fechaOrig = prev.fechaOrig || d.fecha;
  if (d.estado === 'Completada' && !d.finalizada) d.finalizada = prev.finalizada || D.today();
  if (d.estado !== 'Completada') d.finalizada = '';
  return d;
}
function nuevaTarea(preset = {}, after) {
  const steps = wizSteps(F.tarea);
  Wizard.open('Nueva tarea', steps, { ...defaults(F.tarea), ...preset }, d => {
    normalizarTarea(d); const t = upsert('tareas', d); toast('Tarea creada ✓');
    after ? after(t) : rerender();
  }, { okTxt: 'Crear tarea' });
}
// Captura rápida: "mañana 3pm llamar a Juan 30min !alta"
function parseRapida(txt, base = D.today()) {
  let s = ` ${txt} `; const d = { fecha: base, prio: 'Media', estado: 'Pendiente' };
  const rep = (re, fn) => { s = s.replace(re, (...m) => { fn(...m); return ' '; }); };
  rep(/\s(pasado mañana)\s/i, () => { d.fecha = D.add(D.today(), 2); });
  rep(/\s(mañana)\s/i, () => { d.fecha = D.add(D.today(), 1); });
  rep(/\s(hoy)\s/i, () => { d.fecha = D.today(); });
  const dias = { lunes: 1, martes: 2, miercoles: 3, miércoles: 3, jueves: 4, viernes: 5, sabado: 6, sábado: 6, domingo: 7 };
  rep(/\s(?:el\s)?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\s/i, (_, w) => { const t = dias[w.toLowerCase()]; let f = D.add(D.today(), 1); while (D.dow(f) !== t) f = D.add(f, 1); d.fecha = f; });
  rep(/\s(\d{1,2})\/(\d{1,2})\s/, (_, dd, mm) => { const y = new Date().getFullYear(); d.fecha = `${y}-${pad(mm)}-${pad(dd)}`; });
  rep(/\s(?:a las\s)?(\d{1,2})(?::(\d{2}))?\s?(am|pm|a\.m\.|p\.m\.)\s/i, (_, h, m, ap) => { h = Number(h) % 12 + (/p/i.test(ap) ? 12 : 0); d.hIni = `${pad(h)}:${pad(m || 0)}`; });
  rep(/\s(?:a las\s)?(\d{1,2}):(\d{2})\s/, (_, h, m) => { d.hIni = `${pad(h)}:${m}`; });
  rep(/\s(\d{1,3})\s?(min|minutos|m)\s/i, (_, n) => { d.dur = Number(n); });
  rep(/\s(\d{1,2}(?:[.,]\d)?)\s?(h|horas|hora)\s/i, (_, n) => { d.dur = Math.round(Number(n.replace(',', '.')) * 60); });
  rep(/\s!(cr[ií]tica|alta|media|baja)\s/i, (_, p) => { const m = { critica: 'Crítica', crítica: 'Crítica', alta: 'Alta', media: 'Media', baja: 'Baja' }; d.prio = m[p.toLowerCase()]; });
  rep(/\s#(\S+)\s/, (_, c) => { const hit = S.listas.categorias.find(x => x.toLowerCase().startsWith(c.toLowerCase())); if (hit) d.cat = hit; });
  d.desc = s.replace(/\s+/g, ' ').trim();
  if (d.dur == null) d.dur = S.cfg.durDef;
  // aprende: si una tarea con texto parecido ya existe, copia proyecto, objetivo y categoría
  const sim = S.tareas.slice().reverse().find(t => t.desc && d.desc && t.desc.toLowerCase().split(' ').slice(0, 2).join(' ') === d.desc.toLowerCase().split(' ').slice(0, 2).join(' '));
  if (sim) { if (!d.cat) d.cat = sim.cat; d.area = sim.area; d.proyectoId = sim.proyectoId; d.objetivoId = sim.objetivoId; }
  return normalizarTarea(d);
}
async function completarTarea(id) {
  const t = byId('tareas', id); if (!t) return;
  if (t.estado === 'Completada') { T.reabrir(t); toast('Tarea reabierta'); return rerender(); }
  let dr = null;
  if (S.cfg.pedirDurReal === 'Sí') { const r = await promptBox('¿Cuánto tiempo te tomó?', [{ k: 'durReal', l: 'Minutos reales', t: 'num' }], { durReal: T.dur(t) }); if (r) dr = num(r.durReal); }
  T.completar(t, dr);
  const r = resumenDia(t.fecha);
  toast(r.cumpl === 1 ? '🏆 ¡Completaste todas las tareas del día!' : `✓ Hecho · ${r.comp} de ${r.prev} del día`);
  if (t.proyectoId) { const p = byId('proyectos', t.proyectoId); if (p && P.avance(p) >= 1 && p.estado === 'Activo') setTimeout(async () => { if (await confirmBox(`El proyecto «${esc(p.nombre)}» llegó al 100%. ¿Marcarlo como completado?`, 'Sí, completado')) { p.estado = 'Completado'; p.cierre = D.today(); save(); rerender(); } }, 400); }
  rerender();
}
function aplazarTarea(id, destino) {
  const t = byId('tareas', id); if (!t) return;
  Form.open('Reprogramar tarea', [
    { k: 'fecha', l: 'Nueva fecha', t: 'date', req: true },
    { k: 'hIni', l: 'Hora (opcional)', t: 'time' },
    { k: 'motivo', l: '¿Por qué se aplaza?', t: 'sel', o: 'motivos', chips: true, full: true },
  ], { fecha: destino || D.add(t.fecha || D.today(), 1), hIni: t.hIni, motivo: '' }, d => {
    T.aplazar(t, d.fecha, d.motivo); if (d.hIni !== t.hIni) { t.hIni = d.hIni; normalizarTarea(t, {}); t.hFin = d.hIni ? D.mtime(D.tmin(d.hIni) + T.dur(t)) : ''; }
    toast(`Movida al ${D.long(d.fecha)}`); rerender();
  }, { okTxt: 'Mover' });
}
function moverVencidasAHoy() {
  const hoy = D.today(); const vs = S.tareas.filter(t => T.vencida(t, hoy) && t.fecha < hoy);
  vs.forEach(t => T.aplazar(t, hoy, 'Traslado automático')); toast(`${vs.length} tarea(s) pasadas a hoy`); rerender();
}

/* ---------- Hábitos ---------- */
function nuevoHabito(preset = {}) {
  Wizard.open('Nuevo hábito', wizSteps(F.habito), { ...defaults(F.habito), ...preset }, d => {
    d.estado = 'Activo'; const h = upsert('habitos', d);
    toast(`Hábito creado. ¡Reto de ${d.reto || S.cfg.retoDef} días en marcha! 🔥`); rerender();
  }, { okTxt: 'Crear hábito' });
}
const CICLO = ['', 'C', 'P', 'N', 'J'];
const ESTADO_HAB = { C: 'Cumplido', P: 'Parcial (versión mínima)', N: 'No cumplido', J: 'Pausa justificada', '': 'Sin registro' };
function marcarHabito(id, f, e) {
  const h = byId('habitos', id); if (!h) return;
  if (f > D.today()) return toast('No puedes registrar días futuros.');
  const cur = (H.reg(h, f) || {}).e || '';
  if (e === 'ciclo') e = CICLO[(CICLO.indexOf(cur) + 1) % CICLO.length];
  else if (cur === e) e = '';
  if (e && h.meta && e === 'C' && f === D.today() && false) { /* cantidad opcional en el detalle */ }
  H.setReg(h, f, e);
  if (e === 'C' && f === D.today()) {
    const r = H.racha(h); const ret = H.reto(h);
    if (r > 0 && [7, 14, 21, 30, 50, 66, 90, 100, 180, 365].includes(r)) toast(`🔥 ¡${r} días seguidos con «${h.nombre}»!`, 3500);
    else if (H.hoyProgramados().every(x => ['C', 'P'].includes((H.reg(x, f) || {}).e))) toast('🌟 ¡Todos los hábitos de hoy cumplidos!', 3200);
    else toast(`✓ ${h.nombre} · racha ${r}`);
    if (ret.dia >= ret.dur && !h.retoAvisado) { h.retoAvisado = true; save(); setTimeout(() => retoTerminado(h), 600); }
  }
  rerender();
}
async function retoTerminado(h) {
  const s = H.stats(h, h.inicio, D.today());
  const ok = await confirmBox(`🏆 Terminaste el reto de ${H.reto(h).dur} días de «${esc(h.nombre)}» con ${pct(s.cumpl)} de cumplimiento. ¿Quieres extenderlo a un nuevo reto de 66 días para consolidarlo?`, 'Sí, extender');
  if (ok) { const cur = Number(h.reto || 21); h.reto = String(cur < 66 ? 66 : cur + 30); h.retoAvisado = false; save(); rerender(); }
}
async function cantidadHabito(id, f) {
  const h = byId('habitos', id); const r = H.reg(h, f) || {};
  const d = await promptBox(`${h.nombre} · ${D.long(f)}`, [
    { k: 'e', l: 'Estado', t: 'sel', o: [['C', 'Cumplido'], ['P', 'Parcial'], ['N', 'No cumplido'], ['J', 'Pausa justificada']], chips: true },
    { k: 'cant', l: `Cantidad${h.unidad ? ` (${h.unidad})` : ''}`, t: 'num', h: h.meta ? `Meta: ${h.meta} ${h.unidad || ''}. Si llegas a la meta queda Cumplido; si no, Parcial.` : '' },
    { k: 'hora', l: 'Hora real', t: 'time' },
    { k: 'obs', l: 'Observaciones', t: 'area' },
  ], { e: r.e || '', cant: r.cant ?? '', hora: r.hora || '', obs: r.obs || '' });
  if (!d) return;
  let e = d.e; if (!e && d.cant !== '' && h.meta) e = Number(d.cant) >= Number(h.meta) ? 'C' : 'P';
  H.setReg(h, f, e || 'C', { cant: d.cant, hora: d.hora, obs: d.obs }); rerender();
}

/* ---------- Objetivos ---------- */
function asistenteAnual() {
  const existe = O.principalAnual();
  Wizard.open(`Objetivo anual ${S.cfg.anio}`, WIZ_ANUAL, {}, async d => {
    d.nivel = 'Anual'; d.periodo = String(S.cfg.anio); d.tipo = existe ? 'Secundario' : 'Principal'; d.estado = 'En curso';
    d.inicio = `${S.cfg.anio}-01-01`; if (d.medicion === 'Cuantitativo') d.vAct = d.vIni;
    const o = upsert('objetivos', d); registrarAvance(o, d.vAct, false);
    toast('Objetivo anual guardado ✓'); rerender();
    await ofrecerTarea(o);
    if (await confirmBox('¿Quieres dividir tu objetivo anual en 4 trimestres? Así es más fácil saber si vas a buen ritmo.', 'Sí, dividir')) asistenteTrimestres(o);
    else if (await confirmBox(`¿Definimos ahora el objetivo de ${D.monthName(D.monthKey(D.today()))}?`, 'Sí, vamos')) asistenteMensual({ padreId: o.id });
  }, { okTxt: 'Guardar objetivo' });
}
function asistenteTrimestres(anual) {
  const y = anual.periodo; const qs = [1, 2, 3, 4];
  const cuant = anual.medicion === 'Cuantitativo';
  const steps = [{ t: 'info', q: 'Divide el año en <b class="gold-t">4 trimestres</b>', h: 'Escribe qué resultado esperas al final de cada trimestre. Salta los que ya pasaron.' }];
  qs.forEach(q => { steps.push({ k: `t${q}`, l: `Trimestre ${q}`, t: 'text', q: `¿Qué resultado esperas al terminar el trimestre ${q} (${['ene–mar', 'abr–jun', 'jul–sep', 'oct–dic'][q - 1]})?` });
    if (cuant) steps.push({ k: `m${q}`, l: `Meta T${q}`, t: 'num', q: `¿Qué valor de «${anual.unidad || 'tu indicador'}» quieres al final del T${q}?`, def: () => Math.round(Number(anual.vIni || 0) + (Number(anual.meta || 0) - Number(anual.vIni || 0)) * q / 4), when: d => !!d[`t${q}`] }); });
  Wizard.open('Trimestres', steps, {}, d => {
    let n = 0;
    qs.forEach(q => { if (!d[`t${q}`]) return; n++;
      const prevMeta = q === 1 ? anual.vIni : (d[`m${q - 1}`] || anual.vIni);
      upsert('objetivos', { nivel: 'Trimestral', periodo: `${y}-T${q}`, tipo: 'Principal', padreId: anual.id, titulo: d[`t${q}`], resultado: d[`t${q}`], medicion: cuant ? 'Cuantitativo' : 'Hijos', unidad: anual.unidad, vIni: cuant ? prevMeta : '', vAct: cuant ? anual.vAct : '', meta: cuant ? d[`m${q}`] : '', estado: 'No iniciado', area: anual.area });
    });
    if (!anual.medicion || anual.medicion === 'Hijos') anual.medicion = 'Hijos';
    save(); toast(`${n} trimestre(s) creados ✓`); rerender();
  });
}
function asistenteMensual(preset = {}) {
  const per = preset.periodo || D.monthKey(D.today());
  const trimestre = S.objetivos.find(o => o.nivel === 'Trimestral' && o.periodo === D.quarterKey(`${per}-01`) && O.abierto(o));
  const base = { padreId: trimestre?.id || O.principalAnual()?.id || '', tipo: O.delPeriodo('Mensual', per).some(o => o.tipo === 'Principal') ? 'Secundario' : 'Principal', ...preset };
  Wizard.open('Objetivo del mes', WIZ_MES(per), base, async d => {
    d.nivel = 'Mensual'; d.estado = 'En curso'; const [a, b] = D.monthRange(d.periodo); d.inicio = d.inicio || a; d.limite = d.limite || b;
    if (d.medicion === 'Cuantitativo') d.vAct = d.vIni;
    const o = upsert('objetivos', d); toast('Objetivo del mes guardado ✓'); rerender(); await ofrecerTarea(o);
  }, { okTxt: 'Guardar objetivo' });
}
function asistenteSemanal(key, preset = {}) {
  Wizard.open('Plan semanal', WIZ_SEMANA(key), preset, async d => {
    d.nivel = 'Semanal'; d.periodo = key; d.tipo = 'Principal'; d.estado = 'En curso'; const [a, b] = D.weekRange(key); d.inicio = a; d.limite = b;
    if (d.medicion === 'Cuantitativo') { d.vIni = 0; d.vAct = 0; }
    const o = upsert('objetivos', d); toast('Semana planeada ✓'); rerender();
    if (await confirmBox('¿Quieres agregar los objetivos específicos de la semana (los pasos concretos)?', 'Sí, agregar')) objetivoEspecifico(key, o.id);
  }, { okTxt: 'Guardar semana' });
}
function objetivoEspecifico(key, padreId) {
  const pr = padreId || (O.delPeriodo('Semanal', key).find(o => o.tipo === 'Principal') || {}).id || '';
  Form.open('Objetivo específico de la semana', [
    { k: 'titulo', l: 'Objetivo específico', t: 'text', req: true, full: true },
    { k: 'prio', l: 'Prioridad', t: 'sel', o: 'prioridades', chips: true },
    { k: 'limite', l: 'Fecha prevista', t: 'date' },
    { k: 'medicion', l: 'Medición', t: 'sel', o: [['Tareas', 'Por tareas'], ['Cuantitativo', 'Con un número']], chips: true },
    { k: 'meta', l: 'Meta', t: 'num', when: d => d.medicion === 'Cuantitativo' },
    { k: 'indicador', l: 'Indicador', t: 'text' },
    { k: 'crearTarea', l: '¿Crear también una tarea para hacerlo?', t: 'sel', o: 'siNo', chips: true, full: true },
  ], { prio: 'Media', limite: D.weekRange(key)[1], medicion: 'Tareas', crearTarea: 'Sí' }, d => {
    const crear = d.crearTarea === 'Sí'; delete d.crearTarea;
    const o = upsert('objetivos', { ...d, nivel: 'Semanal', periodo: key, tipo: 'Secundario', padreId: pr, estado: 'En curso', inicio: D.weekRange(key)[0], vIni: 0, vAct: 0 });
    if (crear) upsert('tareas', normalizarTarea({ desc: d.titulo, fecha: D.today() >= D.weekRange(key)[0] ? D.today() : D.weekRange(key)[0], prio: d.prio || 'Media', objetivoId: o.id, limite: d.limite, dur: S.cfg.durDef }));
    toast('Agregado ✓'); rerender();
    setTimeout(async () => { if (await confirmBox('¿Agregar otro objetivo específico?', 'Sí, otro')) objetivoEspecifico(key, pr); }, 250);
  });
}
async function ofrecerTarea(o) {
  if (!o.proxima) return;
  if (await confirmBox(`¿Creo la tarea «${esc(o.proxima)}» para hoy, vinculada a este objetivo?`, 'Sí, crear')) {
    upsert('tareas', normalizarTarea({ desc: o.proxima, fecha: D.today(), prio: o.prio || 'Alta', objetivoId: o.id, dur: S.cfg.durDef, area: o.area }));
    toast('Tarea creada para hoy ✓'); rerender();
  }
}
function registrarAvance(o, v, doSave = true) {
  if (v === '' || v == null) return;
  o.avances = o.avances || []; o.avances.push({ f: D.today(), v: Number(v) }); if (doSave) save();
}
async function actualizarValor(id) {
  const o = byId('objetivos', id);
  const d = await promptBox(`Actualizar avance`, [{ k: 'vAct', l: `Valor actual${o.unidad ? ` (${o.unidad})` : ''}`, t: 'num', req: true, h: `Inicial ${fmtNum(num(o.vIni))} → Meta ${fmtNum(num(o.meta))}` }, { k: 'nota', l: 'Nota (opcional)', t: 'text' }], { vAct: o.vAct });
  if (!d) return;
  o.vAct = d.vAct; registrarAvance(o, d.vAct); if (o.estado === 'No iniciado') o.estado = 'En curso'; o.mod = nowStamp();
  if (d.nota) o.reflexion = `${o.reflexion ? o.reflexion + '\n' : ''}${D.today()}: ${d.nota}`;
  save();
  if (O.avance(o) >= 1 && o.estado !== 'Alcanzado' && await confirmBox(`🏆 ¡Llegaste a la meta de «${esc(o.titulo)}»! ¿Marcar el objetivo como alcanzado?`, 'Sí, alcanzado')) { o.estado = 'Alcanzado'; save(); }
  toast(`Avance: ${pct(O.avance(o))}`); rerender();
}
async function cambiarEstadoObj(id, estado) {
  const o = byId('objetivos', id); o.estado = estado; o.mod = nowStamp();
  if (['Alcanzado', 'No alcanzado'].includes(estado)) {
    const d = await promptBox('Cierre del objetivo', [{ k: 'resultadoFinal', l: 'Resultado final', t: 'area' }, { k: 'reflexion', l: '¿Qué aprendiste?', t: 'area' }], { resultadoFinal: o.resultadoFinal, reflexion: o.reflexion });
    if (d) Object.assign(o, d);
  }
  if (estado === 'Trasladado') {
    const sig = o.nivel === 'Mensual' ? D.monthKey(D.add(D.monthRange(o.periodo)[1], 1)) : o.nivel === 'Semanal' ? D.weekKey(D.add(D.weekRange(o.periodo)[1], 1)) : null;
    if (sig) { const c = { ...o }; delete c.id; c.periodo = sig; c.estado = 'En curso'; c.inicio = ''; c.limite = ''; c.avances = []; upsert('objetivos', c); toast(`Copiado a ${sig}`); }
  }
  save(); rerender();
}

/* ---------- Proyectos ---------- */
function nuevoProyecto(preset = {}) {
  Wizard.open('Nuevo proyecto', wizSteps(F.proyecto), { ...defaults(F.proyecto), ...preset }, async d => {
    d.estado = 'Activo'; const p = upsert('proyectos', d); toast('Proyecto creado ✓'); rerender();
    if (d.proxima && await confirmBox(`¿Creo la tarea «${esc(d.proxima)}» para hoy?`, 'Sí, crear')) { upsert('tareas', normalizarTarea({ desc: d.proxima, fecha: D.today(), prio: d.prio, proyectoId: p.id, objetivoId: d.objetivoId, cat: d.cat, dur: S.cfg.durDef })); rerender(); }
    if (await confirmBox('¿Quieres agregar los hitos (entregables) del proyecto?', 'Sí, agregar hitos')) nuevoHito(p.id, true);
  }, { okTxt: 'Crear proyecto' });
}
function nuevoHito(proyectoId, loop = false) {
  const p = byId('proyectos', proyectoId);
  Form.open(`Hito de «${p ? p.nombre : ''}»`, F.hito, { ...defaults(F.hito), proyectoId, objetivoId: p?.objetivoId || '' }, async d => {
    upsert('hitos', d); toast('Hito agregado ✓'); rerender();
    if (loop && await confirmBox('¿Agregar otro hito?', 'Sí, otro')) nuevoHito(proyectoId, true);
  });
}

/* ---------- Agenda, bandeja, diario ---------- */
function nuevoEvento(preset = {}) {
  Wizard.open('Nuevo compromiso', wizSteps(F.evento), { ...defaults(F.evento), ...preset }, d => {
    d.estado = 'Programado'; if (d.hIni && !d.hFin) d.hFin = D.mtime(D.tmin(d.hIni) + 60);
    upsert('eventos', d); const sol = solapes().has(byId('eventos', d.id)?.id); toast(sol ? '⚠️ Guardado, pero se cruza con otro compromiso' : 'Compromiso guardado ✓'); rerender();
  }, { okTxt: 'Guardar' });
}
function solapes() {
  const out = new Set(); const evs = S.eventos.filter(e => e.estado === 'Programado' && e.hIni && e.hFin);
  for (let i = 0; i < evs.length; i++) for (let j = i + 1; j < evs.length; j++) {
    const a = evs[i], b = evs[j]; if (a.fecha !== b.fecha) continue;
    if (D.tmin(a.hIni) < D.tmin(b.hFin) && D.tmin(b.hIni) < D.tmin(a.hFin)) { out.add(a.id); out.add(b.id); }
  }
  return out;
}
function capturar(txt) {
  if (!txt.trim()) return;
  upsert('bandeja', { desc: txt.trim(), fecha: D.today(), estado: 'Sin procesar', tipo: '' }); toast('Guardado en la bandeja ✓'); rerender();
}
function procesarBandeja(id) {
  const b = byId('bandeja', id);
  Modal.open(`<div class="sheet-h"><h3>¿Qué es esto?</h3><button class="x" data-x="c">✕</button></div><p class="quote">${esc(b.desc)}</p>
    <div class="grid-opts">
      <button class="opt" data-to="tarea">✅<b>Tarea</b><small>Algo que debo hacer</small></button>
      <button class="opt" data-to="evento">📅<b>Compromiso</b><small>Tiene fecha y hora</small></button>
      <button class="opt" data-to="objetivo">🎯<b>Objetivo del mes</b><small>Una meta</small></button>
      <button class="opt" data-to="proyecto">📁<b>Proyecto</b><small>Varios pasos</small></button>
      <button class="opt" data-to="habito">🔥<b>Hábito</b><small>Algo repetitivo</small></button>
      <button class="opt" data-to="diario">📖<b>Diario</b><small>Idea o aprendizaje</small></button>
      <button class="opt" data-to="descartar">🗑️<b>Descartar</b><small>Ya no aplica</small></button>
    </div>`, el => {
    el.onclick = e => {
      if (e.target.closest('[data-x]')) return Modal.close();
      const o = e.target.closest('[data-to]'); if (!o) return; const to = o.dataset.to; Modal.close();
      const done = (destino, idc) => { b.estado = destino === 'Descartado' ? 'Descartado' : 'Procesado'; b.destino = destino; b.idCreado = idc || ''; b.procesado = D.today(); save(); rerender(); };
      if (to === 'tarea') nuevaTarea({ desc: b.desc, limite: b.limite || '', area: b.area || '' }, t => { done('Tarea', t.id); });
      if (to === 'evento') { const d = { ...defaults(F.evento), titulo: b.desc, fecha: b.limite || D.today() }; Wizard.open('Nuevo compromiso', wizSteps(F.evento), d, x => { x.estado = 'Programado'; const ev = upsert('eventos', x); done('Agenda', ev.id); toast('Compromiso guardado ✓'); }); }
      if (to === 'objetivo') { asistenteMensual({ titulo: b.desc }); done('Objetivo'); }
      if (to === 'proyecto') { nuevoProyecto({ nombre: b.desc }); done('Proyecto'); }
      if (to === 'habito') { nuevoHabito({ nombre: b.desc }); done('Hábito'); }
      if (to === 'diario') { Wizard.open('Diario', wizSteps(F.diario), { ...defaults(F.diario), tipo: 'Idea', titulo: b.desc.slice(0, 60), aprendizaje: b.desc }, x => { const e2 = upsert('diario', x); done('Diario', e2.id); toast('Guardado en el diario ✓'); }); }
      if (to === 'descartar') done('Descartado');
    };
  });
}
function nuevaEntradaDiario(preset = {}) {
  Wizard.open('Diario de aprendizaje', wizSteps(F.diario), { ...defaults(F.diario), ...preset }, async d => {
    const e = upsert('diario', d); toast('Entrada guardada ✓'); rerender();
    if (d.proxima && await confirmBox(`¿Crear la tarea «${esc(d.proxima)}» para mañana?`, 'Sí, crear')) { upsert('tareas', normalizarTarea({ desc: d.proxima, fecha: D.add(D.today(), 1), prio: 'Media', dur: S.cfg.durDef, obs: `Del diario: ${d.titulo}` })); e.accionCreada = 'Sí'; save(); rerender(); }
  }, { okTxt: 'Guardar' });
}
function nuevaDecision() {
  Wizard.open('Registrar decisión', wizSteps(F.decision), defaults(F.decision), d => { d.estado = 'Abierta'; upsert('decisiones', d); toast('Decisión registrada ✓'); rerender(); });
}

/* ---------- Rituales ---------- */
async function planearDia(f = D.today()) {
  // 1. horas disponibles
  const dia = S.dias[f] || {};
  const h = await promptBox(`Planear ${D.long(f)}`, [
    { k: 'horas', l: '¿Cuántas horas tienes disponibles para tus tareas?', t: 'num', h: `Según tu jornada: ${horasDisponibles(f).toFixed(1)} h` },
    { k: 'animo', l: '¿Con cuánta energía empiezas? (1-5)', t: 'range', min: 1, max: 5 },
  ], { horas: dia.horas ?? horasDisponibles(f).toFixed(1), animo: dia.animoIni || 3 });
  if (!h) return;
  S.dias[f] = { ...dia, horas: h.horas, animoIni: h.animo }; save();
  // 2. pendientes de días pasados
  const venc = S.tareas.filter(t => T.abierta(t) && t.fecha && t.fecha < f);
  if (venc.length) await elegirLista(`Tienes ${venc.length} tarea(s) de días anteriores. ¿Cuáles pasas a hoy?`, venc, t => `${esc(t.desc)} <small>(${D.short(t.fecha)})</small>`, true, 'Pasar a hoy').then(sel => {
    if (sel) sel.forEach(t => T.aplazar(t, f, 'Traslado diario'));
  });
  // 3. sugerir tareas de objetivos sin tareas abiertas
  // 4. tres prioridades
  await elegirPrioridades(f);
  // 5. resumen
  const r = resumenDia(f); const hab = H.hoyProgramados(f).length;
  toast(`Día planeado: ${r.prev} tareas (${r.planH.toFixed(1)} h de ${r.disp.toFixed(1)} h) y ${hab} hábito(s). ¡A darle! 💪`, 4200);
  if (r.carga > 1) setTimeout(() => toast(`⚠️ Tienes ${pct(r.carga)} de carga. Considera mover algo a otro día.`, 4500), 4300);
  rerender();
}
function elegirLista(titulo, items, lbl, preAll = false, ok = 'Aceptar', max = 0) {
  return new Promise(res => {
    Modal.open(`<div class="sheet-h"><h3>${titulo}</h3><button class="x" data-x="c">✕</button></div>
      ${max ? `<p class="muted">Elige hasta ${max}.</p>` : ''}
      <div class="checklist">${items.map((t, i) => `<label class="chk"><input type="checkbox" value="${i}" ${preAll ? 'checked' : ''}><span>${lbl(t)}</span></label>`).join('') || '<p class="muted">No hay elementos.</p>'}</div>
      <div class="row end sheet-f"><button class="btn ghost" data-x="c">Omitir</button><button class="btn gold" data-x="ok">${ok}</button></div>`, el => {
      if (max) el.addEventListener('change', e => { const on = $$('input:checked', el); if (on.length > max) { e.target.checked = false; toast(`Máximo ${max}`); } });
      el.onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; const sel = $$('input:checked', el).map(x => items[Number(x.value)]); Modal.close(); res(b.dataset.x === 'ok' ? sel : null); };
    }, { sticky: true });
  });
}
async function elegirPrioridades(f = D.today()) {
  const ts = T.delDia(f).filter(T.abierta).sort((a, b) => T.imp(b) * 10 + T.urg(b) - (T.imp(a) * 10 + T.urg(a)));
  if (!ts.length) { toast('Primero agrega tareas para el día.'); return; }
  const cur = (S.dias[f] || {}).p || [];
  const sel = await elegirLista('Elige tus 3 prioridades del día (las de mayor impacto)', ts, t => `${esc(t.desc)} ${badge(t.prio || 'Media')}${t.objetivoId ? ' <small>🎯</small>' : ''}`, false, 'Guardar prioridades', 3);
  if (!sel) return;
  S.dias[f] = { ...(S.dias[f] || {}), p: sel.map(t => t.id) }; save(); rerender();
  void cur;
}
async function cerrarDia(f = D.today()) {
  const dia = S.dias[f] || {}; const r = resumenDia(f);
  const steps = [
    { t: 'info', q: `Cierre de ${D.long(f)}`, h: `Completaste <b>${r.comp} de ${r.prev}</b> tareas (${pct(r.cumpl)}). Respondamos 5 preguntas rápidas para aprender del día.` },
    { k: 'logre', l: '¿Qué logré?', t: 'area', q: '¿Qué lograste hoy?', def: T.delDia(f).filter(t => t.estado === 'Completada').map(t => '• ' + t.desc).join('\n') },
    { k: 'pendiente', l: '¿Qué quedó pendiente?', t: 'area', q: '¿Qué quedó pendiente?', def: T.delDia(f).filter(T.abierta).map(t => '• ' + t.desc).join('\n') },
    { k: 'obstaculo', l: '¿Qué obstáculo encontré?', t: 'area', q: '¿Qué obstáculo encontraste?' },
    { k: 'aprendi', l: '¿Qué aprendí?', t: 'area', q: '¿Qué aprendiste hoy?' },
    { k: 'manana', l: '¿Qué debo hacer mañana?', t: 'area', q: '¿Qué es lo más importante para mañana?', h: 'Cada línea se puede convertir en una tarea de mañana.' },
    { k: 'animo', l: 'Ánimo', t: 'range', min: 1, max: 5, def: 3, q: '¿Cómo te sentiste hoy? (1 a 5)' },
    { k: 'gratitud', l: 'Gratitud', t: 'area', q: '¿Por qué estás agradecido hoy?' },
  ];
  Wizard.open('Cierre del día', steps, { ...dia }, async d => {
    S.dias[f] = { ...dia, ...d, cerrado: nowStamp() }; save();
    const pend = T.delDia(f).filter(T.abierta);
    if (pend.length) {
      const sel = await elegirLista(`Quedaron ${pend.length} tarea(s) abiertas. ¿Cuáles pasan a mañana?`, pend, t => esc(t.desc), true, 'Pasar a mañana');
      if (sel) { let motivo = ''; const m = await promptBox('¿Por qué no se hicieron?', [{ k: 'motivo', l: 'Motivo principal', t: 'sel', o: 'motivos', chips: true }], {}); if (m) motivo = m.motivo; sel.forEach(t => T.aplazar(t, D.add(f, 1), motivo)); }
    }
    const habPend = H.hoyProgramados(f).filter(h => !H.reg(h, f));
    if (habPend.length) {
      const sel = await elegirLista('¿Cuáles de estos hábitos cumpliste hoy?', habPend, h => esc(h.nombre), false, 'Registrar');
      if (sel) { habPend.forEach(h => H.setReg(h, f, sel.includes(h) ? 'C' : 'N')); }
    }
    if (d.manana) {
      const lines = d.manana.split('\n').map(x => x.replace(/^[•\-*\s]+/, '').trim()).filter(Boolean).filter(x => !S.tareas.some(t => t.fecha === D.add(f, 1) && t.desc === x));
      if (lines.length) { const sel = await elegirLista('¿Crear estas tareas para mañana?', lines, x => esc(x), true, 'Crear');
        if (sel) sel.forEach(x => upsert('tareas', parseRapida(x, D.add(f, 1)))); }
    }
    if (d.aprendi && await confirmBox('¿Guardar lo que aprendiste en tu Diario de aprendizaje?', 'Sí, guardar')) upsert('diario', { fecha: f, tipo: 'Aprendizaje', titulo: d.aprendi.split('\n')[0].slice(0, 70), aprendizaje: d.aprendi, autoeval: d.animo });
    toast('Día cerrado. ¡Descansa! 🌙', 3500); rerender();
  }, { okTxt: 'Cerrar el día' });
}
