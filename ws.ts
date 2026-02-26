import type { WsEnvelope } from "./types";

export type WsHandlers = {
  onMessage: (msg: WsEnvelope) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (e: Event) => void;
};

export function openWs(url: string, handlers: WsHandlers) {
  const ws = new WebSocket(url);

  ws.onopen = () => handlers.onOpen?.();
  ws.onclose = () => handlers.onClose?.();
  ws.onerror = (e) => handlers.onError?.(e);
  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data) as WsEnvelope;
      handlers.onMessage(msg);
    } catch {
      // ignore
    }
  };

  return ws;
}
