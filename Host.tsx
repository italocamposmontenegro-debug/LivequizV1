import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import QRCode from "qrcode.react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { RoomState, WsEnvelope } from "../lib/types";
import { nextQuestion, startRoom, wsUrl } from "../lib/api";
import { openWs } from "../lib/ws";

type ChartRow = { optionId: string; count: number };

export default function Host(){
  const { roomCode } = useParams();
  const code = (roomCode || "").toUpperCase();
  const [state, setState] = useState<RoomState | null>(null);
  const [wsStatus, setWsStatus] = useState<"connecting"|"open"|"closed">("connecting");
  const wsRef = useRef<WebSocket | null>(null);

  const hostToken = sessionStorage.getItem(`hostToken:${code}`) || "";

  // HashRouter URL for students:
  const joinUrl = useMemo(() => {
    const base = window.location.origin + (import.meta as any).env.BASE_URL;
    return `${base}#/join/${code}`;
  }, [code]);

  const chartData: ChartRow[] = useMemo(() => {
    const ag = state?.aggregates || {};
    const q = state?.question;
    if (!q) return [];
    return q.options.map(o => ({ optionId: o.id, count: ag[o.id] ?? 0 }));
  }, [state]);

  useEffect(()=>{
    if (!code) return;
    const url = wsUrl(code, "host", "host", hostToken);
    const ws = openWs(url, {
      onOpen: ()=>setWsStatus("open"),
      onClose: ()=>setWsStatus("closed"),
      onMessage: (msg: WsEnvelope) => {
        if (msg.type === "room_state" || msg.type === "question_changed") setState(msg.payload);
        if (msg.type === "answer_update") setState(s => s ? ({ ...s, aggregates: msg.payload.aggregates }) : s);
        if (msg.type === "timer_tick") setState(s => s ? ({ ...s, timerSecRemaining: msg.payload.timerSecRemaining }) : s);
        if (msg.type === "player_joined") setState(s => s ? ({ ...s, connectedCount: msg.payload.connectedCount }) : s);
      }
    });
    wsRef.current = ws;
    return () => { ws.close(); };
  }, [code, hostToken]);

  async function onStart(){ if (code) await startRoom(code, hostToken); }
  async function onNext(){ if (code) await nextQuestion(code, hostToken); }

  return (
    <div className="grid" style={{gap:14}}>
      <div className="card">
        <div className="row" style={{justifyContent:"space-between"}}>
          <div>
            <h2>Host — Sala <span className="code">{code}</span></h2>
            <small>WS: {wsStatus}</small>
          </div>
          <div className="row">
            <Link to="/create"><button>Crear otra</button></Link>
          </div>
        </div>

        <div className="grid grid2" style={{marginTop:12}}>
          <div className="card" style={{padding:12}}>
            <h3>Entrar (alumnos)</h3>
            <div className="row" style={{gap:12}}>
              <div className="pill"><strong>Conectados:</strong> <span className="kpi">{state?.connectedCount ?? 0}</span></div>
              <div className="pill"><strong>Fase:</strong> <span className="code">{state?.phase ?? "?"}</span></div>
              <div className="pill"><strong>Timer:</strong> <span className="kpi">{state?.timerSecRemaining ?? "-"}</span></div>
            </div>
            <div className="hr" />
            <div className="row" style={{gap:16, alignItems:"flex-start"}}>
              <QRCode value={joinUrl} size={160} bgColor="#0b0f14" fgColor="#e7eefc" />
              <div style={{flex:1}}>
                <small>Link para proyectar / copiar:</small>
                <div className="code" style={{wordBreak:"break-all", marginTop:6}}>{joinUrl}</div>
              </div>
            </div>
          </div>

          <div className="card" style={{padding:12}}>
            <h3>Control</h3>
            <div className="row" style={{gap:10}}>
              <button className="btnPrimary" onClick={onStart} disabled={!hostToken}>Iniciar</button>
              <button onClick={onNext} disabled={!hostToken}>Siguiente</button>
            </div>
            {!hostToken && (
              <div style={{marginTop:10}}>
                <small style={{color:"var(--danger)"}}>hostToken no encontrado en sessionStorage. Crea la sala desde /create.</small>
              </div>
            )}
            <div className="hr" />
            <div>
              <small>Pregunta actual</small>
              <div style={{marginTop:6}}>{state?.question ? (<strong>{state.question.prompt}</strong>) : <span style={{color:"var(--muted)"}}>Aún no iniciada</span>}</div>
              {state?.question && (
                <div style={{marginTop:10, color:"var(--muted)"}}>
                  {state.question.options.map(o => <div key={o.id} className="pill"><span className="code">{o.id}</span> {o.text}</div>)}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Respuestas agregadas</h3>
        {!state?.question ? (
          <small>Inicia la sesión para ver el gráfico.</small>
        ) : (
          <div style={{height:280}}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="optionId" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
