export function json(data: any, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Headers", "Content-Type, X-Host-Token");
  headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function corsPreflight(req: Request) {
  if (req.method !== "OPTIONS") return null;
  return json({ ok: true }, { status: 204 });
}

export function randomCode(len = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function randomToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/=+$/,"");
}

export function toRoomPublicState(state: any) {
  const q = state.quiz?.questions?.[state.questionIndex];
  const connectedCount = Object.keys(state.connectedPlayers || {}).length;
  return {
    roomCode: state.roomCode,
    phase: state.phase,
    quizMeta: state.quiz?.meta,
    questionIndex: state.questionIndex,
    question: q ? { id: q.id, type: q.type, prompt: q.prompt, options: q.options, timeLimitSec: q.timeLimitSec } : undefined,
    connectedCount,
    aggregates: state.aggregates || {},
    timerSecRemaining: state.timerSecRemaining
  };
}
