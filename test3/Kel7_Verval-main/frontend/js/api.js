// Klien API untuk menyambungkan frontend ke backend Laravel (lihat docs/api-contract.md).
// Dipakai dari service.js saat mode "api" menggantikan data simulasi (data/clinic.json).
// Atur alamat backend lewat window.SALINA_API = 'http://127.0.0.1:8000/api' sebelum modul ini dimuat.
const BASE = window.SALINA_API || 'http://127.0.0.1:8000/api';
const KEY = 'salina:token';

export const token = () => sessionStorage.getItem(KEY);

export async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(token() ? { Authorization: `Bearer ${token()}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) sessionStorage.removeItem(KEY);
  if (!res.ok || json.status === 'error') {
    const detail = json.errors ? Object.values(json.errors).flat().join(' ') : '';
    throw Object.assign(new Error((json.message || `Gagal (${res.status})`) + (detail ? `: ${detail}` : '')), { status: res.status, errors: json.errors });
  }
  return json.data;
}

export async function login(email, password) {
  const data = await request('/auth/login', { method: 'POST', body: { email, password } });
  sessionStorage.setItem(KEY, data.token);
  return data.user;
}

export const api = {
  dashboard: () => request('/dashboard'),
  saranTriase: (vital) => request('/igd/saran-triase', { method: 'POST', body: vital }),
  igd: () => request('/igd'),
  simpanTriase: (payload) => request('/igd', { method: 'POST', body: payload }),
  antrian: (tanggal) => request(`/rawat-jalan${tanggal ? `?tanggal=${tanggal}` : ''}`),
  kamarBed: () => request('/kamar-bed'),
  admisi: (payload) => request('/rawat-inap/admisi', { method: 'POST', body: payload }),
  cppt: (idRanap, soap) => request(`/rawat-inap/${idRanap}/cppt`, { method: 'POST', body: soap }),
  operasi: () => request('/ruang-operasi'),
  cekBentrok: (q) => request(`/ruang-operasi/cek-bentrok?${new URLSearchParams(q)}`),
};
