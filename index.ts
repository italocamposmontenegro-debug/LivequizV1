import { corsPreflight, json, randomCode, randomToken } from "./utils";
import { RoomDurableObject } from "./room";

export interface Env {
  ROOMS: DurableObjectNamespace;
}

export { RoomDurableObject };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const pre = corsPreflight(req);
    if (pre) return pre;

    const url = new URL(req.url);

    if (url.pathname === "/") return json({ ok: true, service: "livequizv1-server" });

    if (url.pathname === "/ws") {
      const roomCode = (url.searchParams.get("roomCode") || "").toUpperCase();
      if (!roomCode) return json({ error: "roomCode required" }, { status: 400 });
      const id = env.ROOMS.idFromName(roomCode);
      const stub = env.ROOMS.get(id);
      return stub.fetch(req);
    }

    if (url.pathname === "/api/rooms" && req.method === "POST") {
      const roomCode = randomCode(6);
      const hostToken = randomToken();
      const id = env.ROOMS.idFromName(roomCode);
      const stub = env.ROOMS.get(id);
      await stub.fetch("https://do/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomCode, hostToken })
      });
      return json({ roomCode, hostToken });
    }

    const m = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/(quiz|start|next|state)$/i);
    if (m) {
      const roomCode = m[1].toUpperCase();
      const id = env.ROOMS.idFromName(roomCode);
      const stub = env.ROOMS.get(id);
      return stub.fetch(req);
    }

    return json({ error: "not found" }, { status: 404 });
  }
};
