import { GoogleGenAI } from '@google/genai';

let client: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY belum dikonfigurasi. Tambahkan kunci API Gemini di panel Settings > Secrets untuk mengaktifkan asisten klinis.',
    );
  }
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return client;
}

function extractThoughtSummary(steps: unknown): string {
  if (!Array.isArray(steps)) return '';
  const chunks: string[] = [];
  for (const step of steps) {
    if (
      step &&
      typeof step === 'object' &&
      'type' in step &&
      (step as { type?: string }).type === 'thought' &&
      'summary' in step &&
      Array.isArray((step as { summary?: unknown[] }).summary)
    ) {
      const text = ((step as { summary: Array<{ type?: string; text?: string }> }).summary)
        .filter((part) => part && part.type === 'text' && typeof part.text === 'string')
        .map((part) => part.text as string)
        .join('');
      if (text.trim()) chunks.push(text.trim());
    }
  }
  return chunks.join('\n\n');
}

export async function runClinicalReasoning(params: {
  systemInstruction: string;
  prompt: string;
}): Promise<{
  model: string;
  thinking_level: string;
  output_text: string;
  thought_summary: string;
}> {
  const ai = getAiClient();
  const model = 'gemini-helium';
  const interaction = await ai.interactions.create({
    model,
    input: params.prompt,
    system_instruction: params.systemInstruction,
    generation_config: {
      thinking_level: 'high',
    },
    store: false,
  });

  return {
    model,
    thinking_level: 'high',
    output_text: (interaction.output_text ?? '').trim(),
    thought_summary: extractThoughtSummary(interaction.steps),
  };
}

export async function suggestIcd10Codes(clinicalText: string): Promise<{
  model: string;
  suggestions: Array<{ code: string; description: string; rationale: string }>;
}> {
  const ai = getAiClient();
  const model = 'gemini-3.5-flash-lite';
  const interaction = await ai.interactions.create({
    model,
    input: `Teks catatan klinis:\n${clinicalText}\n\nBerikan hingga 4 kode ICD-10-CM yang paling relevan untuk kunjungan rawat jalan ini dalam Bahasa Indonesia.`,
    system_instruction:
      'Anda adalah koder medis berpengalaman yang mendukung klinik rawat jalan OpenEMR di Indonesia. Jawab dalam Bahasa Indonesia (kecuali kode ICD-10) dan kembalikan JSON valid sesuai skema.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            code: { type: 'string', description: 'Kode ICD-10, mis. J06.9' },
            description: { type: 'string', description: 'Label klinis singkat dalam Bahasa Indonesia' },
            rationale: { type: 'string', description: 'Satu kalimat singkat alasan kecocokan kode dalam Bahasa Indonesia' },
          },
          required: ['code', 'description', 'rationale'],
        },
      },
    },
    store: false,
  });

  const raw = interaction.output_text?.trim() || '[]';
  const parsed = JSON.parse(raw) as Array<{ code: string; description: string; rationale: string }>;
  return {
    model,
    suggestions: Array.isArray(parsed) ? parsed.slice(0, 4) : [],
  };
}

export async function suggestQueueTriage(visitReason: string): Promise<{
  model: string;
  suggestion: { priority: 'normal' | 'urgent'; department_code: string; rationale: string };
}> {
  const ai = getAiClient();
  const model = 'gemini-3.5-flash-lite';
  const interaction = await ai.interactions.create({
    model,
    input: `Keluhan utama / alasan kunjungan pasien rawat jalan: "${visitReason}".\nPoli tersedia: GEN (Poli Umum), DEN (Poli Gigi), PED (Poli Anak).`,
    system_instruction:
      'Anda adalah asisten perawat triase rawat jalan di Indonesia. Klasifikasikan prioritas sebagai "urgent" hanya untuk gejala gawat darurat (lonjakan tekanan darah berat, nyeri dada, sesak napas, demam tinggi pada bayi, perdarahan akut, trauma) atau "normal" selain itu. Pilih department_code terbaik di antara GEN, DEN, PED. Tulis rationale dalam Bahasa Indonesia.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          priority: { type: 'string', enum: ['normal', 'urgent'] },
          department_code: { type: 'string', enum: ['GEN', 'DEN', 'PED'] },
          rationale: { type: 'string', description: 'Alasan triase singkat 1 kalimat dalam Bahasa Indonesia' },
        },
        required: ['priority', 'department_code', 'rationale'],
      },
    },
    store: false,
  });

  const raw = interaction.output_text?.trim() || '{}';
  const parsed = JSON.parse(raw) as {
    priority: 'normal' | 'urgent';
    department_code: string;
    rationale: string;
  };
  return {
    model,
    suggestion: parsed,
  };
}
