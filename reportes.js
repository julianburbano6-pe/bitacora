/* Reportes: PDF (jsPDF + autotable) y Excel (SheetJS). Se generan en el celular, sin internet. */
const REP = (() => {
  const AM = [242, 183, 5], NG = [27, 27, 27], SOFT = [255, 243, 196];
  const MX = 12, TOP = 32;
  const newDoc = () => new jspdf.jsPDF({ unit: 'mm', format: 'letter' });
  const W = doc => doc.internal.pageSize.getWidth(), H = doc => doc.internal.pageSize.getHeight();

  function cabeceras(doc, titulo, sub, derecha) {
    const n = doc.getNumberOfPages(), w = W(doc), h = H(doc);
    const ahora = new Date().toLocaleString('es-CO');
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc.setFillColor(...AM); doc.rect(0, 0, w, 22, 'F');
      doc.setFillColor(...NG); doc.rect(0, 22, w, 4, 'F');
      doc.setFillColor(...AM);
      for (let x = -4; x < w + 4; x += 6) doc.triangle(x, 26, x + 3, 22, x + 6, 22, 'F'), doc.triangle(x, 26, x + 6, 22, x + 3, 26, 'F');
      doc.setTextColor(...NG); doc.setFont('helvetica', 'bold'); doc.setFontSize(13.5); doc.text(titulo, MX, 10);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(sub || '', MX, 16.5);
      if (derecha) { doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text(doc.splitTextToSize(derecha, 70), w - MX, 9, { align: 'right' }); }
      doc.setDrawColor(...AM); doc.setLineWidth(0.6); doc.line(MX, h - 11, w - MX, h - 11);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(90);
      doc.text(`Bitácora de Obra · generado ${ahora}`, MX, h - 6.5);
      doc.text(`Página ${i} de ${n}`, w - MX, h - 6.5, { align: 'right' });
    }
    doc.setTextColor(0);
  }
  const tb = (doc, y, head, body, opts = {}) => {
    doc.autoTable({ startY: y, head: head ? [head] : undefined, body, theme: 'grid', margin: { left: MX, right: MX, top: TOP, bottom: 16 },
      styles: { fontSize: 8, cellPadding: 1.6, lineColor: [200, 196, 185], lineWidth: 0.15, textColor: 20, overflow: 'linebreak' },
      headStyles: { fillColor: NG, textColor: AM, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [250, 248, 242] }, ...opts });
    return doc.lastAutoTable.finalY + 5;
  };
  function seccion(doc, y, txt) {
    if (y > H(doc) - 40) { doc.addPage(); y = TOP; }
    doc.setFillColor(...NG); doc.rect(MX, y, W(doc) - 2 * MX, 6.5, 'F');
    doc.setFillColor(...AM); doc.rect(MX, y, 2.2, 6.5, 'F');
    doc.setTextColor(...AM); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.text(txt.toUpperCase(), MX + 4.5, y + 4.5);
    doc.setTextColor(0); doc.setFont('helvetica', 'normal');
    return y + 8.5;
  }
  function parrafo(doc, y, txt) {
    doc.setFontSize(9); const lines = doc.splitTextToSize(txt || '—', W(doc) - 2 * MX);
    for (const l of lines) { if (y > H(doc) - 18) { doc.addPage(); y = TOP; } doc.text(l, MX, y + 3); y += 4.3; }
    return y + 3;
  }
  const infoObra = (doc, y, o, filas) => {
    const base = [['Proyecto', o.nombre, 'Contrato N°', o.contrato], ['Contratante', o.contratante, 'Contratista', o.contratista], ['Interventoría', o.interventoria, 'Ubicación', o.ubicacion], ...filas];
    return tb(doc, y, null, base.map(r => r.map(v => v ?? '')), { columnStyles: { 0: { fillColor: SOFT, fontStyle: 'bold', cellWidth: 30 }, 2: { fillColor: SOFT, fontStyle: 'bold', cellWidth: 30 } }, alternateRowStyles: {} });
  };
  const limpia = s => (s || '').replace(/^[^\wÁÉÍÓÚÑáéíóúñ]+\s*/u, '');
  const dataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });

  async function fotosPDF(doc, y, fotos, titulo, op = {}) {
    const et = op.etiqueta || 'Foto', maxH = op.maxH || 75;
    fotos = fotos.filter(f => f.blob && f.blob.size);
    if (!fotos.length) return y;
    y = seccion(doc, y, titulo || 'Registro fotográfico');
    const colW = (W(doc) - 2 * MX - 6) / 2;
    for (let i = 0; i < fotos.length; i += 2) {
      const par = fotos.slice(i, i + 2), items = [];
      for (const f of par) {
        const bmp = await createImageBitmap(f.blob); let w = colW, h = bmp.height / bmp.width * w;
        if (h > maxH) { h = maxH; w = bmp.width / bmp.height * h; }
        if (bmp.close) bmp.close();
        doc.setFontSize(8.5);
        const cap = doc.splitTextToSize(f.cap || `${et} ${f.n}${f.fechaTxt ? ' (' + f.fechaTxt + ')' : ''}: ${f.desc || 'Sin descripción'}`, colW);
        items.push({ f, w, h, cap, url: await dataURL(f.blob) });
      }
      const rowH = Math.max(...items.map(t => t.h + t.cap.length * 3.8 + 6));
      if (y + rowH > H(doc) - 16) { doc.addPage(); y = TOP; }
      items.forEach((t, k) => {
        const x = MX + k * (colW + 6);
        doc.setDrawColor(210); doc.setLineWidth(0.2); doc.rect(x, y, colW, rowH - 2);
        doc.addImage(t.url, 'JPEG', x + (colW - t.w) / 2, y + 1, t.w - 0.1, t.h - 1);
        doc.setFillColor(...AM); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); const lb = `${et} ${t.f.n}`; doc.rect(x + 2, y + 2, doc.getTextWidth(lb) + 2.5, 5.5, 'F'); doc.setTextColor(...NG); doc.text(lb, x + 3, y + 5.8);
        doc.setTextColor(0); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(t.cap, x + 1.5, y + t.h + 3.5);
      });
      y += rowH + 2;
    }
    return y + 2;
  }
  function firmas(doc, y, d) {
    if (y > H(doc) - 50) { doc.addPage(); y = TOP; }
    y = Math.max(y + 4, y);
    const cw = (W(doc) - 2 * MX - 20) / 2;
    [[`Elaboró`, d.elaboro || S.cfg.residente, S.cfg.cargo, d.firma], ['Revisó / Vo.Bo.', d.reviso || S.cfg.director, '', '']].forEach(([t, n, c, img], k) => {
      const x = MX + k * (cw + 20);
      if (img) doc.addImage(img, 'PNG', x + 10, y, cw - 20, 22);
      doc.setDrawColor(0); doc.line(x, y + 24, x + cw, y + 24);
      doc.setFontSize(8.5); doc.setFont('helvetica', 'bold'); doc.text(n || '', x, y + 28.5);
      doc.setFont('helvetica', 'normal'); doc.text([c, t].filter(Boolean).join(' · '), x, y + 32.5);
    });
    return y + 38;
  }

  async function pdfDia(d, fotos) {
    const doc = newDoc(), o = obra(d.obra), t = totDia(d);
    let y = TOP;
    y = infoObra(doc, y, o, [['Fecha', fechaLarga(d.fecha), 'Reporte N° / Día plazo', `${reporteN(d)}${diaPlazo(d) ? ' / Día ' + diaPlazo(d) + (o.plazo ? ' de ' + o.plazo : '') : ''}`],
      ['Clima mañana / tarde', `${limpia(d.climaM) || '—'} / ${limpia(d.climaT) || '—'}`, 'Jornada / horario', `${d.jornada} · ${d.hIni}–${d.hFin} (${fmtN(t.hJor, 1)} h)`],
      ['Frente(s) de trabajo', { content: d.frente || '—', colSpan: 3 }]]);
    y = seccion(doc, y, 'Actividades ejecutadas');
    y = d.acts.length ? tb(doc, y, ['N°', 'Actividad', 'Frente / abscisa', 'Cant. hoy', 'Und', 'Acumulado', 'Observación'],
      d.acts.map((a, i) => [i + 1, a.nombre, a.frente || '', fmtN(a.cant, 3), a.unidad, fmtN(acumulado(a.nombre, a.unidad, d.fecha, d.obra)), a.obs || '']),
      { columnStyles: { 0: { cellWidth: 8, halign: 'center' }, 3: { halign: 'right', fontStyle: 'bold' }, 4: { cellWidth: 11 }, 5: { halign: 'right' } } }) : parrafo(doc, y, 'Sin actividades registradas.');
    if (d.personal.length) { y = seccion(doc, y, `Personal en obra · ${fmtN(t.personas, 0)} personas · ${fmtN(t.hh, 1)} horas-hombre`);
      y = tb(doc, y, ['Cuadrilla / contratista', 'Cargo', 'Personas', 'Horas', 'HH'], [...d.personal.map(r => [r.cuadrilla, r.cargo, fmtN(r.cant, 0), fmtN(r.horas, 1), fmtN(num(r.cant) * num(r.horas), 1)]),
        [{ content: 'TOTAL', colSpan: 2, styles: { fontStyle: 'bold' } }, { content: fmtN(t.personas, 0), styles: { fontStyle: 'bold' } }, '', { content: fmtN(t.hh, 1), styles: { fontStyle: 'bold' } }]]); }
    if (d.equipos.length) { y = seccion(doc, y, 'Maquinaria y equipos');
      y = tb(doc, y, ['Equipo', 'Placa / ID', 'Propiedad', 'Estado', 'Horas trab.', 'Standby'], [...d.equipos.map(r => [r.equipo, r.placa, r.prop, r.estado, fmtN(r.horas, 1), fmtN(r.standby, 1)]),
        [{ content: 'TOTAL', colSpan: 4, styles: { fontStyle: 'bold' } }, { content: fmtN(t.hEq, 1), styles: { fontStyle: 'bold' } }, { content: fmtN(t.hSb, 1), styles: { fontStyle: 'bold' } }]]); }
    if (d.mats.length) { y = seccion(doc, y, 'Materiales recibidos');
      y = tb(doc, y, ['Material', 'Cantidad', 'Und', 'Proveedor', 'Remisión', 'Calidad'], d.mats.map(r => [r.material, fmtN(r.cant), r.unidad, r.proveedor, r.remision, r.calidad])); }
    if (d.calidad.length) { y = seccion(doc, y, 'Ensayos y control de calidad'); y = tb(doc, y, ['Ensayo', 'Elemento / ubicación', 'Cantidad / resultado', 'Observación'], d.calidad.map(r => [r.tipo, r.elemento, r.cant, r.obs])); }
    if (d.sst.length) { y = seccion(doc, y, 'Seguridad y salud en el trabajo'); y = tb(doc, y, ['Hora', 'Tipo', 'Descripción', 'Acción tomada'], d.sst.map(r => [r.hora, r.tipo, r.desc, r.accion])); }
    if (d.visitas.length) { y = seccion(doc, y, 'Visitas, instrucciones y compromisos'); y = tb(doc, y, ['Entidad', 'Nombre y cargo', 'Temas / instrucciones', 'Compromiso', 'Fecha límite'], d.visitas.map(r => [r.entidad, r.nombre, r.temas, r.compromiso, r.fechaLim ? fechaCorta(r.fechaLim) : ''])); }
    y = seccion(doc, y, 'Resumen del día'); y = parrafo(doc, y, d.resumen || resumenAuto(d));
    if (d.obs) { y = seccion(doc, y, 'Observaciones, instrucciones y pendientes'); y = parrafo(doc, y, d.obs); }
    y = await fotosPDF(doc, y, fotos || []);
    firmas(doc, y, d);
    cabeceras(doc, 'BITÁCORA DIARIA DE OBRA', `${fechaLarga(d.fecha)} · Reporte N° ${reporteN(d)}`, o.nombre);
    return doc;
  }

  async function pdfPeriodo(ds, titulo, sub, conFotos) {
    const doc = newDoc(), o = obra();
    if (!ds.length) { toast('No hay días registrados en ese periodo'); throw new Error('vacío'); }
    const tots = ds.map(totDia);
    const sum = k => tots.reduce((s, t) => s + t[k], 0);
    const lluvia = ds.filter(d => /lluvia|tormenta|llovizna/i.test(d.climaM + d.climaT)).length;
    const susp = ds.filter(d => /suspendida/i.test(d.jornada)).length;
    let y = infoObra(doc, TOP, o, [['Periodo', sub, 'Días registrados', String(ds.length)],
      ['Personas-día / horas-hombre', `${fmtN(sum('personas'), 0)} / ${fmtN(sum('hh'), 1)}`, 'Días con lluvia / suspendidos', `${lluvia} / ${susp}`]]);
    y = seccion(doc, y, 'Resumen diario');
    y = tb(doc, y, ['Fecha', 'Clima M / T', 'Jornada', 'Pers.', 'HH', 'Activ.', 'Eq. h', 'Fotos'],
      ds.map((d, i) => [`${DIAS[pd(d.fecha).getDay()].slice(0, 3)} ${fechaCorta(d.fecha)}`, `${limpia(d.climaM) || '—'} / ${limpia(d.climaT) || '—'}`, d.jornada, fmtN(tots[i].personas, 0), fmtN(tots[i].hh, 1), tots[i].nAct, fmtN(tots[i].hEq, 1), d.nFotos || 0]),
      { columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'center' }, 6: { halign: 'right' }, 7: { halign: 'center' } } });
    const cons = {};
    ds.forEach(d => d.acts.forEach(a => { const k = a.nombre + '|' + a.unidad; const c = cons[k] ||= { a, q: 0, dias: new Set() }; c.q += num(a.cant); c.dias.add(d.fecha); }));
    const fin = ds[ds.length - 1].fecha;
    if (Object.keys(cons).length) { y = seccion(doc, y, 'Cantidades ejecutadas en el periodo');
      y = tb(doc, y, ['Actividad', 'Capítulo', 'Cantidad periodo', 'Und', 'Acumulado obra', 'Días'], Object.values(cons).map(c => [c.a.nombre, c.a.cap || '', fmtN(c.q), c.a.unidad, fmtN(acumulado(c.a.nombre, c.a.unidad, fin, o.id)), c.dias.size]),
        { columnStyles: { 2: { halign: 'right', fontStyle: 'bold' }, 4: { halign: 'right' }, 5: { halign: 'center' } } });
      y = seccion(doc, y, 'Detalle de actividades por día');
      y = tb(doc, y, ['Fecha', 'Actividad', 'Frente', 'Cantidad', 'Und'], ds.flatMap(d => d.acts.map(a => [fechaCorta(d.fecha), a.nombre, a.frente || '', fmtN(a.cant, 3), a.unidad])), { columnStyles: { 3: { halign: 'right' } } }); }
    const mats = {}; ds.forEach(d => d.mats.forEach(m => { const k = m.material + '|' + m.unidad; const c = mats[k] ||= { m, q: 0, n: 0, nc: 0 }; c.q += num(m.cant); c.n++; if (m.calidad === 'No conforme') c.nc++; }));
    if (Object.keys(mats).length) { y = seccion(doc, y, 'Materiales recibidos en el periodo'); y = tb(doc, y, ['Material', 'Total', 'Und', 'Remisiones', 'No conformes'], Object.values(mats).map(c => [c.m.material, fmtN(c.q), c.m.unidad, c.n, c.nc])); }
    const eqs = {}; ds.forEach(d => d.equipos.forEach(e => { const k = e.equipo + ' ' + (e.placa || ''); const c = eqs[k] ||= { e, dias: 0, h: 0, sb: 0 }; c.dias++; c.h += num(e.horas); c.sb += num(e.standby); }));
    if (Object.keys(eqs).length) { y = seccion(doc, y, 'Maquinaria y equipos en el periodo'); y = tb(doc, y, ['Equipo', 'Placa / ID', 'Días', 'Horas trabajadas', 'Horas standby'], Object.values(eqs).map(c => [c.e.equipo, c.e.placa, c.dias, fmtN(c.h, 1), fmtN(c.sb, 1)])); }
    const sst = ds.flatMap(d => d.sst.map(s => [fechaCorta(d.fecha), s.tipo, s.desc, s.accion]));
    if (sst.length) { y = seccion(doc, y, 'Eventos SST'); y = tb(doc, y, ['Fecha', 'Tipo', 'Descripción', 'Acción'], sst); }
    const vis = ds.flatMap(d => d.visitas.map(v => [fechaCorta(d.fecha), v.entidad, v.nombre, v.temas, v.compromiso, v.fechaLim ? fechaCorta(v.fechaLim) : '']));
    if (vis.length) { y = seccion(doc, y, 'Visitas y compromisos'); y = tb(doc, y, ['Fecha', 'Entidad', 'Nombre', 'Temas', 'Compromiso', 'Límite'], vis); }
    const obs = ds.filter(d => d.obs).map(d => [fechaCorta(d.fecha), d.obs]);
    if (obs.length) { y = seccion(doc, y, 'Observaciones y pendientes'); y = tb(doc, y, ['Fecha', 'Observación'], obs, { columnStyles: { 0: { cellWidth: 24 } } }); }
    if (conFotos) {
      for (const d of ds) { const fs = (await DB.byOwner(d.id)).sort((a, b) => a.n - b.n); y = await fotosPDF(doc, y, fs, `Registro fotográfico · ${fechaLarga(d.fecha)}`); }
    }
    firmas(doc, y, { elaboro: S.cfg.residente, reviso: S.cfg.director, firma: ds.slice().reverse().find(d => d.firma)?.firma || '' });
    cabeceras(doc, titulo, sub, o.nombre);
    return doc;
  }

  async function pdfCuentas(movs, persona) {
    const doc = newDoc(); movs = movs.slice().sort((a, b) => a.fecha.localeCompare(b.fecha));
    const c = movs.map(movCalc);
    const tv = movs.reduce((s, m) => s + money(m.valor), 0), td = c.reduce((s, x) => s + x.dev, 0), ts = c.reduce((s, x) => s + x.saldo, 0);
    let y = tb(doc, TOP, null, [['Total prestado / pagado', cop(tv), 'Total devuelto', cop(td)], ['SALDO PENDIENTE', { content: cop(ts), styles: { fontStyle: 'bold', fillColor: AM, fontSize: 11 } }, 'Movimientos', String(movs.length)]],
      { columnStyles: { 0: { fillColor: SOFT, fontStyle: 'bold' }, 2: { fillColor: SOFT, fontStyle: 'bold' } }, styles: { fontSize: 9.5, cellPadding: 2.2 }, alternateRowStyles: {} });
    if (!persona) {
      const g = {}; movs.forEach((m, i) => { const x = g[m.persona || '—'] ||= [0, 0, 0, 0]; x[0]++; x[1] += money(m.valor); x[2] += c[i].dev; x[3] += c[i].saldo; });
      y = seccion(doc, y, 'Saldo por persona');
      y = tb(doc, y, ['Persona', 'Mov.', 'Total', 'Devuelto', 'Saldo'], Object.entries(g).sort((a, b) => b[1][3] - a[1][3]).map(([p, x]) => [p, x[0], cop(x[1]), cop(x[2]), cop(x[3])]), { columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right', fontStyle: 'bold' } } });
    }
    y = seccion(doc, y, 'Detalle de movimientos');
    y = tb(doc, y, ['Fecha', 'Tipo', ...(persona ? [] : ['Persona']), 'Obra', 'Concepto', 'Descripción', 'Valor', 'Devuelto', 'Saldo', 'Estado'],
      movs.map((m, i) => [fechaCorta(m.fecha), m.tipo === 'prestamo' ? 'Préstamo' : 'Gasto', ...(persona ? [] : [m.persona]), obra(m.obra)?.nombre || '', m.categoria, m.desc, cop(money(m.valor)), cop(c[i].dev), cop(c[i].saldo), c[i].estado + (c[i].estado !== 'Pagado' ? ` (${c[i].dias} d)` : '')]),
      { styles: { fontSize: 7.3, cellPadding: 1.3 }, didParseCell: h => { if (h.section === 'body' && h.column.index === h.table.columns.length - 1) { const v = String(h.cell.raw); h.cell.styles.textColor = v.startsWith('Pagado') ? [46, 125, 50] : v.startsWith('Abonado') ? [160, 100, 0] : [198, 40, 40]; h.cell.styles.fontStyle = 'bold'; } } });
    const ab = movs.flatMap(m => (m.abonos || []).map(a => [fechaCorta(a.fecha), m.persona, m.desc || m.categoria, a.medio, a.nota || '', cop(money(a.valor))]));
    if (ab.length) { y = seccion(doc, y, 'Abonos y devoluciones recibidas'); y = tb(doc, y, ['Fecha', 'Persona', 'De', 'Medio', 'Nota', 'Valor'], ab, { columnStyles: { 5: { halign: 'right' } } }); }
    // Soportes (recibos, facturas, comprobantes) de cada movimiento del estado de cuenta
    const sop = []; let k = 0;
    for (const m of movs) {
      const fs = (await DB.byOwner('mov:' + m.id)).filter(f => f.blob && f.blob.size).sort((a, b) => (a.ts || 0) - (b.ts || 0));
      for (const f of fs) { k++; sop.push({ blob: f.blob, n: k, cap: `Soporte ${k}: ${fechaCorta(m.fecha)} · ${m.tipo === 'prestamo' ? 'Préstamo' : 'Gasto'}${persona ? '' : ' · ' + (m.persona || '')} · ${m.categoria || ''}${m.desc ? ' – ' + m.desc : ''} · ${cop(money(m.valor))}` }); }
    }
    if (sop.length) { doc.addPage(); y = await fotosPDF(doc, TOP, sop, 'Soportes de los movimientos', { etiqueta: 'Soporte', maxH: 105 }); }
    cabeceras(doc, persona ? `ESTADO DE CUENTA · ${persona.toUpperCase()}` : 'RESUMEN DE PRÉSTAMOS Y GASTOS', `Corte al ${fechaLarga(hoyISO())}`, S.cfg.residente ? 'Elaboró: ' + S.cfg.residente : '');
    return doc;
  }

  // ---- Excel ----
  function hoja(rows, widths) { const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = (widths || rows[0].map(() => 16)).map(w => ({ wch: w })); return ws; }
  function xlsxCuentas(movs) {
    movs = movs.slice().sort((a, b) => a.fecha.localeCompare(b.fecha));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, hoja([['Fecha', 'Tipo', 'Persona', 'Obra', 'Concepto', 'Descripción', 'Medio', 'Valor', 'Devuelto', 'Saldo', 'Estado', 'Días pendiente', 'Observaciones'],
      ...movs.map(m => { const c = movCalc(m); return [m.fecha, m.tipo === 'prestamo' ? 'Préstamo' : 'Gasto', m.persona, obra(m.obra)?.nombre, m.categoria, m.desc, m.medio, money(m.valor), c.dev, c.saldo, c.estado, c.dias, m.obs]; })],
      [11, 10, 22, 22, 22, 34, 12, 13, 13, 13, 11, 8, 30]), 'Movimientos');
    XLSX.utils.book_append_sheet(wb, hoja([['Fecha abono', 'Persona', 'Movimiento', 'Fecha movimiento', 'Medio', 'Nota', 'Valor'],
      ...movs.flatMap(m => (m.abonos || []).map(a => [a.fecha, m.persona, m.desc || m.categoria, m.fecha, a.medio, a.nota, money(a.valor)]))], [11, 22, 30, 11, 12, 20, 13]), 'Abonos');
    const grp = key => { const g = {}; movs.forEach(m => { const k = key(m) || '—', c = movCalc(m), x = g[k] ||= [0, 0, 0, 0]; x[0]++; x[1] += money(m.valor); x[2] += c.dev; x[3] += c.saldo; }); return Object.entries(g).map(([k, x]) => [k, ...x]); };
    XLSX.utils.book_append_sheet(wb, hoja([['Persona', 'Movimientos', 'Total', 'Devuelto', 'Saldo'], ...grp(m => m.persona)], [26, 12, 14, 14, 14]), 'Por persona');
    XLSX.utils.book_append_sheet(wb, hoja([['Obra', 'Movimientos', 'Total', 'Devuelto', 'Saldo'], ...grp(m => obra(m.obra)?.nombre)], [26, 12, 14, 14, 14]), 'Por obra');
    XLSX.utils.book_append_sheet(wb, hoja([['Concepto', 'Movimientos', 'Total', 'Devuelto', 'Saldo'], ...grp(m => m.categoria)], [26, 12, 14, 14, 14]), 'Por concepto');
    guardarXLSX(wb, `Prestamos_y_gastos_${hoyISO()}.xlsx`);
  }
  async function xlsxBitacora(ds, o) {
    const wb = XLSX.utils.book_new(), ad = (n, rows, w) => XLSX.utils.book_append_sheet(wb, hoja(rows, w), n);
    ad('Diario', [['Fecha', 'Día', 'Clima mañana', 'Clima tarde', 'Jornada', 'Inicio', 'Fin', 'Horas', 'Frente', 'Personas', 'Horas-hombre', 'Equipos', 'Actividades', 'Fotos', 'Resumen', 'Observaciones', 'Elaboró', 'Revisó'],
      ...ds.map(d => { const t = totDia(d); return [d.fecha, DIAS[pd(d.fecha).getDay()], limpia(d.climaM), limpia(d.climaT), d.jornada, d.hIni, d.hFin, t.hJor, d.frente, t.personas, t.hh, t.nEq, t.nAct, d.nFotos || 0, d.resumen, d.obs, d.elaboro, d.reviso]; })],
      [11, 10, 13, 13, 16, 7, 7, 6, 24, 9, 10, 8, 10, 6, 50, 40, 18, 18]);
    ad('Actividades', [['Fecha', 'Capítulo', 'Actividad', 'Cantidad', 'Unidad', 'Acumulado', 'Frente', 'Observación'], ...ds.flatMap(d => d.acts.map(a => [d.fecha, a.cap, a.nombre, num(a.cant), a.unidad, acumulado(a.nombre, a.unidad, d.fecha, d.obra), a.frente, a.obs]))], [11, 22, 34, 10, 8, 11, 22, 30]);
    ad('Personal', [['Fecha', 'Cuadrilla', 'Cargo', 'Personas', 'Horas', 'Horas-hombre'], ...ds.flatMap(d => d.personal.map(r => [d.fecha, r.cuadrilla, r.cargo, num(r.cant), num(r.horas), num(r.cant) * num(r.horas)]))], [11, 24, 18, 9, 7, 11]);
    ad('Equipos', [['Fecha', 'Equipo', 'Placa', 'Propiedad', 'Estado', 'Horas', 'Standby'], ...ds.flatMap(d => d.equipos.map(r => [d.fecha, r.equipo, r.placa, r.prop, r.estado, num(r.horas), num(r.standby)]))], [11, 20, 10, 10, 14, 7, 8]);
    ad('Materiales', [['Fecha', 'Material', 'Cantidad', 'Unidad', 'Proveedor', 'Remisión', 'Calidad'], ...ds.flatMap(d => d.mats.map(r => [d.fecha, r.material, num(r.cant), r.unidad, r.proveedor, r.remision, r.calidad]))], [11, 22, 9, 7, 20, 11, 14]);
    ad('Calidad', [['Fecha', 'Ensayo', 'Elemento', 'Cantidad / resultado', 'Observación'], ...ds.flatMap(d => d.calidad.map(r => [d.fecha, r.tipo, r.elemento, r.cant, r.obs]))], [11, 20, 22, 18, 30]);
    ad('SST', [['Fecha', 'Hora', 'Tipo', 'Descripción', 'Acción'], ...ds.flatMap(d => d.sst.map(r => [d.fecha, r.hora, r.tipo, r.desc, r.accion]))], [11, 7, 18, 40, 30]);
    ad('Visitas', [['Fecha', 'Entidad', 'Nombre', 'Temas', 'Compromiso', 'Fecha límite'], ...ds.flatMap(d => d.visitas.map(r => [d.fecha, r.entidad, r.nombre, r.temas, r.compromiso, r.fechaLim]))], [11, 16, 22, 40, 30, 11]);
    const fotos = []; for (const d of ds) (await DB.byOwner(d.id)).sort((a, b) => a.n - b.n).forEach(f => fotos.push([d.fecha, f.n, f.desc]));
    ad('Fotos', [['Fecha', 'Foto N°', 'Descripción'], ...fotos], [11, 8, 60]);
    guardarXLSX(wb, `Bitacora_${o.nombre.replace(/\W+/g, '_')}_${hoyISO()}.xlsx`);
  }
  function guardarXLSX(wb, name) {
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    guardarArchivo(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name, name);
  }

  // ---- Guardar / compartir ----
  function descargar(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); toast('📥 Guardado en Descargas: ' + name, 3500);
  }
  async function compartirBlob(blob, name, text) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name, text }); return true; } catch (e) { if (e.name === 'AbortError') return true; }
    }
    return false;
  }
  async function guardarArchivo(blob, name, text) { if (!(await compartirBlob(blob, name, text))) descargar(blob, name); }
  const abrir = (doc, name) => descargar(doc.output('blob'), name);
  async function compartir(doc, name, text) { const b = doc.output('blob'); if (!(await compartirBlob(b, name, text))) { descargar(b, name); toast('Tu navegador no permite compartir directo: el PDF quedó en Descargas', 4000); } }

  return { pdfDia, pdfPeriodo, pdfCuentas, xlsxCuentas, xlsxBitacora, abrir, compartir, guardarArchivo };
})();
