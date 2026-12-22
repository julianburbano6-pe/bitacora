// Mi Rumbo · pantallas principales: Inicio, Mi Día, Hábitos, Metas, Semana.
'use strict';

const V = {}; // vistas
const ACT = {}; // acciones (data-a)

const tile = (l, v, sub = '', cls = '') => `<div class="tile ${cls}"><span>${esc(l)}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
const card = (title, body, right = '', cls = '') => `<section class="card ${cls}">${title ? `<div class="card-h"><h2>${title}</h2><div class="card-r">${right}</div></div>` : ''}${body}</section>`;
const empty = (txt, btn = '') => `<div class="empty"><p>${txt}</p>${btn}</div>`;
const btn = (txt, a, data = {}, cls = 'gold') => `<button class="btn ${cls}" data-a="${a}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${txt}</button>`;
const ico = (txt, a, data = {}, title = '') => `<button class="ib" data-a="${a}" title="${esc(title)}" aria-label="${esc(title)}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${txt}</button>`;
const nombreProy = id => (byId('proyectos', id) || {}).nombre || '';
const nombreObj = id => (byId('objetivos', id) || {}).titulo || '';

function taskRow(t, o = {}) {
  const done = t.estado === 'Completada'; const venc = T.vencida(t);
  const conf = o.conf && o.conf.has(t.id);
  const prioIdx = o.prios ? o.prios.indexOf(t.id) : -1;
  return `<div class="task ${done ? 'done' : ''} ${venc ? 'late' : ''}" data-id="${t.id}">
    <button class="chk-b ${done ? 'on' : ''}" data-a="tComp" data-id="${t.id}" aria-label="Completar">${done ? '✓' : ''}</button>
    <div class="task-b" data-a="tEdit" data-id="${t.id}">
      <div class="task-t">${prioIdx >= 0 ? `<span class="pnum">${prioIdx + 1}</span>` : ''}${esc(t.desc)}</div>
      <div class="task-m">${t.hIni ? `<span>🕒 ${t.hIni}${t.hFin ? '–' + t.hFin : ''}</span>` : ''}<span>⏱ ${T.dur(t)} min</span>
        ${o.showDate ? `<span>📅 ${D.short(t.fecha)}</span>` : ''}${t.prio && t.prio !== 'Media' ? badge(t.prio) : ''}
        ${t.proyectoId ? `<span class="tag">📁 ${esc(nombreProy(t.proyectoId))}</span>` : ''}${t.objetivoId ? `<span class="tag">🎯 ${esc(nombreObj(t.objetivoId).slice(0, 28))}</span>` : ''}
        ${t.aplaz ? `<span class="tag wine">↻ ${t.aplaz}</span>` : ''}${venc ? '<span class="tag wine">vencida</span>' : ''}${conf ? '<span class="tag wine">⚠ se cruza</span>' : ''}${t.estado !== 'Pendiente' && !done ? badge(t.estado) : ''}</div>
    </div>
    <div class="task-x">${!done ? ico('⇥', 'tMover', { id: t.id }, 'Reprogramar') : ''}${ico('⋯', 'tMenu', { id: t.id }, 'Más opciones')}</div>
  </div>`;
}
ACT.tComp = d => completarTarea(d.id);
ACT.tEdit = d => editRecord('tareas', d.id);
ACT.tMover = d => aplazarTarea(d.id);
ACT.tMenu = d => {
  const t = byId('tareas', d.id);
  Modal.open(`<div class="sheet-h"><h3>${esc(t.desc)}</h3><button class="x" data-x="c">✕</button></div><div class="menu">
    <button data-m="comp">${t.estado === 'Completada' ? '↺ Reabrir' : '✓ Completar'}</button>
    <button data-m="manana">⇥ Pasar a mañana</button><button data-m="mover">📅 Reprogramar…</button>
    <button data-m="curso">▶ Marcar en curso</button><button data-m="bloq">⛔ Bloqueada</button>
    <button data-m="enfoque">🎯 Abrir en modo enfoque</button><button data-m="dup">⧉ Duplicar</button>
    <button data-m="edit">✎ Editar todo</button><button data-m="cancel" class="danger">✕ Cancelar tarea</button><button data-m="del" class="danger">🗑 Eliminar</button></div>`, el => {
    el.onclick = async e => {
      if (e.target.closest('[data-x]')) return Modal.close();
      const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; Modal.close();
      if (m === 'comp') completarTarea(t.id);
      if (m === 'manana') { T.aplazar(t, D.add(t.fecha && t.fecha > D.today() ? t.fecha : D.today(), 1), ''); toast('Movida a mañana'); rerender(); }
      if (m === 'mover') aplazarTarea(t.id);
      if (m === 'curso') { t.estado = 'En curso'; t.mod = nowStamp(); save(); rerender(); }
      if (m === 'bloq') { t.estado = 'Bloqueada'; t.mod = nowStamp(); save(); rerender(); }
      if (m === 'enfoque') location.hash = `#/enfoque?id=${t.id}`;
      if (m === 'dup') { const c = { ...t }; delete c.id; c.estado = 'Pendiente'; c.aplaz = 0; c.finalizada = ''; upsert('tareas', c); toast('Duplicada'); rerender(); }
      if (m === 'edit') editRecord('tareas', t.id);
      if (m === 'cancel') { t.estado = 'Cancelada'; t.mod = nowStamp(); save(); rerender(); }
      if (m === 'del' && await confirmBox('¿Eliminar la tarea?', 'Eliminar', true)) { remove('tareas', t.id); rerender(); }
    };
  });
};

function habitRow(h, f, o = {}) {
  const r = H.reg(h, f); const e = r ? r.e : ''; const prog = H.programado(h, f);
  const racha = H.racha(h); const ret = H.reto(h);
  const s7 = H.stats(h, D.add(D.today(), -6), D.today());
  const strip = [...Array(7)].map((_, i) => { const ff = D.add(f, i - 6); const st = H.estadoDia(h, ff); return `<button class="hd s-${st}" data-a="hCycle" data-id="${h.id}" data-f="${ff}" title="${D.long(ff)}">${D.LETRAS[D.dow(ff) - 1]}</button>`; }).join('');
  return `<div class="habit ${!prog ? 'off' : ''} ${H.atencion(h) ? 'warn' : ''}">
    <div class="habit-main" data-a="hOpen" data-id="${h.id}">
      <div class="habit-t">${esc(h.nombre)} ${racha > 0 ? `<span class="fire">🔥${racha}</span>` : ''}</div>
      <div class="habit-m">${h.hora ? `🕒 ${h.hora} · ` : ''}${prog ? '' : 'Hoy no toca · '}Reto: día ${ret.dia}/${ret.dur} · 7 días ${pct(s7.cumpl)}${h.minima ? ` · mín.: ${esc(h.minima)}` : ''}</div>
      ${Chart.bar(ret.prog)}
    </div>
    ${o.strip !== false ? `<div class="hstrip">${strip}</div>` : ''}
    <div class="hbtns">${prog || e ? `
      <button class="hb c ${e === 'C' ? 'on' : ''}" data-a="hMark" data-id="${h.id}" data-f="${f}" data-e="C" title="Cumplido">✓</button>
      <button class="hb p ${e === 'P' ? 'on' : ''}" data-a="hMark" data-id="${h.id}" data-f="${f}" data-e="P" title="Parcial (versión mínima)">½</button>
      <button class="hb n ${e === 'N' ? 'on' : ''}" data-a="hMark" data-id="${h.id}" data-f="${f}" data-e="N" title="No cumplido">✗</button>
      ${h.meta ? `<button class="hb q" data-a="hQty" data-id="${h.id}" data-f="${f}" title="Registrar cantidad">${r && r.cant !== '' && r.cant != null ? esc(r.cant) : '#'}</button>` : ''}` : '<span class="muted small">—</span>'}
    </div>
  </div>`;
}
ACT.hMark = d => marcarHabito(d.id, d.f, d.e);
ACT.hCycle = d => marcarHabito(d.id, d.f, 'ciclo');
ACT.hQty = d => cantidadHabito(d.id, d.f);
ACT.hOpen = d => { location.hash = `#/habito?id=${d.id}`; };

/* ================= INICIO ================= */
V.inicio = () => {
  const hoy = D.today(); const r = resumenDia(hoy); const hs = H.hoyProgramados();
  const hc = hs.filter(h => ['C', 'P'].includes((H.reg(h, hoy) || {}).e)).length;
  const sem = D.weekRange(D.weekKey(hoy)); const idx = indiceEjecucion(sem[0], hoy);
  const anual = O.principalAnual(); const al = alertas();
  const prios = ((S.dias[hoy] || {}).p || []).map(id => byId('tareas', id)).filter(Boolean);
  const prox = S.eventos.filter(e => e.estado === 'Programado' && (e.fecha > hoy || (e.fecha === hoy && (!e.hIni || D.tmin(e.hIni) >= D.nowMin())))).sort((a, b) => (a.fecha + (a.hIni || '')).localeCompare(b.fecha + (b.hIni || '')))[0];
  const hora = new Date().getHours(); const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const mes = O.delPeriodo('Mensual', D.monthKey(hoy)); const semObj = O.delPeriodo('Semanal', D.weekKey(hoy)).find(o => o.tipo === 'Principal');
  const vencidas = S.tareas.filter(t => T.vencida(t) && t.fecha < hoy);
  const frase = FRASES[(D.diff(hoy, '2026-01-01') % FRASES.length + FRASES.length) % FRASES.length];
  const ritual = !(S.dias[hoy] || {}).p ? btn('☀️ Planear mi día', 'planDia') : (hora >= 17 && !(S.dias[hoy] || {}).cerrado) ? btn('🌙 Cerrar mi día', 'cerrarDia') : '';
  return `
  <div class="hero">
    <div><h1>${saludo}${S.cfg.nombre ? `, <span class="gold-t">${esc(S.cfg.nombre.split(' ')[0])}</span>` : ''}</h1>
    <p class="hero-d">${D.long(hoy)} · semana ${D.weekKey(hoy).split('-W')[1]}</p><p class="frase">“${esc(frase)}”</p></div>
    <div class="hero-a">${ritual}${btn('＋ Tarea rápida', 'rapida', {}, 'ghost')}</div>
  </div>
  ${vencidas.length ? `<div class="banner wine">Tienes <b>${vencidas.length}</b> tarea(s) de días pasados sin terminar. ${btn('Pasar todas a hoy', 'vencHoy', {}, 'gold sm')} ${btn('Revisar', 'go', { to: '#/dia?vencidas=1' }, 'ghost sm')}</div>` : ''}
  <div class="tiles">
    <div class="tile ring-t" data-a="go" data-to="#/dia">${Chart.ring(r.cumpl, 84, 'tareas')}<small>${r.comp} de ${r.prev} hoy</small></div>
    <div class="tile ring-t" data-a="go" data-to="#/habitos">${Chart.ring(hs.length ? hc / hs.length : null, 84, 'hábitos')}<small>${hc} de ${hs.length} hoy</small></div>
    <div class="tile ring-t" data-a="go" data-to="#/stats">${Chart.ring(idx.idx, 84, 'semana')}<small>Índice de ejecución</small></div>
    <div class="tile ring-t" data-a="go" data-to="#/metas">${Chart.ring(anual ? O.avance(anual) : null, 84, 'año')}<small>${anual ? `Previsto ${pct(O.previsto(anual))}` : 'Sin objetivo anual'}</small></div>
  </div>
  <div class="cols">
    <div>
      ${card('Las 3 prioridades de hoy', prios.length ? prios.map(t => taskRow(t, { prios: prios.map(x => x.id) })).join('') : empty('Elige las 3 tareas que harían de hoy un buen día.', btn('Elegir prioridades', 'prios')), ico('✎', 'prios', {}, 'Cambiar prioridades'))}
      ${card('Hábitos de hoy', hs.length ? hs.map(h => habitRow(h, hoy, { strip: false })).join('') : empty('No tienes hábitos para hoy.', btn('＋ Crear un hábito', 'newHab')), `<a class="lnk" href="#/habitos">ver todos ›</a>`)}
      ${card('Tareas de hoy', (() => { const ts = T.delDia(hoy).filter(t => !prios.includes(t)); const conf = T.conflictos(hoy);
        return (ts.length ? ts.slice(0, 8).map(t => taskRow(t, { conf })).join('') + (ts.length > 8 ? `<a class="lnk" href="#/dia">y ${ts.length - 8} más ›</a>` : '') : empty('Sin más tareas para hoy.')) + quickAdd(hoy); })(), `<a class="lnk" href="#/dia">Mi día ›</a>`)}
    </div>
    <div>
      ${card('Alertas inteligentes', al.length ? `<ul class="alerts">${al.map(a => `<li class="al ${a.n}" data-a="go" data-to="${a.go}"><span>●</span>${esc(a.t)}<b>›</b></li>`).join('')}</ul>` : '<p class="ok-t">✓ Todo en orden. ¡Vas muy bien!</p>')}
      ${card('Mi rumbo', `
        ${anual ? `<div class="obj-mini" data-a="go" data-to="#/metas"><small>Objetivo ${anual.periodo}</small><b>${esc(anual.titulo)}</b>${Chart.bar(O.avance(anual), O.previsto(anual))}<small>${pct(O.avance(anual))} · ${badge(O.situacion(anual))}</small></div>` : empty('Define el objetivo más importante de tu año.', btn('🎯 Definir objetivo anual', 'wizAnual'))}
        ${mes.length ? mes.slice(0, 3).map(o => `<div class="obj-mini" data-a="objOpen" data-id="${o.id}"><small>${D.monthName(o.periodo)}${o.tipo === 'Principal' ? ' · principal' : ''}</small><b>${esc(o.titulo)}</b>${Chart.bar(O.avance(o), O.previsto(o))}<small>${pct(O.avance(o))} · ${badge(O.situacion(o))}</small></div>`).join('') : anual ? empty(`Sin objetivo para ${D.monthName(D.monthKey(hoy))}.`, btn('＋ Objetivo del mes', 'wizMes')) : ''}
        ${semObj ? `<div class="obj-mini" data-a="go" data-to="#/semana"><small>Esta semana</small><b>${esc(semObj.titulo)}</b>${Chart.bar(O.avance(semObj), O.previsto(semObj))}</div>` : `<div class="obj-mini" data-a="go" data-to="#/semana"><small>Esta semana</small><b class="muted">Sin plan semanal · toca para planear</b></div>`}
      `)}
      ${card('Próximo compromiso', prox ? `<div class="ev" data-a="evEdit" data-id="${prox.id}"><b>${esc(prox.titulo)}</b><span>${D.long(prox.fecha)}${prox.hIni ? ' · ' + prox.hIni : ''}${prox.lugar ? ' · ' + esc(prox.lugar) : ''}</span></div>` : empty('Sin compromisos próximos.', btn('＋ Agendar', 'newEv', {}, 'ghost')), '<a class="lnk" href="#/agenda">agenda ›</a>')}
      ${card('Captura rápida', `<form class="qa" data-form="captura"><input name="t" placeholder="Anota una idea o pendiente…" autocomplete="off"><button class="btn gold sm">Guardar</button></form><small class="muted">Va a la bandeja; después decides qué es.</small>`)}
    </div>
  </div>`;
};
const FRASES = ['La disciplina es elegir entre lo que quieres ahora y lo que más quieres.', 'Pequeños pasos todos los días construyen grandes resultados.', 'No tienes que ser extremo, solo constante.', 'Lo que se mide, se mejora.', 'El éxito es la suma de pequeños esfuerzos repetidos día tras día.', 'Primero haz lo importante, después lo urgente.', 'Un objetivo sin un plan es solo un deseo.', 'Hoy es un buen día para avanzar un poco.', 'La motivación te pone en marcha; el hábito te mantiene.', 'Enfócate en el progreso, no en la perfección.', 'Gana el día: tres prioridades, cero excusas.', 'La constancia vence al talento cuando el talento no es constante.'];
const quickAdd = f => `<form class="qa" data-form="rapida" data-f="${f}"><input name="t" placeholder="＋ Escribe y Enter: «mañana 3pm llamar a Juan 30min !alta»" autocomplete="off"><button class="btn gold sm" aria-label="Agregar">＋</button><button type="button" class="btn ghost sm" data-a="newTask" data-f="${f}" title="Con preguntas paso a paso">Asistente</button></form>`;
ACT.go = d => { location.hash = d.to; };
ACT.planDia = () => planearDia();
ACT.cerrarDia = d => cerrarDia(d.f || D.today());
ACT.prios = d => elegirPrioridades(d.f || D.today());
ACT.vencHoy = () => moverVencidasAHoy();
ACT.newHab = () => nuevoHabito();
ACT.newTask = d => nuevaTarea({ fecha: d.f || D.today(), proyectoId: d.p || '', objetivoId: d.o || '' });
ACT.wizAnual = () => asistenteAnual();
ACT.wizMes = d => asistenteMensual(d.per ? { periodo: d.per } : {});
ACT.newEv = d => nuevoEvento(d.f ? { fecha: d.f } : {});
ACT.evEdit = d => editRecord('eventos', d.id);
ACT.objOpen = d => { location.hash = `#/objetivo?id=${d.id}`; };
ACT.rapida = () => { const i = $('form[data-form=rapida] input'); if (i) { i.focus(); i.scrollIntoView({ block: 'center' }); } else nuevaTarea(); };

/* ================= MI DÍA ================= */
V.dia = q => {
  const f = q.f || D.today(); const r = resumenDia(f); const dia = S.dias[f] || {};
  const ts = T.delDia(f); const prios = (dia.p || []).filter(id => byId('tareas', id));
  const conf = T.conflictos(f);
  const venc = S.tareas.filter(t => T.vencida(t) && t.fecha < f && f === D.today());
  const evs = S.eventos.filter(e => e.fecha === f && e.estado !== 'Cancelado').sort((a, b) => (a.hIni || '').localeCompare(b.hIni || ''));
  const hs = H.hoyProgramados(f);
  const abiertas = ts.filter(T.abierta), hechas = ts.filter(t => t.estado === 'Completada');
  const cargaTxt = r.carga == null ? 'Sin horas disponibles' : r.carga > 1 ? 'Sobrecargado' : r.carga > 0.8 ? 'Lleno' : 'Con espacio';
  // línea de tiempo del día
  const ini = D.tmin(S.cfg.horaIni) ?? 480, fin = Math.max(D.tmin(S.cfg.horaFin) ?? 1080, ini + 60);
  const tl = [...ts.filter(t => t.hIni).map(t => ({ a: D.tmin(t.hIni), b: D.tmin(t.hFin) || D.tmin(t.hIni) + T.dur(t), l: t.desc, c: t.estado === 'Completada' ? 'ok' : 'tk' })), ...evs.filter(e => e.hIni).map(e => ({ a: D.tmin(e.hIni), b: D.tmin(e.hFin) || D.tmin(e.hIni) + 60, l: e.titulo, c: 'ev' }))];
  const lo = Math.min(ini, ...tl.map(x => x.a)), hi = Math.max(fin, ...tl.map(x => x.b));
  const timeline = tl.length ? `<div class="tline">${[...Array(Math.ceil((hi - lo) / 60) + 1)].map((_, i) => `<span class="th" style="left:${(i * 60) / (hi - lo) * 100}%">${D.mtime(lo + i * 60).slice(0, 2)}</span>`).join('')}${tl.map(x => `<i class="${x.c}" style="left:${(x.a - lo) / (hi - lo) * 100}%;width:${Math.max(1.5, (x.b - x.a) / (hi - lo) * 100)}%" title="${esc(x.l)}"></i>`).join('')}${f === D.today() ? `<em style="left:${clamp01((D.nowMin() - lo) / (hi - lo)) * 100}%"></em>` : ''}</div>` : '';
  return `
  <div class="daynav">${ico('‹', 'go', { to: `#/dia?f=${D.add(f, -1)}` }, 'Día anterior')}<div><h1>${f === D.today() ? 'Hoy' : f === D.add(D.today(), 1) ? 'Mañana' : f === D.add(D.today(), -1) ? 'Ayer' : esc(D.long(f).split(' ')[0])}</h1><span>${D.long(f)}</span></div>${ico('›', 'go', { to: `#/dia?f=${D.add(f, 1)}` }, 'Día siguiente')}
    <input type="date" class="dpick" value="${f}" data-change="goDia">${f !== D.today() ? btn('Hoy', 'go', { to: '#/dia' }, 'ghost sm') : ''}</div>
  <div class="tiles">
    ${tile('Previstas', r.prev)}${tile('Completadas', r.comp, pct(r.cumpl))}${tile('Pendientes', r.pend)}
    <div class="tile"><span>Carga del día</span><b>${r.planH.toFixed(1)} / ${r.disp.toFixed(1)} h</b>${Chart.bar(r.carga)}<small class="${r.carga > 1 ? 'wine-t' : ''}">${cargaTxt} ${ico('✎', 'horas', { f }, 'Cambiar horas disponibles')}</small></div>
  </div>
  <div class="row wrap gap">${!dia.p ? btn('☀️ Planear el día (asistente)', 'planDia') : ''}${btn('★ Elegir 3 prioridades', 'prios', { f }, 'ghost')}${btn('🌙 Cierre del día', 'cerrarDia', { f }, dia.cerrado ? 'ghost' : 'wine')}${btn('🎯 Modo enfoque', 'go', { to: '#/enfoque' }, 'ghost')}</div>
  ${timeline ? card('Línea de tiempo', timeline) : ''}
  ${venc.length ? card(`Pendientes de días anteriores (${venc.length})`, venc.map(t => taskRow(t, { showDate: true })).join(''), btn('Pasar todas a hoy', 'vencHoy', {}, 'gold sm'), 'warn-card') : ''}
  <div class="cols">
    <div>
      ${card('Tareas', quickAdd(f) + (prios.length ? `<div class="sub-h">★ Prioridades</div>${prios.map(id => byId('tareas', id)).map(t => taskRow(t, { prios, conf })).join('')}<div class="sub-h">Resto del día</div>` : '') +
        (abiertas.filter(t => !prios.includes(t.id)).map(t => taskRow(t, { conf })).join('') || (prios.length ? '' : empty('Nada planeado. Escribe arriba o usa el asistente.'))) +
        (hechas.filter(t => !prios.includes(t.id)).length ? `<details class="done-list"><summary>Completadas (${hechas.filter(t => !prios.includes(t.id)).length})</summary>${hechas.filter(t => !prios.includes(t.id)).map(t => taskRow(t)).join('')}</details>` : ''))}
    </div>
    <div>
      ${card('Agenda del día', evs.length ? evs.map(e => `<div class="ev ${e.estado === 'Realizado' ? 'done' : ''}" data-a="evEdit" data-id="${e.id}"><b>${e.hIni || '—'} ${esc(e.titulo)}</b><span>${esc(e.tipo || '')} ${e.lugar ? '· ' + esc(e.lugar) : ''}</span></div>`).join('') : '<p class="muted">Sin compromisos.</p>', ico('＋', 'newEv', { f }, 'Nuevo compromiso'))}
      ${card('Hábitos', hs.length ? hs.map(h => habitRow(h, f, { strip: false })).join('') : '<p class="muted">Sin hábitos programados.</p>')}
      ${card('Revisión del día', dia.cerrado ? `<dl class="sumlist">${[['logre', '¿Qué logré?'], ['pendiente', '¿Qué quedó pendiente?'], ['obstaculo', 'Obstáculo'], ['aprendi', '¿Qué aprendí?'], ['manana', 'Para mañana'], ['gratitud', 'Gratitud']].filter(([k]) => dia[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(dia[k]).replace(/\n/g, '<br>')}</dd></div>`).join('')}</dl>${dia.animo ? `<p>Ánimo: ${'★'.repeat(dia.animo)}${'☆'.repeat(5 - dia.animo)}</p>` : ''}` : empty('Al final del día responde 5 preguntas y la app pasa lo pendiente a mañana.', btn('🌙 Cerrar el día', 'cerrarDia', { f }, 'wine')), dia.cerrado ? ico('✎', 'cerrarDia', { f }, 'Editar') : '')}
    </div>
  </div>`;
};
ACT.horas = async d => { const r = await promptBox('Horas disponibles', [{ k: 'horas', l: 'Horas disponibles para tareas', t: 'num' }], { horas: horasDisponibles(d.f).toFixed(1) }); if (r) { S.dias[d.f] = { ...(S.dias[d.f] || {}), horas: r.horas }; save(); rerender(); } };

/* ================= HÁBITOS ================= */
V.habitos = q => {
  const f = q.f || D.today(); const tab = q.tab || 'hoy';
  const act = S.habitos.filter(H.activo); const hs = H.hoyProgramados(f);
  const cum = hs.filter(h => (H.reg(h, f) || {}).e === 'C').length;
  const g7 = H.global(D.add(D.today(), -6), D.today()); const g30 = H.global(D.add(D.today(), -29), D.today());
  const tabs = `<div class="tabs">${[['hoy', 'Registro'], ['mes', 'Seguimiento mensual'], ['todos', 'Todos']].map(([k, l]) => `<a class="${tab === k ? 'on' : ''}" href="#/habitos?tab=${k}">${l}</a>`).join('')}</div>`;
  let body = '';
  if (tab === 'hoy') {
    body = `<div class="daynav sm">${ico('‹', 'go', { to: `#/habitos?f=${D.add(f, -1)}` }, 'Anterior')}<div><b>${f === D.today() ? 'Hoy' : D.long(f)}</b></div>${f < D.today() ? ico('›', 'go', { to: `#/habitos?f=${D.add(f, 1)}` }, 'Siguiente') : '<span></span>'}</div>
    ${act.length ? act.sort((a, b) => (H.programado(b, f) - H.programado(a, f)) || (a.hora || '99').localeCompare(b.hora || '99')).map(h => habitRow(h, f)).join('') : empty('Aún no tienes hábitos. Crea el primero y empieza tu reto de 21 días.', btn('＋ Crear hábito', 'newHab'))}
    <p class="legend"><span class="hd s-C">✓</span>cumplido <span class="hd s-P">½</span>parcial <span class="hd s-N">✗</span>no cumplido <span class="hd s-J">P</span>pausa justificada · toca un día de la tira para cambiarlo</p>`;
  } else if (tab === 'mes') {
    const mk = q.m || D.monthKey(D.today()); const [a, b] = D.monthRange(mk); const days = D.diff(b, a) + 1;
    const lista = S.habitos.filter(h => h.estado !== 'Abandonado');
    body = `<div class="daynav sm">${ico('‹', 'go', { to: `#/habitos?tab=mes&m=${D.monthKey(D.add(a, -1))}` }, 'Mes anterior')}<div><b>${D.monthName(mk)}</b></div>${ico('›', 'go', { to: `#/habitos?tab=mes&m=${D.monthKey(D.add(b, 1))}` }, 'Mes siguiente')}</div>
    <div class="hmatrix-w"><table class="hmatrix"><thead><tr><th>Hábito</th>${[...Array(days)].map((_, i) => { const ff = D.add(a, i); return `<th class="${ff === D.today() ? 'today' : ''}">${D.LETRAS[D.dow(ff) - 1]}<br>${i + 1}</th>`; }).join('')}<th>%</th></tr></thead>
    <tbody>${lista.map(h => `<tr><td class="hn" data-a="hOpen" data-id="${h.id}">${esc(h.nombre)}</td>${[...Array(days)].map((_, i) => { const ff = D.add(a, i); const st = H.estadoDia(h, ff); return `<td><button class="hd s-${st}" data-a="hCycle" data-id="${h.id}" data-f="${ff}">${{ C: '✓', P: '½', N: '✗', J: 'P', O: '○', F: '·', '-': '', '?': '?' }[st] || ''}</button></td>`; }).join('')}<td><b>${pct(H.stats(h, a, b).cumpl)}</b></td></tr>`).join('')}</tbody></table></div>
    ${Chart.bars(lista.map(h => ({ l: h.nombre.slice(0, 12), v: H.stats(h, a, b).cumpl })), 130)}`;
  } else {
    body = S.habitos.length ? `<div class="tbl-w"><table class="tbl"><thead><tr><th>Hábito</th><th>Estado</th><th>Frecuencia</th><th>Racha</th><th>Mejor</th><th>7 días</th><th>30 días</th><th>Total</th><th>Reto</th></tr></thead><tbody>${S.habitos.map(h => { const ret = H.reto(h); return `<tr data-a="hOpen" data-id="${h.id}"><td><b>${esc(h.nombre)}</b></td><td>${badge(h.estado)}</td><td>${esc(h.frec === 'Días de la semana' ? (h.dias || []).join(' ') : h.frec === 'Cada N días' ? `cada ${h.cadaN} días` : 'Diaria')}</td><td>🔥${H.racha(h)}</td><td>${H.mejorRacha(h)}</td><td>${pct(H.stats(h, D.add(D.today(), -6), D.today()).cumpl)}</td><td>${pct(H.stats(h, D.add(D.today(), -29), D.today()).cumpl)}</td><td>${pct(H.stats(h, h.inicio, D.today()).cumpl)}</td><td>${ret.dia}/${ret.dur}</td></tr>`; }).join('')}</tbody></table></div>` : empty('Sin hábitos.');
  }
  return `<div class="page-h"><h1>Hábitos</h1>${btn('＋ Nuevo hábito', 'newHab')}</div>
  <div class="tiles">${tile('Programados hoy', hs.length)}${tile('Cumplidos hoy', cum)}${tile('Pendientes hoy', hs.filter(h => !H.reg(h, f)).length)}${tile('Cumplimiento 7 días', pct(g7))}${tile('Cumplimiento 30 días', pct(g30))}${tile('Requieren atención', act.filter(H.atencion).length, '', act.some(H.atencion) ? 'wine-tile' : '')}</div>
  ${tabs}${card('', body)}`;
};

V.habito = q => {
  const h = byId('habitos', q.id); if (!h) return empty('Hábito no encontrado.');
  const mk = q.m || D.monthKey(D.today()); const [a, b] = D.monthRange(mk);
  const first = D.dow(a); const days = D.diff(b, a) + 1;
  const s7 = H.stats(h, D.add(D.today(), -6), D.today()), s30 = H.stats(h, D.add(D.today(), -29), D.today()), st = H.stats(h, h.inicio, D.today());
  const ret = H.reto(h);
  // evolución semanal (últimas 10 semanas)
  const evo = [...Array(10)].map((_, i) => { const m = D.add(D.mondayOf(D.today()), (i - 9) * 7); return { l: D.short(m), v: H.stats(h, m, D.add(m, 6)).cumpl }; }).filter(x => x.v != null);
  return `<div class="page-h"><div>${ico('‹', 'go', { to: '#/habitos' }, 'Volver')}<h1>${esc(h.nombre)}</h1></div><div class="row">${btn('✎ Editar', 'recEdit', { ent: 'habitos', id: h.id }, 'ghost')}${h.estado === 'Activo' ? btn('⏸ Pausar', 'hEstado', { id: h.id, e: 'Pausado' }, 'ghost') : btn('▶ Reactivar', 'hEstado', { id: h.id, e: 'Activo' }, 'gold')}</div></div>
  <div class="tiles">${tile('Racha actual', `🔥 ${H.racha(h)}`, 'días')}${tile('Mejor racha', H.mejorRacha(h), 'días')}${tile('7 días', pct(s7.cumpl))}${tile('30 días', pct(s30.cumpl))}${tile('Desde el inicio', pct(st.cumpl), `${st.c} ✓ · ${st.p} ½ · ${st.n} ✗`)}
    <div class="tile"><span>Reto de ${ret.dur} días</span><b>Día ${ret.dia}</b>${Chart.bar(ret.prog)}<small>${ret.restan ? `Faltan ${ret.restan} días · termina ${D.short(ret.fin)}` : '¡Reto completado! 🏆'}</small></div></div>
  <div class="cols">
    <div>${card(`Calendario · ${D.monthName(mk)}`, `<div class="row between">${ico('‹', 'go', { to: `#/habito?id=${h.id}&m=${D.monthKey(D.add(a, -1))}` }, 'Anterior')}${ico('›', 'go', { to: `#/habito?id=${h.id}&m=${D.monthKey(D.add(b, 1))}` }, 'Siguiente')}</div>
      <div class="cal">${D.LETRAS.map(l => `<span class="cw">${l}</span>`).join('')}${[...Array(first - 1)].map(() => '<span></span>').join('')}${[...Array(days)].map((_, i) => { const ff = D.add(a, i); const s = H.estadoDia(h, ff); const r = H.reg(h, ff); return `<button class="cd s-${s} ${ff === D.today() ? 'today' : ''}" data-a="hDay" data-id="${h.id}" data-f="${ff}" title="${ESTADO_HAB[r ? r.e : ''] || ''}">${i + 1}${r && r.cant !== '' && r.cant != null ? `<small>${esc(r.cant)}</small>` : ''}</button>`; }).join('')}</div>
      <p class="legend small">Toca un día para registrar estado, cantidad u observación.</p>`)}
      ${card('Evolución semanal', Chart.line(evo))}</div>
    <div>${card('Ficha del hábito', `<dl class="sumlist">${[['Por qué', h.motivo], ['Versión mínima', h.minima], ['Frecuencia', h.frec === 'Días de la semana' ? (h.dias || []).join(' ') : h.frec === 'Cada N días' ? `Cada ${h.cadaN} días` : 'Diaria'], ['Hora', h.hora], ['Duración', h.durMin ? h.durMin + ' min' : ''], ['Meta diaria', h.meta ? `${h.meta} ${h.unidad || ''}` : ''], ['Área', h.area], ['Inicio', h.inicio && D.long(h.inicio)], ['Objetivo', nombreObj(h.objetivoId)], ['Estado', h.estado], ['Notas', h.notas]].filter(x => x[1]).map(([l, v]) => `<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`)}
      ${card('Últimas observaciones', (() => { const rs = Object.entries(S.regHab[h.id] || {}).filter(([, r]) => r.obs).sort((x, y) => y[0].localeCompare(x[0])).slice(0, 8); return rs.length ? rs.map(([f, r]) => `<p><b>${D.short(f)}</b> · ${esc(r.obs)}</p>`).join('') : '<p class="muted">Sin observaciones.</p>'; })())}</div>
  </div>`;
};
ACT.hDay = d => cantidadHabito(d.id, d.f);
ACT.hEstado = d => { const h = byId('habitos', d.id); h.estado = d.e; h.pausadoDesde = d.e === 'Pausado' ? D.today() : ''; h.mod = nowStamp(); save(); toast(d.e === 'Pausado' ? 'Hábito en pausa: no afecta tu cumplimiento' : 'Hábito reactivado'); rerender(); };
ACT.recEdit = d => editRecord(d.ent, d.id);
ACT.recNew = d => newRecordForm(d.ent, d.preset ? JSON.parse(d.preset) : {});

/* ================= METAS ================= */
function objCard(o, opts = {}) {
  const av = O.avance(o), pr = O.previsto(o), sit = O.situacion(o);
  const cuant = o.medicion === 'Cuantitativo';
  return `<div class="obj ${o.tipo === 'Principal' ? 'main' : ''}" data-a="objOpen" data-id="${o.id}">
    <div class="obj-h"><small>${esc(o.nivel)} · ${esc(o.periodo || '')}${o.tipo === 'Principal' ? ' · ★ principal' : ''}</small>${badge(sit)}</div>
    <b>${esc(o.titulo)}</b>
    ${Chart.bar(av, pr)}
    <div class="obj-f"><span><b class="gold-t">${pct(av)}</b> avance${pr != null ? ` · previsto ${pct(pr)}` : ''}</span>${cuant ? `<span>${fmtNum(num(o.vAct))} / ${fmtNum(num(o.meta))} ${esc(o.unidad || '')}</span>` : `<span>${o.medicion === 'Tareas' ? `${S.tareas.filter(t => t.objetivoId === o.id && t.estado === 'Completada').length}/${S.tareas.filter(t => t.objetivoId === o.id && t.estado !== 'Cancelada').length} tareas` : o.medicion === 'Hijos' ? `${O.hijos(o).length} sub-objetivos` : ''}</span>`}</div>
    ${o.proxima && opts.prox !== false ? `<div class="obj-n">▶ ${esc(o.proxima)}</div>` : ''}
  </div>`;
}
V.metas = q => {
  const tab = q.tab || 'anio'; if (q.wiz === 'anual') setTimeout(asistenteAnual, 50); if (q.wiz === 'mensual') setTimeout(() => asistenteMensual(), 50);
  const y = String(S.cfg.anio);
  const tabs = `<div class="tabs">${[['anio', `Año ${y}`], ['mes', 'Mes'], ['arbol', 'Mapa de metas'], ['todos', 'Todos']].map(([k, l]) => `<a class="${tab === k ? 'on' : ''}" href="#/metas?tab=${k}">${l}</a>`).join('')}</div>`;
  let body = '';
  if (tab === 'anio') {
    const an = O.principalAnual(y); const otros = S.objetivos.filter(o => o.nivel === 'Anual' && o.periodo === y && o !== an && o.estado !== 'Cancelado');
    if (!an) body = card('', empty(`<b class="gold-t">Define tu objetivo anual ${y}</b><br>Te haré unas preguntas: qué quieres, por qué, cómo lo medirás, qué obstáculos tendrás y cuál es tu primer paso. Después lo dividimos en trimestres y meses.`, btn('🎯 Empezar asistente', 'wizAnual')));
    else {
      const ts30 = S.tareas.filter(t => t.estado === 'Completada' && t.finalizada && D.diff(D.today(), t.finalizada) <= 30);
      const aporta = ts30.filter(t => { const o = byId('objetivos', t.objetivoId); return o && O.raiz(o)?.id === an.id; }).length;
      const qs = [1, 2, 3, 4].map(n => S.objetivos.find(o => o.nivel === 'Trimestral' && o.periodo === `${y}-T${n}` && O.raiz(o)?.id === an.id));
      body = `<div class="anual card">
        <div class="anual-top"><div>${Chart.ring(O.avance(an), 120, 'avance')}</div><div class="anual-t"><small>OBJETIVO ANUAL PRINCIPAL · ${y}</small><h2 class="gold-t">${esc(an.titulo)}</h2>${badge(O.situacion(an))}
          <p>${Chart.bar(O.avance(an), O.previsto(an))}<small>Avance ${pct(O.avance(an))} · deberías ir en ${pct(O.previsto(an))} · ritmo ${O.ritmo(an) == null ? '—' : (O.ritmo(an)).toFixed(2) + 'x'}</small></p>
          ${an.medicion === 'Cuantitativo' ? `<p class="vals"><span>Inicio <b>${fmtNum(num(an.vIni))}</b></span><span>Actual <b class="gold-t">${fmtNum(num(an.vAct))}</b></span><span>Meta <b>${fmtNum(num(an.meta))}</b></span> ${esc(an.unidad || '')}</p>` : ''}
          <div class="row wrap gap">${an.medicion === 'Cuantitativo' ? btn('📈 Actualizar avance', 'objValor', { id: an.id }) : ''}${btn('Ver ficha completa', 'objOpen', { id: an.id }, 'ghost')}${btn('✎ Editar', 'recEdit', { ent: 'objetivos', id: an.id }, 'ghost')}</div></div></div>
        ${an.proxima ? `<div class="banner">▶ Próxima acción: <b>${esc(an.proxima)}</b> ${btn('Crear tarea', 'objTarea', { id: an.id }, 'gold sm')}</div>` : `<div class="banner wine">Este objetivo no tiene próxima acción. ${btn('Definirla', 'recEdit', { ent: 'objetivos', id: an.id }, 'gold sm')}</div>`}
      </div>
      ${card('Trimestres', `<div class="qgrid">${qs.map((o, i) => o ? `<div class="q" data-a="objOpen" data-id="${o.id}"><small>T${i + 1}</small><b>${esc(o.titulo)}</b>${Chart.bar(O.avance(o), O.previsto(o))}<small>${pct(O.avance(o))} · ${O.situacion(o)}</small></div>` : `<div class="q empty-q" data-a="trims"><small>T${i + 1}</small><b class="muted">Sin definir</b></div>`).join('')}</div>`, qs.some(x => !x) ? btn('Definir trimestres', 'trims', {}, 'ghost sm') : '')}
      ${card('¿Mis acciones aportan al objetivo anual?', `<div class="tiles in">${tile('Tareas hechas (30 días) que aportan', `${aporta}/${ts30.length}`, ts30.length ? pct(aporta / ts30.length) : '')}${tile('Objetivos de este mes vinculados', S.objetivos.filter(o => o.nivel === 'Mensual' && o.periodo === D.monthKey(D.today()) && O.raiz(o)?.id === an.id).length)}${tile('Objetivo semanal vinculado', S.objetivos.some(o => o.nivel === 'Semanal' && o.periodo === D.weekKey(D.today()) && O.raiz(o)?.id === an.id) ? 'Sí' : 'No')}${tile('Tareas abiertas vinculadas', O.tareas(an).filter(T.abierta).length)}</div>
        ${ts30.length && aporta / ts30.length < 0.2 ? '<p class="wine-t">⚠️ Menos del 20% de lo que haces aporta a tu objetivo principal. Vincula tus tareas o replantea tu semana.</p>' : ''}`)}
      ${card('Registro de cambios de estrategia', (S.estrategia.filter(e => e.objetivoId === an.id).map(e => `<div class="ent" data-a="recEdit" data-ent="estrategia" data-id="${e.id}"><small>${D.short(e.fecha)}</small><b>${esc(e.cambio)}</b><span>${esc(e.motivo || '')}${e.impacto ? ' → ' + esc(e.impacto) : ''}</span></div>`).join('') || '<p class="muted">Cuando cambies de estrategia, anótalo aquí para aprender de ello.</p>'), btn('＋ Cambio', 'recNew', { ent: 'estrategia', preset: JSON.stringify({ objetivoId: an.id, fecha: D.today() }) }, 'ghost sm'))}
      ${otros.length ? card('Otros objetivos del año', otros.map(o => objCard(o)).join('')) : ''}
      <div class="row">${btn('＋ Otro objetivo anual', 'wizAnual', {}, 'ghost')}</div>`;
    }
  } else if (tab === 'mes') {
    const mk = q.m || D.monthKey(D.today()); const os = O.delPeriodo('Mensual', mk);
    const c = s => os.filter(o => O.situacion(o) === s).length;
    body = `<div class="daynav sm">${ico('‹', 'go', { to: `#/metas?tab=mes&m=${D.monthKey(D.add(D.monthRange(mk)[0], -1))}` }, 'Anterior')}<div><b>${D.monthName(mk)}</b></div>${ico('›', 'go', { to: `#/metas?tab=mes&m=${D.monthKey(D.add(D.monthRange(mk)[1], 1))}` }, 'Siguiente')}</div>
      <div class="tiles">${tile('Alcanzados', c('Alcanzado') + c('Meta lograda'))}${tile('Al día', c('Al día'))}${tile('En riesgo / atrasados', c('En riesgo') + c('Atrasado') + c('Vencido'))}${tile('No iniciados', c('No iniciado'))}${tile('Avance medio', pct(os.length ? os.reduce((a, o) => a + O.avance(o), 0) / os.length : null))}</div>
      ${card(`Objetivos de ${D.monthName(mk)}`, os.length ? os.map(o => objCard(o)).join('') : empty('Sin objetivos este mes.', ''), btn('＋ Objetivo del mes', 'wizMes', { per: mk }))}`;
  } else if (tab === 'arbol') {
    const node = (o, lvl = 0) => `<div class="tree-n" style="--l:${lvl}"><div class="tree-r" data-a="objOpen" data-id="${o.id}"><span class="tn-l">${o.nivel.slice(0, 3)}</span><b>${esc(o.titulo)}</b><span class="tn-p">${pct(O.avance(o))}</span>${badge(O.situacion(o))}</div>${S.objetivos.filter(x => x.padreId === o.id && x.estado !== 'Cancelado').sort((a, b) => (a.periodo || '').localeCompare(b.periodo || '')).map(x => node(x, lvl + 1)).join('')}</div>`;
    const roots = S.objetivos.filter(o => (!o.padreId || !byId('objetivos', o.padreId)) && o.estado !== 'Cancelado').sort((a, b) => ['Anual', 'Trimestral', 'Mensual', 'Semanal'].indexOf(a.nivel) - ['Anual', 'Trimestral', 'Mensual', 'Semanal'].indexOf(b.nivel));
    body = card('Cómo se conectan tus metas', roots.length ? `<div class="tree">${roots.map(o => node(o)).join('')}</div>` : empty('Sin objetivos.'), '') + '<p class="muted small">Año → Trimestre → Mes → Semana. Cada nivel empuja al de arriba.</p>';
  } else {
    body = card('Todos los objetivos', `<div class="tbl-w"><table class="tbl"><thead><tr><th>Nivel</th><th>Periodo</th><th>Objetivo</th><th>Avance</th><th>Situación</th><th>Estado</th></tr></thead><tbody>${S.objetivos.slice().sort((a, b) => (b.periodo || '').localeCompare(a.periodo || '')).map(o => `<tr data-a="objOpen" data-id="${o.id}"><td>${o.nivel}</td><td>${esc(o.periodo || '')}</td><td><b>${esc(o.titulo)}</b></td><td>${pct(O.avance(o))}</td><td>${badge(O.situacion(o))}</td><td>${esc(o.estado)}</td></tr>`).join('')}</tbody></table></div>`, btn('＋ Objetivo (formulario)', 'recNew', { ent: 'objetivos', preset: JSON.stringify({ nivel: 'Mensual', periodo: D.monthKey(D.today()), estado: 'En curso' }) }, 'ghost sm'));
  }
  return `<div class="page-h"><h1>Metas y objetivos</h1><div class="row">${btn('＋ Objetivo del mes', 'wizMes', {}, 'ghost')}</div></div>${tabs}${body}`;
};
ACT.trims = () => { const an = O.principalAnual(); if (an) asistenteTrimestres(an); };
ACT.objValor = d => actualizarValor(d.id);
ACT.objTarea = d => { const o = byId('objetivos', d.id); nuevaTarea({ desc: o.proxima || '', objetivoId: o.id, prio: o.prio || 'Alta' }); };
ACT.objEstado = d => cambiarEstadoObj(d.id, d.e);

V.objetivo = q => {
  const o = byId('objetivos', q.id); if (!o) return empty('Objetivo no encontrado.');
  const hijos = O.hijos(o); const ts = S.tareas.filter(t => t.objetivoId === o.id); const padre = byId('objetivos', o.padreId);
  const hitos = S.hitos.filter(h => h.objetivoId === o.id);
  const evo = (o.avances || []).map(a => ({ l: a.f, v: o.medicion === 'Cuantitativo' && num(o.meta) !== num(o.vIni) ? clamp01((a.v - (num(o.vIni) || 0)) / ((num(o.meta) || 0) - (num(o.vIni) || 0))) : null })).filter(x => x.v != null);
  const ficha = F.objetivo.filter(f => !['nivel', 'periodo', 'tipo', 'padreId', 'titulo', 'medicion', 'vIni', 'vAct', 'meta', 'unidad', 'estado'].includes(f.k) && o[f.k]).map(f => `<div><dt>${f.l}</dt><dd>${f.t === 'ref' ? esc((optsOf(f, o).find(x => x[0] === o[f.k]) || [, o[f.k]])[1]) : f.t === 'date' ? D.long(o[f.k]) : esc(o[f.k]).replace(/\n/g, '<br>')}</dd></div>`).join('');
  return `<div class="page-h"><div>${ico('‹', 'back', {}, 'Volver')}<h1>${esc(o.titulo)}</h1></div><div class="row">${btn('✎ Editar', 'recEdit', { ent: 'objetivos', id: o.id }, 'ghost')}</div></div>
  <div class="cols"><div>
    ${card('', `<div class="anual-top">${Chart.ring(O.avance(o), 110, 'avance')}<div class="anual-t"><small>${esc(o.nivel)} · ${esc(o.periodo || '')} · ${esc(o.tipo || '')}</small>${badge(O.situacion(o))}
      <p>${Chart.bar(O.avance(o), O.previsto(o))}<small>Previsto a hoy: ${pct(O.previsto(o))} · Se mide por: ${esc(o.medicion)}</small></p>
      ${o.medicion === 'Cuantitativo' ? `<p class="vals"><span>Inicio <b>${fmtNum(num(o.vIni))}</b></span><span>Actual <b class="gold-t">${fmtNum(num(o.vAct))}</b></span><span>Meta <b>${fmtNum(num(o.meta))}</b></span> ${esc(o.unidad || '')}</p>` : ''}
      ${padre ? `<p>Aporta a: <a class="lnk" href="#/objetivo?id=${padre.id}">${esc(padre.titulo)}</a></p>` : ''}
      <div class="row wrap gap">${o.medicion === 'Cuantitativo' ? btn('📈 Actualizar valor', 'objValor', { id: o.id }) : ''}${btn('＋ Tarea vinculada', 'newTask', { o: o.id }, 'ghost')}${o.nivel !== 'Semanal' ? btn('＋ Sub-objetivo', 'subObj', { id: o.id }, 'ghost') : ''}${btn('＋ Hito', 'recNew', { ent: 'hitos', preset: JSON.stringify({ objetivoId: o.id, peso: 1, estado: 'Pendiente', obligatorio: 'No' }) }, 'ghost')}</div></div></div>`)}
    ${card('Cambiar estado', `<div class="row wrap gap">${SYS.estadosObjetivo.map(e => `<button class="chip ${o.estado === e ? 'on' : ''}" data-a="objEstado" data-id="${o.id}" data-e="${e}">${e}</button>`).join('')}</div><small class="muted">«Trasladado» copia el objetivo al siguiente periodo.</small>`)}
    ${evo.length > 1 ? card('Evolución del valor', Chart.line(evo)) : ''}
    ${hijos.length ? card('Sub-objetivos', hijos.map(x => objCard(x, { prox: false })).join('')) : ''}
    ${card(`Tareas vinculadas (${ts.length})`, ts.length ? ts.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).map(t => taskRow(t, { showDate: true })).join('') : '<p class="muted">Ninguna tarea vinculada todavía.</p>')}
    ${hitos.length ? card('Hitos', hitos.map(h => `<div class="ent" data-a="recEdit" data-ent="hitos" data-id="${h.id}"><b>${esc(h.nombre)}</b><span>${badge(h.estado)} ${h.limite ? D.short(h.limite) : ''}</span></div>`).join('')) : ''}
  </div><div>${card('Ficha', ficha ? `<dl class="sumlist">${ficha}</dl>` : '<p class="muted">Sin detalles. Edita para completar la ficha.</p>')}</div></div>`;
};
ACT.back = () => history.back();
ACT.subObj = d => {
  const o = byId('objetivos', d.id);
  if (o.nivel === 'Anual') { if (S.objetivos.some(x => x.nivel === 'Trimestral' && x.padreId === o.id)) asistenteMensual({ padreId: o.id }); else asistenteTrimestres(o); }
  else if (o.nivel === 'Trimestral') asistenteMensual({ padreId: o.id, periodo: D.monthKey(O.rango(o)[0] > D.today() ? O.rango(o)[0] : D.today()) });
  else if (o.nivel === 'Mensual') asistenteSemanal(D.weekKey(D.today()), { padreId: o.id });
};

/* ================= SEMANA ================= */
V.semana = q => {
  const key = q.w || D.weekKey(D.today()); const [a, b] = D.weekRange(key);
  const ob = O.delPeriodo('Semanal', key); const main = ob.find(o => o.tipo === 'Principal'); const esp = ob.filter(o => o !== main);
  const ts = S.tareas.filter(t => D.inRange(t.fecha, a, b) && t.estado !== 'Cancelada'); const comp = ts.filter(t => t.estado === 'Completada').length;
  const hasta = b < D.today() ? b : D.today(); const tsHasta = ts.filter(t => t.fecha <= hasta);
  const idx = indiceEjecucion(a, hasta);
  const prevW = D.weekKey(D.add(a, -1)), nextW = D.weekKey(D.add(b, 1));
  const days = [...Array(7)].map((_, i) => D.add(a, i));
  const aprend = S.diario.filter(e => D.inRange(e.fecha, a, b)).length;
  const aplz = ts.reduce((s, t) => s + (t.aplaz || 0), 0);
  const horas = ts.reduce((s, t) => s + T.dur(t), 0) / 60;
  const proy = S.proyectos.filter(p => p.estado === 'Activo').map(p => ({ p, n: S.tareas.filter(t => t.proyectoId === p.id && t.estado === 'Completada' && D.inRange(t.finalizada, a, b)).length })).filter(x => x.n).sort((x, y) => y.n - x.n);
  return `<div class="page-h"><h1>Plan semanal</h1>${btn('📝 Revisión semanal', 'go', { to: `#/revisiones?tipo=Semanal&per=${key}` }, 'ghost')}</div>
  <div class="daynav sm">${ico('‹', 'go', { to: `#/semana?w=${prevW}` }, 'Semana anterior')}<div><b>Semana ${key.split('-W')[1]}</b><span>${D.short(a)} – ${D.short(b)}</span></div>${ico('›', 'go', { to: `#/semana?w=${nextW}` }, 'Semana siguiente')}</div>
  <div class="cols"><div>
    ${main ? card('Objetivo de la semana', objCard(main) + `<dl class="sumlist">${[['Resultado esperado', main.resultado], ['Indicador', main.indicador], ['Por qué', main.motivo], ['Obstáculo', main.obstaculos], ['Estrategia', main.plan]].filter(x => x[1]).map(([l, v]) => `<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`, ico('✎', 'recEdit', { ent: 'objetivos', id: main.id }, 'Editar'))
      : card('', empty('<b class="gold-t">Planea tu semana</b><br>Un objetivo claro para la semana, conectado con tu meta del mes.', btn('🗓 Planear semana (asistente)', 'wizSem', { w: key })))}
    ${card('Objetivos específicos', (esp.length ? esp.map(o => `<div class="ent" data-a="objOpen" data-id="${o.id}"><b>${esc(o.titulo)}</b><span>${badge(O.situacion(o))} ${pct(O.avance(o))} · ${S.tareas.filter(t => t.objetivoId === o.id && T.abierta(t)).length} tareas abiertas${o.limite ? ' · ' + D.short(o.limite) : ''}</span></div>`).join('') : '<p class="muted">Los pasos concretos de la semana.</p>'), btn('＋ Agregar', 'objEsp', { w: key }, 'ghost sm'))}
    ${card('Tablero de la semana', `<div class="week">${days.map(f => { const dt = T.delDia(f); return `<div class="wd ${f === D.today() ? 'today' : ''}"><div class="wd-h" data-a="go" data-to="#/dia?f=${f}"><b>${D.DIAS[D.dow(f) - 1].slice(0, 3)}</b><span>${D.parse(f).getDate()}</span><small>${dt.filter(t => t.estado === 'Completada').length}/${dt.length}</small></div>${dt.map(t => `<div class="wt ${t.estado === 'Completada' ? 'done' : ''}" data-a="tEdit" data-id="${t.id}">${esc(t.desc)}</div>`).join('')}${S.eventos.filter(e => e.fecha === f && e.estado !== 'Cancelado').map(e => `<div class="wt ev" data-a="evEdit" data-id="${e.id}">📅 ${e.hIni || ''} ${esc(e.titulo)}</div>`).join('')}<button class="wadd" data-a="newTask" data-f="${f}">＋</button></div>`; }).join('')}</div>`)}
  </div><div>
    ${card('Revisión automática de la semana', `<div class="tiles in">${tile('Tareas planificadas', ts.length)}${tile('Completadas', comp)}${tile('Pendientes', ts.length - comp)}${tile('Cumplimiento (a hoy)', pct(tsHasta.length ? tsHasta.filter(t => t.estado === 'Completada').length / tsHasta.length : null))}${tile('Cumplimiento hábitos', pct(H.global(a, hasta)))}${tile('Objetivos semanales alcanzados', `${ob.filter(o => O.avance(o) >= 1 || o.estado === 'Alcanzado').length}/${ob.length}`)}${tile('Horas planificadas', horas.toFixed(1))}${tile('Aplazamientos', aplz)}${tile('Aprendizajes', aprend)}${tile('Índice de ejecución', pct(idx.idx))}</div>
      ${proy.length ? `<p class="small">Proyectos con más avance: ${proy.slice(0, 3).map(x => `<b>${esc(x.p.nombre)}</b> (${x.n})`).join(', ')}</p>` : ''}`)}
    ${card('Cumplimiento por día', Chart.bars(days.map(f => { const r = resumenDia(f); return { l: D.LETRAS[D.dow(f) - 1], v: f <= D.today() ? r.cumpl : null }; }), 120))}
  </div></div>`;
};
ACT.wizSem = d => asistenteSemanal(d.w);
ACT.objEsp = d => objetivoEspecifico(d.w);
