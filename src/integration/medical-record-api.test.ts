import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { after, before, test } from 'node:test';

let server: ChildProcess | undefined;
let baseUrl = '';
let tempDir = '';
let startupOutput = '';

async function unusedPort(): Promise<number> {
  const listener = createServer();
  await new Promise<void>((resolve, reject) => {
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', () => resolve());
  });
  const address = listener.address();
  assert.ok(address && typeof address !== 'string');
  const port = address.port;
  await new Promise<void>((resolve, reject) =>
    listener.close((error) => (error ? reject(error) : resolve())),
  );
  return port;
}

async function waitForApi(url: string): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server?.exitCode !== null && server?.exitCode !== undefined) {
      throw new Error(`API server exited during startup.\n${startupOutput}`);
    }
    try {
      const response = await fetch(`${url}/api/meta`);
      if (response.ok) return;
    } catch {
      // The child is still starting; retry briefly.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`API server did not become ready.\n${startupOutput}`);
}

async function restartApiServer(): Promise<void> {
  const previous = server;
  if (previous && previous.exitCode === null) {
    await new Promise<void>((resolve) => {
      previous.once('exit', () => resolve());
      previous.kill();
      setTimeout(resolve, 5_000).unref();
    });
  }

  const port = Number(new URL(baseUrl).port);
  server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      SALINA_DB_FILE: path.join(tempDir, 'clinic-db.json'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout?.on('data', (chunk: Buffer) => (startupOutput += chunk.toString()));
  server.stderr?.on('data', (chunk: Buffer) => (startupOutput += chunk.toString()));
  await waitForApi(baseUrl);
}

async function jsonRequest<T>(route: string, method = 'GET', body?: unknown) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = (await response.json()) as T;
  return { response, payload };
}

before(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'salina-medical-record-test-'));
  const port = await unusedPort();
  baseUrl = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      SALINA_DB_FILE: path.join(tempDir, 'clinic-db.json'),
      DISABLE_HMR: 'true',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout?.on('data', (chunk: Buffer) => (startupOutput += chunk.toString()));
  server.stderr?.on('data', (chunk: Buffer) => (startupOutput += chunk.toString()));
  await waitForApi(baseUrl);
});

after(async () => {
  if (server && server.exitCode === null) {
    server.kill();
    await new Promise<void>((resolve) => {
      server?.once('exit', () => resolve());
      setTimeout(resolve, 5_000).unref();
    });
  }
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
});

test('Rekam Medis API menyimpan catatan encounter dan menutup kunjungan', async () => {
  const chart = await jsonRequest<{ data: { id: number; encounters: unknown[] } }>(
    '/api/patients/1/chart',
  );
  assert.equal(chart.response.status, 200);
  assert.equal(chart.payload.data.id, 1);

  const created = await jsonRequest<{
    data: { id: number; patient_id: number; status: string };
  }>('/api/encounters', 'POST', {
    patient_id: 1,
    department_id: 1,
    provider_id: 1,
    reason: 'Tes integration Rekam Medis',
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.payload.data.patient_id, 1);
  assert.equal(created.payload.data.status, 'open');
  const encounterId = created.payload.data.id;

  const vital = await jsonRequest<{ data: { encounter_id: number; bmi: number } }>(
    `/api/encounters/${encounterId}/vitals`,
    'POST',
    {
      recorded_by: 1,
      bps: 120,
      bpd: 80,
      pulse: 72,
      respiration: 16,
      temperature: 36.8,
      oxygen_saturation: 98,
      weight_kg: 70,
      height_cm: 175,
    },
  );
  assert.equal(vital.response.status, 201);
  assert.equal(vital.payload.data.encounter_id, encounterId);
  assert.equal(vital.payload.data.bmi, 22.86);

  const emptySoap = await jsonRequest<{ message: string }>(
    `/api/encounters/${encounterId}/soap`,
    'POST',
    { provider_id: 1 },
  );
  assert.equal(emptySoap.response.status, 422);
  assert.match(emptySoap.payload.message, /minimal satu bagian SOAP/);

  const soap = await jsonRequest<{ data: { assessment: string; icd10_code: string } }>(
    `/api/encounters/${encounterId}/soap`,
    'POST',
    {
      provider_id: 1,
      subjective: 'Batuk sejak tiga hari lalu',
      objective: 'Suhu 36.8 C',
      assessment: 'Infeksi saluran napas atas',
      plan: 'Istirahat dan kontrol bila memburuk',
      icd10_code: 'j06.9',
    },
  );
  assert.equal(soap.response.status, 201);
  assert.equal(soap.payload.data.assessment, 'Infeksi saluran napas atas');
  assert.equal(soap.payload.data.icd10_code, 'J06.9');

  const invalidPrescription = await jsonRequest<{ message: string }>(
    `/api/encounters/${encounterId}/prescriptions`,
    'POST',
    { provider_id: 1, drug_name: 'Parasetamol', dosage: '500 mg', frequency: '3x sehari', quantity: 0 },
  );
  assert.equal(invalidPrescription.response.status, 422);

  const prescription = await jsonRequest<{
    data: { encounter_id: number; patient_id: number; quantity: number };
  }>(`/api/encounters/${encounterId}/prescriptions`, 'POST', {
    provider_id: 1,
    drug_name: 'Parasetamol',
    dosage: '500 mg',
    form: 'Tablet',
    route: 'Oral',
    frequency: '3x sehari',
    quantity: 10,
  });
  assert.equal(prescription.response.status, 201);
  assert.equal(prescription.payload.data.encounter_id, encounterId);
  assert.equal(prescription.payload.data.patient_id, 1);
  assert.equal(prescription.payload.data.quantity, 10);

  const reloaded = await jsonRequest<{
    data: {
      status: string;
      vital_signs: unknown[];
      soap_notes: unknown[];
      prescriptions: unknown[];
    };
  }>(`/api/encounters/${encounterId}`);
  assert.equal(reloaded.response.status, 200);
  assert.equal(reloaded.payload.data.status, 'open');
  assert.equal(reloaded.payload.data.vital_signs.length, 1);
  assert.equal(reloaded.payload.data.soap_notes.length, 1);
  assert.equal(reloaded.payload.data.prescriptions.length, 1);

  const closed = await jsonRequest<{ data: { status: string } }>(
    `/api/encounters/${encounterId}/close`,
    'POST',
  );
  assert.equal(closed.response.status, 200);
  assert.equal(closed.payload.data.status, 'closed');

  // A fresh process proves writes survived beyond the original in-memory cache.
  await restartApiServer();
  const finalReload = await jsonRequest<{ data: { status: string } }>(
    `/api/encounters/${encounterId}`,
  );
  assert.equal(finalReload.payload.data.status, 'closed');
});
