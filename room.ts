import { json, toRoomPublicState } from "./utils";
import type { QuizCanonical, RoomState, WsEnvelope } from "./types";

type WsClient = { ws: WebSocket; role: "host" | "player"; playerId?: string };

export class RoomDurableObject implements DurableObject {
  private state: DurableObjectState;
  private clients: Set<WsClient> = new Set();
  private ticking = false;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);

    if (url.hostname === "do" && url.pathname === "/init" && req.method === "POST") {
      const { roomCode, hostToken } = await req.json();
      const initial: RoomState = {
        roomCode,
        hostToken,
        phase: "lobby",
        quiz: undefined,
        questionIndex: 0,
        aggregates: {},
        answeredByPlayerId: {},
        connectedPlayers: {}
      };
      await this.state.storage.put("room", initial);
      return json({ ok: true });
    }

    if (url.pathname.endsWith("/state") && req.method === "GET") {
      const room = await this.getRoom();
      return json({ room: toRoomPublicState(room) });
    }

    if (url.pathname === "/ws") {
      const upgradeHeader = req.headers.get("Upgrade");
      if (upgradeHeader !== "websocket") return json({ error: "Expected websocket" }, { status: 426 });

      const room = await this.getRoom();
      const role = (url.searchParams.get("role") || "player") as "host" | "player";
      const name = (url.searchParams.get("name") || "Alumno").slice(0, 40);
      const hostToken = url.searchParams.get("hostToken") || "";

      if (role === "host" && hostToken !== room.hostToken) {
        return json({ error: "Invalid hostToken" }, { status: 401 });
      }

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      server.accept();

      const wsClient: WsClient = { ws: server, role };

      if (role === "player") {
        const playerId = crypto.randomUUID();
        wsClient.playerId = playerId;

        room.connectedPlayers[playerId] = { name };
        room.answeredByPlayerId[playerId] = false;
        await this.state.storage.put("room", room);

        this.broadcast({ type: "player_joined", payload: { connectedCount: Object.keys(room.connectedPlayers).length } });
      }

      this.clients.add(wsClient);

      server.addEventListener("message", (evt) => this.onWsMessage(wsClient, evt));
      server.addEventListener("close", async () => {
        this.clients.delete(wsClient);
        if (wsClient.role === "player" && wsClient.playerId) {
          const r = await this.getRoom();
          delete r.connectedPlayers[wsClient.playerId];
          delete r.answeredByPlayerId[wsClient.playerId];
          await this.state.storage.put("room", r);
          this.broadcast({ type: "player_joined", payload: { connectedCount: Object.keys(r.connectedPlayers).length } });
        }
      });

      server.send(JSON.stringify({ type: "room_state", payload: toRoomPublicState(await this.getRoom()) }));

      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname.match(/\/api\/rooms\/[A-Z0-9]+\/quiz$/i) && req.method === "POST") {
      const hostToken = req.headers.get("X-Host-Token") || "";
      const room = await this.getRoom();
      if (hostToken !== room.hostToken) return json({ error: "Unauthorized" }, { status: 401 });

      const body = await req.json();
      const quiz = body.quiz as QuizCanonical;
      if (!quiz?.questions?.length) return json({ error: "Invalid quiz" }, { status: 400 });

      room.quiz = quiz;
      room.phase = "lobby";
      room.questionIndex = 0;
      room.aggregates = {};
      room.answeredByPlayerId = Object.fromEntries(Object.keys(room.connectedPlayers).map(id => [id, false]));

      await this.state.storage.put("room", room);
      this.broadcast({ type: "room_state", payload: toRoomPublicState(room) });
      return json({ ok: true });
    }

    if (url.pathname.match(/\/api\/rooms\/[A-Z0-9]+\/start$/i) && req.method === "POST") {
      const hostToken = req.headers.get("X-Host-Token") || "";
      const room = await this.getRoom();
      if (hostToken !== room.hostToken) return json({ error: "Unauthorized" }, { status: 401 });
      if (!room.quiz) return json({ error: "No quiz" }, { status: 400 });

      room.phase = "running";
      room.questionIndex = 0;
      this.resetAggregatesForCurrent(room);
      this.resetAnswered(room);
      this.startTimer(room);

      await this.state.storage.put("room", room);
      this.broadcast({ type: "question_changed", payload: toRoomPublicState(room) });
      return json({ ok: true });
    }

    if (url.pathname.match(/\/api\/rooms\/[A-Z0-9]+\/next$/i) && req.method === "POST") {
      const hostToken = req.headers.get("X-Host-Token") || "";
      const room = await this.getRoom();
      if (hostToken !== room.hostToken) return json({ error: "Unauthorized" }, { status: 401 });
      if (!room.quiz) return json({ error: "No quiz" }, { status: 400 });

      const nextIndex = room.questionIndex + 1;
      if (nextIndex >= room.quiz.questions.length) {
        room.phase = "ended";
        room.timerEndsAtMs = undefined;
        room.timerSecRemaining = 0;
      } else {
        room.questionIndex = nextIndex;
        this.resetAggregatesForCurrent(room);
        this.resetAnswered(room);
        this.startTimer(room);
      }

      await this.state.storage.put("room", room);
      this.broadcast({ type: "question_changed", payload: toRoomPublicState(room) });
      return json({ ok: true });
    }

    return json({ error: "Not found" }, { status: 404 });
  }

  private async onWsMessage(client: WsClient, evt: MessageEvent) {
    if (client.role !== "player" || !client.playerId) return;
    let data: any;
    try { data = JSON.parse(evt.data as string); } catch { return; }
    if (data?.type !== "answer") return;

    const optionId = String(data?.payload?.optionId || "");
    const room = await this.getRoom();
    if (room.phase !== "running") return;
    if (room.answeredByPlayerId[client.playerId]) return;

    const q = room.quiz?.questions?.[room.questionIndex];
    if (!q) return;
    if (!q.options.some(o => o.id === optionId)) return;

    room.answeredByPlayerId[client.playerId] = true;
    room.aggregates[optionId] = (room.aggregates[optionId] || 0) + 1;

    await this.state.storage.put("room", room);
    this.broadcast({ type: "answer_update", payload: { aggregates: room.aggregates } });
  }

  private broadcast(msg: WsEnvelope) {
    const payload = JSON.stringify(msg);
    for (const c of this.clients) {
      try { c.ws.send(payload); } catch {}
    }
  }

  private async getRoom(): Promise<RoomState> {
    const room = await this.state.storage.get<RoomState>("room");
    if (!room) {
      return {
        roomCode: "UNKNOWN",
        hostToken: "",
        phase: "lobby",
        quiz: undefined,
        questionIndex: 0,
        aggregates: {},
        answeredByPlayerId: {},
        connectedPlayers: {}
      };
    }

    if (room.timerEndsAtMs && room.phase === "running") {
      const remaining = Math.max(0, Math.ceil((room.timerEndsAtMs - Date.now()) / 1000));
      room.timerSecRemaining = remaining;
      if (remaining === 0) room.timerEndsAtMs = undefined;
    }

    return room;
  }

  private resetAggregatesForCurrent(room: RoomState) {
    const q = room.quiz?.questions?.[room.questionIndex];
    const ag: Record<string, number> = {};
    if (q) for (const o of q.options) ag[o.id] = 0;
    room.aggregates = ag;
  }

  private resetAnswered(room: RoomState) {
    room.answeredByPlayerId = Object.fromEntries(Object.keys(room.connectedPlayers).map(id => [id, false]));
  }

  private startTimer(room: RoomState) {
    const q = room.quiz?.questions?.[room.questionIndex];
    const sec = q?.timeLimitSec ?? room.quiz?.meta?.defaultQuestionTimeSec ?? 30;
    room.timerSecRemaining = sec;
    room.timerEndsAtMs = Date.now() + sec * 1000;
    this.bestEffortTicker();
  }

  private bestEffortTicker() {
    if (this.ticking) return;
    this.ticking = true;

    const tick = async () => {
      const room = await this.getRoom();
      if (room.phase !== "running" || !room.timerEndsAtMs) { this.ticking = false; return; }
      const remaining = room.timerSecRemaining ?? 0;
      this.broadcast({ type: "timer_tick", payload: { timerSecRemaining: remaining } });
      await this.state.storage.put("room", room);
      if (remaining <= 0) { this.ticking = false; return; }
      setTimeout(tick, 1000);
    };

    setTimeout(tick, 1000);
  }
}
