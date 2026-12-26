/* পাবলিক পোর্টাল: ভিউ, ড্রিল-ডাউন, চার্ট, প্রিন্ট */
(function () {
'use strict';
const A = window.App = {};
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bn = v => String(v).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const num = v => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(v) || 0);
const tk = v => (Number(v) < 0 ? '−' : '') + '৳' + bn(num(Math.abs(Number(v) || 0)));
const MONTHS = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
const dt = iso => iso ? bn(+iso.slice(8, 10)) + ' ' + MONTHS[+iso.slice(5, 7) - 1] + ' ' + bn(iso.slice(0, 4)) : '—';
const mon = ym => MONTHS[+ym.slice(5, 7) - 1] + ' ' + bn(ym.slice(2, 4));
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
const sum = l => l.reduce((s, x) => s + Math.round(Number(x.amount || 0) * 100), 0) / 100;
Object.assign(A, { $, esc, bn, tk, dt, today, sum });

A.st = () => A.store.state;
A.member = id => A.st().members.find(m => m.id === id) || { name: '?' };
A.mlabel = id => id + ' · ' + A.member(id).name;
A.cat = id => (A.st().categories.find(c => c.id === id) || { name: 'অজানা' }).name;
A.decision = id => A.st().decisions.find(d => d.id === id) || { no: '—', purpose: '' };
const live = l => Engine.live(l).filter(x => x.date <= today());

/* ---------- টেবিল ও ব্যাজ ---------- */
const badge = (cls, t) => `<span class="badge ${cls}">${esc(t)}</span>`;
function table(heads, rows, foot, cls) {
  const isN = h => h.startsWith('#');
  return `<div class="scroll"><table class="${cls || ''}"><thead><tr>${heads.map(h => `<th class="${isN(h) ? 'n' : ''}">${esc(h.replace('#', ''))}</th>`).join('')}</tr></thead><tbody>${
    rows.length ? rows.map(r => `<tr ${r.go ? `data-go="${esc(r.go)}" tabindex="0"` : ''} class="${r.void ? 'void' : ''}">${r.cells.map((c, i) => `<td class="${isN(heads[i]) ? 'n' : ''}">${c}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${heads.length}" class="muted">কোনো রেকর্ড নেই</td></tr>`}</tbody>${
    foot ? `<tfoot><tr>${foot.map((c, i) => `<td class="${isN(heads[i]) ? 'n' : ''}">${c}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
}
const status = a => [
  a.overdueDue > 0 ? badge('bad', 'বকেয়া') : a.due > 0 ? badge('warn', 'মেয়াদ বাকি') : badge('good', 'পরিশোধিত'),
  a.advance > 0 ? badge('info', 'অগ্রিম') : '', a.penaltyDue > 0 ? badge('bad', 'জরিমানা বাকি') : ''].join(' ');
Object.assign(A, { table, badge });

/* ---------- ফাইল ডাউনলোড ---------- */
let dl = null;
const hosted = !!(window.claude && window.claude.use);
if (hosted) window.claude.use('downloads').then(d => { dl = d; });
A.download = async (filename, data, type) => {
  try {
    if (hosted) { if (!dl) throw new Error('এখানে ডাউনলোড চালু নেই'); await dl.save({ filename, data: new Blob([data], { type }) }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) { A.toast('ডাউনলোড হয়নি: ' + (e.message || e.code || '')); }
};
let tt;
A.toast = m => { $('#toast').textContent = m; clearTimeout(tt); tt = setTimeout(() => $('#toast').textContent = '', 4500); };

/* ---------- মোডাল ---------- */
const stack = [];
A.open = (title, render, center) => {
  const el = document.createElement('div'); el.className = 'overlay' + (center ? ' center' : '');
  el.innerHTML = `<div class="${center ? 'dialog' : 'drawer'}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="mhead"><h2>${esc(title)}</h2><button class="noprint" data-close>✕ বন্ধ</button></div><div class="mbody"></div></div>`;
  $('#modals').appendChild(el); document.body.classList.add('modal-open');
  const m = { el, body: $('.mbody', el), render, refresh: () => render && render(m.body, m), opener: document.activeElement };
  el.addEventListener('click', e => { if (e.target.closest('[data-close]') || (e.target === el && !center)) A.close(m); });
  stack.push(m); render(m.body, m); $('[data-close]', el).focus();
  return m;
};
A.close = m => {
  const i = stack.indexOf(m || stack[stack.length - 1]); if (i < 0) return;
  const [x] = stack.splice(i, 1); x.el.remove(); if (x.opener && x.opener.focus) x.opener.focus();
  if (!stack.length) document.body.classList.remove('modal-open');
};

/* ---------- বিবরণী (প্রিন্টযোগ্য) ---------- */
function statement(id) {
  A.open('সদস্যভিত্তিক বিবরণী', el => {
    const a = Engine.memberAccount(A.st(), id, today()), m = A.member(id);
    const pays = A.st().payments.filter(p => p.memberId === id), pens = A.st().penaltyPayments.filter(p => p.memberId === id);
    const waivers = A.st().waivers.filter(w => w.memberId === id);
    const priv = A.st().private.find(p => p.id === id);
    el.innerHTML = `<div class="bar-actions">${hosted ? '' : '<button class="primary" data-print>প্রিন্ট / PDF</button>'}<button data-save>বিবরণী ডাউনলোড</button></div>
    <div class="stmt"><div class="print-head"><h2>${esc(A.st().settings.projectName)}</h2></div>
    <h3>${esc(A.mlabel(id))} ${m.active === false ? badge('warn', 'নিষ্ক্রিয়') : ''}</h3>
    <p class="muted">বিবরণীর তারিখ: ${dt(today())}${A.st().settings.demo ? ' · কাল্পনিক ডেমো ডেটা' : ''}${A.store.isAdmin() && priv && priv.phone ? ' · ফোন: ' + esc(priv.phone) : ''}</p>
    ${table(['বিষয়', '#টাকা'], [['মোট নির্ধারিত চাঁদা', a.obligation], ['মোট জমা (আসল)', a.deposited], ['বকেয়া আসল', a.due], ['অগ্রিম জমা', a.advance], ['ধার্য জরিমানা', a.accrued], ['মওকুফ', a.waived], ['আদায়কৃত জরিমানা', a.penaltyPaid], ['বকেয়া জরিমানা', a.penaltyDue], ['সর্বমোট প্রদেয়', a.payable]].map(r => ({ cells: [r[0], tk(r[1])] })))}
    <h3>নির্ধারণভিত্তিক হিসাব</h3>
    ${table(['সিদ্ধান্ত', 'শেষ তারিখ', '#অংশ', '#পরিশোধ', '#বকেয়া', 'পূর্ণ পরিশোধ', '#জরিমানা বাকি'], a.rows.map(r => ({ cells: [esc(r.decision.no + ' — ' + r.decision.purpose), dt(r.decision.deadline), tk(r.share), tk(r.paid), r.due ? `<span class="${r.overdue ? 'bad' : 'warn'}">${tk(r.due)}</span>` : tk(0), dt(r.paidOn), tk(r.penaltyDue)] })))}
    <h3>আসল জমা</h3>${table(['তারিখ', 'রেফারেন্স', 'রসিদ', 'মাধ্যম', '#টাকা'], pays.map(p => ({ void: p.void, cells: [dt(p.date), esc(p.ref), esc(p.receiptNo), esc(p.method), tk(p.amount)] })))}
    <h3>জরিমানার ইতিহাস</h3>${table(['ধার্যের তারিখ', 'সিদ্ধান্ত', '#কিস্তি', '#টাকা'], a.rows.flatMap(r => r.charges.map(c => ({ cells: [dt(c.date), esc(r.decision.no), bn(c.n), tk(c.amount)] }))))}
    <h3>জরিমানা পরিশোধ</h3>${table(['তারিখ', 'রেফারেন্স', 'রসিদ', 'মাধ্যম', '#টাকা'], pens.map(p => ({ void: p.void, cells: [dt(p.date), esc(p.ref), esc(p.receiptNo), esc(p.method), tk(p.amount)] })))}
    ${waivers.length ? '<h3>মওকুফ / সমন্বয়</h3>' + table(['তারিখ', 'রেফারেন্স', 'সিদ্ধান্ত', 'কারণ', 'অনুমোদনকারী', '#টাকা'], waivers.map(w => ({ void: w.void, cells: [dt(w.date), esc(w.ref), esc(A.decision(w.decisionId).no), esc(w.reason), esc(w.authorizedBy), tk(w.amount)] }))) : ''}
    ${a.penaltyCredit ? `<p class="warn">অতিরিক্ত জরিমানা জমা আছে: ${tk(a.penaltyCredit)} (অ্যাডমিন যাচাই করুন)</p>` : ''}</div>`;
    const p = $('[data-print]', el); if (p) p.onclick = () => window.print();
    $('[data-save]', el).onclick = () => A.download(`statement-${id}-${today()}.html`, `<!DOCTYPE html><html lang="bn"><meta charset="utf-8"><title>${esc(id)}</title><style>body{font-family:'Noto Sans Bengali',sans-serif;margin:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 8px;text-align:left}.n{text-align:right}.void{text-decoration:line-through}h2{text-align:center}</style><body>${$('.stmt', el).innerHTML}</body></html>`, 'text/html');
  });
}

/* ---------- লেজার ড্রিল-ডাউন ---------- */
const opts = (list, sel, all) => (all ? `<option value="">${all}</option>` : '') + list.map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');
A.opts = opts;
function voidNote(r) { return r.void ? `<br><small class="bad">বাতিল: ${esc(r.void.reason)}</small>` : ''; }

function ledger(kind, preset = {}) {
  const titles = { incoming: 'মোট আয় — চাঁদা ও জরিমানা আদায়', principal: 'চাঁদা (আসল) আদায়', penalty: 'জরিমানা আদায়', expense: 'নির্মাণ ব্যয় — ভাউচার' };
  const f = { q: '', member: '', from: '', to: '', method: '', decision: '', category: '', voided: false, ...preset };
  A.open(titles[kind], el => {
    const s = A.st(), isExp = kind === 'expense';
    const methods = [...new Set([...s.payments, ...s.penaltyPayments, ...s.expenses].map(x => x.method))].map(x => [x, x]);
    el.innerHTML = `<div class="filters">
      <label>খুঁজুন (রসিদ/রেফারেন্স)<input data-f="q" value="${esc(f.q)}"></label>
      ${isExp ? `<label>ধরন<select data-f="category">${opts(s.categories.map(c => [c.id, c.name]), f.category, 'সব ধরন')}</select></label>`
        : `<label>সদস্য<select data-f="member">${opts(s.members.map(m => [m.id, A.mlabel(m.id)]), f.member, 'সব সদস্য')}</select></label>
      <label>নির্ধারণ<select data-f="decision">${opts(s.decisions.filter(d => !d.void).map(d => [d.id, d.no]), f.decision, 'সব')}</select></label>`}
      <label>শুরু<input type="date" data-f="from" value="${f.from}"></label><label>শেষ<input type="date" data-f="to" value="${f.to}"></label>
      <label>মাধ্যম<select data-f="method">${opts(methods, f.method, 'সব')}</select></label>
      <label><span>বাতিল দেখান</span><input type="checkbox" data-f="voided" ${f.voided ? 'checked' : ''}></label></div><div data-out></div>`;
    const draw = () => {
      const acc = {};
      const decisionsOf = r => {
        const a = acc[r.memberId] || (acc[r.memberId] = Engine.memberAccount(s, r.memberId, today()));
        return r._type === 'penalty' ? (a.penaltyAlloc[r.id] || []).map(x => x.decisionId) : a.rows.filter(x => x.allocations.some(y => y.paymentId === r.id)).map(x => x.decision.id);
      };
      let rows = isExp ? s.expenses.map(x => ({ ...x, _type: 'expense' }))
        : [...(kind !== 'penalty' ? s.payments.map(x => ({ ...x, _type: 'principal' })) : []), ...(kind !== 'principal' ? s.penaltyPayments.map(x => ({ ...x, _type: 'penalty' })) : [])];
      const q = f.q.trim().toLowerCase();
      rows = rows.filter(r => (f.voided || !r.void) && (!f.member || r.memberId === f.member) && (!f.category || r.categoryId === f.category) &&
        (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to) && (!f.method || r.method === f.method) &&
        (!q || [r.ref, r.receiptNo, r.desc, r.supplier].join(' ').toLowerCase().includes(q)) &&
        (!f.decision || (!r.void && decisionsOf(r).includes(f.decision)))).sort((a, b) => b.date.localeCompare(a.date) || b.ref.localeCompare(a.ref));
      const total = tk(sum(rows.filter(r => !r.void)));
      const act = r => A.store.isAdmin() && !r.void ? `<button class="small" data-edit="${esc(r._type)}:${esc(r.id)}">সংশোধন</button> <button class="small danger" data-void="${esc(r._type)}:${esc(r.id)}">বাতিল</button>` : '';
      $('[data-out]', el).innerHTML = `<p><b>${bn(rows.length)}টি রেকর্ড · মোট ${total}</b>${f.decision && !isExp ? ' <span class="muted">(পূর্ণ রসিদের অঙ্ক)</span>' : ''}</p>` + (isExp
        ? table(['তারিখ', 'ভাউচার', 'ধরন', 'বিবরণ', '#পরিমাণ', 'একক', '#দর', 'সরবরাহকারী', 'মাধ্যম', 'মন্তব্য', '#টাকা', ''], rows.map(r => ({ void: r.void, cells: [dt(r.date), esc(r.ref), esc(A.cat(r.categoryId)), esc(r.desc) + voidNote(r), r.qty ? esc(bn(r.qty)) : '—', esc(r.unit || '—'), r.rate ? tk(r.rate) : '—', esc(r.supplier), esc(r.method), esc(r.remarks), tk(r.amount), act(r)] })))
        : table(['তারিখ', 'রেফারেন্স', 'রসিদ', 'ধরন', 'সদস্য', 'মাধ্যম', 'মন্তব্য', '#টাকা', ''], rows.map(r => ({ void: r.void, go: 'member:' + r.memberId, cells: [dt(r.date), esc(r.ref), esc(r.receiptNo), r._type === 'penalty' ? badge('warn', 'জরিমানা') : badge('good', 'চাঁদা'), esc(A.mlabel(r.memberId)) + voidNote(r), esc(r.method), esc(r.remarks), tk(r.amount), act(r)] }))));
    };
    el.querySelectorAll('[data-f]').forEach(i => i.oninput = () => { f[i.dataset.f] = i.type === 'checkbox' ? i.checked : i.value; draw(); });
    draw();
  });
}

function cashView() {
  A.open('নগদ স্থিতি সমন্বয়', el => {
    const s = Engine.summary(A.st(), today());
    el.innerHTML = table(['ধাপ', '#টাকা'], [
      { cells: ['প্রারম্ভিক স্থিতি', tk(s.opening)] },
      { go: 'ledger:principal', cells: ['＋ চাঁদা আদায় (অগ্রিমসহ)', tk(s.principal)] },
      { go: 'ledger:penalty', cells: ['＋ জরিমানা আদায়', tk(s.penalty)] },
      { go: 'ledger:expense', cells: ['− নির্মাণ ব্যয়', tk(s.expense)] }], ['= বর্তমান নগদ স্থিতি', tk(s.cash)]) + '<p class="muted">বকেয়া জরিমানা বা চাঁদা নগদের অংশ নয়।</p>';
  }, true);
}

function accountList(title, field) {
  A.open(title, el => {
    const s = Engine.summary(A.st(), today());
    const rows = s.accounts.filter(a => a[field] > 0).sort((a, b) => b[field] - a[field]);
    el.innerHTML = table(['সদস্য', '#টাকা'], rows.map(a => ({ go: 'member:' + a.memberId, cells: [esc(A.mlabel(a.memberId)), tk(a[field])] })), ['মোট', tk(sum(rows.map(a => ({ amount: a[field] }))))]);
  });
}

A.go = spec => {
  const [k, v, w] = spec.split(':');
  if (k === 'member') statement(v);
  else if (k === 'ledger') ledger(v);
  else if (k === 'cat') ledger('expense', { category: v });
  else if (k === 'month') { const last = Engine.addDays(Engine.addMonths(v + '-01', 1), -1); ledger(w, { from: v + '-01', to: last }); }
  else if (k === 'cash') cashView();
  else if (k === 'list') accountList({ due: 'বকেয়া চাঁদা', advance: 'অগ্রিম জমা', accrued: 'ধার্য জরিমানা', penaltyDue: 'বকেয়া জরিমানা', payable: 'প্রয়োজনীয় অতিরিক্ত অর্থ (বকেয়া চাঁদা + জরিমানা)' }[v], v);
  else if (k === 'view') location.hash = v;
};

/* ---------- চার্ট ---------- */
const legend = l => `<div class="legend">${l.map(([c, t]) => `<span><i style="background:var(${c})"></i>${t}</span>`).join('')}</div>`;
function monthChart(data) {
  const d = data.slice(-12); if (!d.length) return '<p class="muted">তথ্য নেই</p>';
  const W = 480, H = 210, max = Math.max(1, ...d.flatMap(m => [m.principal + m.penalty, m.expense])), g = (W - 50) / d.length, bw = Math.min(14, g / 2.6);
  const y = v => H - 24 - (v / max) * (H - 40);
  const bar = (x, v, c, go, t) => `<rect data-go="${go}" style="cursor:pointer" x="${x}" y="${y(v)}" width="${bw}" height="${Math.max(0, H - 24 - y(v))}" rx="2" fill="var(${c})"><title>${t}: ${tk(v)}</title></rect>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="মাসিক আদায় বনাম ব্যয়">${[0, .5, 1].map(k => `<line x1="46" x2="${W}" y1="${y(max * k)}" y2="${y(max * k)}" stroke="var(--line)"/><text x="42" y="${y(max * k) + 4}" text-anchor="end">${bn(+(max * k / 100000).toFixed(1))}ল</text>`).join('')}${
    d.map((m, i) => { const x = 50 + i * g + g / 2; return bar(x - bw - 1, m.principal + m.penalty, '--c1', `month:${m.ym}:incoming`, mon(m.ym) + ' আদায়') + bar(x + 1, m.expense, '--c2', `month:${m.ym}:expense`, mon(m.ym) + ' ব্যয়') + (d.length < 9 || i % 2 === (d.length - 1) % 2 ? `<text x="${x}" y="${H - 6}" text-anchor="middle">${mon(m.ym)}</text>` : ''); }).join('')}</svg>`;
}
function hbars(items) {
  const max = Math.max(1, ...items.map(i => i.parts.reduce((s, p) => s + p[0], 0)));
  return items.map(i => `<button class="hbar" data-go="${esc(i.go)}"><span>${esc(i.label)}</span><span class="track">${i.parts.map(([v, c]) => `<span style="width:${v / max * 100}%;background:var(${c})"></span>`).join('')}</span><b>${i.value}</b></button>`).join('') || '<p class="muted">তথ্য নেই</p>';
}
const byCategory = () => A.st().categories.map(c => ({ c, total: sum(live(A.st().expenses).filter(e => e.categoryId === c.id)) })).filter(x => x.total > 0).sort((a, b) => b.total - a.total);

/* ---------- ভিউ ---------- */
const views = {
  dashboard: ['সারসংক্ষেপ', () => {
    const s = Engine.summary(A.st(), today()), a = s.accounts;
    const k = (t, v, go, cls) => `<button class="kpi ${cls || ''}" data-go="${go}"><span>${t}</span><b>${v}</b></button>`;
    const paid = a.filter(x => x.due === 0 && x.penaltyDue === 0).length, over = a.filter(x => x.overdueDue > 0).length, pen = a.filter(x => x.overdueDue === 0 && x.penaltyDue > 0).length;
    return `<div class="kpis">${[
      k('বর্তমান নগদ স্থিতি', tk(s.cash), 'cash', 'info'), k('মোট আয় (চাঁদা + জরিমানা)', tk(s.incoming), 'ledger:incoming'), k('মোট নির্মাণ ব্যয়', tk(s.expense), 'ledger:expense', 'warn'),
      k('মোট সদস্য', bn(A.st().members.length), 'view:members', 'info'), k('মোট নির্ধারিত চাঁদা', tk(s.obligation), 'view:decisions', 'info'), k('মোট আদায়কৃত চাঁদা', tk(s.principal), 'ledger:principal'),
      k('মোট বকেয়া চাঁদা', tk(s.due), 'list:due', 'bad'), k('মোট অগ্রিম জমা', tk(s.advance), 'list:advance', 'info'), k('মোট ধার্যকৃত জরিমানা', tk(s.accrued), 'list:accrued', 'warn'),
      k('মোট আদায়কৃত জরিমানা', tk(s.penalty), 'ledger:penalty'), k('মোট বকেয়া জরিমানা', tk(s.penaltyDue), 'list:penaltyDue', 'bad'), k('মোট প্রয়োজনীয় অতিরিক্ত অর্থ', tk(s.needed), 'list:payable', 'bad')].join('')}</div>
    <p class="muted">বকেয়া চাঁদার মধ্যে মেয়াদোত্তীর্ণ ${tk(s.overdueDue)}। যেকোনো কার্ড, বার বা সারিতে চাপ দিলে বিস্তারিত দেখা যাবে।</p>
    <div class="grid2">
    <section class="card"><h2>মাসিক আদায় বনাম ব্যয়</h2>${legend([['--c1', 'আদায়'], ['--c2', 'ব্যয়']])}${monthChart(Engine.monthly(A.st(), today()))}</section>
    <section class="card"><h2>ধরনভিত্তিক খরচ</h2>${hbars(byCategory().map(x => ({ label: x.c.name, value: tk(x.total), go: 'cat:' + x.c.id, parts: [[x.total, '--c2']] })))}</section>
    <section class="card"><h2>সদস্যদের চাঁদার অবস্থা</h2>${hbars([['পূর্ণ পরিশোধ', paid, '--c1', 'view:members'], ['বকেয়া (মেয়াদোত্তীর্ণ)', over, '--c3', 'list:due'], ['শুধু জরিমানা বাকি', pen, '--c2', 'list:penaltyDue'], ['মেয়াদ বাকি', a.length - paid - over - pen, '--c4', 'list:due']].map(([label, n, c, go]) => ({ label, value: bn(n) + ' জন', go, parts: [[n, c]] })))}</section>
    <section class="card"><h2>বকেয়া আসল বনাম জরিমানা</h2>${legend([['--c4', 'আসল'], ['--c3', 'জরিমানা']])}${hbars(a.filter(x => x.payable > 0).sort((x, y) => y.payable - x.payable).slice(0, 10).map(x => ({ label: x.memberId, value: tk(x.payable), go: 'member:' + x.memberId, parts: [[x.due, '--c4'], [x.penaltyDue, '--c3']] })))}<p class="muted">শীর্ষ ১০ জন</p></section></div>`;
  }],
  members: ['সদস্য তালিকা', () => {
    const s = Engine.summary(A.st(), today());
    return `<h2>সদস্য তালিকা</h2>` + table(['সদস্য', 'অবস্থা', '#নির্ধারিত', '#জমা', '#বকেয়া', '#অগ্রিম', '#জরিমানা বাকি', '#মোট প্রদেয়'],
      s.accounts.map(a => ({ go: 'member:' + a.memberId, cells: [esc(A.mlabel(a.memberId)), status(a), tk(a.obligation), tk(a.deposited), tk(a.due), tk(a.advance), tk(a.penaltyDue), tk(a.payable)] })),
      ['মোট', '', tk(s.obligation), tk(s.principal), tk(s.due), tk(s.advance), tk(s.penaltyDue), tk(s.needed)]);
  }],
  decisions: ['চাঁদা নির্ধারণ', () => {
    const list = [...A.st().decisions].sort((a, b) => b.date.localeCompare(a.date));
    return `<h2>চাঁদা নির্ধারণ</h2>` + table(['নম্বর', 'রেফারেন্স', 'তারিখ', 'উদ্দেশ্য', '#মোট', '#জনপ্রতি', 'শেষ তারিখ', '#মাসিক জরিমানা', 'মন্তব্য', ''], list.map(d => ({ void: d.void, cells: [esc(d.no), esc(d.ref), dt(d.date), esc(d.purpose) + voidNote(d), tk(d.total), tk(Engine.shareP(d.total) / 100), dt(d.deadline), tk(d.penaltyRate), esc(d.remarks), A.store.isAdmin() && !d.void ? `<button class="small" data-edit="decision:${esc(d.id)}">সংশোধন</button> <button class="small danger" data-void="decision:${esc(d.id)}">বাতিল</button>` : ''] })));
  }],
  monthly: ['মাসিক আয়-ব্যয়', () => {
    const m = Engine.monthly(A.st(), today());
    return `<h2>মাসিক আয়-ব্যয় (জের টানা)</h2>` + table(['মাস', '#প্রারম্ভিক', '#চাঁদা', '#জরিমানা', '#ব্যয়', '#সমাপনী'], m.map(x => ({ go: `month:${x.ym}:incoming`, cells: [mon(x.ym), tk(x.opening), tk(x.principal), tk(x.penalty), tk(x.expense), tk(x.closing)] }))) + '<p class="muted">সারিতে চাপলে ঐ মাসের আদায় দেখা যাবে; ব্যয় দেখতে সারসংক্ষেপের চার্ট ব্যবহার করুন।</p>';
  }],
  matrix: ['মাসিক জমা', () => {
    const months = Engine.monthly(A.st(), today()).map(x => x.ym), pays = live(A.st().payments);
    return `<h2>সদস্যভিত্তিক মাসিক চাঁদা জমা</h2>` + table(['সদস্য', ...months.map(m => '#' + mon(m)), '#মোট'], A.st().members.map(m => {
      const mine = pays.filter(p => p.memberId === m.id);
      return { go: 'member:' + m.id, cells: [esc(m.id), ...months.map(ym => { const v = sum(mine.filter(p => p.date.startsWith(ym))); return v ? tk(v) : '—'; }), tk(sum(mine))] };
    }), ['মোট', ...months.map(ym => tk(sum(pays.filter(p => p.date.startsWith(ym))))), tk(sum(pays))], 'matrix');
  }],
  categories: ['খরচের ধরন', () => {
    const all = byCategory(), total = sum(all.map(x => ({ amount: x.total })));
    return `<h2>খরচের ধরন</h2>` + table(['ধরন', '#ভাউচার', '#মোট ব্যয়', '#শতাংশ'], A.st().categories.map(c => {
      const l = live(A.st().expenses).filter(e => e.categoryId === c.id);
      return { go: 'cat:' + c.id, cells: [esc(c.name) + (c.active === false ? ' ' + badge('warn', 'নিষ্ক্রিয়') : ''), bn(l.length), tk(sum(l)), total ? bn((sum(l) / total * 100).toFixed(1)) + '%' : '—'] };
    }), ['মোট', bn(live(A.st().expenses).length), tk(total), '']);
  }],
  penalties: ['জরিমানার হিসাব', () => {
    const s = Engine.summary(A.st(), today());
    const rows = s.accounts.flatMap(a => a.rows.filter(r => r.accrued > 0).map(r => ({ go: 'member:' + a.memberId, cells: [esc(A.mlabel(a.memberId)), esc(r.decision.no), dt(r.decision.deadline), r.paidOn ? dt(r.paidOn) : badge('bad', 'আসল বাকি'), bn(r.charges.length), tk(r.accrued), tk(r.waived), tk(r.penaltyPaid), tk(r.penaltyDue)] })));
    return `<h2>জরিমানার হিসাব</h2><p class="muted">সময়সীমার পরদিন প্রথম জরিমানা, এরপর প্রতি ক্যালেন্ডার মাসে। আসল পূর্ণ পরিশোধ হলে নতুন জরিমানা থামে, আগেরটা বহাল থাকে।</p>` + table(['সদস্য', 'সিদ্ধান্ত', 'শেষ তারিখ', 'আসল পরিশোধ', '#মাস', '#ধার্য', '#মওকুফ', '#আদায়', '#বাকি'], rows, ['মোট', '', '', '', '', tk(s.accrued), tk(s.waived), tk(s.penalty), tk(s.penaltyDue)]) +
      (A.st().waivers.length ? '<h3>মওকুফ / সমন্বয়</h3>' + table(['তারিখ', 'রেফারেন্স', 'সদস্য', 'সিদ্ধান্ত', 'কারণ', 'অনুমোদনকারী', '#টাকা', ''], A.st().waivers.map(w => ({ void: w.void, cells: [dt(w.date), esc(w.ref), esc(A.mlabel(w.memberId)), esc(A.decision(w.decisionId).no), esc(w.reason) + voidNote(w), esc(w.authorizedBy), tk(w.amount), A.store.isAdmin() && !w.void ? `<button class="small danger" data-void="waiver:${esc(w.id)}">বাতিল</button>` : ''] }))) : '');
  }],
  collections: ['জরিমানা আদায়', () => {
    const l = [...A.st().penaltyPayments].sort((a, b) => b.date.localeCompare(a.date));
    return `<h2>জরিমানা আদায়</h2><div class="bar-actions"><button data-go="ledger:penalty">ফিল্টারসহ দেখুন</button></div>` + table(['তারিখ', 'রেফারেন্স', 'রসিদ', 'সদস্য', 'মাধ্যম', '#টাকা'], l.map(p => ({ void: p.void, go: 'member:' + p.memberId, cells: [dt(p.date), esc(p.ref), esc(p.receiptNo), esc(A.mlabel(p.memberId)) + voidNote(p), esc(p.method), tk(p.amount)] })), ['মোট', '', '', '', '', tk(sum(live(l)))]);
  }]
};
A.views = views;

A.render = () => {
  const admin = A.store.isAdmin();
  if (!admin) delete views.admin; else if (A.adminView) views.admin = A.adminView;
  let cur = location.hash.slice(1); if (!views[cur]) cur = 'dashboard';
  $('#pname').textContent = A.st().settings.projectName;
  $('#asof').textContent = 'হিসাবের তারিখ: ' + dt(today());
  $('#nav').innerHTML = Object.entries(views).map(([k, v]) => `<a href="#${k}" class="${k === cur ? 'on' : ''}">${v[0]}</a>`).join('');
  const notes = [];
  if (A.store.mode === 'local') notes.push('ডেমো/লোকাল মোড: ডেটা শুধু এই ব্রাউজারে থাকে, অন্য সদস্যরা দেখতে পাবেন না।' + (A.st().settings.demo ? ' দেখানো সব তথ্য কাল্পনিক।' : ''));
  if (!A.store.persistent) notes.push('এই ব্রাউজারে সংরক্ষণ বন্ধ আছে; পেজ বন্ধ করলে পরিবর্তন হারাবে। ব্যাকআপ রাখুন।');
  if (Engine.summary(A.st(), today()).cash < 0) notes.push('সতর্কতা: নগদ স্থিতি ঋণাত্মক। এন্ট্রিগুলো যাচাই করুন।');
  $('#banner').innerHTML = notes.map(n => `<div>${n}</div>`).join('');
  $('#authbox').innerHTML = admin ? '<span class="badge good">অ্যাডমিন</span> <button id="logout">লগআউট</button>' : '<button id="login" class="primary">অ্যাডমিন লগইন</button>';
  const v = $('#view'), y = window.scrollY;
  v.innerHTML = views[cur][1]();
  if (A.afterRender) A.afterRender(cur, v);
  window.scrollTo(0, y);
  stack.filter(m => m.live !== false).forEach(m => m.refresh());
};

document.addEventListener('click', e => {
  if (e.target.closest('[data-edit],[data-void],button[data-act],a')) return;
  const g = e.target.closest('[data-go]'); if (g) A.go(g.dataset.go);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') A.close();
  if (e.key === 'Enter' && e.target.matches('tr[data-go]')) A.go(e.target.dataset.go);
});
window.addEventListener('hashchange', () => { [...stack].forEach(A.close); A.render(); window.scrollTo(0, 0); });
})();
