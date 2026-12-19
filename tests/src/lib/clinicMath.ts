import type { EncounterService, QueueEntry } from '../types/clinic';

/**
 * Computes Body Mass Index rounded to 2 decimal places, mirroring VitalSign::booted().
 */
export function calculateBmi(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined,
): number | null {
  if (
    weightKg === null ||
    weightKg === undefined ||
    heightCm === null ||
    heightCm === undefined
  ) {
    return null;
  }
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm)) {
    return null;
  }
  if (weightKg <= 0 || heightCm <= 0) {
    return null;
  }
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 100) / 100;
}

export function classifyBmi(bmi: number | null | undefined): string {
  if (bmi === null || bmi === undefined || !Number.isFinite(bmi)) return '—';
  if (bmi < 18.5) return 'Berat Kurang';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Berat Berlebih';
  return 'Obesitas';
}

/**
 * Computes line total clamped at zero, mirroring EncounterService::booted().
 */
export function calculateLineTotal(
  unitPrice: number,
  quantity: number,
  discount: number = 0,
): number {
  const safePrice = Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : 0;
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 0;
  const safeDiscount = Number.isFinite(discount) && discount > 0 ? discount : 0;
  const gross = safePrice * safeQty;
  return Math.round(Math.max(0, gross - safeDiscount) * 100) / 100;
}

export function calculateFeeSheetSummary(
  items: Pick<EncounterService, 'unit_price' | 'quantity' | 'discount' | 'total_price' | 'billing_status'>[],
) {
  let subtotal = 0;
  let totalDiscount = 0;
  let grandTotal = 0;
  let unpaidCount = 0;
  let paidCount = 0;

  for (const item of items) {
    subtotal += item.unit_price * item.quantity;
    totalDiscount += item.discount;
    grandTotal += item.total_price;
    if (item.billing_status === 'paid') {
      paidCount += 1;
    } else {
      unpaidCount += 1;
    }
  }

  return {
    subtotal: subtotal.toFixed(2),
    total_discount: totalDiscount.toFixed(2),
    grand_total: grandTotal.toFixed(2),
    unpaid_count: unpaidCount,
    paid_count: paidCount,
  };
}

/**
 * Formats daily sequential queue ticket, e.g., GEN-001.
 */
export function formatQueueCode(deptCode: string, queueNumber: number): string {
  const cleanCode = deptCode.trim().toUpperCase();
  const padded = String(Math.max(1, Math.floor(queueNumber))).padStart(3, '0');
  return `${cleanCode}-${padded}`;
}

/**
 * Sorts queue entries with urgent cases ahead of normal, then ascending ticket number.
 */
export function sortQueueEntries<T extends Pick<QueueEntry, 'priority' | 'queue_number'>>(
  entries: T[],
): T[] {
  return [...entries].sort((a, b) => {
    const priorityRank = (p: string) => (p === 'urgent' ? 0 : 1);
    const diff = priorityRank(a.priority) - priorityRank(b.priority);
    if (diff !== 0) return diff;
    return a.queue_number - b.queue_number;
  });
}

/**
 * Generates an OpenEMR pubpid-style Medical Record Number: MRN-YYYYMMDD-XXXX.
 */
export function formatMrn(dateStr: string, suffix: string): string {
  const compactDate = dateStr.slice(0, 10).replaceAll('-', '');
  return `MRN-${compactDate}-${suffix.toUpperCase().slice(0, 4)}`;
}

/**
 * Formats Indonesian Rupiah tariff values matching the Laravel ClinicSeeder pricing.
 */
export function formatCurrency(amount: number | string): string {
  const numeric = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(numeric)) return 'Rp 0';
  return `Rp ${Math.round(numeric).toLocaleString('id-ID')}`;
}

export function calculateAge(dob: string, referenceDate: string = '2026-12-18'): number {
  const birth = new Date(`${dob.slice(0, 10)}T00:00:00Z`);
  const ref = new Date(`${referenceDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(ref.getTime())) return 0;
  let age = ref.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = ref.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && ref.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }
  return Math.max(0, age);
}

export function getPatientInitials(firstName: string, lastName: string): string {
  return `${(firstName[0] ?? '').toUpperCase()}${(lastName[0] ?? '').toUpperCase()}` || 'PS';
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
