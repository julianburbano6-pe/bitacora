// Mi Rumbo · copias, Excel (exportar e importar la plantilla) y PDF.
'use strict';

const IO = {
  pick(accept, fn) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept;
    i.onchange = () => { if (i.files[0]) fn(i.files[0]); }; i.click();
  },
  download(blob, name) {
    if (window.MiRumboAndroid) { IO.aBase64(blob).then(b64 => { const r = MiRumboAndroid.guardarArchivo(name, b64, blob.type || 'application/octet-stream'); toast(r === 'ok' ? `Guardado en Descargas/MiRumbo: ${name}` : `No se pudo guardar (${r})`, 4000); }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  },
  aBase64: blob => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(blob); }),
  async backup(share = false) {
    const name = `MiRumbo_copia_${D.today()}.json`;
    S.cfg.ultimoRespaldo = nowStamp();
    const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
    await saveNow();
    if (share && window.MiRumboAndroid) { const r = MiRumboAndroid.compartirArchivo(name, await IO.aBase64(blob), 'application/json'); if (r !== 'ok') toast('No se pudo compartir: ' + r); rerender(); return; }
    if (share && navigator.canShare) {
      const file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Copia Mi Rumbo' }); toast('Copia compartida ✓'); rerender(); return; } catch (e) { if (e.name === 'AbortError') return; } }
    }
    IO.download(blob, name); toast('Copia descargada ✓'); rerender();
  },
  async restore(file) {
    try {
      const data = JSON.parse(await file.text());
      if (!data || !data.cfg || !Array.isArray(data.tareas)) throw new Error('No es una copia de Mi Rumbo');
      if (!await confirmBox(`¿Restaurar la copia «${esc(file.name)}»? Reemplaza los datos actuales de este dispositivo.`, 'Restaurar', true)) return;
      S = migrate(data); S.onboarded = true; await saveNow(); toast('Copia restaurada ✓'); location.hash = '#/'; rerender();
    } catch (e) { toast(`No se pudo restaurar: ${e.message}`, 4000); }
  },
  tablas() {
    const rows = (ent) => S[ent].map(r => { const o = {}; const fs = F[SCHEMA_OF[ent]] || []; o.ID = r.id; fs.forEach(f => { let v = r[f.k]; if (Array.isArray(v)) v = v.join(','); o[f.l] = v ?? ''; }); o.Creado = r.creado || ''; o.Modificado = r.mod || ''; return o; });
    const out = {
      Tareas: rows('tareas').map((o, i) => ({ ...o, 'Fecha original': S.tareas[i].fechaOrig || '', Aplazamientos: S.tareas[i].aplaz || 0, 'Motivo aplazamiento': S.tareas[i].motivoAplaz || '', 'Finalizada el': S.tareas[i].finalizada || '', Cuadrante: T.cuadrante(S.tareas[i]) })),
      Hábitos: rows('habitos').map((o, i) => { const h = S.habitos[i]; return { ...o, 'Racha actual': H.racha(h), 'Mejor racha': H.mejorRacha(h), 'Cumplimiento 7d': H.stats(h, D.add(D.today(), -6), D.today()).cumpl, 'Cumplimiento 30d': H.stats(h, D.add(D.today(), -29), D.today()).cumpl }; }),
      'Registro hábitos': filasVirtual('registros').map(r => ({ HábitoID: r.hid, Hábito: r.habito, Fecha: r.fecha, Estado: r.estado, Cantidad: r.cant, Observaciones: r.obs })),
      Objetivos: rows('objetivos').map((o, i) => ({ ...o, Avance: O.avance(S.objetivos[i]), Previsto: O.previsto(S.objetivos[i]), Situación: O.situacion(S.objetivos[i]) })),
      Proyectos: rows('proyectos').map((o, i) => ({ ...o, Avance: P.avance(S.proyectos[i]), Previsto: P.previsto(S.proyectos[i]), Salud: P.salud(S.proyectos[i]) })),
      Hitos: rows('hitos'), Agenda: rows('eventos'), Bandeja: rows('bandeja'), Diario: rows('diario'), Decisiones: rows('decisiones'), Estrategia: rows('estrategia'),
      'Registro días': Object.entries(S.dias).map(([f, d]) => ({ Fecha: f, 'Horas disponibles': d.horas ?? '', 'Prioridad 1': nombreT(d.p?.[0]), 'Prioridad 2': nombreT(d.p?.[1]), 'Prioridad 3': nombreT(d.p?.[2]), 'Qué logré': d.logre || '', 'Qué quedó pendiente': d.pendiente || '', 'Obstáculo': d.obstaculo || '', 'Qué aprendí': d.aprendi || '', 'Qué hacer mañana': d.manana || '', Ánimo: d.animo || '', Gratitud: d.gratitud || '' })),
      Revisiones: S.revisiones.map(r => ({ ID: r.id, Tipo: r.tipo, Periodo: r.periodo, Versión: r.version, Generada: r.generada, ...Object.fromEntries(Object.entries(SNAP_L).map(([k, l]) => [l, r.snap[k] ?? ''])), ...Object.fromEntries(PREG_REV.map((p, i) => [p, r.resp?.[i] || ''])) })),
    };
    return out;
  },
  excel() {
    const wb = XLSX.utils.book_new(); const t = IO.tablas();
    for (const [n, rows] of Object.entries(t)) { const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ '(vacío)': '' }]); XLSX.utils.book_append_sheet(wb, ws, n.slice(0, 31)); }
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    IO.download(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `MiRumbo_${D.today()}.xlsx`); if (!window.MiRumboAndroid) toast('Excel descargado ✓');
  },
  csv(t) {
    let rows; if (TABLAS[t].virtual) rows = filasVirtual(t); else { const all = IO.tablas(); const map = { tareas: 'Tareas', habitos: 'Hábitos', objetivos: 'Objetivos', proyectos: 'Proyectos', hitos: 'Hitos', eventos: 'Agenda', bandeja: 'Bandeja', diario: 'Diario', decisiones: 'Decisiones', estrategia: 'Estrategia', revisiones: 'Revisiones' }; rows = all[map[t]] || []; }
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{}]); const csv = '\ufeff' + XLSX.utils.sheet_to_csv(ws, { FS: ';' });
    IO.download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `MiRumbo_${t}_${D.today()}.csv`);
  },

  /* ---------- Importar la plantilla SistemaProductividad.xlsm ---------- */
  async importExcel(file) {
    toast('Leyendo el Excel…', 6000);
    let wb; try { wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true }); } catch (e) { return toast('No se pudo leer el archivo: ' + e.message, 4000); }
    const cv = v => {
      if (v instanceof Date) { if (v.getUTCFullYear() < 1901) return `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}`; return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`; }
      if (typeof v === 'string') return v.trim(); return v;
    };
    const tabla = (sheet, first = 'ID') => {
      const ws = wb.Sheets[sheet]; if (!ws) return [];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
      let hi = -1, best = 3; rows.forEach((r, i) => { const n = r.filter(Boolean).length; if (r[0] === first && n > best) { best = n; hi = i; } }); if (hi < 0) return [];
      const head = rows[hi]; const out = [];
      for (let i = hi + 1; i < rows.length; i++) { const r = rows[i]; if (r[0] === '' || r[0] == null) continue; const o = {}; head.forEach((h, j) => { if (h) o[h] = cv(r[j]); }); out.push(o); }
      return out;
    };
    const map = (rows, m, fix) => rows.map(r => { const o = {}; for (const [a, b] of Object.entries(m)) { const v = r[a]; if (v !== '' && v != null) o[b] = typeof v === 'number' && !['dur', 'peso', 'vIni', 'vAct', 'meta', 'durReal', 'aplaz', 'imp', 'urg', 'cadaN', 'durMin', 'recordatorio', 'presupuesto', 'autoeval', 'horas'].includes(b) ? String(v) : v; } return fix ? fix(o, r) : o; }).filter(o => o.id || o.fecha);
    const M = {
      tareas: ['Mi Día', { ID: 'id', Fecha: 'fecha', 'Hora inicio': 'hIni', 'Hora fin': 'hFin', 'Duración estimada (min)': 'dur', Descripción: 'desc', 'Resultado esperado': 'resultado', Categoría: 'cat', Área: 'area', Prioridad: 'prio', Importancia: 'imp', Urgencia: 'urg', ProyectoID: 'proyectoId', ObjetivoID: 'objetivoId', HitoID: 'hitoId', Peso: 'peso', 'Fecha límite': 'limite', Estado: 'estado', 'Finalizada el': 'finalizada', 'Duración real (min)': 'durReal', 'Fecha original': 'fechaOrig', Aplazamientos: 'aplaz', 'Motivo aplazamiento': 'motivoAplaz', Observaciones: 'obs', Creado: 'creado', Modificado: 'mod' }],
      objetivos: ['Objetivos', { ID: 'id', Nivel: 'nivel', Periodo: 'periodo', Tipo: 'tipo', ObjetivoPadreID: 'padreId', Título: 'titulo', Motivo: 'motivo', 'Resultado esperado': 'resultado', Área: 'area', Indicador: 'indicador', Medición: 'medicion', Unidad: 'unidad', 'Valor inicial': 'vIni', 'Valor actual': 'vAct', Meta: 'meta', 'Fecha inicio': 'inicio', 'Fecha límite': 'limite', ProyectoID: 'proyectoId', Prioridad: 'prio', Obstáculos: 'obstaculos', 'Plan de acción': 'plan', 'Próxima acción': 'proxima', Estado: 'estado', 'Resultado final': 'resultadoFinal', Reflexión: 'reflexion', Evidencia: 'evidencia', 'Situación actual': 'situacion', 'Beneficio esperado': 'beneficio', 'Recursos necesarios': 'recursos', 'Habilidades a desarrollar': 'habilidades', Apoyos: 'apoyos', 'Primer paso': 'primerPaso', Creado: 'creado', Modificado: 'mod' }, o => { if (o.nivel === 'Diario') o.nivel = 'Semanal'; if (o.periodo) o.periodo = String(o.periodo); return o; }],
      proyectos: ['Proyectos', { ID: 'id', Nombre: 'nombre', Descripción: 'desc', ObjetivoID: 'objetivoId', 'Resultado esperado': 'resultado', 'Fecha inicio': 'inicio', 'Fecha límite': 'limite', Prioridad: 'prio', Estado: 'estado', Categoría: 'cat', 'Indicador de éxito': 'indicador', Presupuesto: 'presupuesto', 'Modalidad avance': 'modalidad', 'Próxima acción': 'proxima', Observaciones: 'obs', Creado: 'creado', Modificado: 'mod' }],
      hitos: ['Hitos', { ID: 'id', ProyectoID: 'proyectoId', ObjetivoID: 'objetivoId', Nombre: 'nombre', 'Criterio de finalización': 'criterio', Peso: 'peso', 'Fecha límite': 'limite', Obligatorio: 'obligatorio', Estado: 'estado', 'Fecha completado': 'completado', Observaciones: 'obs' }],
      habitos: ['Hábitos', { ID: 'id', Nombre: 'nombre', Descripción: 'desc', Motivo: 'motivo', Área: 'area', Frecuencia: 'frec', Días: 'dias', 'Cada N días': 'cadaN', 'Fecha inicio': 'inicio', 'Duración reto (días)': 'reto', 'Hora programada': 'hora', 'Duración prevista (min)': 'durMin', 'Versión mínima': 'minima', Meta: 'meta', Unidad: 'unidad', Estado: 'estado', 'Pausado desde': 'pausadoDesde', 'Fecha de cierre': 'cierre', Notas: 'notas' }, o => { o.dias = o.dias ? String(o.dias).split(/[,\s]+/).filter(Boolean) : []; if (!o.estado || o.estado === 'Pendiente') o.estado = 'Activo'; if (o.reto) o.reto = String(o.reto); o.inicio = o.inicio || D.today(); o.frec = o.frec || 'Diaria'; return o; }],
      eventos: ['Agenda', { ID: 'id', Título: 'titulo', Descripción: 'desc', Fecha: 'fecha', 'Hora inicio': 'hIni', 'Hora fin': 'hFin', Tipo: 'tipo', 'Ubicación o enlace': 'lugar', Prioridad: 'prio', ProyectoID: 'proyectoId', 'Recordatorio (min)': 'recordatorio', Estado: 'estado' }, o => { if (o.recordatorio != null) o.recordatorio = String(o.recordatorio); return o; }],
      bandeja: ['Bandeja', { ID: 'id', 'Fecha captura': 'fecha', Descripción: 'desc', Tipo: 'tipo', Área: 'area', 'Fecha límite': 'limite', Notas: 'notas', Estado: 'estado', Destino: 'destino' }, o => { if (o.fecha && o.fecha.length > 10) o.fecha = o.fecha.slice(0, 10); return o; }],
      diario: ['Diario', { ID: 'id', Fecha: 'fecha', Título: 'titulo', Tipo: 'tipo', 'Área profesional': 'area', 'Aprendizaje principal': 'aprendizaje', Descripción: 'desc', Fuente: 'fuente', Habilidad: 'habilidad', 'Error o dificultad': 'error', 'Solución aplicada': 'solucion', 'Cómo lo aplicaré': 'aplicare', 'Próxima acción': 'proxima', ProyectoID: 'proyectoId', ObjetivoID: 'objetivoId', 'Palabras clave': 'claves', Autoevaluación: 'autoeval' }],
      decisiones: ['Decisiones', { ID: 'id', Fecha: 'fecha', Decisión: 'decision', Contexto: 'contexto', 'Alternativas consideradas': 'alternativas', 'Motivo de la decisión': 'motivo', 'Resultado esperado': 'resultadoEsp', 'Fecha de revisión': 'revision', 'Resultado posterior': 'resultadoPost', 'Lección aprendida': 'leccion', ProyectoID: 'proyectoId', Estado: 'estado' }],
      estrategia: ['Objetivo Anual', { ID: 'id', Fecha: 'fecha', ObjetivoID: 'objetivoId', 'Cambio de estrategia': 'cambio', Motivo: 'motivo', 'Impacto esperado': 'impacto' }],
    };
    const res = {}; const stamp = nowStamp();
    for (const [ent, [sheet, m, fix]] of Object.entries(M)) {
      const rows = map(tabla(sheet), m, fix).filter(o => o.id && /^[A-Z]{3}-\d+/.test(o.id));
      res[ent] = rows;
    }
    const regs = tabla('Registro Hábitos').filter(r => r.HabitoID && r.Fecha);
    const dias = tabla('Registro Días', 'Fecha').filter(r => /^\d{4}-/.test(r.Fecha || ''));
    const tot = Object.values(res).reduce((a, x) => a + x.length, 0) + regs.length + dias.length;
    if (!tot) return toast('No encontré datos de la plantilla en ese archivo.', 4000);
    const resumen = Object.entries(res).filter(([, x]) => x.length).map(([k, x]) => `${x.length} ${TABLAS[k]?.l?.toLowerCase() || k}`).concat(regs.length ? [`${regs.length} registros de hábitos`] : [], dias.length ? [`${dias.length} días`] : []).join(', ');
    if (!await confirmBox(`Encontré: <b>${resumen}</b>. ¿Importarlos?`, 'Importar')) return;
    for (const [ent, rows] of Object.entries(res)) for (const o of rows) {
      const cur = byId(ent, o.id); o.creado = o.creado || stamp; o.mod = stamp;
      if (cur) Object.assign(cur, o); else S[ent].push(o);
      const n = Number(o.id.split('-')[1]); if (n > (S.cont[ent] || 0)) S.cont[ent] = n;
      if (ent === 'tareas') { normalizarTarea(o, o); if (o.cat && !S.listas.categorias.includes(o.cat)) S.listas.categorias.push(o.cat); }
      if (o.area && !S.listas.areas.includes(o.area)) S.listas.areas.push(o.area);
    }
    const EST = { Cumplido: 'C', Parcial: 'P', 'No cumplido': 'N', 'Pausa justificada': 'J', 'No aplicable': 'X' };
    for (const r of regs) { S.regHab[r.HabitoID] = S.regHab[r.HabitoID] || {}; S.regHab[r.HabitoID][r.Fecha] = { e: EST[r.Estado] || 'C', cant: r.Cantidad ?? '', hora: r['Hora real'] || '', obs: r.Observaciones || '', t: stamp }; }
    for (const r of dias) { const ids = [r['Prioridad 1'], r['Prioridad 2'], r['Prioridad 3']].filter(Boolean); S.dias[r.Fecha] = { ...(S.dias[r.Fecha] || {}), horas: num(r['Horas disponibles']) ?? '', p: ids, logre: r['Qué logré'] || '', pendiente: r['Qué quedó pendiente'] || '', obstaculo: r['Qué obstáculo encontré'] || '', aprendi: r['Qué aprendí'] || '', manana: r['Qué debo hacer mañana'] || '' }; }
    // configuración: nombre y año
    const cfgRows = wb.Sheets['Configuración'] ? XLSX.utils.sheet_to_json(wb.Sheets['Configuración'], { header: 1, raw: true, defval: '' }) : [];
    for (const r of cfgRows) { if (r[0] === 'NombreUsuario' && r[1]) S.cfg.nombre = String(r[1]); if (r[0] === 'AnioPlanificacion' && r[1]) S.cfg.anio = Number(r[1]); }
    S.onboarded = true; log('sistema', '', 'Importación Excel', resumen); await saveNow();
    toast(`Importado ✓ ${resumen}`, 5000); location.hash = '#/'; rerender();
  },

  /* ---------- PDF ---------- */
  pdfDoc(title, sub) {
    const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'letter' });
    const W = doc.internal.pageSize.getWidth();
    doc.setFillColor(43, 30, 22); doc.rect(0, 0, W, 30, 'F'); doc.setFillColor(201, 162, 39); doc.rect(0, 30, W, 1.4, 'F');
    doc.setTextColor(232, 196, 90); doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text(title, 14, 14);
    doc.setTextColor(233, 220, 197); doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text(sub, 14, 22);
    doc.setTextColor(40, 30, 25);
    return doc;
  },
  pdfTable(doc, head, body, y) {
    doc.autoTable({ startY: y, head: [head], body, theme: 'grid', styles: { fontSize: 9, cellPadding: 1.8, textColor: [40, 30, 25], lineColor: [210, 190, 150] }, headStyles: { fillColor: [110, 20, 35], textColor: [245, 225, 160] }, alternateRowStyles: { fillColor: [248, 242, 230] }, margin: { left: 14, right: 14 } });
    return doc.lastAutoTable.finalY + 6;
  },
  pdfRevision(r) {
    const doc = IO.pdfDoc(`Revisión ${r.tipo.toLowerCase()} · ${r.periodo}`, `${S.cfg.nombre || ''} · del ${D.long(r.snap.desde)} al ${D.long(r.snap.hasta)} · versión ${r.version}`);
    let y = IO.pdfTable(doc, ['Indicador', 'Valor'], Object.entries(SNAP_L).map(([k, l]) => [l, fmtSnap(k, r.snap[k])]), 38);
    IO.pdfTable(doc, ['Pregunta', 'Respuesta'], PREG_REV.map((p, i) => [p, r.resp?.[i] || '—']), y);
    IO.download(doc.output('blob'), `Revision_${r.tipo}_${r.periodo}.pdf`); if (!window.MiRumboAndroid) toast('PDF descargado ✓');
  },
  pdfPlan() {
    const y0 = String(S.cfg.anio); const doc = IO.pdfDoc(`Mi plan ${y0}`, `${S.cfg.nombre || ''} · generado el ${D.long(D.today())}`);
    const an = O.principalAnual(y0); let y = 38;
    if (an) { y = IO.pdfTable(doc, ['Objetivo anual principal', ''], [['Objetivo', an.titulo], ['Por qué', an.motivo || ''], ['Indicador', an.indicador || ''], ['Avance', `${pct(O.avance(an))} (previsto ${pct(O.previsto(an))}) · ${O.situacion(an)}`], ['Próxima acción', an.proxima || ''], ['Obstáculos', an.obstaculos || ''], ['Estrategia', an.plan || '']], y); }
    const objs = S.objetivos.filter(o => O.abierto(o) || o.periodo?.startsWith(y0)).sort((a, b) => ['Anual', 'Trimestral', 'Mensual', 'Semanal'].indexOf(a.nivel) - ['Anual', 'Trimestral', 'Mensual', 'Semanal'].indexOf(b.nivel) || (a.periodo || '').localeCompare(b.periodo || ''));
    if (objs.length) y = IO.pdfTable(doc, ['Nivel', 'Periodo', 'Objetivo', 'Avance', 'Situación'], objs.map(o => [o.nivel, o.periodo || '', o.titulo, pct(O.avance(o)), O.situacion(o)]), y);
    const hs = S.habitos.filter(h => h.estado !== 'Abandonado');
    if (hs.length) y = IO.pdfTable(doc, ['Hábito', 'Racha', 'Mejor', '7 días', '30 días', 'Reto'], hs.map(h => [h.nombre, H.racha(h), H.mejorRacha(h), pct(H.stats(h, D.add(D.today(), -6), D.today()).cumpl), pct(H.stats(h, D.add(D.today(), -29), D.today()).cumpl), `${H.reto(h).dia}/${H.reto(h).dur}`]), y);
    const ps = S.proyectos.filter(p => p.estado === 'Activo');
    if (ps.length) IO.pdfTable(doc, ['Proyecto', 'Fin', 'Avance', 'Previsto', 'Salud'], ps.map(p => [p.nombre, p.limite || '', pct(P.avance(p)), pct(P.previsto(p)), P.salud(p)]), y);
    IO.download(doc.output('blob'), `MiPlan_${y0}.pdf`); if (!window.MiRumboAndroid) toast('PDF descargado ✓');
  },
};
const nombreT = id => (byId('tareas', id) || {}).desc || '';
