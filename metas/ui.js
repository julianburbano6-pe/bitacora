// Mi Rumbo · componentes de interfaz: modal, formularios, asistentes, gráficos.
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(t._h);
  t._h = setTimeout(() => { t.hidden = true; }, ms);
}

/* ---------- Modal ---------- */
const Modal = {
  stack: [],
  open(html, mount, opts = {}) {
    const m = $('#modal'); m.hidden = false;
    m.innerHTML = `<div class="sheet ${opts.wide ? 'wide' : ''}" role="dialog">${html}</div>`;
    m.onclick = e => { if (e.target === m && !opts.sticky) Modal.close(); };
    document.body.classList.add('noscroll');
    if (mount) mount($('.sheet', m));
    const f = $('.sheet input:not([type=checkbox]):not([type=radio]), .sheet textarea, .sheet select', m);
    if (f && !opts.nofocus && window.innerWidth > 700) setTimeout(() => f.focus(), 50);
  },
  close() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; document.body.classList.remove('noscroll'); },
};
function confirmBox(msg, okTxt = 'Sí, continuar', danger = false) {
  return new Promise(res => {
    Modal.open(`<h3>Confirmar</h3><p>${msg}</p><div class="row end"><button class="btn ghost" data-x="no">Cancelar</button><button class="btn ${danger ? 'wine' : 'gold'}" data-x="si">${okTxt}</button></div>`, el => {
      el.onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; Modal.close(); res(b.dataset.x === 'si'); };
    });
  });
}
function promptBox(title, fields, data = {}) {
  return new Promise(res => Form.open(title, fields, data, d => { res(d); }, { onCancel: () => res(null) }));
}

/* ---------- Opciones de listas ---------- */
function optsOf(f, data) {
  if (typeof f.o === 'function') return f.o(data).map(x => Array.isArray(x) ? x : [x, x]);
  if (Array.isArray(f.o)) return f.o.map(x => Array.isArray(x) ? x : [x, x]);
  if (f.t === 'ref') {
    let rows = S[f.ref] || [];
    if (f.filter) rows = rows.filter(r => f.filter(r, data));
    const lbl = f.lbl || (r => r.titulo || r.nombre || r.desc || r.id);
    return rows.map(r => [r.id, `${lbl(r)}`]);
  }
  const l = S.listas[f.o] || SYS[f.o] || [];
  return l.map(x => [x, x]);
}

/* ---------- Campos ---------- */
function fieldHTML(f, v, data) {
  const id = `f_${f.k}`; const val = v ?? '';
  const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
  switch (f.t) {
    case 'area': return `<textarea id="${id}" name="${f.k}" rows="${f.rows || 3}"${ph}>${esc(val)}</textarea>`;
    case 'date': return `<input id="${id}" name="${f.k}" type="date" value="${esc(val)}">`;
    case 'time': return `<input id="${id}" name="${f.k}" type="time" value="${esc(val)}">`;
    case 'num': return `<input id="${id}" name="${f.k}" type="number" inputmode="decimal" step="any" value="${esc(val)}"${ph}>`;
    case 'month': return `<input id="${id}" name="${f.k}" type="month" value="${esc(val)}">`;
    case 'sel': case 'ref': {
      const os = optsOf(f, data);
      if (f.chips && os.length <= 12) {
        return `<div class="chips" data-name="${f.k}">${f.req ? '' : `<button type="button" class="chip ${val === '' ? 'on' : ''}" data-v="">—</button>`}${os.map(([a, b]) => `<button type="button" class="chip ${String(val) === String(a) ? 'on' : ''}" data-v="${esc(a)}">${esc(b)}</button>`).join('')}<input type="hidden" name="${f.k}" value="${esc(val)}"></div>`;
      }
      return `<select id="${id}" name="${f.k}"><option value="">${f.req ? 'Elige…' : '—'}</option>${os.map(([a, b]) => `<option value="${esc(a)}" ${String(val) === String(a) ? 'selected' : ''}>${esc(b)}</option>`).join('')}${f.add ? '<option value="__nuevo">＋ Agregar nuevo…</option>' : ''}</select>`;
    }
    case 'days': {
      const set = new Set(Array.isArray(val) ? val : String(val).split(',').filter(Boolean));
      return `<div class="chips days" data-multi="${f.k}">${D.LETRAS.map((l, i) => `<button type="button" class="chip ${set.has(l) ? 'on' : ''}" data-v="${l}" title="${D.DIAS[i]}">${l}</button>`).join('')}<input type="hidden" name="${f.k}" value="${esc([...set].join(','))}"></div>`;
    }
    case 'range': return `<div class="rangew"><input id="${id}" name="${f.k}" type="range" min="${f.min ?? 1}" max="${f.max ?? 5}" value="${esc(val || f.min || 1)}"><output>${esc(val || f.min || 1)}</output></div>`;
    default: return `<input id="${id}" name="${f.k}" type="text" value="${esc(val)}"${ph} autocomplete="off">`;
  }
}
function bindFields(root) {
  $$('.chips[data-name]', root).forEach(c => c.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('.chip', c).forEach(x => x.classList.toggle('on', x === b)); $('input', c).value = b.dataset.v;
    $('input', c).dispatchEvent(new Event('change', { bubbles: true }));
  }));
  $$('.chips[data-multi]', root).forEach(c => c.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return; b.classList.toggle('on');
    $('input', c).value = $$('.chip.on', c).map(x => x.dataset.v).join(',');
    $('input', c).dispatchEvent(new Event('change', { bubbles: true }));
  }));
  $$('input[type=range]', root).forEach(r => r.addEventListener('input', () => { r.nextElementSibling.value = r.value; }));
  $$('select', root).forEach(s => s.addEventListener('change', async () => {
    if (s.value !== '__nuevo') return;
    const lista = s.dataset.lista; const v = prompt('Escribe el nuevo valor:');
    if (v && v.trim()) {
      if (lista && S.listas[lista] && !S.listas[lista].includes(v.trim())) { S.listas[lista].push(v.trim()); save(); }
      const o = document.createElement('option'); o.value = o.textContent = v.trim(); s.insertBefore(o, s.lastElementChild); s.value = v.trim();
    } else s.value = '';
  }));
}
function readFields(root, fields) {
  const d = {};
  for (const f of fields) {
    const el = root.querySelector(`[name="${f.k}"]`); if (!el) continue;
    let v = el.value;
    if (f.t === 'days') v = v ? v.split(',') : [];
    else if (f.t === 'num' || f.t === 'range') v = v === '' ? '' : Number(v);
    else if (typeof v === 'string') v = v.trim();
    d[f.k] = v;
  }
  return d;
}
const visible = (f, d) => !f.when || f.when(d);

/* ---------- Formulario ---------- */
const Form = {
  open(title, fields, data, onSave, opts = {}) {
    const d = { ...data };
    const groups = [];
    const body = () => fields.filter(f => visible(f, d)).map(f => {
      if (f.t === 'sep') return `<div class="fsep">${esc(f.l)}</div>`;
      return `<label class="fld ${f.t === 'area' ? 'full' : ''} ${f.full ? 'full' : ''}" data-k="${f.k}"><span>${esc(f.l)}${f.req ? ' <b class="req">*</b>' : ''}</span>${fieldHTML(f, d[f.k], d)}${f.h ? `<small>${esc(f.h)}</small>` : ''}</label>`;
    }).join('');
    Modal.open(`<div class="sheet-h"><h3>${esc(title)}</h3><button class="x" data-x="cancel" aria-label="Cerrar">✕</button></div>
      <form class="form grid2" novalidate>${body()}</form>
      <div class="row end sheet-f">${opts.onDelete ? '<button class="btn wine ghost left" data-x="del">Eliminar</button>' : ''}${opts.extraBtn ? `<button class="btn ghost" data-x="extra">${esc(opts.extraBtn)}</button>` : ''}<button class="btn ghost" data-x="cancel">Cancelar</button><button class="btn gold" data-x="ok">${esc(opts.okTxt || 'Guardar')}</button></div>`, el => {
      const form = $('form', el);
      bindFields(form);
      $$('select', form).forEach(s => { const f = fields.find(x => x.k === s.name); if (f && f.add) s.dataset.lista = f.o; });
      const refresh = () => { Object.assign(d, readFields(form, fields)); if (fields.some(f => f.when)) { const sc = form.scrollTop; form.innerHTML = body(); bindFields(form); $$('select', form).forEach(s => { const f = fields.find(x => x.k === s.name); if (f && f.add) s.dataset.lista = f.o; }); form.scrollTop = sc; } };
      form.addEventListener('change', e => { if (fields.some(f => f.when)) refresh(); else Object.assign(d, readFields(form, fields)); if (opts.onChange) opts.onChange(d, form); });
      form.addEventListener('submit', e => e.preventDefault());
      el.addEventListener('click', async e => {
        const b = e.target.closest('[data-x]'); if (!b) return;
        if (b.dataset.x === 'cancel') { Modal.close(); opts.onCancel && opts.onCancel(); }
        if (b.dataset.x === 'del') { if (await confirmBox('¿Eliminar este registro? No se puede deshacer.', 'Eliminar', true)) { opts.onDelete(); } else Form.open(title, fields, d, onSave, opts); }
        if (b.dataset.x === 'extra') { Object.assign(d, readFields(form, fields)); opts.onExtra(d); }
        if (b.dataset.x === 'ok') {
          Object.assign(d, readFields(form, fields));
          const miss = fields.filter(f => f.req && visible(f, d) && (d[f.k] === '' || d[f.k] == null || (Array.isArray(d[f.k]) && !d[f.k].length)));
          if (miss.length) { toast(`Falta: ${miss.map(f => f.l).join(', ')}`); const x = form.querySelector(`[data-k="${miss[0].k}"]`); x && x.classList.add('bad'); return; }
          if (opts.validate) { const err = opts.validate(d); if (err) { toast(err); return; } }
          Modal.close(); onSave(d);
        }
      });
    }, { sticky: true });
  },
};

/* ---------- Asistente (una pregunta por pantalla) ---------- */
const Wizard = {
  open(title, steps, data, onFinish, opts = {}) {
    const d = { ...data }; let i = 0;
    const live = () => steps.filter(s => visible(s, d));
    const render = () => {
      const st = live(); if (i >= st.length) return summary();
      const s = st[i];
      const total = st.length;
      Modal.open(`<div class="wiz">
        <div class="wiz-top"><span class="wiz-t">${esc(title)}</span><button class="x" data-x="cancel" aria-label="Cerrar">✕</button></div>
        <div class="wiz-bar"><i style="width:${Math.round((i / total) * 100)}%"></i></div>
        <div class="wiz-n">Pregunta ${i + 1} de ${total}</div>
        ${s.t === 'info' ? `<div class="wiz-q">${s.q}</div>` : `<label class="wiz-q" for="f_${s.k}">${esc(s.q || s.l)}</label>`}
        ${s.h ? `<p class="wiz-h">${s.h}</p>` : ''}
        <form class="form wiz-f" novalidate>${s.t === 'info' ? '' : fieldHTML(s, d[s.k] ?? (typeof s.def === 'function' ? s.def(d) : s.def), d)}</form>
        ${s.ej ? `<p class="wiz-ej">Ejemplo: ${esc(s.ej)}</p>` : ''}
        <div class="row between wiz-nav"><button class="btn ghost" data-x="back" ${i === 0 ? 'disabled' : ''}>‹ Atrás</button>
          <div class="row">${!s.req && s.t !== 'info' ? '<button class="btn ghost" data-x="skip">Saltar</button>' : ''}<button class="btn gold" data-x="next">${i === total - 1 ? 'Revisar' : 'Siguiente ›'}</button></div></div>
      </div>`, el => {
        const form = $('form', el); bindFields(form);
        $$('select', form).forEach(x => { if (s.add) x.dataset.lista = s.o; });
        form.addEventListener('submit', e => { e.preventDefault(); go('next'); });
        form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); go('next'); } });
        if (s.chips || s.t === 'days') form.addEventListener('change', () => { if (s.t !== 'days' && s.autoNext !== false) setTimeout(() => go('next'), 180); });
        const go = act => {
          if (act === 'cancel') { Modal.close(); opts.onCancel && opts.onCancel(); return; }
          if (s.t !== 'info') Object.assign(d, readFields(form, [s]));
          if (act === 'back') { i = Math.max(0, i - 1); return render(); }
          if (act === 'skip') { d[s.k] = ''; i++; return render(); }
          if (s.req && (d[s.k] === '' || d[s.k] == null || (Array.isArray(d[s.k]) && !d[s.k].length))) { toast('Esta respuesta es necesaria.'); return; }
          if (s.after) s.after(d);
          i++; render();
        };
        el.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) go(b.dataset.x); });
        if (window.innerWidth > 700) setTimeout(() => { const f = $('input:not([type=hidden]),textarea,select', form); f && f.focus(); }, 60);
      }, { sticky: true, nofocus: true });
    };
    const summary = () => {
      const st = live().filter(s => s.t !== 'info');
      const show = s => { const v = d[s.k]; if (v === '' || v == null || (Array.isArray(v) && !v.length)) return '<em>—</em>';
        if (s.t === 'ref' || s.t === 'sel') { const o = optsOf(s, d).find(x => String(x[0]) === String(v)); return esc(o ? o[1] : v); }
        return esc(Array.isArray(v) ? v.join(', ') : v); };
      Modal.open(`<div class="wiz"><div class="wiz-top"><span class="wiz-t">${esc(title)}</span><button class="x" data-x="cancel">✕</button></div>
        <div class="wiz-bar"><i style="width:100%"></i></div><h3 class="gold-t">Revisa tus respuestas</h3>
        <dl class="sumlist">${st.map((s, k) => `<div><dt>${esc(s.l || s.q)}</dt><dd>${show(s)} <button class="lnk" data-edit="${k}">editar</button></dd></div>`).join('')}</dl>
        <div class="row between wiz-nav"><button class="btn ghost" data-x="back">‹ Atrás</button><button class="btn gold" data-x="ok">${esc(opts.okTxt || 'Guardar')}</button></div></div>`, el => {
        el.addEventListener('click', e => {
          const ed = e.target.closest('[data-edit]'); if (ed) { const target = st[Number(ed.dataset.edit)]; i = live().indexOf(target); return render(); }
          const b = e.target.closest('[data-x]'); if (!b) return;
          if (b.dataset.x === 'cancel') { Modal.close(); opts.onCancel && opts.onCancel(); }
          if (b.dataset.x === 'back') { i = live().length - 1; render(); }
          if (b.dataset.x === 'ok') { Modal.close(); onFinish(d); }
        });
      }, { sticky: true });
    };
    render();
  },
};

/* ---------- Gráficos simples (SVG) ---------- */
const Chart = {
  ring(v, size = 92, label = '', sub = '') {
    const r = size / 2 - 8, c = 2 * Math.PI * r, p = v == null ? 0 : clamp01(v);
    return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rb"/>${p > 0 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rf" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>` : ''}</svg><div class="rv"><b>${v == null ? '—' : Math.round(p * 100) + '%'}</b>${label ? `<small>${esc(label)}</small>` : ''}</div></div>${sub ? `<div class="ring-sub">${esc(sub)}</div>` : ''}`;
  },
  bar(v, prev) {
    const p = v == null ? 0 : clamp01(v);
    return `<div class="pbar"><i style="width:${p * 100}%"></i>${prev != null ? `<em style="left:${clamp01(prev) * 100}%" title="Previsto ${pct(prev)}"></em>` : ''}</div>`;
  },
  bars(items, h = 140, fmt = pct) { // items: [{l, v (0..1 o número), c}]
    if (!items.length) return '<p class="muted">Sin datos todavía.</p>';
    const mx = Math.max(1e-9, ...items.map(x => x.v || 0)); const w = 100 / items.length;
    return `<div class="vbars" style="height:${h}px">${items.map(x => `<div class="vb" style="width:${w}%"><span class="vv">${x.v == null ? '' : fmt(x.v)}</span><i class="${x.c || ''}" style="height:${((x.v || 0) / (fmt === pct ? 1 : mx)) * 100}%"></i><span class="vl">${esc(x.l)}</span></div>`).join('')}</div>`;
  },
  line(points, h = 120) { // [{l, v}] 0..1
    if (points.length < 2) return '<p class="muted">Se necesita más historia para la curva.</p>';
    const W = 300, pad = 6; const xs = i => pad + (i * (W - 2 * pad)) / (points.length - 1); const ys = v => h - pad - clamp01(v ?? 0) * (h - 2 * pad);
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)},${ys(p.v).toFixed(1)}`).join(' ');
    return `<svg class="lchart" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none"><path d="${d} L${xs(points.length - 1)},${h} L${xs(0)},${h}Z" class="la"/><path d="${d}" class="ll"/>${points.map((p, i) => `<circle cx="${xs(i)}" cy="${ys(p.v)}" r="2.6" class="lp"><title>${esc(p.l)}: ${pct(p.v)}</title></circle>`).join('')}</svg>`;
  },
};

const badge = (txt) => {
  const m = { 'Al día': 'ok', 'Meta lograda': 'ok', 'Alcanzado': 'ok', 'Completado': 'ok', 'Completada': 'ok', 'Cumplido': 'ok', 'Realizado': 'ok', 'Activo': 'ok',
    'En riesgo': 'oro', 'Pendiente': 'mut', 'En curso': 'oro', 'No iniciado': 'mut', 'Programado': 'mut', 'Pospuesta': 'oro', 'En pausa': 'mut', 'Pausado': 'mut', 'Propuesto': 'mut',
    'Atrasado': 'rojo', 'Vencido': 'rojo', 'Estancado': 'rojo', 'Bloqueada': 'rojo', 'No alcanzado': 'rojo', 'Cancelado': 'mut', 'Cancelada': 'mut',
    'Crítica': 'rojo', 'Alta': 'oro', 'Media': 'mut', 'Baja': 'mut', 'Hacer ya': 'rojo', 'Programar': 'oro', 'Delegar o agilizar': 'mut', 'Reconsiderar': 'mut' };
  return `<span class="bdg ${m[txt] || 'mut'}">${esc(txt)}</span>`;
};
