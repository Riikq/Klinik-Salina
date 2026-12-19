import type {
  BedStatus,
  QueueStatus,
  SurgeryStatus,
  TriageCategory,
} from '../types/clinic';

export interface TriageCalculationResult {
  kategori: TriageCategory | null;
  manual: boolean;
  warning: boolean;
}

export const TRIAGE_LABELS: Record<TriageCategory, string> = {
  merah: 'Merah – Resusitasi (P1)',
  kuning: 'Kuning – Urgen (P2)',
  hijau: 'Hijau – Non Urgen (P3)',
  hitam: 'Hitam – Meninggal (P0)',
};

export const TRIAGE_PRIORITY_CODE: Record<TriageCategory, 'P0' | 'P1' | 'P2' | 'P3'> = {
  merah: 'P1',
  kuning: 'P2',
  hijau: 'P3',
  hitam: 'P0',
};

/**
 * Menghitung saran kategori triase IGD sesuai ambang BVA-1 (Tree 3: App\Support\Triase::hitung).
 * Keputusan akhir tetap ditetapkan tenaga kesehatan; jika SpO2/GCS kosong maka manual=true dan tidak boleh Hijau otomatis.
 */
export function calculateTriageSuggestion(params: {
  spo2: number | null | undefined;
  gcs: number | null | undefined;
  nadi: number;
  sistolik?: number | null | undefined;
}): TriageCalculationResult {
  const spo2 = params.spo2 ?? null;
  const gcs = params.gcs ?? null;
  const nadi = params.nadi;
  const sistolik = params.sistolik ?? null;

  if (nadi === 0 && spo2 === 0) {
    return { kategori: 'hitam', manual: false, warning: false };
  }

  const levels: number[] = [1];
  if (spo2 !== null) {
    levels.push(spo2 < 90 ? 3 : spo2 < 95 ? 2 : 1);
  }
  if (gcs !== null) {
    levels.push(gcs <= 8 ? 3 : gcs <= 12 ? 2 : 1);
  }
  levels.push(nadi < 50 || nadi > 140 ? 3 : nadi >= 110 ? 2 : 1);
  if (sistolik !== null) {
    levels.push(sistolik < 90 ? 3 : 1);
  }

  const maxLevel = Math.max(...levels);
  const nameMap: Record<number, TriageCategory> = {
    1: 'hijau',
    2: 'kuning',
    3: 'merah',
  };
  const kategori = nameMap[maxLevel];

  if (spo2 === null || gcs === null) {
    return {
      kategori: maxLevel >= 2 ? kategori : null,
      manual: true,
      warning: maxLevel === 3,
    };
  }

  return {
    kategori,
    manual: false,
    warning: maxLevel === 3,
  };
}

/**
 * State machine 4-state kamar/bed ST-1 (Tree 3: App\Support\Bed).
 * Status Terisi hanya via admisi, Dibersihkan hanya via pulang/mutasi.
 */
const BED_TRANSITIONS: Record<BedStatus, BedStatus[]> = {
  Kosong: ['Terisi', 'Pemeliharaan'],
  Terisi: ['Dibersihkan'],
  Dibersihkan: ['Kosong'],
  Pemeliharaan: ['Kosong'],
};

export function canTransitionBedStatus(from: BedStatus, to: BedStatus): boolean {
  return (BED_TRANSITIONS[from] ?? []).includes(to);
}

export function calculateBor(statuses: BedStatus[]): number {
  if (statuses.length === 0) return 0;
  const occupied = statuses.filter((s) => s === 'Terisi').length;
  return Math.round((occupied / statuses.length) * 1000) / 10;
}

export function calculateAlos(
  stays: Array<{ tanggal_masuk: string; tanggal_keluar: string | null }>,
): number {
  const closed = stays.filter((s) => s.tanggal_keluar);
  if (closed.length === 0) return 0;
  const totalDays = closed.reduce((acc, s) => {
    const start = new Date(s.tanggal_masuk).getTime();
    const end = new Date(s.tanggal_keluar as string).getTime();
    const days = Math.max(1, (end - start) / 86_400_000);
    return acc + days;
  }, 0);
  return Math.round((totalDays / closed.length) * 10) / 10;
}

/**
 * Cek irisan dua interval jadwal operasi (Tree 3: App\Support\Jadwal::beririsan).
 * Mulai tepat saat jadwal lain selesai tidak dianggap bentrok.
 */
export function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && endA > startB;
}

const SURGERY_TRANSITIONS: Record<SurgeryStatus, SurgeryStatus[]> = {
  Terjadwal: ['Berlangsung', 'Dibatalkan'],
  Berlangsung: ['Pasca Operasi - RR'],
  'Pasca Operasi - RR': ['Selesai'],
  Selesai: [],
  Dibatalkan: [],
};

export function canTransitionSurgeryStatus(
  from: SurgeryStatus,
  to: SurgeryStatus,
): boolean {
  return (SURGERY_TRANSITIONS[from] ?? []).includes(to);
}

/**
 * Transisi status antrean sesuai Tree 2 (App\Support\StatusAntrian).
 */
const QUEUE_TRANSITIONS: Record<QueueStatus, QueueStatus[]> = {
  waiting: ['called', 'in_consultation', 'cancelled', 'no_show'],
  called: ['waiting', 'in_consultation', 'cancelled', 'no_show'],
  in_consultation: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
  no_show: ['waiting', 'called'],
};

export function canTransitionQueueStatus(from: QueueStatus, to: QueueStatus): boolean {
  return (QUEUE_TRANSITIONS[from] ?? []).includes(to);
}

/**
 * Format kode pendaftaran Salina: SLN-DDMMYY-NNN (Tree 2: NomorService).
 */
export function formatRegistrationCode(dateIso: string, sequence: number): string {
  const [y, m, d] = dateIso.slice(0, 10).split('-');
  const yy = (y ?? '2026').slice(-2);
  const seq = String(Math.max(1, Math.floor(sequence))).padStart(3, '0');
  return `SLN-${d ?? '01'}${m ?? '01'}${yy}-${seq}`;
}

export function maskNik(nik: string | null | undefined): string | null {
  if (!nik || nik.length < 8) return null;
  return `${nik.slice(0, 4)} •••• •••• ${nik.slice(-4)}`;
}

export function maskBpjs(bpjs: string | null | undefined): string | null {
  if (!bpjs || bpjs.length < 7) return null;
  return `${bpjs.slice(0, 4)} •••• ••${bpjs.slice(-3)}`;
}

export function maskPhone(phone: string | null | undefined): string | null {
  if (!phone || phone.length < 8) return null;
  return `${phone.slice(0, 4)} •••• ${phone.slice(-4)}`;
}

export function normalizeIndonesianPhone(raw: string): string {
  const stripped = raw.replace(/[\s\-().]/g, '');
  return stripped.replace(/^(\+62|62)/, '0');
}
