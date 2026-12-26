/* হিসাব ও জরিমানা ইঞ্জিন — খাঁটি ফাংশন, কোনো DOM/স্টোরেজ নেই। সব টাকা ভেতরে পয়সায় (integer)। */
(function (root) {
'use strict';
const PARTNERS = 27;
const P = v => Math.round(Number(v || 0) * 100);          // টাকা -> পয়সা
const T = p => p / 100;                                    // পয়সা -> টাকা
const live = list => (list || []).filter(x => !x.void);
const shareP = total => Math.ceil(P(total) / PARTNERS);    // সমান ভাগ, পয়সায় উপরের দিকে

function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
// ক্যালেন্ডার মাস যোগ; ছোট মাসে শেষ দিনে আটকে যায় (৩১ জানু + ১ = ২৮/২৯ ফেব্রু)
function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
// জরিমানার তারিখ: ১ম = সময়সীমার পরদিন; পরেরগুলো মাসিক বার্ষিকীতে (অথবা সেটিং অনুযায়ী বার্ষিকীর পরদিন)
function chargeDate(deadline, k, mode) {
  if (k === 0) return addDays(deadline, 1);
  const a = addMonths(deadline, k);
  return mode === 'dayAfter' ? addDays(a, 1) : a;
}
const byDate = (a, b) => a.date.localeCompare(b.date) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.ref || '').localeCompare(String(b.ref || ''));

function memberAccount(state, memberId, asOf) {
  const mode = (state.settings || {}).anniversaryMode || 'on';
  const decisions = live(state.decisions).filter(d => d.date <= asOf);
  const obligations = decisions.map(d => ({ d, share: shareP(d.total), due: shareP(d.total), paidOn: null, allocations: [], charges: [], waived: 0, penaltyPaid: 0 }))
    .sort((a, b) => a.d.deadline.localeCompare(b.d.deadline) || byDate(a.d, b.d));
  const payments = live(state.payments).filter(p => p.memberId === memberId && p.date <= asOf).sort(byDate);
  const events = [
    ...obligations.map(o => ({ date: o.d.date, order: 0, o })),
    ...payments.map(p => ({ date: p.date, order: 1, p }))
  ].sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);

  const pool = [];          // অব্যবহৃত (অগ্রিম) জমা
  const active = [];        // এই তারিখ পর্যন্ত কার্যকর দায়
  const apply = (slot, o, date) => {
    const x = Math.min(slot.left, o.due);
    if (x <= 0) return;
    slot.left -= x; o.due -= x;
    o.allocations.push({ paymentId: slot.p.id, ref: slot.p.ref, payDate: slot.p.date, date, amount: x });
    if (o.due === 0) o.paidOn = date;
  };
  for (const e of events) {
    if (e.o) {
      active.push(e.o);
      active.sort((a, b) => obligations.indexOf(a) - obligations.indexOf(b));
      for (const s of pool) apply(s, e.o, e.date);
    } else {
      const slot = { p: e.p, left: P(e.p.amount) };
      const pref = active.find(o => o.d.id === e.p.decisionId);
      if (pref) apply(slot, pref, e.date);
      for (const o of active) apply(slot, o, e.date);
      pool.push(slot);
    }
  }

  // মাসিক জরিমানা: চার্জের তারিখের আগের দিন শেষে আসল বাকি থাকলে ধার্য
  for (const o of obligations) {
    const rate = P(o.d.penaltyRate == null ? 10000 : o.d.penaltyRate);
    if (rate <= 0) continue;
    for (let k = 0; k < 1200; k++) {
      const t = chargeDate(o.d.deadline, k, mode);
      if (t > asOf || (o.paidOn && o.paidOn < t)) break;
      o.charges.push({ date: t, amount: rate, n: k + 1 });
    }
  }

  for (const w of live(state.waivers).filter(w => w.memberId === memberId && w.date <= asOf)) {
    const o = obligations.find(o => o.d.id === w.decisionId);
    if (o) o.waived += P(w.amount);
  }
  const accruedOf = o => o.charges.reduce((s, c) => s + c.amount, 0);
  const openPen = o => Math.max(0, accruedOf(o) - o.waived - o.penaltyPaid);
  const penaltyPayments = live(state.penaltyPayments).filter(p => p.memberId === memberId && p.date <= asOf).sort(byDate);
  let penaltyCredit = 0;
  const penaltyAlloc = {};
  for (const p of penaltyPayments) {
    let left = P(p.amount);
    const pref = obligations.find(o => o.d.id === p.decisionId);
    for (const o of (pref ? [pref, ...obligations.filter(x => x !== pref)] : obligations)) {
      const x = Math.min(left, openPen(o));
      if (x > 0) { o.penaltyPaid += x; left -= x; (penaltyAlloc[p.id] = penaltyAlloc[p.id] || []).push({ decisionId: o.d.id, amount: T(x) }); }
    }
    penaltyCredit += left;
  }

  const sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
  const rows = obligations.map(o => ({
    decision: o.d, share: T(o.share), paid: T(o.share - o.due), due: T(o.due), paidOn: o.paidOn,
    overdue: o.due > 0 && o.d.deadline < asOf,
    allocations: o.allocations.map(a => ({ ...a, amount: T(a.amount) })),
    charges: o.charges.map(c => ({ ...c, amount: T(c.amount) })),
    accrued: T(accruedOf(o)), waived: T(o.waived), penaltyPaid: T(o.penaltyPaid), penaltyDue: T(openPen(o))
  }));
  const deposited = sum(payments, p => P(p.amount));
  const due = sum(obligations, o => o.due);
  const penDue = sum(obligations, openPen);
  return {
    memberId, rows, penaltyAlloc,
    obligation: T(sum(obligations, o => o.share)),
    deposited: T(deposited),
    due: T(due),
    overdueDue: T(sum(obligations.filter(o => o.d.deadline < asOf), o => o.due)),
    advance: T(sum(pool, s => s.left)),
    accrued: T(sum(obligations, accruedOf)),
    waived: T(sum(obligations, o => o.waived)),
    penaltyPaid: T(sum(penaltyPayments, p => P(p.amount))),
    penaltyCredit: T(penaltyCredit),
    penaltyDue: T(penDue),
    payable: T(due + penDue)
  };
}

function summary(state, asOf) {
  const accounts = state.members.map(m => memberAccount(state, m.id, asOf));
  const add = f => T(accounts.reduce((s, a) => s + P(f(a)), 0));
  const total = list => T(live(list).filter(x => x.date <= asOf).reduce((s, x) => s + P(x.amount), 0));
  const principal = total(state.payments), penalty = total(state.penaltyPayments), expense = total(state.expenses);
  const opening = Number((state.settings || {}).openingBalance || 0);
  const due = add(a => a.due), penDue = add(a => a.penaltyDue);
  return {
    accounts, opening, principal, penalty, expense,
    incoming: T(P(principal) + P(penalty)),
    cash: T(P(opening) + P(principal) + P(penalty) - P(expense)),
    obligation: add(a => a.obligation), due, overdueDue: add(a => a.overdueDue), advance: add(a => a.advance),
    accrued: add(a => a.accrued), waived: add(a => a.waived), penaltyDue: penDue,
    needed: T(P(due) + P(penDue))
  };
}

function monthly(state, asOf) {
  const all = [...live(state.payments), ...live(state.penaltyPayments), ...live(state.expenses)].filter(x => x.date <= asOf);
  const starts = all.map(x => x.date);
  const od = (state.settings || {}).openingDate; if (od && od <= asOf) starts.push(od);
  if (!starts.length) return [];
  let cur = starts.sort()[0].slice(0, 7) + '-01';
  let bal = P((state.settings || {}).openingBalance);
  const out = [];
  while (cur.slice(0, 7) <= asOf.slice(0, 7)) {
    const ym = cur.slice(0, 7);
    const s = list => live(list).filter(x => x.date <= asOf && x.date.startsWith(ym)).reduce((a, x) => a + P(x.amount), 0);
    const principal = s(state.payments), penalty = s(state.penaltyPayments), expense = s(state.expenses);
    const opening = bal; bal += principal + penalty - expense;
    out.push({ ym, opening: T(opening), principal: T(principal), penalty: T(penalty), expense: T(expense), closing: T(bal) });
    cur = addMonths(cur, 1);
  }
  return out;
}

const api = { PARTNERS, addDays, addMonths, chargeDate, shareP, live, memberAccount, summary, monthly };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(this);
