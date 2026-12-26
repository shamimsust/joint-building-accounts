/* কাল্পনিক ডেমো ডেটা — দৃশ্যপট A–H (M-01 থেকে M-08) */
(function (root) {
'use strict';
const bn = s => String(s).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const pad = n => String(n).padStart(2, '0');
const CATS = ['রড', 'সিমেন্ট', 'ইট', 'বালু ও পাথর', 'শ্রমিক মজুরি', 'নকশা ও অনুমোদন', 'বিদ্যুৎ ও পানি', 'অন্যান্য'];
function blank() {
  return {
    settings: { id: 'settings', projectName: 'যৌথ ভবন নির্মাণ প্রকল্প', openingBalance: 0, openingDate: '', anniversaryMode: 'on', demo: false },
    members: Array.from({ length: 27 }, (_, i) => ({ id: 'M-' + pad(i + 1), name: 'সদস্য ' + bn(pad(i + 1)), active: true })),
    private: [], categories: CATS.map((name, i) => ({ id: 'C-' + pad(i + 1), name, active: true })),
    decisions: [], payments: [], penaltyPayments: [], expenses: [], waivers: [], audit: []
  };
}
const SCEN = {
  1: 'A: সময়মতো পরিশোধ', 2: 'B: ১ দিন দেরি', 3: 'C: দীর্ঘদিন বকেয়া', 4: 'D: দেরিতে আসল পরিশোধ',
  5: 'E: অগ্রিম জমা', 6: 'F: আংশিক পরিশোধ', 7: 'G: একাধিক নির্ধারণ ও কিস্তি', 8: 'H: আংশিক জরিমানা আদায়'
};
function demo() {
  const s = blank(); s.settings.demo = true;
  s.members.forEach((m, i) => { m.name += SCEN[i + 1] ? ' (ডেমো ' + SCEN[i + 1] + ')' : ' (ডেমো)'; });
  const dec = (n, date, purpose, total, deadline) => s.decisions.push({ id: 'd' + n, ref: 'FD-2026-000' + n, no: 'সিদ্ধান্ত-' + bn(n), date, purpose, total, deadline, penaltyRate: 10000, remarks: 'ডেমো', createdAt: date });
  dec(1, '2026-03-01', 'পাইলিং ও ভিত্তি নির্মাণ', 2700000, '2026-03-15');
  dec(2, '2026-07-01', 'একতলা ছাদ ঢালাই', 5400000, '2026-07-31');
  dec(3, '2026-11-15', 'দোতলার কলাম ও ইটের কাজ', 1350000, '2027-01-15');
  let rc = 0, pn = 0, vc = 0;
  const M = ['নগদ', 'ব্যাংক', 'বিকাশ', 'নগদ (মোবাইল ব্যাংকিং)'];
  const pay = (m, date, amount) => { rc++; s.payments.push({ id: 'p' + rc, ref: 'RC-2026-' + String(rc).padStart(4, '0'), receiptNo: 'MR-' + (100 + rc), memberId: 'M-' + pad(m), date, amount, method: M[rc % 4], decisionId: '', remarks: 'ডেমো', createdAt: date }); };
  const pen = (m, date, amount) => { pn++; s.penaltyPayments.push({ id: 'q' + pn, ref: 'PN-2026-' + String(pn).padStart(4, '0'), receiptNo: 'PR-' + (100 + pn), memberId: 'M-' + pad(m), date, amount, method: M[pn % 4], decisionId: '', remarks: 'ডেমো', createdAt: date }); };
  pay(1, '2026-03-10', 100000); pay(1, '2026-07-20', 200000); pay(1, '2026-12-01', 50000);
  pay(2, '2026-03-16', 100000); pay(2, '2026-07-31', 200000);
  pay(3, '2026-07-28', 100000);                      // পুরোনো দায়ে আগে সমন্বয় হয়
  pay(4, '2026-05-20', 100000); pay(4, '2026-07-25', 200000);
  pay(5, '2026-02-25', 400000);
  pay(6, '2026-03-14', 60000); pay(6, '2026-04-10', 40000); pay(6, '2026-07-30', 120000);
  pay(7, '2026-03-05', 50000); pay(7, '2026-03-05', 50000); pay(7, '2026-07-10', 100000); pay(7, '2026-07-29', 100000); pay(7, '2026-11-20', 50000);
  pay(8, '2026-04-20', 100000); pay(8, '2026-07-30', 200000); pen(8, '2026-05-05', 10000);
  for (let m = 9; m <= 27; m++) {
    pay(m, '2026-03-' + pad(3 + (m % 12)), 100000);
    if (m !== 19 && m !== 24) pay(m, '2026-07-' + pad(5 + (m % 24)), m === 22 ? 150000 : 200000);
    if (m % 4 === 0) pay(m, '2026-12-' + pad(2 + (m % 20)), 50000);
  }
  pen(19, '2026-09-10', 20000);
  s.waivers.push({ id: 'w1', ref: 'WV-2026-0001', memberId: 'M-24', decisionId: 'd2', date: '2026-10-05', amount: 10000, reason: 'চিকিৎসাজনিত কারণে সভার সিদ্ধান্তে মওকুফ (ডেমো)', authorizedBy: 'ব্যবস্থাপনা কমিটি (ডেমো)', createdAt: '2026-10-05' });
  const exp = (date, c, desc, qty, unit, rate, amount) => { vc++; s.expenses.push({ id: 'e' + vc, ref: 'VC-2026-' + String(vc).padStart(4, '0'), date, categoryId: 'C-' + pad(c), desc, qty, unit, rate, amount: amount || qty * rate, supplier: 'ডেমো সরবরাহকারী ' + bn(c), method: M[vc % 2], remarks: 'ডেমো', createdAt: date }); };
  exp('2026-03-08', 6, 'স্থাপত্য নকশা ও অনুমোদন ফি', 0, '', 0, 180000);
  exp('2026-03-22', 1, '৬০ গ্রেড রড', 9, 'টন', 92000);
  exp('2026-03-25', 2, 'সিমেন্ট', 800, 'ব্যাগ', 520);
  exp('2026-04-12', 4, 'সিলেট বালু ও পাথর', 3200, 'ঘনফুট', 130);
  exp('2026-05-30', 5, 'পাইলিং কাজের মজুরি', 0, '', 0, 640000);
  exp('2026-07-15', 3, 'প্রথম শ্রেণির ইট', 40000, 'টি', 12);
  exp('2026-08-06', 1, 'ছাদের রড', 18, 'টন', 93500);
  exp('2026-08-14', 2, 'ছাদ ঢালাইয়ের সিমেন্ট', 1500, 'ব্যাগ', 530);
  exp('2026-09-09', 5, 'ঢালাই মজুরি', 0, '', 0, 720000);
  exp('2026-10-18', 7, 'বিদ্যুৎ ও পানি বিল', 0, '', 0, 46500);
  exp('2026-12-07', 8, 'নিরাপত্তা প্রহরীর বেতন', 3, 'মাস', 14000);
  return s;
}
const api = { blank, demo };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Seed = api;
})(this);
