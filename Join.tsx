import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import type { RoomState, WsEnvelope } from "../lib/types";
import { wsUrl } from "../lib/api";
import { openWs } from "../lib/ws";

export default function Join(){
  const { roomCode } = useParams();
  const code = (roomCode || "").toUpperCase();
  const [name, setName] = useState("");
  const [joined, setJoined] = useState(false);
  const [state, setState] = useState<RoomState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const canAnswer = useMemo(() => {
    if (!state?.question) return false;
    if (state.phase !== "running") return false;
    if (sent) return false;
    return true;
  }, [state, sent]);

  useEffect(() => {
    setSelected(null);
    setSent(false);
  }, [state?.questionIndex]);

  function doJoin(){
    if (!code || !name.trim()) return;
    const url = wsUrl(code, "player", name.trim());
    const ws = openWs(url, {
      onMessage: (msg: WsEnvelope) => {
        if (msg.type === "room_state" || msg.type === "question_changed") setState(msg.payload);
        if (msg.type === "answer_update") setState(s => s ? ({ ...s, aggregates: msg.payload.aggregates }) : s);
        if (msg.type === "timer_tick") setState(s => s ? ({ ...s, timerSecRemaining: msg.payload.timerSecRemaining }) : s);
      }
    });
    wsRef.current = ws;
    setJoined(true);
  }

  function sendAnswer(){
    if (!selected || !wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: "answer", payload: { optionId: selected } }));
    setSent(true);
  }

  useEffect(() => () => { wsRef.current?.close(); }, []);

  if (!joined) {
    return (
      <div className="card">
        <h2>Entrar — Sala <span className="code">{code}</span></h2>
        <small>Ingresa tu nombre para participar. No hay cuenta.</small>
        <label>Nombre</label>
        <input value={name} onChange={(e)=>setName(e.target.value)} placeholder="Ej: Camila" />
        <div className="row" style={{marginTop:10}}>
          <button className="btnPrimary" onClick={doJoin} disabled={!name.trim()}>Entrar</button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid" style={{gap:14}}>
      <div className="card">
        <div className="row" style={{justifyContent:"space-between"}}>
          <div>
            <h2>Alumno — Sala <span className="code">{code}</span></h2>
            <small>Nombre: {name}</small>
          </div>
          <div className="pill">
            <strong>Timer:</strong> <span className="kpi">{state?.timerSecRemaining ?? "-"}</span>
          </div>
        </div>

        <div className="hr" />

        {!state?.question ? (
          <small>Esperando a que el docente inicie…</small>
        ) : (
          <>
            <h3 style={{marginTop:0}}>{state.question.prompt}</h3>
            <div className="grid" style={{gap:10, marginTop:10}}>
              {state.question.options.map(o => (
                <button
                  key={o.id}
                  className={`optionBtn ${selected===o.id ? "selected" : ""}`}
                  onClick={()=> setSelected(o.id)}
                  disabled={!canAnswer}
                >
                  <strong className="code">{o.id}</strong>{" "}{o.text}
                </button>
              ))}
            </div>

            <div className="row" style={{marginTop:12}}>
              <button className="btnPrimary" onClick={sendAnswer} disabled={!canAnswer || !selected}>
                {sent ? "Enviada" : "Enviar respuesta"}
              </button>
              {sent && <small style={{color:"var(--muted)"}}>Esperando siguiente pregunta…</small>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
