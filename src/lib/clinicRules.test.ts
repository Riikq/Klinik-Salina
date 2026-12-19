import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAlos,
  calculateBor,
  calculateTriageSuggestion,
  canTransitionBedStatus,
  canTransitionSurgeryStatus,
  formatRegistrationCode,
  intervalsOverlap,
  maskBpjs,
  maskNik,
  maskPhone,
  normalizeIndonesianPhone,
} from './clinicRules';

test('calculateTriageSuggestion mirrors BVA-1 thresholds and fail-safe manual check', () => {
  assert.deepEqual(calculateTriageSuggestion({ spo2: 0, gcs: 3, nadi: 0, sistolik: 0 }), {
    kategori: 'hitam',
    manual: false,
    warning: false,
  });

  assert.deepEqual(calculateTriageSuggestion({ spo2: 88, gcs: 15, nadi: 90, sistolik: 120 }), {
    kategori: 'merah',
    manual: false,
    warning: true,
  });

  assert.deepEqual(calculateTriageSuggestion({ spo2: 94, gcs: 14, nadi: 100, sistolik: 115 }), {
    kategori: 'kuning',
    manual: false,
    warning: false,
  });

  assert.deepEqual(calculateTriageSuggestion({ spo2: 98, gcs: 15, nadi: 80, sistolik: 120 }), {
    kategori: 'hijau',
    manual: false,
    warning: false,
  });

  // Fail-safe: missing SpO2 or GCS cannot auto-assign Hijau
  assert.deepEqual(calculateTriageSuggestion({ spo2: null, gcs: 15, nadi: 80, sistolik: 120 }), {
    kategori: null,
    manual: true,
    warning: false,
  });

  // Critical vitals still warn even when GCS missing
  assert.deepEqual(calculateTriageSuggestion({ spo2: 86, gcs: null, nadi: 145, sistolik: 85 }), {
    kategori: 'merah',
    manual: true,
    warning: true,
  });
});

test('bed state machine ST-1, BOR, and ALOS behave deterministically', () => {
  assert.equal(canTransitionBedStatus('Kosong', 'Pemeliharaan'), true);
  assert.equal(canTransitionBedStatus('Kosong', 'Dibersihkan'), false);
  assert.equal(canTransitionBedStatus('Terisi', 'Kosong'), false);
  assert.equal(canTransitionBedStatus('Terisi', 'Dibersihkan'), true);
  assert.equal(canTransitionBedStatus('Dibersihkan', 'Kosong'), true);
  assert.equal(canTransitionBedStatus('Pemeliharaan', 'Kosong'), true);

  assert.equal(calculateBor(['Terisi', 'Terisi', 'Kosong', 'Dibersihkan', 'Pemeliharaan', 'Kosong', 'Kosong', 'Kosong']), 25);
  assert.equal(calculateBor([]), 0);

  assert.equal(
    calculateAlos([
      { tanggal_masuk: '2026-12-10T08:00:00Z', tanggal_keluar: '2026-12-12T08:00:00Z' },
      { tanggal_masuk: '2026-12-14T08:00:00Z', tanggal_keluar: '2026-12-17T08:00:00Z' },
      { tanggal_masuk: '2026-12-18T08:00:00Z', tanggal_keluar: null },
    ]),
    2.5,
  );
});

test('surgery overlap detection and linear status flow prevent invalid jumps', () => {
  const t10 = Date.parse('2026-12-19T10:00:00Z');
  const t12 = Date.parse('2026-12-19T12:00:00Z');
  const t11 = Date.parse('2026-12-19T11:00:00Z');
  const t14 = Date.parse('2026-12-19T14:00:00Z');

  // Exact touch at 12:00 is allowed
  assert.equal(intervalsOverlap(t10, t12, t12, t14), false);
  // Overlapping 10-12 and 11-14 is rejected
  assert.equal(intervalsOverlap(t10, t12, t11, t14), true);

  assert.equal(canTransitionSurgeryStatus('Terjadwal', 'Berlangsung'), true);
  assert.equal(canTransitionSurgeryStatus('Terjadwal', 'Selesai'), false);
  assert.equal(canTransitionSurgeryStatus('Berlangsung', 'Pasca Operasi - RR'), true);
  assert.equal(canTransitionSurgeryStatus('Berlangsung', 'Dibatalkan'), false);
  assert.equal(canTransitionSurgeryStatus('Pasca Operasi - RR', 'Selesai'), true);
});

test('registration code formatting, phone normalization, and sensitive ID masking', () => {
  assert.equal(formatRegistrationCode('2026-12-19', 7), 'SLN-191226-007');
  assert.equal(normalizeIndonesianPhone('+62 812-3456-7890'), '081234567890');
  assert.equal(maskNik('3174011405900003'), '3174 •••• •••• 0003');
  assert.equal(maskBpjs('0002148893102'), '0002 •••• ••102');
  assert.equal(maskPhone('081288412201'), '0812 •••• 2201');
});
