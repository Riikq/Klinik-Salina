import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAge,
  calculateBmi,
  calculateFeeSheetSummary,
  calculateLineTotal,
  classifyBmi,
  formatCurrency,
  formatMrn,
  formatQueueCode,
  sortQueueEntries,
} from './clinicMath';

test('calculateBmi computes BMI rounded to 2 decimals and guards invalid inputs', () => {
  assert.equal(calculateBmi(70, 175), 22.86);
  assert.equal(calculateBmi(52, 165), 19.1);
  assert.equal(calculateBmi(0, 170), null);
  assert.equal(calculateBmi(70, null), null);
  assert.equal(calculateBmi(undefined, 170), null);
  assert.equal(classifyBmi(17.2), 'Berat Kurang');
  assert.equal(classifyBmi(22.86), 'Normal');
  assert.equal(classifyBmi(27.5), 'Berat Berlebih');
  assert.equal(classifyBmi(31.4), 'Obesitas');
});

test('calculateLineTotal clamps discounts so totals never drop below zero', () => {
  assert.equal(calculateLineTotal(150000, 1, 0), 150000);
  assert.equal(calculateLineTotal(120000, 2, 20000), 220000);
  assert.equal(calculateLineTotal(85000, 1, 100000), 0);
  assert.equal(calculateLineTotal(50000, 0, 0), 0);
});

test('calculateFeeSheetSummary aggregates subtotal, discounts, grand total, and payment counts', () => {
  const summary = calculateFeeSheetSummary([
    {
      unit_price: 150000,
      quantity: 1,
      discount: 15000,
      total_price: 135000,
      billing_status: 'unbilled',
    },
    {
      unit_price: 120000,
      quantity: 2,
      discount: 0,
      total_price: 240000,
      billing_status: 'paid',
    },
  ]);

  assert.equal(summary.subtotal, '390000.00');
  assert.equal(summary.total_discount, '15000.00');
  assert.equal(summary.grand_total, '375000.00');
  assert.equal(summary.unpaid_count, 1);
  assert.equal(summary.paid_count, 1);
});

test('formatQueueCode and sortQueueEntries preserve priority and sequence', () => {
  assert.equal(formatQueueCode('gen', 1), 'GEN-001');
  assert.equal(formatQueueCode('den', 42), 'DEN-042');
  assert.equal(formatQueueCode('ped', 108), 'PED-108');

  const sorted = sortQueueEntries([
    { priority: 'normal', queue_number: 1 },
    { priority: 'urgent', queue_number: 5 },
    { priority: 'normal', queue_number: 2 },
    { priority: 'urgent', queue_number: 3 },
  ]);

  assert.deepEqual(
    sorted.map((item) => `${item.priority}-${item.queue_number}`),
    ['urgent-3', 'urgent-5', 'normal-1', 'normal-2'],
  );
});

test('formatMrn, formatCurrency, and calculateAge behave deterministically', () => {
  assert.equal(formatMrn('2026-12-18', 'a7b2'), 'MRN-20261218-A7B2');
  assert.equal(formatCurrency(150000), 'Rp 150.000');
  assert.equal(calculateAge('1990-05-14', '2026-12-18'), 36);
  assert.equal(calculateAge('1990-12-25', '2026-12-18'), 35);
});
