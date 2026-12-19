const base = document.body.dataset.base;
let dataPromise;
export const clinicService = {
  async data() { dataPromise ||= fetch(`${base}data/clinic.json`).then(r => { if (!r.ok) throw Error('Data tidak tersedia'); return r.json(); }); return dataPromise; },
  async save(type, payload) { sessionStorage.setItem(`salina:${type}`, JSON.stringify(payload)); return payload; },
  result(type) { try { return JSON.parse(sessionStorage.getItem(`salina:${type}`)); } catch { return null; } }
};
