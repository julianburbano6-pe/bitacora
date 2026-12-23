// Mi Rumbo · Base de datos editable, Ajustes, Ayuda y Bienvenida.
'use strict';

/* ================= BASE DE DATOS ================= */
const TABLAS = {
  tareas: { l: 'Tareas', cols: ['id', 'fecha', 'hIni', 'desc', 'prio', 'cat', 'estado', 'proyectoId', 'objetivoId', 'aplaz'] },
  habitos: { l: 'Hábitos', cols: ['id', 'nombre', 'frec', 'hora', 'inicio', 'reto', 'estado'] },
  registros: { l: 'Registro de hábitos', virtual: true },
  objetivos: { l: 'Objetivos', cols: ['id', 'nivel', 'periodo', 'tipo', 'titulo', 'medicion', 'vAct', 'meta', 'estado'] },
  proyectos: { l: 'Proyectos', cols: ['id', 'nombre', 'inicio', 'limite', 'prio', 'estado', 'modalidad'] },
  hitos: { l: 'Hitos', cols: ['id', 'proyectoId', 'nombre', 'peso', 'limite', 'obligatorio', 'estado'] },
  eventos: { l: 'Agenda', cols: ['id', 'fecha', 'hIni', 'hFin', 'titulo', 'tipo', 'estado'] },
  bandeja: { l: 'Bandeja', cols: ['id', 'fecha', 'desc', 'tipo', 'estado', 'destino'] },
  diario: { l: 'Diario', cols: ['id', 'fecha', 'tipo', 'titulo', 'autoeval'] },
  decisiones: { l: 'Decisiones', cols: ['id', 'fecha', 'decision', 'revision', 'estado'] },
  estrategia: { l: 'Cambios de estrategia', cols: ['id', 'fecha', 'objetivoId', 'cambio'] },
  dias: { l: 'Registro de días', virtual: true },
  revisiones: { l: 'Revisiones', cols: ['id', 'tipo', 'periodo', 'version', 'generada'] },
  hist: { l: 'Historial de cambios', virtual: true },
};
const labelOf = (ent, k) => { if (k === 'id') return 'ID'; const f = (F[SCHEMA_OF[ent]] || []).find(x => x.k === k); return f ? f.l : ({ version: 'Versión', generada: 'Generada', destino: 'Destino' }[k] || k); };
const showVal = (ent, k, v) => { if (v == null || v === '') return ''; if (k.endsWith('Id') && v) { const e = { proyectoId: 'proyectos', objetivoId: 'objetivos', hitoId: 'hitos' }[k]; const r = byId(e, v); return r ? (r.nombre || r.titulo) : v; } if (Array.isArray(v)) return v.join(','); if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return D.short(v) + ' ' + v.slice(0, 4); return String(v); };
function filasVirtual(t) {
  if (t === 'registros') return Object.entries(S.regHab).flatMap(([hid, regs]) => Object.entries(regs).map(([f, r]) => ({ hid, habito: (byId('habitos', hid) || {}).nombre || hid, fecha: f, estado: ESTADO_HAB[r.e] || r.e, cant: r.cant ?? '', obs: r.obs || '' }))).sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (t === 'dias') return Object.entries(S.dias).map(([f, d]) => ({ fecha: f, horas: d.horas ?? '', prioridades: (d.p || []).length, logre: d.logre || '', aprendi: d.aprendi || '', animo: d.animo || '', cerrado: d.cerrado ? 'Sí' : '' })).sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (t === 'hist') return S.hist.map(h => ({ fecha: h.f, tabla: h.ent, registro: h.id, accion: h.accion, detalle: h.det }));
  return [];
}
V.datos = q => {
  const t = q.t || 'tareas'; const def = TABLAS[t]; const s = (q.s || '').toLowerCase();
  let head, rows;
  if (def.virtual) { const fr = filasVirtual(t); head = fr.length ? Object.keys(fr[0]).filter(k => k !== 'hid') : []; rows = fr.filter(r => !s || JSON.stringify(r).toLowerCase().includes(s)).map(r => ({ r, attrs: t === 'registros' ? `data-a="regEdit" data-id="${r.hid}" data-f="${r.fecha}"` : t === 'dias' ? `data-a="diaEdit" data-f="${r.fecha}"` : '' })); }
  else { head = def.cols; rows = S[t].filter(r => !s || JSON.stringify(r).toLowerCase().includes(s)).slice().reverse().map(r => ({ r, attrs: `data-a="recEdit" data-ent="${t}" data-id="${r.id}"` })); }
  return `<div class="page-h"><h1>Base de datos</h1><div class="row">${!def.virtual ? btn('＋ Agregar registro', 'recNew', { ent: t }) : ''}${btn('⬇ CSV', 'csv', { t }, 'ghost')}</div></div>
  <p class="muted">Aquí ves y editas todo lo que guarda la app, como en las tablas de Excel. Toca una fila para editarla o eliminarla.</p>
  <div class="tabs scroll">${Object.entries(TABLAS).map(([k, v]) => `<a class="${k === t ? 'on' : ''}" href="#/datos?t=${k}">${v.l} <small>${v.virtual ? filasVirtual(k).length : S[k].length}</small></a>`).join('')}</div>
  ${card('', `<form class="qa" data-form="buscarDatos"><input type="hidden" name="t" value="${t}"><input name="s" value="${esc(q.s || '')}" placeholder="Buscar en ${esc(def.l)}…"><button class="btn ghost sm">Buscar</button></form>
  <div class="tbl-w"><table class="tbl db"><thead><tr>${head.map(k => `<th>${esc(def.virtual ? k : labelOf(t, k))}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 500).map(({ r, attrs }) => `<tr ${attrs}>${head.map(k => `<td>${esc(showVal(t, k, r[k])).slice(0, 80)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length || 1}" class="muted">Sin registros.</td></tr>`}</tbody></table></div>${rows.length > 500 ? '<p class="muted small">Mostrando 500. Usa la búsqueda.</p>' : ''}`)}`;
};
ACT.regEdit = d => cantidadHabito(d.id, d.f);
ACT.diaEdit = d => Form.open(`Día ${D.long(d.f)}`, F.dia, S.dias[d.f] || {}, x => { S.dias[d.f] = { ...(S.dias[d.f] || {}), ...x }; save(); rerender(); }, { onDelete: () => { delete S.dias[d.f]; save(); rerender(); } });
ACT.csv = d => IO.csv(d.t);

/* ================= AJUSTES ================= */
const CFG_F = [
  { t: 'sep', l: 'Mis datos' },
  { k: 'nombre', l: 'Tu nombre', t: 'text' },
  { k: 'anio', l: 'Año de planificación', t: 'num' },
  { k: 'tema', l: 'Colores', t: 'sel', o: [['cafe', 'Café oscuro y dorado'], ['beige', 'Beige y dorado'], ['vino', 'Vino tinto y dorado']], chips: true, full: true },
  { t: 'sep', l: 'Jornada' },
  { k: 'horaIni', l: 'Inicio de jornada', t: 'time' }, { k: 'horaFin', l: 'Fin de jornada', t: 'time' },
  { k: 'descanso', l: 'Minutos de descanso', t: 'num' }, { k: 'diasLab', l: 'Días laborables', t: 'days' },
  { k: 'horasNoLab', l: 'Horas disponibles en días no laborables', t: 'num' }, { k: 'durDef', l: 'Duración por defecto de una tarea (min)', t: 'num' },
  { k: 'pedirDurReal', l: 'Preguntar la duración real al completar', t: 'sel', o: 'siNo', chips: true },
  { t: 'sep', l: 'Hábitos' },
  { k: 'retoDef', l: 'Duración del reto por defecto (días)', t: 'num' }, { k: 'pesoParcial', l: 'Valor de un día parcial (0 a 1)', t: 'num' },
  { k: 'sinRegistroIncumple', l: 'Un día pasado sin registro cuenta como no cumplido', t: 'sel', o: 'siNo', chips: true },
  { k: 'parcialRacha', l: 'Un día parcial mantiene la racha', t: 'sel', o: 'siNo', chips: true },
  { k: 'umbralAtencion', l: 'Alerta si el cumplimiento de 7 días baja de (0 a 1)', t: 'num' },
  { t: 'sep', l: 'Proyectos y alertas' },
  { k: 'diasEstanc', l: 'Días sin actividad para "estancado"', t: 'num' }, { k: 'umbralRiesgo', l: 'Desviación para "en riesgo" (0 a 1)', t: 'num' },
  { k: 'umbralSobrecarga', l: 'Carga que activa alerta de sobrecarga (1 = 100%)', t: 'num' }, { k: 'diasAlertaEvento', l: 'Días de antelación para avisar compromisos', t: 'num' },
  { k: 'diasBandeja', l: 'Días máximos en la bandeja', t: 'num' }, { k: 'recordatorios', l: 'Recordatorios con la app abierta', t: 'sel', o: 'siNo', chips: true },
  { t: 'sep', l: 'Índice de ejecución (pesos que suman 1)' },
  { k: 'pesoIdxTareas', l: 'Peso de las tareas', t: 'num' }, { k: 'pesoIdxHabitos', l: 'Peso de los hábitos', t: 'num' }, { k: 'pesoIdxObjetivos', l: 'Peso del ritmo de objetivos', t: 'num' },
];
const LISTAS_L = { categorias: 'Categorías de tareas', areas: 'Áreas de vida', prioridades: 'Prioridades', motivos: 'Motivos de aplazamiento', tiposBandeja: 'Tipos de bandeja', tiposEvento: 'Tipos de compromiso', tiposDiario: 'Tipos de entrada del diario', duracionesReto: 'Duraciones de reto (días)' };
V.ajustes = () => {
  const ult = S.cfg.ultimoRespaldo;
  return `<div class="page-h"><h1>Ajustes</h1></div>
  <div class="cols"><div>
    ${card('Copias de seguridad', `<p class="muted">Tus datos viven solo en este dispositivo. Haz una copia cada semana y guárdala en Drive o WhatsApp.</p><p>Última copia: <b>${ult ? esc(ult) : 'nunca'}</b></p>
      <div class="row wrap gap">${btn('💾 Hacer copia', 'backup')}${navigator.canShare || window.MiRumboAndroid ? btn('📤 Compartir copia', 'backupShare', {}, 'ghost') : ''}${btn('♻️ Restaurar copia', 'restore', {}, 'ghost')}</div>`)}
    ${card('Exportar', `<div class="row wrap gap">${btn('📊 Todo a Excel', 'xlsx', {}, 'ghost')}${btn('📄 Mi plan en PDF', 'pdfPlan', {}, 'ghost')}</div>`)}
    ${card('Importar desde mi plantilla de Excel', `<p class="muted">Trae tus tareas, objetivos, proyectos, hábitos, registros, agenda, diario y decisiones desde <b>SistemaProductividad.xlsm</b>. Los registros con el mismo ID se actualizan; nada más se borra.</p>${btn('📥 Elegir archivo de Excel', 'importXlsx')}`)}
    ${card('Listas desplegables', Object.entries(LISTAS_L).map(([k, l]) => `<div class="lista"><div class="row between"><b>${l}</b>${ico('＋', 'listAdd', { k }, 'Agregar')}</div><div class="chips">${S.listas[k].map((v, i) => `<span class="chip on">${esc(v)}<button class="cx" data-a="listDel" data-k="${k}" data-i="${i}" aria-label="Quitar">✕</button></span>`).join('')}</div></div>`).join('') + '<p class="muted small">Prioridades, estados y niveles del sistema no se editan para que los cálculos funcionen.</p>')}
  </div><div>
    ${card('Preferencias y parámetros', `<form class="form grid2" data-form="cfg">${CFG_F.map(f => f.t === 'sep' ? `<div class="fsep">${f.l}</div>` : `<label class="fld"><span>${esc(f.l)}</span>${fieldHTML(f, S.cfg[f.k], S.cfg)}</label>`).join('')}<div class="full row end"><button class="btn gold">Guardar ajustes</button></div></form>`)}
    ${card('Notificaciones', `${window.MiRumboAndroid ? '<p class="muted">Te aviso a la hora de tus hábitos, tareas con hora, compromisos y el cierre del día, aunque la app esté cerrada. Si no llegan, revisa en Ajustes del teléfono → Apps → Mi Rumbo → Notificaciones y Batería (sin restricciones).</p>' + btn('🔔 Probar notificación', 'notifTest', {}, 'ghost') : `<p class="muted">Con la app abierta (o en segundo plano reciente) te aviso a la hora de tus hábitos, tareas y compromisos.</p>${btn('🔔 Permitir notificaciones', 'notif', {}, 'ghost')} <small>Estado: ${'Notification' in window ? Notification.permission : 'no disponible'}</small>`}`)}
    ${card('Zona de cuidado', `<div class="row wrap gap">${btn('Cargar datos de ejemplo', 'demo', {}, 'ghost')}${btn('🗑 Borrar todos mis datos', 'wipe', {}, 'wine')}</div>`)}
  </div></div>`;
};
ACT.backup = () => IO.backup();
ACT.backupShare = () => IO.backup(true);
ACT.restore = () => IO.pick('.json,application/json', IO.restore);
ACT.xlsx = () => IO.excel();
ACT.pdfPlan = () => IO.pdfPlan();
ACT.importXlsx = () => IO.pick('.xlsx,.xlsm,.xls', IO.importExcel);
ACT.listAdd = d => { const v = prompt(`Nuevo valor para «${LISTAS_L[d.k]}»:`); if (v && v.trim() && !S.listas[d.k].includes(v.trim())) { S.listas[d.k].push(v.trim()); save(); rerender(); } };
ACT.listDel = async d => { const v = S.listas[d.k][d.i]; if (d.k === 'prioridades') return toast('Las prioridades se usan en los cálculos.'); if (await confirmBox(`¿Quitar «${esc(v)}» de la lista? Los registros que ya lo usan no cambian.`, 'Quitar')) { S.listas[d.k].splice(d.i, 1); save(); rerender(); } };
ACT.notifTest = () => { MiRumboAndroid.notificar('🔔 Así te llegarán los recordatorios de Mi Rumbo.'); };
ACT.notif = async () => { if (!('Notification' in window)) return toast('Este navegador no permite notificaciones.'); const p = await Notification.requestPermission(); toast(p === 'granted' ? 'Notificaciones activadas ✓' : 'Permiso no concedido'); rerender(); };
ACT.wipe = async () => { if (await confirmBox('Esto borra TODO (tareas, hábitos, metas…). ¿Ya hiciste una copia?', 'Borrar todo', true) && await confirmBox('¿Seguro? No se puede deshacer.', 'Sí, borrar', true)) { S = blankState(); await saveNow(); location.hash = '#/'; location.reload(); } };
ACT.demo = async () => { if (await confirmBox('Se agregarán un objetivo, hábitos, un proyecto y tareas de ejemplo para que veas cómo funciona. Puedes borrarlos después.', 'Agregar ejemplo')) { cargarDemo(); toast('Ejemplo cargado'); location.hash = '#/'; } };

function cargarDemo() {
  const hoy = D.today(); const y = String(S.cfg.anio);
  const an = upsert('objetivos', { nivel: 'Anual', periodo: y, tipo: 'Principal', titulo: 'Aumentar mis ingresos mensuales a 4 millones', motivo: 'Dar estabilidad a mi familia y poder invertir', medicion: 'Cuantitativo', unidad: 'COP', vIni: 2500000, vAct: 2900000, meta: 4000000, inicio: `${y}-01-01`, limite: `${y}-12-31`, estado: 'En curso', proxima: 'Actualizar hoja de vida', indicador: 'Ingreso mensual fijo ≥ 4M' });
  const m = upsert('objetivos', { nivel: 'Mensual', periodo: D.monthKey(hoy), tipo: 'Principal', padreId: an.id, titulo: 'Terminar el curso de preparación', medicion: 'Tareas', estado: 'En curso', prio: 'Alta', proxima: 'Leer módulo 1' });
  const p = upsert('proyectos', { nombre: 'Preparación examen', resultado: 'Curso completo y repasado', objetivoId: m.id, inicio: D.add(hoy, -5), limite: D.add(hoy, 20), prio: 'Alta', estado: 'Activo', modalidad: 'Mixto', cat: 'Aprendizaje' });
  upsert('hitos', { proyectoId: p.id, nombre: 'Módulos 1 a 8 leídos', peso: 1, limite: D.add(hoy, 7), obligatorio: 'Sí', estado: 'Pendiente' });
  [['Leer módulo 1 y hacer cuestionario', 0, '06:00', 'Alta'], ['Repasar notas del módulo 1', 0, '19:00', 'Media'], ['Leer módulo 2', 1, '06:00', 'Alta']].forEach(([d, o, h, pr]) => upsert('tareas', normalizarTarea({ desc: d, fecha: D.add(hoy, o), hIni: h, dur: 60, prio: pr, cat: 'Aprendizaje', proyectoId: p.id, objetivoId: m.id })));
  const h1 = upsert('habitos', { nombre: 'Leer 20 minutos', frec: 'Diaria', hora: '21:00', minima: 'Leer 1 página', reto: '21', inicio: D.add(hoy, -6), estado: 'Activo', area: 'Aprendizaje' });
  const h2 = upsert('habitos', { nombre: 'Hacer ejercicio', frec: 'Días de la semana', dias: ['L', 'M', 'X', 'J', 'V'], hora: '05:30', minima: '10 flexiones', reto: '30', inicio: D.add(hoy, -6), estado: 'Activo', area: 'Salud' });
  for (let i = 1; i <= 6; i++) { const f = D.add(hoy, -i); H.setReg(h1, f, i === 3 ? 'P' : 'C'); if (H.programado(h2, f)) H.setReg(h2, f, i === 2 ? 'N' : 'C'); }
  save();
}

/* ================= AYUDA ================= */
V.ayuda = () => `<div class="page-h"><h1>Cómo usar Mi Rumbo</h1></div>
  ${card('Tu rutina en 3 momentos', `<ol class="steps">
    <li><b>Mañana (2 min) ☀️ Planear mi día:</b> la app te pregunta tus horas disponibles, te ofrece pasar lo pendiente a hoy y te ayuda a elegir 3 prioridades.</li>
    <li><b>Durante el día:</b> marca tareas ✓ y hábitos ✓ ½ ✗. Usa <b>Modo enfoque</b> para trabajar una sola cosa con temporizador.</li>
    <li><b>Noche (3 min) 🌙 Cerrar el día:</b> respondes 5 preguntas, lo pendiente pasa a mañana y lo aprendido va a tu diario.</li></ol>`)}
  ${card('Tus metas en cascada', `<p><b>Año → Trimestre → Mes → Semana → Día.</b> Define tu objetivo anual con el asistente; la app lo divide en trimestres, te pide el objetivo de cada mes y de cada semana. Al vincular tus tareas a un objetivo, la app mide si tu día a día realmente te acerca a tu meta.</p>
    <p><b>Cómo se calcula el avance:</b> Cuantitativo = (actual − inicial) / (meta − inicial). Por tareas = tareas hechas / tareas vinculadas. Por hitos = hitos cumplidos. Por hijos = promedio de sus sub-objetivos. <b>Previsto</b> = tiempo transcurrido del periodo. Si el avance va 15 puntos por debajo del previsto: «En riesgo»; 25 puntos: «Atrasado».</p>`)}
  ${card('Hábitos', `<p>Cada hábito arranca con un <b>reto</b> (21 días por defecto). ✓ cumplido, ½ versión mínima (no rompe la racha), ✗ no cumplido, P pausa justificada (no cuenta). Cumplimiento = (cumplidos + 0,5 × parciales) / días programados. Si un hábito baja de 60% en 7 días, la app te avisa.</p>`)}
  ${card('Escritura rápida de tareas', `<p>Escribe en una sola línea y la app entiende: <code>mañana 3pm llamar a Juan 30min !alta</code>, <code>viernes 7:00 gimnasio 1h</code>, <code>15/01 pagar arriendo #personal</code>. Si escribes una tarea parecida a una anterior, copia su proyecto y objetivo.</p>`)}
  ${card('Tus datos', `<p>Todo se guarda solo en este dispositivo, sin internet. En <b>Base de datos</b> puedes ver y editar cada tabla. En <b>Ajustes</b> haces copias, exportas a Excel o PDF, editas las listas desplegables e importas tu plantilla de Excel.</p>`)}`;

/* ================= BIENVENIDA ================= */
V.bienvenida = () => `<div class="welcome">
  <div class="logo-big"><img src="icon-192.png" alt=""></div>
  <h1 class="gold-t">Mi Rumbo</h1><p class="lead">Hábitos, planner diario y metas. Tú respondes; la app organiza, calcula y te recuerda.</p>
  <form class="form" data-form="bienvenida"><label class="fld"><span>¿Cómo te llamas?</span><input name="nombre" value="${esc(S.cfg.nombre)}" placeholder="Tu nombre" autocomplete="name"></label>
  <label class="fld"><span>¿Qué año vas a planear?</span><input name="anio" type="number" value="${S.cfg.anio}"></label>
  <label class="fld"><span>¿A qué hora empiezas y terminas tu jornada?</span><div class="row gap"><input name="horaIni" type="time" value="${S.cfg.horaIni}"><input name="horaFin" type="time" value="${S.cfg.horaFin}"></div></label>
  <div class="fld"><span>¿Qué días trabajas?</span>${fieldHTML({ k: 'diasLab', t: 'days' }, S.cfg.diasLab)}</div>
  <p class="muted">¿Cómo quieres empezar?</p>
  <div class="grid-opts">
    <button class="opt" name="modo" value="asistente">🎯<b>Con el asistente</b><small>Te pregunto tu objetivo del año y tus hábitos</small></button>
    <button class="opt" name="modo" value="excel">📥<b>Importar mi Excel</b><small>Trae lo que tienes en SistemaProductividad.xlsm</small></button>
    <button class="opt" name="modo" value="demo">👀<b>Ver un ejemplo</b><small>Con datos de muestra</small></button>
    <button class="opt" name="modo" value="vacio">✨<b>Empezar vacío</b><small>Lo lleno yo</small></button>
  </div></form></div>`;
