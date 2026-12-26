/* অ্যাডমিন কনসোল: লগইন, এন্ট্রি, সংশোধন/বাতিল, ব্যাকআপ */
(function () {
'use strict';
const A = window.App, { $, esc, bn, tk, dt, today, table, opts, badge } = A;
const METHODS = ['নগদ', 'ব্যাংক', 'বিকাশ', 'নগদ (মোবাইল ব্যাংকিং)', 'অন্যান্য'];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const now = () => new Date().toISOString();
const st = () => A.st();
const COL = { decision: 'decisions', principal: 'payments', penalty: 'penaltyPayments', expense: 'expenses', waiver: 'waivers' };
const PREFIX = { decision: 'FD', principal: 'RC', penalty: 'PN', expense: 'VC', waiver: 'WV' };
const TITLE = { decision: 'চাঁদা নির্ধারণ', principal: 'চাঁদা জমা', penalty: 'জরিমানা আদায়', expense: 'নির্মাণ খরচ', waiver: 'জরিমানা মওকুফ / সমন্বয়' };
function nextRef(type, date) {
  const p = PREFIX[type] + '-' + date.slice(0, 4) + '-';
  const max = st()[COL[type]].reduce((m, r) => String(r.ref).startsWith(p) ? Math.max(m, parseInt(r.ref.slice(p.length), 10) || 0) : m, 0);
  return p + String(max + 1).padStart(4, '0');
}
const audit = (action, detail) => A.store.add('audit', { id: uid(), at: now(), date: today(), action, detail });
function guard() { if (!A.store.isAdmin()) throw new Error('অ্যাডমিন লগইন প্রয়োজন'); }

/* সাধারণ ফর্ম ডায়ালগ: submit কোনো ত্রুটি ছুড়লে ফর্মে দেখায় */
function form(title, html, submit, setup) {
  const m = A.open(title, el => {
    el.innerHTML = `<form class="form" novalidate>${html}<div class="err" role="alert"></div><div class="wide bar-actions"><button class="primary">সংরক্ষণ</button><button type="button" data-close>বাতিল</button></div></form>`;
    const f = $('form', el);
    f.onsubmit = async e => {
      e.preventDefault(); const b = $('button.primary', f); b.disabled = true;
      try { guard(); const msg = await submit(Object.fromEntries(new FormData(f)), f); if (msg === false) { b.disabled = false; return; } A.close(m); A.render(); A.toast(msg || 'সংরক্ষিত হয়েছে'); }
      catch (err) { $('.err', f).textContent = err.message; b.disabled = false; }
    };
    if (setup) setup(f);
  }, true);
  m.live = false;            // লাইভ রিফ্রেশে টাইপ করা তথ্য যেন না মুছে
}
const field = (name, label, value = '', type = 'text', extra = '') => `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const select = (name, label, list, value, all) => `<label>${label}<select name="${name}">${opts(list, value, all)}</select></label>`;
const positive = (v, label) => { const n = Number(v); if (!Number.isFinite(n) || n <= 0) throw new Error(label + ' শূন্যের চেয়ে বড় হতে হবে'); return Math.round(n * 100) / 100; };
const validDate = (d, future) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) throw new Error('সঠিক তারিখ দিন'); if (!future && d > today()) throw new Error('ভবিষ্যতের তারিখ দেওয়া যাবে না'); if (d < '2000-01-01') throw new Error('তারিখটি যাচাই করুন'); return d; };
const need = (v, label) => { if (!String(v || '').trim()) throw new Error(label + ' দিন'); return String(v).trim(); };

async function commit(type, rec, old, reason) {
  if (old) await A.store.correct(COL[type], old.id, { at: now(), reason: 'সংশোধিত: ' + reason, replacedBy: rec.ref }, { ...rec, replaces: old.ref });
  else await A.store.add(COL[type], rec);
  await audit(old ? 'সংশোধন' : 'নতুন', `${TITLE[type]} ${rec.ref}${old ? ' (পূর্বের ' + old.ref + ') — ' + reason : ''}`);
}

function entry(type, old) {
  const o = old || {}, members = st().members.filter(m => m.active !== false || m.id === o.memberId).map(m => [m.id, A.mlabel(m.id)]);
  const decisions = st().decisions.filter(d => !d.void).map(d => [d.id, d.no + ' — ' + d.purpose]);
  const reasonF = old ? '<label class="wide">সংশোধনের কারণ<input name="why"></label>' : '';
  let html;
  if (type === 'decision') html = field('no', 'সিদ্ধান্ত নম্বর', o.no || 'সিদ্ধান্ত-' + bn(st().decisions.filter(d => !d.void).length + 1)) + field('date', 'সিদ্ধান্তের তারিখ', o.date || today(), 'date') +
    `<label class="wide">উদ্দেশ্য<input name="purpose" value="${esc(o.purpose)}"></label>` + field('total', 'মোট অনুমোদিত টাকা', o.total, 'number', 'min="1" step="0.01" inputmode="decimal"') + field('deadline', 'পরিশোধের শেষ তারিখ', o.deadline, 'date') +
    field('penaltyRate', 'মাসিক জরিমানা', o.penaltyRate == null ? 10000 : o.penaltyRate, 'number', 'min="0"') + field('remarks', 'মন্তব্য', o.remarks) + '<p class="wide" data-share></p>';
  else if (type === 'principal' || type === 'penalty') html = select('memberId', 'সদস্য', members, o.memberId, 'বাছাই করুন') + field('date', 'তারিখ', o.date || today(), 'date') +
    field('amount', 'টাকা', o.amount, 'number', 'min="0.01" step="0.01" inputmode="decimal"') + field('receiptNo', 'রসিদ নম্বর', o.receiptNo) + select('method', 'মাধ্যম', METHODS.map(x => [x, x]), o.method || 'নগদ') +
    select('decisionId', 'কোন নির্ধারণে আগে সমন্বয়', decisions, o.decisionId, 'স্বয়ংক্রিয় (পুরোনো আগে)') + field('remarks', 'মন্তব্য', o.remarks) + '<p class="wide muted" data-info></p><label class="wide" data-dup hidden><span><input type="checkbox" name="dupok"> একই রসিদ নম্বর আছে, তবু সংরক্ষণ করুন</span></label>';
  else if (type === 'expense') html = field('date', 'তারিখ', o.date || today(), 'date') + select('categoryId', 'ধরন', st().categories.filter(c => c.active !== false || c.id === o.categoryId).map(c => [c.id, c.name]), o.categoryId, 'বাছাই করুন') +
    `<label class="wide">বিবরণ<input name="desc" value="${esc(o.desc)}"></label>` + field('qty', 'পরিমাণ (ঐচ্ছিক)', o.qty || '', 'number', 'min="0" step="any"') + field('unit', 'একক', o.unit) + field('rate', 'একক মূল্য', o.rate || '', 'number', 'min="0" step="any"') +
    field('amount', 'মোট টাকা', o.amount, 'number', 'min="0.01" step="0.01"') + field('supplier', 'সরবরাহকারী / গ্রহীতা', o.supplier) + select('method', 'মাধ্যম', METHODS.map(x => [x, x]), o.method || 'নগদ') + field('remarks', 'মন্তব্য', o.remarks);
  else html = select('memberId', 'সদস্য', members, o.memberId, 'বাছাই করুন') + select('decisionId', 'নির্ধারণ', decisions, o.decisionId, 'বাছাই করুন') + field('date', 'তারিখ', today(), 'date') + field('amount', 'মওকুফের টাকা', '', 'number', 'min="0.01" step="0.01"') +
    '<label class="wide">কারণ<input name="reason"></label>' + field('authorizedBy', 'অনুমোদনকারী') + '<p class="wide muted" data-info></p>';

  form(`${TITLE[type]} — ${old ? 'সংশোধন' : 'নতুন'}`, html + reasonF, async (v, f) => {
    const why = old ? need(v.why, 'সংশোধনের কারণ') : '';
    const date = validDate(v.date);
    const rec = { id: uid(), ref: nextRef(type, date), date, createdAt: now() };
    const without = old ? { ...st(), [COL[type]]: st()[COL[type]].filter(x => x.id !== old.id) } : st();
    if (type === 'decision') {
      Object.assign(rec, { no: need(v.no, 'সিদ্ধান্ত নম্বর'), purpose: need(v.purpose, 'উদ্দেশ্য'), total: positive(v.total, 'মোট টাকা'), deadline: validDate(v.deadline, true), penaltyRate: Number(v.penaltyRate), remarks: v.remarks });
      if (rec.deadline < date) throw new Error('শেষ তারিখ সিদ্ধান্তের তারিখের আগে হতে পারে না');
      if (!(rec.penaltyRate >= 0)) throw new Error('জরিমানার অঙ্ক সঠিক নয়');
      if (Engine.live(without.decisions).some(d => d.no === rec.no)) throw new Error('এই সিদ্ধান্ত নম্বর আগে থেকেই আছে');
    } else if (type === 'expense') {
      if (!v.categoryId) throw new Error('খরচের ধরন বাছাই করুন');
      const qty = Number(v.qty || 0), rate = Number(v.rate || 0);
      if (qty < 0 || rate < 0) throw new Error('পরিমাণ ও দর ঋণাত্মক হতে পারে না');
      Object.assign(rec, { categoryId: v.categoryId, desc: need(v.desc, 'বিবরণ'), qty, unit: v.unit, rate, amount: positive(qty && rate ? qty * rate : v.amount, 'টাকা'), supplier: v.supplier, method: v.method, remarks: v.remarks });
    } else {
      if (!st().members.some(m => m.id === v.memberId)) throw new Error('সদস্য বাছাই করুন');
      if (v.decisionId && !Engine.live(st().decisions).some(d => d.id === v.decisionId)) throw new Error('নির্ধারণটি সঠিক নয়');
      Object.assign(rec, { memberId: v.memberId, amount: positive(v.amount, 'টাকা'), decisionId: v.decisionId });
      const acc = () => Engine.memberAccount(without, v.memberId, date);
      if (type === 'waiver') {
        const row = acc().rows.find(r => r.decision.id === v.decisionId);
        if (!row) throw new Error('নির্ধারণ বাছাই করুন');
        if (rec.amount > row.penaltyDue) throw new Error(`ঐ তারিখে এই দায়ে বকেয়া জরিমানা ${tk(row.penaltyDue)}; এর বেশি মওকুফ করা যাবে না`);
        Object.assign(rec, { reason: need(v.reason, 'কারণ'), authorizedBy: need(v.authorizedBy, 'অনুমোদনকারী') });
      } else {
        if (type === 'penalty') {
          const open = Engine.memberAccount(without, v.memberId, today()).penaltyDue, asThen = acc().penaltyDue;
          const max = Math.min(open, asThen);
          if (rec.amount > max) throw new Error(`আদায়যোগ্য বকেয়া জরিমানা ${tk(max)}; এর বেশি নেওয়া যাবে না`);
        }
        Object.assign(rec, { receiptNo: need(v.receiptNo, 'রসিদ নম্বর'), method: v.method, remarks: v.remarks });
        const dup = [...Engine.live(without.payments), ...Engine.live(without.penaltyPayments)].find(x => String(x.receiptNo).trim().toLowerCase() === rec.receiptNo.toLowerCase());
        if (dup && !v.dupok) { $('[data-dup]', f).hidden = false; throw new Error(`সতর্কতা: রসিদ ${rec.receiptNo} আগে ${dup.ref}-এ ব্যবহার হয়েছে (${A.mlabel(dup.memberId)}, ${tk(dup.amount)})। নিশ্চিত হলে টিক দিন।`); }
      }
    }
    await commit(type, rec, old, why);
    return rec.ref + ' সংরক্ষিত হয়েছে';
  }, f => {
    const upd = () => {
      if (type === 'decision') $('[data-share]', f).textContent = f.total.value > 0 ? `জনপ্রতি (÷ ২৭): ${tk(Engine.shareP(f.total.value) / 100)}` : '';
      if (type === 'expense' && +f.qty.value > 0 && +f.rate.value > 0) f.amount.value = Math.round(f.qty.value * f.rate.value * 100) / 100;
      if (type === 'expense') f.amount.readOnly = +f.qty.value > 0 && +f.rate.value > 0;
      const i = $('[data-info]', f);
      if (i && f.memberId.value) { const a = Engine.memberAccount(st(), f.memberId.value, today()); i.textContent = `বর্তমান: বকেয়া চাঁদা ${tk(a.due)}, অগ্রিম ${tk(a.advance)}, বকেয়া জরিমানা ${tk(a.penaltyDue)}`; }
    };
    f.oninput = upd; upd();
  });
}

function voidDialog(type, id) {
  const r = st()[COL[type]].find(x => x.id === id); if (!r) return;
  form(`${r.ref} বাতিল করবেন?`, `<p class="wide">রেকর্ডটি মুছে যাবে না; "বাতিল" চিহ্নিত হয়ে ইতিহাসে থাকবে এবং হিসাব থেকে বাদ যাবে।${type === 'decision' || type === 'principal' ? ' এতে জরিমানার হিসাবও নতুন করে গণনা হবে।' : ''}</p><label class="wide">কারণ<input name="why"></label>`, async v => {
    const why = need(v.why, 'বাতিলের কারণ');
    await A.store.voidRecord(COL[type], id, { at: now(), reason: why });
    await audit('বাতিল', `${TITLE[type]} ${r.ref} — ${why}`);
    return 'বাতিল করা হয়েছে';
  });
}

function memberForm(id) {
  const m = st().members.find(x => x.id === id), p = st().private.find(x => x.id === id) || {};
  form(id + ' সদস্যের তথ্য', field('name', 'নাম', m.name) + field('phone', 'ফোন (শুধু অ্যাডমিন দেখবে)', p.phone, 'tel') + field('notes', 'নোট (শুধু অ্যাডমিন)', p.notes) +
    select('active', 'অবস্থা', [['1', 'সক্রিয়'], ['0', 'নিষ্ক্রিয়']], m.active === false ? '0' : '1') + '<p class="wide muted">নিষ্ক্রিয় করলেও আর্থিক দায় বহাল থাকে; ২৭টি অংশ অপরিবর্তিত।</p>', async v => {
    await A.store.update('members', { id, name: need(v.name, 'নাম'), active: v.active === '1' });
    await A.store.update('private', { id, phone: v.phone, notes: v.notes });
    await audit('সদস্য হালনাগাদ', id);
  });
}
function categoryForm(id) {
  const c = st().categories.find(x => x.id === id) || { active: true };
  form(id ? 'খরচের ধরন সম্পাদনা' : 'নতুন খরচের ধরন', field('name', 'নাম', c.name) + select('active', 'অবস্থা', [['1', 'সক্রিয়'], ['0', 'নিষ্ক্রিয়']], c.active === false ? '0' : '1'), async v => {
    const name = need(v.name, 'নাম');
    if (st().categories.some(x => x.name === name && x.id !== id)) throw new Error('এই নাম আগে থেকেই আছে');
    await A.store.update('categories', { id: id || uid(), name, active: v.active === '1' });
    await audit('খরচের ধরন', name);
  });
}
function settingsForm() {
  const s = st().settings;
  form('প্রকল্প সেটিংস', field('projectName', 'প্রকল্পের নাম', s.projectName) + field('openingBalance', 'প্রারম্ভিক স্থিতি', s.openingBalance, 'number', 'step="0.01"') + field('openingDate', 'হিসাব শুরুর তারিখ', s.openingDate, 'date') +
    select('anniversaryMode', 'পরবর্তী মাসের জরিমানা', [['on', 'মাসিক বার্ষিকীর দিনেই'], ['dayAfter', 'বার্ষিকীর পরদিন']], s.anniversaryMode), async v => {
    await A.store.update('settings', { ...s, id: 'settings', projectName: need(v.projectName, 'নাম'), openingBalance: Number(v.openingBalance || 0), openingDate: v.openingDate, anniversaryMode: v.anniversaryMode });
    await audit('সেটিংস', `প্রারম্ভিক ${v.openingBalance}, জরিমানা নিয়ম ${v.anniversaryMode}`);
  });
}
function loginForm() {
  const cloud = A.store.mode === 'cloud';
  form('অ্যাডমিন লগইন', field('u', cloud ? 'ইমেইল' : 'ইউজারনেম', '', cloud ? 'email' : 'text', 'autocomplete="username"') + field('p', 'পাসওয়ার্ড', '', 'password', 'autocomplete="current-password"') +
    (cloud ? '' : '<p class="wide muted">ডেমো লগইন: admin / admin123 — এটি শুধু পরীক্ষার জন্য, প্রকৃত নিরাপত্তা নয়।</p>'),
    async () => false, f => {
      f.onsubmit = async e => {
        e.preventDefault();
        try { await A.store.signIn(f.u.value.trim(), f.p.value); A.close(); A.render(); A.toast('লগইন সফল'); }
        catch (err) { $('.err', f).textContent = err.message; }
      };
      $('button.primary', f).textContent = 'লগইন';
    });
}

/* ---------- ব্যাকআপ / রিস্টোর ---------- */
const SHEETS = ['settings', ...Data.COLS];
const flat = r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v && typeof v === 'object' ? JSON.stringify(v) : v]));
const stamp = ext => `building-accounts-${today()}.${ext}`;
function exportData(kind) {
  const s = st();
  if (kind === 'json') return A.download(stamp('json'), JSON.stringify({ app: 'jbcp', version: 1, state: s }, null, 1), 'application/json');
  if (kind === 'csv') {
    const rows = [['type', 'ref', 'date', 'member/category', 'description', 'receipt', 'method', 'amount', 'void_reason']];
    for (const [t, l] of [['principal', s.payments], ['penalty', s.penaltyPayments], ['expense', s.expenses], ['waiver', s.waivers]])
      for (const r of l) rows.push([t, r.ref, r.date, r.memberId || A.cat(r.categoryId), r.desc || r.reason || r.remarks, r.receiptNo, r.method, r.amount, r.void ? r.void.reason : '']);
    const cell = v => { let x = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
    return A.download(stamp('csv'), '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n'), 'text/csv');
  }
  if (!window.XLSX) return A.toast('XLSX লাইব্রেরি লোড হয়নি');
  const wb = XLSX.utils.book_new();
  for (const n of SHEETS) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet((n === 'settings' ? [s.settings] : s[n]).map(flat)), n);
  A.download(stamp('xlsx'), XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
function parseXlsx(buf) {
  const wb = XLSX.read(buf), state = {};
  const unflat = r => { if (r.void) r.void = JSON.parse(r.void); else delete r.void; return r; };
  for (const n of SHEETS) { if (!wb.Sheets[n]) { if (n === 'settings' || n === 'members') throw new Error('শিট নেই: ' + n); state[n] = []; continue; } state[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { defval: '' }).map(unflat); }
  state.settings = state.settings[0];
  return state;
}
function validate(s) {
  const bad = m => { throw new Error('ফাইলটি সঠিক নয়: ' + m); };
  if (!s || typeof s !== 'object' || !s.settings) bad('settings নেই');
  for (const c of Data.COLS) { if (!Array.isArray(s[c])) bad(c + ' নেই'); const ids = new Set(); for (const r of s[c]) { if (!r || !r.id || ids.has(r.id)) bad(c + ' এর id'); ids.add(r.id); if (r.void === '') delete r.void; } }
  if (s.members.length !== 27) bad('সদস্য সংখ্যা ২৭ নয়');
  for (const c of ['payments', 'penaltyPayments', 'expenses', 'waivers', 'decisions']) for (const r of s[c]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !r.ref) bad(c + ' এর তারিখ/রেফারেন্স');
    if (!(Number(c === 'decisions' ? r.total : r.amount) > 0)) bad(c + ' এর টাকা');
  }
  return s;
}
async function importFile(file) {
  try {
    guard();
    const isX = /\.xlsx$/i.test(file.name);
    if (isX && !window.XLSX) throw new Error('XLSX লাইব্রেরি লোড হয়নি');
    let s = isX ? parseXlsx(await file.arrayBuffer()) : JSON.parse(await file.text()).state;
    s = validate(s);
    const cloud = A.store.mode === 'cloud';
    confirmBox('রিস্টোর নিশ্চিত করুন', cloud ? 'ক্লাউডে কিছু মোছা হবে না। ফাইলের নতুন লেনদেন যোগ হবে; সদস্য, ধরন ও সেটিংস হালনাগাদ হবে।' : `এই ব্রাউজারের বর্তমান ডেটা ফাইলের ডেটা দিয়ে প্রতিস্থাপিত হবে (${bn(s.payments.length)}টি জমা, ${bn(s.expenses.length)}টি খরচ)। আগে ব্যাকআপ নিন।`, async () => {
      if (cloud) await A.store.importMerge(s); else await A.store.replaceAll(s);
      await audit('রিস্টোর', file.name);
    });
  } catch (e) { A.toast(e.message); }
}
function confirmBox(title, text, run) { form(title, `<p class="wide">${esc(text)}</p>`, async () => { await run(); return 'সম্পন্ন'; }); }

A.adminView = ['অ্যাডমিন', () => {
  const s = st(), local = A.store.mode === 'local';
  return `<h2>অ্যাডমিন কনসোল</h2><div class="bar-actions">
  ${[['principal', '＋ চাঁদা জমা'], ['penalty', '＋ জরিমানা আদায়'], ['expense', '＋ খরচ'], ['decision', '＋ চাঁদা নির্ধারণ'], ['waiver', '＋ মওকুফ']].map(([k, t]) => `<button class="primary" data-act="new:${k}">${t}</button>`).join('')}</div>
  <p class="muted">ভুল সংশোধন: সংশ্লিষ্ট তালিকায় "সংশোধন" বা "বাতিল" চাপুন। <button class="small" data-go="ledger:incoming">আদায় তালিকা</button> <button class="small" data-go="ledger:expense">খরচ তালিকা</button> <button class="small" data-go="view:decisions">নির্ধারণ</button></p>
  <h3>ব্যাকআপ ও রিস্টোর</h3><div class="bar-actions"><button data-act="exp:json">JSON ব্যাকআপ</button><button data-act="exp:xlsx">XLSX</button><button data-act="exp:csv">CSV (লেনদেন)</button>
  <label>রিস্টোর (JSON/XLSX)<input type="file" id="imp" accept=".json,.xlsx"></label></div>
  <h3>সেটিংস</h3><div class="bar-actions"><button data-act="settings">প্রকল্প সেটিংস</button>${local ? '<button class="danger" data-act="demo">ডেমো ডেটা রিসেট</button><button class="danger" data-act="clear">ডেমো মুছে খালি হিসাব</button>' : ''}</div>
  <h3>খরচের ধরন</h3><div class="bar-actions">${s.categories.map(c => `<button data-act="cat:${esc(c.id)}">${esc(c.name)}${c.active === false ? ' (নিষ্ক্রিয়)' : ''} ✎</button>`).join('')}<button class="primary" data-act="cat:">＋ নতুন ধরন</button></div>
  <h3>সদস্য</h3>${table(['সদস্য', 'ফোন', 'অবস্থা', ''], s.members.map(m => ({ cells: [esc(A.mlabel(m.id)), esc((s.private.find(p => p.id === m.id) || {}).phone || '—'), m.active === false ? badge('warn', 'নিষ্ক্রিয়') : badge('good', 'সক্রিয়'), `<button class="small" data-act="member:${esc(m.id)}">সম্পাদনা</button>`] })))}
  <h3>অডিট লগ</h3>${table(['সময়', 'কাজ', 'বিবরণ'], [...s.audit].sort((a, b) => String(b.at).localeCompare(a.at)).slice(0, 100).map(a => ({ cells: [esc(new Date(a.at).toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka' })), esc(a.action), esc(a.detail)] })))}`;
}];

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act],[data-edit],[data-void],#login,#logout');
  if (!t) return;
  if (t.id === 'login') return loginForm();
  if (t.id === 'logout') { await A.store.signOut(); location.hash = 'dashboard'; A.render(); return; }
  if (!A.store.isAdmin()) return;
  if (t.dataset.edit || t.dataset.void) {
    const [type, id] = (t.dataset.edit || t.dataset.void).split(':');
    return t.dataset.void ? voidDialog(type, id) : entry(type, st()[COL[type]].find(x => x.id === id));
  }
  const [k, v] = t.dataset.act.split(':');
  if (k === 'new') entry(v);
  else if (k === 'member') memberForm(v);
  else if (k === 'cat') categoryForm(v);
  else if (k === 'settings') settingsForm();
  else if (k === 'exp') exportData(v);
  else if (k === 'demo') confirmBox('ডেমো ডেটা রিসেট', 'এই ব্রাউজারের সব ডেটা মুছে কাল্পনিক ডেমো ডেটা বসবে।', () => A.store.replaceAll(Seed.demo()));
  else if (k === 'clear') confirmBox('সব ডেটা মুছে খালি হিসাব', 'সব লেনদেন মুছে ২৭ সদস্যের খালি হিসাব তৈরি হবে। আগে ব্যাকআপ নিন।', () => A.store.replaceAll(Seed.blank()));
});
A.afterRender = (cur, el) => { const i = $('#imp', el); if (i) i.onchange = () => i.files[0] && importFile(i.files[0]); };

(async () => {
  try {
    A.store = Data.create();
    await A.store.init();
    A.render();
    A.store.onChange(A.render);
  } catch (e) { $('#view').textContent = 'চালু করা যায়নি: ' + e.message; }
})();
})();
