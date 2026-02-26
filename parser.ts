import type { QuizCanonical, QuizQuestion } from "./types";

function normalizeKey(s: string): string {
  return s.trim().toUpperCase().replace(/\s+/g, "_");
}

function safeJsonParse(txt: string): any | null {
  try { return JSON.parse(txt); } catch { return null; }
}

export function parseQuizInput(raw: string): { quiz: QuizCanonical; warnings: string[] } {
  const warnings: string[] = [];
  const trimmed = raw.trim();
  const asJson = safeJsonParse(trimmed);

  if (asJson && typeof asJson === "object" && asJson.questions) {
    const meta = asJson.meta ?? { title: "Actividad" };
    const questions = (asJson.questions as any[]).map((q, idx) => {
      const id = q.id ?? `q${idx+1}`;
      const options = (q.options ?? []).map((o: any, j: number) => ({
        id: String(o.id ?? String.fromCharCode(65 + j)),
        text: String(o.text ?? "")
      }));
      return {
        id,
        type: "mcq_single",
        prompt: String(q.prompt ?? ""),
        options,
        correctOptionId: q.correctOptionId ? String(q.correctOptionId) : undefined,
        explanation: q.explanation ? String(q.explanation) : undefined,
        timeLimitSec: typeof q.timeLimitSec === "number" ? q.timeLimitSec : (meta.defaultQuestionTimeSec ?? 30),
        shuffleOptions: Boolean(q.shuffleOptions ?? false)
      } as QuizQuestion;
    });

    return { quiz: { meta, questions }, warnings };
  }

  // Parse "Texto pegable"
  const lines = trimmed.split(/\r?\n/).map(l => l.trim());
  const header: Record<string, string> = {};
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line) { i++; continue; }
    if (/^PREGUNTA\s+\d+/i.test(line)) break;
    const m = line.match(/^([^:]+):\s*(.*)$/);
    if (m) header[normalizeKey(m[1])] = m[2];
    i++;
  }

  const title = header["TÍTULO"] || header["TITULO"] || "Actividad";
  const description = header["DESCRIPCIÓN"] || header["DESCRIPCION"] || "";
  const defaultTime = parseInt(header["TIEMPO_DEFECTO"] || "30", 10);
  if (isNaN(defaultTime)) warnings.push("TIEMPO_DEFECTO inválido; usando 30");

  const questions: QuizQuestion[] = [];

  function readField(prefixes: string[]): string | null {
    while (i < lines.length && !lines[i]) i++;
    if (i >= lines.length) return null;
    for (const p of prefixes) {
      const re = new RegExp(`^${p}:\\s*(.*)$`, "i");
      const m = lines[i].match(re);
      if (m) { i++; return m[1]; }
    }
    return null;
  }

  while (i < lines.length) {
    if (!lines[i]) { i++; continue; }
    const qStart = lines[i].match(/^PREGUNTA\s+(\d+)/i);
    if (!qStart) { i++; continue; }
    const qNum = qStart[1];
    i++;

    const prompt = readField(["ENUNCIADO"]) ?? "";
    const opts: { id: string; text: string }[] = [];
    while (i < lines.length) {
      const l = lines[i];
      const opt = l.match(/^([A-D])\)\s*(.*)$/i);
      if (opt) {
        opts.push({ id: opt[1].toUpperCase(), text: opt[2] });
        i++;
        continue;
      }
      break;
    }

    let correct: string | undefined = undefined;
    let explanation: string | undefined = undefined;
    let timeLimitSec: number | undefined = undefined;

    while (i < lines.length) {
      const l = lines[i];
      if (/^PREGUNTA\s+\d+/i.test(l)) break;
      if (!l) { i++; continue; }

      const m1 = l.match(/^CORRECTA:\s*([A-D])\b/i);
      if (m1) { correct = m1[1].toUpperCase(); i++; continue; }

      const m2 = l.match(/^EXPLICACI[ÓO]N:\s*(.*)$/i);
      if (m2) { explanation = m2[1]; i++; continue; }

      const m3 = l.match(/^TIEMPO:\s*(\d+)\b/i);
      if (m3) { timeLimitSec = parseInt(m3[1], 10); i++; continue; }

      i++;
    }

    const time = timeLimitSec ?? (isNaN(defaultTime) ? 30 : defaultTime);
    if (opts.length < 2) warnings.push(`PREGUNTA ${qNum}: pocas alternativas (se esperaban A-D)`);

    questions.push({
      id: `q${qNum}`,
      type: "mcq_single",
      prompt,
      options: opts,
      correctOptionId: correct,
      explanation,
      timeLimitSec: time,
      shuffleOptions: false
    });
  }

  if (questions.length === 0) {
    throw new Error("No se detectaron preguntas. Pega JSON canónico o el formato 'Texto pegable'.");
  }

  return {
    quiz: {
      meta: { title, description, language: "es", defaultQuestionTimeSec: isNaN(defaultTime) ? 30 : defaultTime },
      questions
    },
    warnings
  };
}
