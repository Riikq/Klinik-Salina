import { useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode2, Loader2, Play } from 'lucide-react';
import { clinicApi } from '../lib/api';
import {
  LARAVEL_API_ENDPOINTS,
  LARAVEL_ROUTES_SNIPPET,
  OPENEMR_SCHEMA_MAPPINGS,
  type ApiEndpointSpec,
} from '../lib/laravelBlueprint';

interface LaravelFileEntry {
  path: string;
  category: string;
  content: string;
}

interface ApiExplorerViewProps {
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export function ApiExplorerView({ onNotify }: ApiExplorerViewProps) {
  const [selected, setSelected] = useState<ApiEndpointSpec>(LARAVEL_API_ENDPOINTS[0]);
  const [requestPath, setRequestPath] = useState(LARAVEL_API_ENDPOINTS[0].path);
  const [requestBody, setRequestBody] = useState(
    LARAVEL_API_ENDPOINTS[0].sampleBody
      ? JSON.stringify(LARAVEL_API_ENDPOINTS[0].sampleBody, null, 2)
      : '',
  );
  const [running, setRunning] = useState(false);
  const [responseMeta, setResponseMeta] = useState<{
    status: number;
    ok: boolean;
    elapsedMs: number;
    body: string;
  } | null>(null);
  const [copiedRoutes, setCopiedRoutes] = useState(false);
  const [laravelFiles, setLaravelFiles] = useState<LaravelFileEntry[]>([]);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [copiedFile, setCopiedFile] = useState(false);

  useEffect(() => {
    let active = true;
    clinicApi
      .listLaravelFiles()
      .then((res) => {
        if (!active) return;
        setLaravelFiles(res.files);
        const preferred =
          res.files.find((f) => f.path === 'app/Http/Controllers/Api/QueueController.php') ??
          res.files[0];
        if (preferred) setSelectedFilePath(preferred.path);
      })
      .catch(() => {
        // Ignore if unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedFile = laravelFiles.find((f) => f.path === selectedFilePath) ?? laravelFiles[0];

  const handleSelectEndpoint = (ep: ApiEndpointSpec) => {
    setSelected(ep);
    setRequestPath(ep.path);
    setRequestBody(ep.sampleBody ? JSON.stringify(ep.sampleBody, null, 2) : '');
    setResponseMeta(null);
  };

  const handleRun = async () => {
    setRunning(true);
    try {
      const res = await clinicApi.rawApiRequest(
        selected.method,
        requestPath,
        requestBody || undefined,
      );
      setResponseMeta(res);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Permintaan gagal.', 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleCopyRoutes = async () => {
    try {
      await navigator.clipboard.writeText(LARAVEL_ROUTES_SNIPPET);
      setCopiedRoutes(true);
      onNotify('Potongan kode Laravel routes/api.php berhasil disalin.', 'success');
      window.setTimeout(() => setCopiedRoutes(false), 2000);
    } catch {
      onNotify('Akses clipboard tidak tersedia.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono text-slate-500">
          Laravel MVC · Skema MySQL · Pemetaan OpenEMR
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Cetak Biru API & Skema
        </h1>
      </div>

      {/* Live Endpoint Runner */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Uji Coba Endpoint REST Interaktif
          </h2>
          <p className="text-xs text-slate-500">
            Menjalankan permintaan langsung ke rute REST yang sama seperti pada file Laravel routes/api.php.
          </p>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          <div className="lg:col-span-5 divide-y divide-slate-100">
            {LARAVEL_API_ENDPOINTS.map((ep) => {
              const active = ep.id === selected.id;
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => handleSelectEndpoint(ep)}
                  className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors ${
                    active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <span
                        className={`font-semibold ${
                          ep.method === 'POST'
                            ? 'text-amber-700'
                            : ep.method === 'PATCH'
                              ? 'text-indigo-700'
                              : ep.method === 'DELETE'
                                ? 'text-red-700'
                                : 'text-teal-700'
                        }`}
                      >
                        {ep.method}
                      </span>
                      <span className="text-slate-900">{ep.path}</span>
                    </div>
                    <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap">{ep.group}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">{ep.controllerAction}</div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 p-5 space-y-4">
            <p className="text-xs text-slate-600">{selected.description}</p>

            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-100 px-2.5 py-2 font-mono text-xs font-semibold text-slate-800">
                {selected.method}
              </span>
              <input
                type="text"
                aria-label="Jalur permintaan"
                value={requestPath}
                onChange={(e) => setRequestPath(e.target.value)}
                className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleRun}
                disabled={running}
                className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
              >
                {running ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Kirim</span>
              </button>
            </div>

            {selected.method !== 'GET' && selected.method !== 'DELETE' && (
              <div>
                <label htmlFor="api-json-body" className="mb-1 block text-xs font-medium text-slate-600">
                  Isi Permintaan JSON
                </label>
                <textarea
                  id="api-json-body"
                  rows={6}
                  value={requestBody}
                  onChange={(e) => setRequestBody(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {responseMeta && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-3 font-mono text-xs">
                  <span className={responseMeta.ok ? 'font-semibold text-emerald-700' : 'font-semibold text-red-700'}>
                    HTTP {responseMeta.status}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="tabular-nums text-slate-500">{responseMeta.elapsedMs} ms</span>
                </div>
                <pre className="max-h-72 overflow-auto rounded-md border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
                  {responseMeta.body}
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* OpenEMR Mapping Table */}
      <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Pemetaan Tabel OpenEMR ke Laravel MySQL
          </h2>
        </div>
        <table className="w-full min-w-[780px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-500">
              <th className="px-4 py-3">Modul</th>
              <th className="px-4 py-3">Model / Tabel</th>
              <th className="px-4 py-3">Tabel OpenEMR</th>
              <th className="px-4 py-3">Kolom Utama</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {OPENEMR_SCHEMA_MAPPINGS.map((row) => (
              <tr key={row.mysqlTable}>
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{row.module}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="font-medium text-slate-900">{row.laravelModel}</span>
                  <span className="text-slate-400"> · </span>
                  <span className="font-mono text-slate-600">{row.mysqlTable}</span>
                </td>
                <td className="px-4 py-3 font-mono text-teal-800 whitespace-nowrap">
                  {row.openEmrEquivalent}
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                  {row.keyColumns}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Full PHP Laravel MVC Codebase Browser */}
      {laravelFiles.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Kode Proyek PHP Laravel MVC &amp; MySQL ({laravelFiles.length} file)
              </h2>
              <p className="text-xs text-slate-500">
                Implementasi penuh PHP 8.2+ / Laravel di folder <code className="font-mono">laravel/</code> siap dijalankan dengan Composer &amp; MySQL.
              </p>
            </div>
            {selectedFile && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(selectedFile.content);
                      setCopiedFile(true);
                      onNotify(`File ${selectedFile.path} disalin.`, 'success');
                      window.setTimeout(() => setCopiedFile(false), 2000);
                    } catch {
                      onNotify('Akses clipboard tidak tersedia.', 'error');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedFile ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedFile ? 'Tersalin' : 'Salin file'}</span>
                </button>
                <a
                  href={`data:text/plain;charset=utf-8,${encodeURIComponent(selectedFile.content)}`}
                  download={selectedFile.path.split('/').pop() || 'file.php'}
                  className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unduh</span>
                </a>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="max-h-[460px] overflow-y-auto lg:col-span-4 divide-y divide-slate-100">
              {laravelFiles.map((file) => {
                const active = file.path === selectedFile?.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => {
                      setSelectedFilePath(file.path);
                      setCopiedFile(false);
                    }}
                    className={`flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition-colors ${
                      active ? 'bg-teal-50 text-teal-900' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <FileCode2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-mono text-xs font-medium">{file.path}</div>
                      <div className="text-[11px] text-slate-500">{file.category}</div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="lg:col-span-8 bg-slate-950">
              {selectedFile && (
                <pre className="max-h-[460px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-100">
                  {selectedFile.content}
                </pre>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Laravel routes/api.php copy card */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">routes/api.php</h2>
            <p className="text-xs text-slate-500">Definisi rute REST Laravel 11/12/13</p>
          </div>
          <button
            type="button"
            onClick={handleCopyRoutes}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {copiedRoutes ? (
              <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copiedRoutes ? 'Tersalin' : 'Salin kode'}</span>
          </button>
        </div>
        <pre className="overflow-x-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
          {LARAVEL_ROUTES_SNIPPET}
        </pre>
      </section>
    </div>
  );
}
