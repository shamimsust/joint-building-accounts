const test = require('node:test'), assert = require('node:assert');
const E = require('../engine.js'), S = require('../demo.js');
const AS = '2026-12-26';
const one = (pays, extra = {}, asOf = AS, deadline = '2026-01-10') => {
  const s = S.blank();
  s.decisions = [{ id: 'a', date: '2026-01-01', deadline, total: 2700000, penaltyRate: 10000 }];
  s.payments = pays.map((p, i) => ({ id: 'p' + i, memberId: 'M-01', date: p[0], amount: p[1] }));
  Object.assign(s, extra);
  return E.memberAccount(s, 'M-01', asOf);
};
test('on time = no penalty', () => assert.equal(one([['2026-01-10', 100000]]).accrued, 0));
test('1 day late = 10000, stops after full payment', () => assert.equal(one([['2026-01-11', 100000]]).accrued, 10000));
test('anniversary charges', () => {
  assert.equal(one([['2026-02-09', 100000]]).accrued, 10000);
  assert.equal(one([['2026-02-10', 100000]]).accrued, 20000);
  assert.equal(one([['2026-02-10', 100000]], { settings: { anniversaryMode: 'dayAfter' } }).accrued, 10000);
});
test('month end clamps', () => {
  assert.equal(E.addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(E.addMonths('2026-01-31', 2), '2026-03-31');
  assert.equal(E.addMonths('2028-01-31', 1), '2028-02-29');
});
test('partial payment keeps full monthly penalty', () => {
  const a = one([['2026-01-05', 99999]], {}, '2026-03-15');
  assert.equal(a.accrued, 30000); assert.equal(a.due, 1);
});
test('advance covers later decision, no double count', () => {
  const s = S.blank();
  s.decisions = [1, 2].map(n => ({ id: 'd' + n, date: `2026-0${n * 3}-01`, deadline: `2026-0${n * 3}-20`, total: 2700000 }));
  s.payments = [{ id: 'p', memberId: 'M-01', date: '2026-02-01', amount: 250000 }];
  const a = E.memberAccount(s, 'M-01', AS);
  assert.deepEqual([a.due, a.advance, a.accrued, a.deposited], [0, 50000, 0, 250000]);
});
test('penalty payment and waiver, void ignored', () => {
  const extra = {
    penaltyPayments: [{ id: 'x', memberId: 'M-01', date: '2026-04-01', amount: 10000, decisionId: '' }],
    waivers: [{ id: 'w', memberId: 'M-01', decisionId: 'a', date: '2026-04-01', amount: 5000 }]
  };
  const a = one([['2026-03-15', 100000]], extra);
  assert.deepEqual([a.accrued, a.penaltyPaid, a.waived, a.penaltyDue], [30000, 10000, 5000, 15000]);
  const s = one([['2026-01-05', 100000]], { payments: [{ id: 'z', memberId: 'M-01', date: '2026-01-05', amount: 100000, void: {} }] });
  assert.equal(s.due, 100000);
});
test('uneven share rounds equally', () => assert.equal(E.shareP(1000000), 3703704));
test('demo scenarios and reconciliation', () => {
  const d = S.demo(), s = E.summary(d, AS), a = i => s.accounts[i - 1];
  assert.equal(a(1).accrued, 0); assert.equal(a(2).accrued, 10000);
  assert.equal(a(4).accrued, 30000); assert.equal(a(4).due, 50000);
  assert.ok(a(5).advance === 50000 && a(5).due === 0);
  assert.ok(a(3).accrued === 100000);
  assert.equal(s.cash, s.opening + s.principal + s.penalty - s.expense);
  assert.ok(s.cash > 0, 'cash ' + s.cash);
  const m = E.monthly(d, AS); assert.equal(m[m.length - 1].closing, s.cash);
  // প্রতি সদস্যে: জমা = দায়ে সমন্বিত + অগ্রিম
  for (const x of s.accounts) assert.equal(x.deposited, x.obligation - x.due + x.advance, x.memberId);
  console.log({ cash: s.cash, principal: s.principal, expense: s.expense, due: s.due, pen: s.penaltyDue, adv: s.advance });
});
