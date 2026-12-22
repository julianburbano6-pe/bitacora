// Mi Rumbo · pantallas: Proyectos, Kanban, Agenda, Bandeja, Diario, Enfoque, Estadísticas, Revisiones.
'use strict';

/* ================= PROYECTOS ================= */
function proyCard(p) {
  const av = P.avance(p), pr = P.previsto(p), sal = P.salud(p);
  const prox = P.tareas(p).filter(T.abierta).sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9'))[0];
  return `<div class="obj" data-a="go" data-to="#/proyecto?id=${p.id}"><div class="obj-h"><small>${esc(p.cat || '')} · ${p.inicio ? D.short(p.inicio) : ''} → ${p.limite ? D.short(p.limite) : ''}</small>${badge(sal)}</div>
    <b>${esc(p.nombre)}</b>${Chart.bar(av, pr)}
    <div class="obj-f"><span><b class="gold-t">${pct(av)}</b> · previsto ${pct(pr)}</span><span>${P.tareas(p).filter(t => t.estado === 'Completada').length}/${P.tareas(p).length} tareas · ${P.hitos(p).filter(h => h.estado === 'Completado').length}/${P.hitos(p).length} hitos</span></div>
    ${prox ? `<div class="obj-n">▶ ${esc(prox.desc)} <small>${D.short(prox.fecha)}</small></div>` : p.proxima ? `<div class="obj-n">▶ ${esc(p.proxima)}</div>` : ''}</div>`;
}
V.proyectos = q => {
  const ver = q.ver || 'activos';
  const ps = S.proyectos.filter(p => ver === 'todos' ? true : ver === 'cerrados' ? ['Completado', 'Cancelado'].includes(p.estado) : !['Completado', 'Cancelado'].includes(p.estado));
  const act = S.proyectos.filter(p => p.estado === 'Activo'); const sal = s => act.filter(p => P.salud(p) === s).length;
  const glob = act.length ? act.reduce((a, p) => a + P.avance(p) * (PRIO_PESO[p.prio] || 1), 0) / act.reduce((a, p) => a + (PRIO_PESO[p.prio] || 1), 0) : null;
  return `<div class="page-h"><h1>Proyectos</h1><div class="row">${btn('▦ Kanban', 'go', { to: '#/kanban' }, 'ghost')}${btn('＋ Nuevo proyecto', 'newProy')}</div></div>
  <div class="tiles">${tile('Activos', act.length)}${tile('Al día', sal('Al día'))}${tile('En riesgo', sal('En riesgo'), '', sal('En riesgo') ? 'wine-tile' : '')}${tile('Atrasados', sal('Atrasado'), '', sal('Atrasado') ? 'wine-tile' : '')}${tile('Estancados', sal('Estancado'))}${tile('Avance global', pct(glob), 'ponderado por prioridad')}${tile('Completados', S.proyectos.filter(p => p.estado === 'Completado').length)}</div>
  <div class="tabs">${[['activos', 'En marcha'], ['cerrados', 'Cerrados'], ['todos', 'Todos']].map(([k, l]) => `<a class="${ver === k ? 'on' : ''}" href="#/proyectos?ver=${k}">${l}</a>`).join('')}</div>
  ${ps.length ? `<div class="grid-cards">${ps.map(proyCard).join('')}</div>` : card('', empty('Un proyecto agrupa tareas e hitos con fecha de entrega. La app calcula su avance y te avisa si va atrasado.', btn('＋ Crear proyecto', 'newProy')))}`;
};
ACT.newProy = () => nuevoProyecto();
V.proyecto = q => {
  const p = byId('proyectos', q.id); if (!p) return empty('Proyecto no encontrado.');
  const tab = q.tab || 'tareas'; const ts = P.tareas(p); const hs = S.hitos.filter(h => h.proyectoId === p.id);
  const av = P.avance(p), pr = P.previsto(p);
  const tabs = `<div class="tabs">${[['tareas', 'Tareas'], ['hitos', 'Hitos'], ['kanban', 'Kanban'], ['crono', 'Cronograma']].map(([k, l]) => `<a class="${tab === k ? 'on' : ''}" href="#/proyecto?id=${p.id}&tab=${k}">${l}</a>`).join('')}</div>`;
  let body = '';
  if (tab === 'tareas') body = card('', (ts.filter(T.abierta).sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9')).map(t => taskRow(t, { showDate: true })).join('') || '<p class="muted">Sin tareas abiertas.</p>') + (ts.filter(t => t.estado === 'Completada').length ? `<details class="done-list"><summary>Completadas (${ts.filter(t => t.estado === 'Completada').length})</summary>${ts.filter(t => t.estado === 'Completada').map(t => taskRow(t, { showDate: true })).join('')}</details>` : ''), btn('＋ Tarea', 'newTask', { p: p.id, o: p.objetivoId || '' }, 'ghost sm'));
  if (tab === 'hitos') body = card('', hs.length ? hs.sort((a, b) => (a.limite || '9').localeCompare(b.limite || '9')).map(h => `<div class="hito ${h.estado === 'Completado' ? 'done' : ''}"><button class="chk-b ${h.estado === 'Completado' ? 'on' : ''}" data-a="hitoComp" data-id="${h.id}">${h.estado === 'Completado' ? '✓' : ''}</button><div class="task-b" data-a="recEdit" data-ent="hitos" data-id="${h.id}"><div class="task-t">${esc(h.nombre)} ${h.obligatorio === 'Sí' ? '<span class="tag wine">obligatorio</span>' : ''}</div><div class="task-m">${h.limite ? `<span>📅 ${D.short(h.limite)}</span>` : ''}<span>peso ${h.peso || 1}</span><span>${pct(P.hitoAvance(h))} por tareas</span>${h.limite && h.limite < D.today() && h.estado !== 'Completado' ? '<span class="tag wine">vencido</span>' : ''}${h.criterio ? `<span>✔ ${esc(h.criterio)}</span>` : ''}</div></div></div>`).join('') : '<p class="muted">Los hitos son los entregables importantes del proyecto.</p>', btn('＋ Hito', 'newHito', { id: p.id }, 'ghost sm'));
  if (tab === 'kanban') body = kanbanHTML(ts, p.id);
  if (tab === 'crono') body = card('', cronograma(p, ts, hs));
  return `<div class="page-h"><div>${ico('‹', 'go', { to: '#/proyectos' }, 'Volver')}<h1>${esc(p.nombre)}</h1></div><div class="row">${btn('✎ Editar', 'recEdit', { ent: 'proyectos', id: p.id }, 'ghost')}</div></div>
  ${card('', `<div class="anual-top">${Chart.ring(av, 110, 'avance')}<div class="anual-t">${badge(P.salud(p))} ${badge(p.prio || 'Media')}<p>${Chart.bar(av, pr)}<small>Avance ${pct(av)} · previsto ${pct(pr)} · desviación ${pr == null ? '—' : ((av - pr) * 100).toFixed(0) + ' pts'} · ${p.limite ? (D.diff(p.limite, D.today()) >= 0 ? `faltan ${D.diff(p.limite, D.today())} días` : `${-D.diff(p.limite, D.today())} días de retraso`) : ''}</small></p>
    ${p.resultado ? `<p>🎯 ${esc(p.resultado)}</p>` : ''}${p.objetivoId ? `<p>Aporta a: <a class="lnk" href="#/objetivo?id=${p.objetivoId}">${esc(nombreObj(p.objetivoId))}</a></p>` : ''}<p class="small muted">Avance calculado por ${esc(p.modalidad || 'Tareas')}${p.presupuesto ? ` · presupuesto ${fmtNum(num(p.presupuesto))}` : ''}</p></div></div>`)}
  ${tabs}${body}`;
};
ACT.newHito = d => nuevoHito(d.id);
ACT.hitoComp = d => { const h = byId('hitos', d.id); h.estado = h.estado === 'Completado' ? 'Pendiente' : 'Completado'; h.completado = h.estado === 'Completado' ? D.today() : ''; h.mod = nowStamp(); save(); toast(h.estado === 'Completado' ? '🏁 Hito cumplido' : 'Hito reabierto'); rerender(); };
function cronograma(p, ts, hs) {
  const items = [...hs.map(h => ({ l: '◆ ' + h.nombre, a: h.limite, b: h.limite, c: h.estado === 'Completado' ? 'ok' : 'hit' })), ...ts.map(t => ({ l: t.desc, a: t.fecha, b: t.limite && t.limite > t.fecha ? t.limite : t.fecha, c: t.estado === 'Completada' ? 'ok' : T.vencida(t) ? 'late' : 'tk' }))].filter(x => x.a).sort((x, y) => x.a.localeCompare(y.a));
  const a = [p.inicio, ...items.map(x => x.a)].filter(Boolean).sort()[0] || D.today(); const b = [p.limite, ...items.map(x => x.b)].filter(Boolean).sort().pop() || D.add(a, 30);
  const tot = Math.max(1, D.diff(b, a) + 1); const pos = f => (D.diff(f, a) / tot) * 100;
  if (!items.length) return '<p class="muted">Agrega tareas o hitos con fecha para ver el cronograma.</p>';
  return `<div class="gantt"><div class="g-h"><span>${D.short(a)}</span><span>${D.short(b)}</span></div>${items.map(x => `<div class="g-r"><span class="g-l" title="${esc(x.l)}">${esc(x.l)}</span><div class="g-t"><i class="${x.c}" style="left:${pos(x.a)}%;width:${Math.max(1.2, (D.diff(x.b, x.a) + 1) / tot * 100)}%"></i>${D.inRange(D.today(), a, b) ? `<em style="left:${pos(D.today())}%"></em>` : ''}</div></div>`).join('')}</div>`;
}
const KCOLS = ['Pendiente', 'En curso', 'Bloqueada', 'Completada'];
function kanbanHTML(ts, pid) {
  const lim = D.add(D.today(), -14);
  return `<div class="kanban">${KCOLS.map(c => { const items = ts.filter(t => (c === 'Pendiente' ? ['Pendiente', 'Pospuesta'].includes(t.estado) : t.estado === c) && (c !== 'Completada' || (t.finalizada || '') >= lim)); return `<div class="kcol" data-drop="${c}"><div class="kcol-h">${c} <span>${items.length}</span></div>${items.map(t => `<div class="kcard ${T.vencida(t) ? 'late' : ''}" draggable="true" data-drag="${t.id}"><div data-a="tEdit" data-id="${t.id}"><b>${esc(t.desc)}</b><small>${t.fecha ? D.short(t.fecha) : ''} ${t.proyectoId && !pid ? '· ' + esc(nombreProy(t.proyectoId)) : ''}</small></div><div class="kbtns">${KCOLS.indexOf(c) > 0 ? `<button data-a="kMove" data-id="${t.id}" data-c="${KCOLS[KCOLS.indexOf(c) - 1]}">‹</button>` : '<span></span>'}${KCOLS.indexOf(c) < 3 ? `<button data-a="kMove" data-id="${t.id}" data-c="${KCOLS[KCOLS.indexOf(c) + 1]}">›</button>` : ''}</div></div>`).join('')}</div>`; }).join('')}</div><p class="muted small">Arrastra las tarjetas (computador) o usa ‹ › (celular). En Completada se ven las de los últimos 14 días.</p>`;
}
ACT.kMove = d => { const t = byId('tareas', d.id); if (d.c === 'Completada') return completarTarea(t.id); t.estado = d.c; if (t.finalizada) t.finalizada = ''; t.mod = nowStamp(); save(); rerender(); };
V.kanban = q => {
  const pid = q.p || ''; const ts = S.tareas.filter(t => (!pid || t.proyectoId === pid) && t.estado !== 'Cancelada');
  return `<div class="page-h"><h1>Tablero Kanban</h1><select data-change="kanbanP"><option value="">(Todos los proyectos)</option>${S.proyectos.map(p => `<option value="${p.id}" ${p.id === pid ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></div>${kanbanHTML(ts, pid)}`;
};

/* ================= AGENDA / CALENDARIO ================= */
V.agenda = q => {
  const mk = q.m || D.monthKey(q.f || D.today()); const sel = q.f || D.today(); const [a, b] = D.monthRange(mk);
  const hoy = D.today(); const evs = S.eventos; const sol = solapes();
  const prog = evs.filter(e => e.estado === 'Programado');
  const first = D.dow(a); const days = D.diff(b, a) + 1;
  const dayEv = f => evs.filter(e => e.fecha === f && e.estado !== 'Cancelado'); const dayT = f => S.tareas.filter(t => t.fecha === f && t.estado !== 'Cancelada');
  const lista = [...dayEv(sel).map(e => ({ h: e.hIni || '', html: `<div class="ev ${e.estado === 'Realizado' ? 'done' : ''} ${sol.has(e.id) ? 'warn' : ''}"><div data-a="evEdit" data-id="${e.id}"><b>${e.hIni || '—'}${e.hFin ? '–' + e.hFin : ''} · ${esc(e.titulo)}</b><span>${esc(e.tipo || '')}${e.lugar ? ' · ' + esc(e.lugar) : ''}${sol.has(e.id) ? ' · ⚠ se cruza' : ''}</span></div><div class="row">${e.estado === 'Programado' ? ico('✓', 'evDone', { id: e.id }, 'Realizado') + ico('⇥', 'evRepro', { id: e.id }, 'Reprogramar') : badge(e.estado)}</div></div>` })),
    ...dayT(sel).map(t => ({ h: t.hIni || '99', html: taskRow(t) }))].sort((x, y) => x.h.localeCompare(y.h));
  return `<div class="page-h"><h1>Agenda y calendario</h1>${btn('＋ Compromiso', 'newEv', { f: sel })}</div>
  <div class="tiles">${tile('Hoy', prog.filter(e => e.fecha === hoy).length)}${tile('Próximos 7 días', prog.filter(e => e.fecha > hoy && D.diff(e.fecha, hoy) <= 7).length)}${tile('Próximos 30 días', prog.filter(e => e.fecha > hoy && D.diff(e.fecha, hoy) <= 30).length)}${tile('Vencidos / reprogramar', prog.filter(e => e.fecha < hoy).length + evs.filter(e => e.estado === 'Reprogramar').length, '', prog.some(e => e.fecha < hoy) ? 'wine-tile' : '')}${tile('Solapamientos', sol.size)}</div>
  <div class="cols"><div>${card(`<span class="cap">${D.monthName(mk)}</span>`, `<div class="cal big">${D.LETRAS.map(l => `<span class="cw">${l}</span>`).join('')}${[...Array(first - 1)].map(() => '<span></span>').join('')}${[...Array(days)].map((_, i) => { const f = D.add(a, i); const ne = dayEv(f).length, nt = dayT(f).length; const nd = dayT(f).filter(t => t.estado === 'Completada').length; return `<button class="cd ${f === hoy ? 'today' : ''} ${f === sel ? 'sel' : ''}" data-a="go" data-to="#/agenda?m=${mk}&f=${f}"><span>${i + 1}</span><span class="dots">${ne ? `<i class="de">${ne}</i>` : ''}${nt ? `<i class="dt ${nd === nt ? 'ok' : ''}">${nt}</i>` : ''}</span></button>`; }).join('')}</div><p class="legend small"><i class="de">n</i> compromisos <i class="dt">n</i> tareas</p>`,
    `${ico('‹', 'go', { to: `#/agenda?m=${D.monthKey(D.add(a, -1))}` }, 'Mes anterior')}${ico('›', 'go', { to: `#/agenda?m=${D.monthKey(D.add(b, 1))}` }, 'Mes siguiente')}`)}</div>
  <div>${card(D.long(sel), (lista.map(x => x.html).join('') || '<p class="muted">Nada para este día.</p>') + `<div class="row gap">${btn('＋ Compromiso', 'newEv', { f: sel }, 'ghost sm')}${btn('＋ Tarea', 'newTask', { f: sel }, 'ghost sm')}</div>`)}
    ${card('Próximos compromisos', prog.filter(e => e.fecha >= hoy).sort((x, y) => (x.fecha + (x.hIni || '')).localeCompare(y.fecha + (y.hIni || ''))).slice(0, 10).map(e => `<div class="ev" data-a="evEdit" data-id="${e.id}"><b>${esc(e.titulo)}</b><span>${D.long(e.fecha)}${e.hIni ? ' · ' + e.hIni : ''}</span></div>`).join('') || '<p class="muted">Sin compromisos.</p>')}</div></div>`;
};
ACT.evDone = d => { const e = byId('eventos', d.id); e.estado = 'Realizado'; e.mod = nowStamp(); save(); toast('Marcado como realizado'); rerender(); };
ACT.evRepro = d => { const e = byId('eventos', d.id); Form.open('Reprogramar compromiso', [{ k: 'fecha', l: 'Nueva fecha', t: 'date', req: true }, { k: 'hIni', l: 'Hora inicio', t: 'time' }, { k: 'hFin', l: 'Hora fin', t: 'time' }], e, x => { Object.assign(e, x, { estado: 'Programado', mod: nowStamp() }); save(); rerender(); }); };

/* ================= BANDEJA ================= */
V.bandeja = q => {
  const ver = q.ver || 'sin'; const bs = S.bandeja.filter(b => ver === 'sin' ? b.estado === 'Sin procesar' : b.estado !== 'Sin procesar').sort((a, b) => (b.creado || '').localeCompare(a.creado || ''));
  return `<div class="page-h"><h1>Bandeja de entrada</h1></div>
  <p class="muted">Saca las cosas de tu cabeza: anota todo aquí rápido y luego decide qué es cada una.</p>
  ${card('', `<form class="qa" data-form="captura"><input name="t" placeholder="Escribe una idea, pendiente o compromiso…" autocomplete="off"><button class="btn gold sm">Guardar</button></form>`)}
  <div class="tiles">${tile('Sin procesar', S.bandeja.filter(b => b.estado === 'Sin procesar').length)}${tile(`Con más de ${S.cfg.diasBandeja} días`, S.bandeja.filter(b => b.estado === 'Sin procesar' && D.diff(D.today(), b.fecha || D.today()) >= S.cfg.diasBandeja).length)}</div>
  <div class="tabs"><a class="${ver === 'sin' ? 'on' : ''}" href="#/bandeja">Sin procesar</a><a class="${ver !== 'sin' ? 'on' : ''}" href="#/bandeja?ver=hechos">Procesados</a></div>
  ${card('', bs.length ? bs.map(b => `<div class="ent"><div data-a="recEdit" data-ent="bandeja" data-id="${b.id}"><small>${D.short(b.fecha)} · hace ${D.diff(D.today(), b.fecha || D.today())} días${b.destino ? ' · → ' + esc(b.destino) : ''}</small><b>${esc(b.desc)}</b></div>${b.estado === 'Sin procesar' ? btn('Procesar ›', 'banProc', { id: b.id }, 'gold sm') : badge(b.estado)}</div>`).join('') : '<p class="muted">Bandeja vacía. 🧘</p>')}`;
};
ACT.banProc = d => procesarBandeja(d.id);

/* ================= DIARIO Y DECISIONES ================= */
V.diario = q => {
  const tab = q.tab || 'diario';
  const tabs = `<div class="tabs"><a class="${tab === 'diario' ? 'on' : ''}" href="#/diario">Diario de aprendizaje</a><a class="${tab === 'decisiones' ? 'on' : ''}" href="#/diario?tab=decisiones">Decisiones</a></div>`;
  if (tab === 'decisiones') {
    const ds = S.decisiones.slice().sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    return `<div class="page-h"><h1>Diario</h1>${btn('＋ Registrar decisión', 'newDec')}</div>${tabs}
    <div class="tiles">${tile('Abiertas', ds.filter(d => d.estado !== 'Evaluada').length)}${tile('Revisión pendiente', ds.filter(d => d.estado !== 'Evaluada' && d.revision && d.revision <= D.today()).length, '', ds.some(d => d.estado !== 'Evaluada' && d.revision && d.revision <= D.today()) ? 'wine-tile' : '')}</div>
    ${card('', ds.length ? ds.map(d => `<div class="ent" data-a="recEdit" data-ent="decisiones" data-id="${d.id}"><small>${D.short(d.fecha)} · revisar ${d.revision ? D.short(d.revision) : '—'}</small><b>${esc(d.decision)}</b><span>${badge(d.estado)} ${esc(d.motivo || '').slice(0, 120)}</span>${d.estado !== 'Evaluada' && d.revision && d.revision <= D.today() ? `<span class="wine-t">⏰ Toca evaluar: ¿qué resultado tuvo?</span>` : ''}</div>`).join('') : empty('Documenta decisiones importantes, sus alternativas y luego evalúa el resultado. Así aprendes a decidir mejor.'))}`;
  }
  const txt = (q.s || '').toLowerCase(); const tipo = q.t || '';
  const es = S.diario.filter(e => (!tipo || e.tipo === tipo) && (!txt || JSON.stringify(e).toLowerCase().includes(txt))).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  const mk = D.monthKey(D.today()); const delMes = S.diario.filter(e => D.monthKey(e.fecha || '') === mk);
  const preguntas = ['¿Qué aprendí hoy?', '¿Qué hice mejor que ayer?', '¿Qué error cometí y qué me enseñó?', '¿Qué haría distinto?', '¿Qué conocimiento nuevo puedo aplicar mañana?'];
  return `<div class="page-h"><h1>Diario</h1>${btn('＋ Nueva entrada', 'newDiario')}</div>${tabs}
  <div class="cols"><div>
    ${card('', `<form class="qa" data-form="buscarDiario"><input name="s" value="${esc(q.s || '')}" placeholder="Buscar por palabra…"><select name="t"><option value="">Todos los tipos</option>${S.listas.tiposDiario.map(t => `<option ${t === tipo ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><button class="btn ghost sm">Buscar</button></form>`)}
    ${es.length ? es.map(e => `<div class="card ent diary" data-a="recEdit" data-ent="diario" data-id="${e.id}"><small>${D.long(e.fecha)} · ${esc(e.tipo)} ${e.autoeval ? '· ' + '★'.repeat(e.autoeval) : ''}</small><b class="gold-t">${esc(e.titulo)}</b>${e.aprendizaje ? `<p>${esc(e.aprendizaje)}</p>` : ''}${e.error ? `<p><b>Dificultad:</b> ${esc(e.error)}</p>` : ''}${e.solucion ? `<p><b>Solución:</b> ${esc(e.solucion)}</p>` : ''}${e.aplicare ? `<p><b>Lo aplicaré:</b> ${esc(e.aplicare)}</p>` : ''}</div>`).join('') : card('', empty('Tu biblioteca de aprendizajes, logros y reflexiones.', btn('Escribir la primera', 'newDiario')))}
  </div><div>
    ${card('Preguntas para reflexionar', `<ol class="preg">${preguntas.map(p => `<li data-a="newDiario" data-t="${esc(p)}">${p}</li>`).join('')}</ol>`)}
    ${card(`Resumen de ${D.monthName(mk)}`, Chart.bars(S.listas.tiposDiario.map(t => ({ l: t.slice(0, 9), v: delMes.filter(e => e.tipo === t).length })).filter(x => x.v), 120, v => String(v)) + `<p class="small">${delMes.length} entradas este mes</p>`)}
  </div></div>`;
};
ACT.newDiario = d => nuevaEntradaDiario(d.t ? { titulo: '', aprendizaje: '' } : {});
ACT.newDec = () => nuevaDecision();

/* ================= ENFOQUE ================= */
let POMO = { fin: 0, modo: 'trabajo', h: null, tid: null, min: 25, desc: 5 };
function tareaEnfoque(id) {
  if (id) return byId('tareas', id);
  const hoy = D.today(); const pr = ((S.dias[hoy] || {}).p || []).map(x => byId('tareas', x)).filter(t => t && T.abierta(t));
  if (pr.length) return pr[0];
  return S.tareas.filter(t => T.abierta(t) && (!t.fecha || t.fecha <= hoy)).sort((a, b) => (T.imp(b) * 10 + T.urg(b)) - (T.imp(a) * 10 + T.urg(a)))[0];
}
V.enfoque = q => {
  const t = tareaEnfoque(q.id); const abiertas = S.tareas.filter(x => T.abierta(x));
  const quad = { 'Hacer ya': [], 'Programar': [], 'Delegar o agilizar': [], 'Reconsiderar': [] }; abiertas.forEach(x => quad[T.cuadrante(x)].push(x));
  const run = POMO.fin > Date.now();
  return `<div class="page-h"><h1>Modo enfoque</h1></div>
  <div class="cols"><div>${card('', t ? `<div class="focus"><small>UNA SOLA COSA</small><h2 class="gold-t">${esc(t.desc)}</h2>
    <p class="muted">${t.resultado ? '🎯 ' + esc(t.resultado) + ' · ' : ''}⏱ ${T.dur(t)} min · ${badge(t.prio || 'Media')} ${badge(T.cuadrante(t))}${t.proyectoId ? ' · 📁 ' + esc(nombreProy(t.proyectoId)) : ''}${t.limite ? ' · vence ' + D.short(t.limite) : ''}</p>
    <div class="pomo"><div class="pomo-t" id="pomoT">${run ? '' : pad(POMO.min) + ':00'}</div><div class="pomo-m">${run ? (POMO.modo === 'trabajo' ? 'Enfocado…' : 'Descanso') : 'Pomodoro'}</div>
      <div class="row center gap">${run ? btn('■ Detener', 'pomoStop', {}, 'ghost') : btn(`▶ Empezar ${POMO.min} min`, 'pomoGo', { id: t.id })}${['15', '25', '45', '60'].map(m => `<button class="chip ${POMO.min == m ? 'on' : ''}" data-a="pomoMin" data-m="${m}">${m}</button>`).join('')}</div></div>
    <div class="row center gap">${btn('✓ Completada', 'focusDone', { id: t.id })}${btn('Siguiente ›', 'focusNext', { id: t.id }, 'ghost')}</div></div>` : empty('No tienes tareas abiertas. ¡Bien hecho! 🎉'))}</div>
  <div>${card('Matriz de prioridades (importancia × urgencia)', `<div class="matrix">${Object.entries(quad).map(([k, v]) => `<div class="mq mq-${k.split(' ')[0].toLowerCase()}"><b>${k}</b><small>${{ 'Hacer ya': 'Importante y urgente', 'Programar': 'Importante, no urgente', 'Delegar o agilizar': 'Urgente, poco importante', 'Reconsiderar': 'Ni urgente ni importante' }[k]}</small>${v.slice(0, 6).map(x => `<div class="mt" data-a="go" data-to="#/enfoque?id=${x.id}">${esc(x.desc)}</div>`).join('')}${v.length > 6 ? `<small>+${v.length - 6} más</small>` : ''}</div>`).join('')}</div><p class="muted small">Clasificación automática: importancia por prioridad, urgencia por fecha límite (puedes fijarlas a mano al editar).</p>`)}</div></div>`;
};
ACT.pomoMin = d => { POMO.min = Number(d.m); rerender(); };
ACT.pomoGo = d => { POMO.fin = Date.now() + POMO.min * 60000; POMO.modo = 'trabajo'; POMO.tid = d.id; if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); rerender(); };
ACT.pomoStop = () => { POMO.fin = 0; rerender(); };
ACT.focusDone = d => { completarTarea(d.id); setTimeout(() => { location.hash = '#/enfoque'; }, 50); };
ACT.focusNext = d => { const abiertas = S.tareas.filter(t => T.abierta(t) && (!t.fecha || t.fecha <= D.today())).sort((a, b) => (T.imp(b) * 10 + T.urg(b)) - (T.imp(a) * 10 + T.urg(a))); const i = abiertas.findIndex(t => t.id === d.id); const n = abiertas[(i + 1) % abiertas.length]; if (n) location.hash = `#/enfoque?id=${n.id}`; };
function pomoTick() {
  const el = $('#pomoT'); if (!POMO.fin) return;
  const left = POMO.fin - Date.now();
  if (left <= 0) {
    const was = POMO.modo; POMO.modo = was === 'trabajo' ? 'descanso' : 'trabajo';
    notificar(was === 'trabajo' ? '⏰ ¡Tiempo! Toma un descanso de 5 minutos.' : '▶ Descanso terminado. ¡De vuelta al enfoque!');
    if (was === 'trabajo') { POMO.fin = Date.now() + POMO.desc * 60000; const t = byId('tareas', POMO.tid); if (t) { t.durReal = (Number(t.durReal) || 0) + POMO.min; save(); } } else POMO.fin = 0;
    if (location.hash.startsWith('#/enfoque')) rerender(); return;
  }
  if (el) el.textContent = `${pad(Math.floor(left / 60000))}:${pad(Math.floor(left / 1000) % 60)}`;
}

/* ================= ESTADÍSTICAS ================= */
V.stats = q => {
  const hoy = D.today(); const pre = q.r || '30';
  const rng = { '7': [D.add(hoy, -6), hoy], '30': [D.add(hoy, -29), hoy], mes: D.monthRange(D.monthKey(hoy)), anio: [`${hoy.slice(0, 4)}-01-01`, `${hoy.slice(0, 4)}-12-31`], sem: D.weekRange(D.weekKey(hoy)) }[pre] || [q.a, q.b];
  const [a, b] = rng; const cat = q.c || '', pid = q.p || '';
  const ts = S.tareas.filter(t => D.inRange(t.fecha, a, b) && t.estado !== 'Cancelada' && (!cat || t.cat === cat) && (!pid || t.proyectoId === pid));
  const tsHasta = ts.filter(t => t.fecha <= hoy); const comp = tsHasta.filter(t => t.estado === 'Completada');
  const pond = tsHasta.length ? comp.reduce((s, t) => s + (PRIO_PESO[t.prio] || 1), 0) / tsHasta.reduce((s, t) => s + (PRIO_PESO[t.prio] || 1), 0) : null;
  const hPlan = ts.reduce((s, t) => s + T.dur(t), 0) / 60; const hReal = ts.filter(t => num(t.durReal) != null).reduce((s, t) => s + Number(t.durReal), 0) / 60;
  const hEstConReal = ts.filter(t => num(t.durReal) != null).reduce((s, t) => s + T.dur(t), 0) / 60;
  const objP = S.objetivos.filter(o => { const [, f] = O.rango(o); return f && D.inRange(f, a, b); });
  const mens = S.objetivos.filter(o => o.nivel === 'Mensual' && o.periodo && D.inRange(`${o.periodo}-15`, D.add(a, -15), D.add(b, 15)));
  const an = O.principalAnual(); const hitP = S.hitos.filter(h => D.inRange(h.limite, a, b));
  const dias = Math.min(31, D.diff(b > hoy ? hoy : b, a) + 1); const serie = [...Array(Math.max(0, dias))].map((_, i) => { const f = D.add(a, i); const r = resumenDia(f); return { l: D.short(f), v: r.cumpl }; }).filter(x => x.v != null);
  const semanas = [...Array(8)].map((_, i) => { const m = D.add(D.mondayOf(hoy), (i - 7) * 7); return { l: D.short(m), v: indiceEjecucion(m, D.add(m, 6) > hoy ? hoy : D.add(m, 6)).idx }; });
  const porCat = S.listas.categorias.map(c => { const x = tsHasta.filter(t => t.cat === c); return { l: c.slice(0, 10), v: x.length ? x.filter(t => t.estado === 'Completada').length / x.length : null }; }).filter(x => x.v != null);
  const tiempoCat = S.listas.categorias.map(c => ({ l: c.slice(0, 10), v: comp.filter(t => t.cat === c).reduce((s, t) => s + (num(t.durReal) ?? T.dur(t)), 0) / 60 })).filter(x => x.v);
  const motivos = S.listas.motivos.map(m => ({ l: m.slice(0, 12), v: ts.filter(t => t.motivoAplaz === m).length })).filter(x => x.v);
  const hab = S.habitos.filter(h => h.estado !== 'Abandonado').map(h => ({ l: h.nombre.slice(0, 12), v: H.stats(h, a, b).cumpl })).filter(x => x.v != null);
  return `<div class="page-h"><h1>Estadísticas</h1></div>
  ${card('', `<form class="qa wrap" data-form="stats"><div class="chips">${[['sem', 'Esta semana'], ['7', '7 días'], ['30', '30 días'], ['mes', 'Este mes'], ['anio', 'Este año']].map(([k, l]) => `<button type="button" class="chip ${pre === k ? 'on' : ''}" data-a="go" data-to="#/stats?r=${k}">${l}</button>`).join('')}</div>
    <select name="c"><option value="">Todas las categorías</option>${S.listas.categorias.map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><select name="p"><option value="">Todos los proyectos</option>${S.proyectos.map(p => `<option value="${p.id}" ${p.id === pid ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select><input type="hidden" name="r" value="${esc(pre)}"><button class="btn ghost sm">Filtrar</button></form><small class="muted">Del ${D.long(a)} al ${D.long(b)}</small>`)}
  <h3 class="sec">Lo que hice (actividad)</h3>
  <div class="tiles">${tile('Tareas previstas', ts.length)}${tile('Completadas', comp.length)}${tile('Cumplimiento', pct(tsHasta.length ? comp.length / tsHasta.length : null))}${tile('Ponderado por prioridad', pct(pond))}${tile('Aplazadas al menos 1 vez', ts.filter(t => t.aplaz > 0).length)}${tile('Aplazamientos totales', ts.reduce((s, t) => s + (t.aplaz || 0), 0))}${tile('Vencidas (ahora)', S.tareas.filter(t => T.vencida(t)).length)}${tile('Horas planeadas', hPlan.toFixed(1))}${tile('Horas registradas', hReal.toFixed(1))}${tile('Real vs estimado', hEstConReal ? `${hReal - hEstConReal >= 0 ? '+' : ''}${(hReal - hEstConReal).toFixed(1)} h` : '—', '+ = tomó más tiempo')}${tile('Cumplimiento hábitos', pct(H.global(a, b)))}</div>
  <h3 class="sec">Lo que logré (resultados)</h3>
  <div class="tiles">${tile('Objetivos con fecha en el periodo', objP.length)}${tile('…alcanzados', objP.filter(o => o.estado === 'Alcanzado' || O.avance(o) >= 1).length)}${tile('Avance medio objetivos mensuales', pct(mens.length ? mens.reduce((s, o) => s + O.avance(o), 0) / mens.length : null))}${tile('Avance objetivo anual', pct(an ? O.avance(an) : null))}${tile('Ritmo anual', an && O.ritmo(an) != null ? O.ritmo(an).toFixed(2) + 'x' : '—', '1x = vas justo a tiempo')}${tile('Hitos del periodo', `${hitP.filter(h => h.estado === 'Completado').length}/${hitP.length}`)}</div>
  <div class="cols">
    <div>${card('Cumplimiento diario de tareas', Chart.line(serie))}${card('Índice de ejecución (últimas 8 semanas)', Chart.bars(semanas, 130))}${card('Cumplimiento por hábito', Chart.bars(hab, 130))}</div>
    <div>${card('Cumplimiento por categoría', Chart.bars(porCat, 130))}${card('Horas dedicadas por categoría', Chart.bars(tiempoCat, 130, v => v.toFixed(1) + 'h'))}${card('¿Por qué aplazo?', motivos.length ? Chart.bars(motivos, 130, v => String(v)) : '<p class="muted">Sin aplazamientos con motivo en el periodo.</p>')}</div>
  </div>
  <p class="muted small">El índice de ejecución combina tareas (${Math.round(S.cfg.pesoIdxTareas * 100)}%), hábitos (${Math.round(S.cfg.pesoIdxHabitos * 100)}%) y el ritmo de tus objetivos (${Math.round(S.cfg.pesoIdxObjetivos * 100)}%). Puedes cambiar los pesos en Ajustes.</p>`;
};

/* ================= REVISIONES ================= */
const PREG_REV = ['¿Qué salió bien y quiero repetir?', '¿Qué no salió como esperaba y por qué?', '¿Qué aprendí?', '¿Qué voy a dejar de hacer?', '¿Qué voy a mejorar o empezar?', '¿Cuáles son mis compromisos para el próximo periodo?'];
function snapshot(tipo, per) {
  const [a, b] = tipo === 'Semanal' ? D.weekRange(per) : D.monthRange(per); const hasta = b > D.today() ? D.today() : b;
  const ts = S.tareas.filter(t => D.inRange(t.fecha, a, b) && t.estado !== 'Cancelada'); const comp = ts.filter(t => t.estado === 'Completada');
  const objs = S.objetivos.filter(o => o.nivel === tipo && o.periodo === per && o.estado !== 'Cancelado');
  const habs = S.habitos.filter(h => h.estado !== 'Abandonado').map(h => ({ n: h.nombre, c: H.stats(h, a, hasta).cumpl })).filter(x => x.c != null).sort((x, y) => y.c - x.c);
  const tiempo = {}; comp.forEach(t => { const k = t.cat || 'Sin categoría'; tiempo[k] = (tiempo[k] || 0) + (num(t.durReal) ?? T.dur(t)); });
  const proy = S.proyectos.map(p => ({ n: p.nombre, x: S.tareas.filter(t => t.proyectoId === p.id && t.estado === 'Completada' && D.inRange(t.finalizada, a, b)).length })).filter(x => x.x).sort((x, y) => y.x - x.x);
  return {
    desde: a, hasta: b, tareasPlan: ts.length, tareasComp: comp.length, tareasPend: ts.length - comp.length, cumplTareas: ts.length ? comp.length / ts.length : null,
    pospuestas: ts.filter(t => t.aplaz > 0).length, horasPlan: ts.reduce((s, t) => s + T.dur(t), 0) / 60, horasReal: ts.filter(t => num(t.durReal) != null).reduce((s, t) => s + Number(t.durReal), 0) / 60,
    cumplHabitos: H.global(a, hasta), habitosTop: habs.slice(0, 3).map(x => `${x.n} (${pct(x.c)})`).join(', '), habitosBajos: habs.filter(x => x.c < 0.6).map(x => `${x.n} (${pct(x.c)})`).join(', '),
    objDef: objs.length, objAlc: objs.filter(o => o.estado === 'Alcanzado' || O.avance(o) >= 1).length, avanceObj: objs.length ? objs.reduce((s, o) => s + O.avance(o), 0) / objs.length : null,
    detalleObj: objs.map(o => `${o.titulo}: ${pct(O.avance(o))} (${O.situacion(o)})`).join('\n'),
    proyectos: proy.slice(0, 5).map(x => `${x.n} (${x.x} tareas)`).join(', '), hitos: S.hitos.filter(h => h.estado === 'Completado' && D.inRange(h.completado, a, b)).map(h => h.nombre).join(', '),
    tiempo: Object.entries(tiempo).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k}: ${(v / 60).toFixed(1)} h`).join(', '),
    bajoValor: ts.filter(t => T.cuadrante(t) === 'Reconsiderar' && t.estado === 'Completada').map(t => t.desc).slice(0, 5).join(', '),
    logros: comp.filter(t => ['Crítica', 'Alta'].includes(t.prio)).map(t => t.desc).slice(0, 8).join('\n'),
    pendientes: ts.filter(T.abierta).map(t => t.desc).slice(0, 10).join('\n'),
    problemas: Object.entries(ts.reduce((m, t) => { if (t.motivoAplaz) m[t.motivoAplaz] = (m[t.motivoAplaz] || 0) + 1; return m; }, {})).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} (${v})`).join(', '),
    aprendizajes: S.diario.filter(e => D.inRange(e.fecha, a, b)).map(e => e.titulo).join(', ') + Object.entries(S.dias).filter(([f, d]) => D.inRange(f, a, b) && d.aprendi).map(([, d]) => '\n' + d.aprendi).join(''),
    indice: indiceEjecucion(a, hasta).idx,
  };
}
const SNAP_L = { tareasPlan: 'Tareas planificadas', tareasComp: 'Tareas completadas', tareasPend: 'Tareas pendientes', cumplTareas: 'Cumplimiento de tareas', pospuestas: 'Tareas pospuestas', horasPlan: 'Horas planificadas', horasReal: 'Horas registradas', cumplHabitos: 'Cumplimiento de hábitos', habitosTop: 'Hábitos más consistentes', habitosBajos: 'Hábitos a reforzar', objDef: 'Objetivos definidos', objAlc: 'Objetivos alcanzados', avanceObj: 'Avance medio de objetivos', detalleObj: 'Detalle de objetivos', proyectos: 'Proyectos con mayor avance', hitos: 'Hitos completados', tiempo: 'Tiempo por actividad', bajoValor: 'Actividades de bajo valor', logros: 'Logros', pendientes: 'Pendientes a trasladar', problemas: 'Problemas recurrentes', aprendizajes: 'Aprendizajes', indice: 'Índice de ejecución' };
const fmtSnap = (k, v) => v == null || v === '' ? '—' : ['cumplTareas', 'cumplHabitos', 'avanceObj', 'indice'].includes(k) ? pct(v) : ['horasPlan', 'horasReal'].includes(k) ? Number(v).toFixed(1) : String(v);
V.revisiones = q => {
  if (q.id) {
    const r = byId('revisiones', q.id); if (!r) return empty('No encontrada.');
    return `<div class="page-h"><div>${ico('‹', 'go', { to: '#/revisiones' }, 'Volver')}<h1>Revisión ${r.tipo.toLowerCase()} ${esc(r.periodo)} · v${r.version}</h1></div><div class="row">${btn('📄 PDF', 'revPdf', { id: r.id }, 'ghost')}${btn('✎ Respuestas', 'revResp', { id: r.id }, 'ghost')}</div></div>
    <div class="cols"><div>${card('Datos del periodo (automáticos)', `<dl class="sumlist">${Object.entries(SNAP_L).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(fmtSnap(k, r.snap[k])).replace(/\n/g, '<br>')}</dd></div>`).join('')}</dl>`)}</div>
    <div>${card('Mis respuestas', `<dl class="sumlist">${PREG_REV.map((p, i) => `<div><dt>${p}</dt><dd>${esc(r.resp?.[i] || '—').replace(/\n/g, '<br>')}</dd></div>`).join('')}</dl>${r.notas ? `<p>${esc(r.notas)}</p>` : ''}`)}</div></div>`;
  }
  const rs = S.revisiones.slice().sort((a, b) => (b.generada || '').localeCompare(a.generada || ''));
  const wk = q.per && q.tipo === 'Semanal' ? q.per : D.weekKey(D.add(D.today(), D.dow(D.today()) >= 5 ? 0 : -7));
  return `<div class="page-h"><h1>Revisiones</h1></div>
  <p class="muted">Cada semana y cada mes, mira atrás para corregir el rumbo. La app llena los números; tú respondes 6 preguntas.</p>
  <div class="cols"><div>${card('Generar revisión semanal', `<form class="qa" data-form="revGen"><input type="hidden" name="tipo" value="Semanal"><input type="week" name="per" value="${wk}"><button class="btn gold sm">Generar</button></form>`)}</div>
  <div>${card('Generar revisión mensual', `<form class="qa" data-form="revGen"><input type="hidden" name="tipo" value="Mensual"><input type="month" name="per" value="${q.tipo === 'Mensual' && q.per ? q.per : D.monthKey(D.today())}"><button class="btn gold sm">Generar</button></form>`)}</div></div>
  ${card('Historial', rs.length ? `<div class="tbl-w"><table class="tbl"><thead><tr><th>Tipo</th><th>Periodo</th><th>Versión</th><th>Tareas</th><th>Hábitos</th><th>Índice</th><th>Generada</th></tr></thead><tbody>${rs.map(r => `<tr data-a="go" data-to="#/revisiones?id=${r.id}"><td>${r.tipo}</td><td>${esc(r.periodo)}</td><td>v${r.version}</td><td>${pct(r.snap.cumplTareas)}</td><td>${pct(r.snap.cumplHabitos)}</td><td>${pct(r.snap.indice)}</td><td>${esc(r.generada)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Aún no hay revisiones.</p>')}`;
};
function generarRevision(tipo, per) {
  if (!per) return toast('Elige el periodo.');
  const snap = snapshot(tipo, per); const version = S.revisiones.filter(r => r.tipo === tipo && r.periodo === per).length + 1;
  const [a, b] = [snap.desde, snap.hasta];
  const steps = [{ t: 'info', q: `Revisión ${tipo.toLowerCase()} · ${per}`, h: `Del ${D.long(a)} al ${D.long(b)}.<br>Tareas: <b>${snap.tareasComp}/${snap.tareasPlan}</b> (${pct(snap.cumplTareas)}) · Hábitos: <b>${pct(snap.cumplHabitos)}</b> · Objetivos: <b>${snap.objAlc}/${snap.objDef}</b> · Índice: <b>${pct(snap.indice)}</b>${snap.problemas ? `<br>Motivos de aplazamiento: ${esc(snap.problemas)}` : ''}` },
    ...PREG_REV.map((p, i) => ({ k: `r${i}`, l: p, t: 'area', q: p, def: i === 0 ? snap.logros : i === 2 ? snap.aprendizajes.trim() : '' }))];
  Wizard.open('Revisión', steps, {}, async d => {
    const r = upsert('revisiones', { tipo, periodo: per, version, generada: nowStamp(), snap, resp: PREG_REV.map((_, i) => d[`r${i}`] || '') });
    toast('Revisión guardada ✓');
    const sig = tipo === 'Semanal' ? D.weekKey(D.add(b, 1)) : D.monthKey(D.add(b, 1));
    if (snap.pendientes && await confirmBox('¿Pasar las tareas pendientes de este periodo al día de hoy?', 'Sí, trasladar')) { S.tareas.filter(t => D.inRange(t.fecha, a, b) && T.abierta(t) && t.fecha < D.today()).forEach(t => T.aplazar(t, D.today(), 'Traslado semanal')); }
    if (tipo === 'Semanal' && !O.delPeriodo('Semanal', sig).length && await confirmBox('¿Planeamos de una vez la próxima semana?', 'Sí, planear')) { asistenteSemanal(sig); return; }
    if (tipo === 'Mensual' && !O.delPeriodo('Mensual', sig).length && await confirmBox(`¿Definimos el objetivo de ${D.monthName(sig)}?`, 'Sí')) { asistenteMensual({ periodo: sig }); return; }
    location.hash = `#/revisiones?id=${r.id}`;
  }, { okTxt: 'Guardar revisión' });
}
ACT.revResp = d => { const r = byId('revisiones', d.id); const fs = PREG_REV.map((p, i) => ({ k: `r${i}`, l: p, t: 'area', full: true })); const data = {}; PREG_REV.forEach((_, i) => { data[`r${i}`] = r.resp?.[i] || ''; }); Form.open('Respuestas', [...fs, { k: 'notas', l: 'Notas', t: 'area' }], { ...data, notas: r.notas }, x => { r.resp = PREG_REV.map((_, i) => x[`r${i}`]); r.notas = x.notas; save(); rerender(); }); };
ACT.revPdf = d => IO.pdfRevision(byId('revisiones', d.id));
