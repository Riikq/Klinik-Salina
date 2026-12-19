import { useState } from 'react';
import { Brain, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import type { ClinicAiReviewResult } from '../types/clinic';

interface GeminiPanelProps {
  title: string;
  description: string;
  actionLabel: string;
  loading: boolean;
  error: string | null;
  result: ClinicAiReviewResult | null;
  onRun: (customQuestion?: string) => void;
  allowQuestion?: boolean;
  questionPlaceholder?: string;
}

export function GeminiPanel({
  title,
  description,
  actionLabel,
  loading,
  error,
  result,
  onRun,
  allowQuestion = false,
  questionPlaceholder = 'Pertanyaan opsional (mis. pilihan antibiotik dengan alergi penisilin)',
}: GeminiPanelProps) {
  const [question, setQuestion] = useState('');
  const [showThoughts, setShowThoughts] = useState(false);

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        <button
          type="button"
          onClick={() => onRun(question.trim() || undefined)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          <span>{loading ? 'Menganalisis...' : actionLabel}</span>
        </button>
      </div>

      {allowQuestion && (
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <label htmlFor="ai-question-input" className="sr-only">
            Pertanyaan klinis
          </label>
          <input
            id="ai-question-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={questionPlaceholder}
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
          />
        </div>
      )}

      <div className="px-5 py-4">
        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {error}
          </div>
        )}

        {!error && !result && !loading && (
          <p className="text-xs text-slate-500">
            Menggunakan penalaran mendalam atas riwayat masalah aktif, tanda vital, catatan SOAP, dan resep pasien. Hasil merupakan dukungan keputusan bagi klinisi.
          </p>
        )}

        {loading && (
          <div className="space-y-2" aria-live="polite">
            <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-slate-100" />
          </div>
        )}

        {result && !loading && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
              <span>{result.model}</span>
              <span aria-hidden="true">·</span>
              <span>penalaran: {result.thinking_level}</span>
            </div>

            {result.thought_summary && (
              <div className="border-b border-slate-100 pb-3">
                <button
                  type="button"
                  onClick={() => setShowThoughts((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  {showThoughts ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{showThoughts ? 'Sembunyikan alur penalaran' : 'Tampilkan alur penalaran'}</span>
                </button>
                {showThoughts && (
                  <pre className="mt-2 whitespace-pre-wrap rounded-md bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-600">
                    {result.thought_summary}
                  </pre>
                )}
              </div>
            )}

            <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {result.output_text}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
