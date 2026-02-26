import type { QuizCanonical } from "./types";

function resolveApiBase(): string {
  const env = (import.meta as any).env;
  const base = env?.VITE_API_BASE_URL as string | undefined;
  if (base && base.trim().length > 0) return base.replace(/\/$/, "");
  return window.location.origin;
}

export const API_BASE = resolveApiBase();

export async function createRoom(): Promise<{ roomCode: string; hostToken: string }> {
  const r = await fetch(`${API_BASE}/api/rooms`, { method: "POST" });
  if (!r.ok) throw new Error(`createRoom failed: ${r.status}`);
  return r.json();
}

export async function uploadQuiz(roomCode: string, hostToken: string, quiz: QuizCanonical): Promise<void> {
  const r = await fetch(`${API_BASE}/api/rooms/${roomCode}/quiz`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Host-Token": hostToken },
    body: JSON.stringify({ quiz })
  });
  if (!r.ok) throw new Error(`uploadQuiz failed: ${r.status}`);
}

export async function startRoom(roomCode: string, hostToken: string): Promise<void> {
  const r = await fetch(`${API_BASE}/api/rooms/${roomCode}/start`, {
    method: "POST",
    headers: { "X-Host-Token": hostToken }
  });
  if (!r.ok) throw new Error(`start failed: ${r.status}`);
}

export async function nextQuestion(roomCode: string, hostToken: string): Promise<void> {
  const r = await fetch(`${API_BASE}/api/rooms/${roomCode}/next`, {
    method: "POST",
    headers: { "X-Host-Token": hostToken }
  });
  if (!r.ok) throw new Error(`next failed: ${r.status}`);
}

export function wsUrl(roomCode: string, role: "host" | "player", name?: string, hostToken?: string): string {
  const base = API_BASE.replace(/^http/, "ws");
  const u = new URL(`${base}/ws`);
  u.searchParams.set("roomCode", roomCode);
  u.searchParams.set("role", role);
  if (name) u.searchParams.set("name", name);
  if (hostToken) u.searchParams.set("hostToken", hostToken);
  return u.toString();
}
