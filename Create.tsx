import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createRoom, uploadQuiz } from "../lib/api";
import { parseQuizInput } from "../lib/parser";

const defaultText = `TÍTULO: Diagnóstico
DESCRIPCIÓN: Ejemplo rápido
TIEMPO_DEFECTO: 30

PREGUNTA 1
ENUNCIADO: ¿Cuál es la prioridad absoluta según la Declaración de Helsinki ante un conflicto de intereses?
A) El progreso de la ciencia.
B) El bienestar, salud y dignidad del paciente.
C) La reducción de costos.
D) La publicación en revistas.
CORRECTA: B
EXPLICACIÓN: La prioridad son las personas.
TIEMPO: 25
`;

export default function Create(){
  const nav = useNavigate();
  const [raw, setRaw] = useState(defaultText);
  const [busy, setBusy] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const parsed = useMemo(() => {
    try {
      const out = parseQuizInput(raw);
      setWarnings(out.warnings);
      setErr(null);
      return out.quiz;
    } catch (e: any) {
      setWarnings([]);
      setErr(e?.message ?? "Error parseando quiz");
      return null;
    }
  }, [raw]);

  async function onCreate(){
    if (!parsed) return;
    setBusy(true);
    setErr(null);
    try{
      const { roomCode, hostToken } = await createRoom();
      sessionStorage.setItem(`hostToken:${roomCode}`, hostToken);
      await uploadQuiz(roomCode, hostToken, parsed);
      nav(`/host/${roomCode}`);
    } catch(e:any){
      setErr(e?.message ?? "Error creando sala");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid" style={{gap:14}}>
      <div className="card">
        <h2>Crear actividad</h2>
        <small>Pega el quiz una vez. Puedes pegar JSON canónico o el formato “Texto pegable”.</small>

        <label>Quiz</label>
        <textarea value={raw} onChange={(e)=>setRaw(e.target.value)} />

        {err && <div className="pill" style={{borderColor:"rgba(251,113,133,.5)"}}><span style={{color:"var(--danger)"}}>Error:</span> <span className="code">{err}</span></div>}
        {warnings.length>0 && (
          <div className="pill">
            <strong>Warnings:</strong>
            <span className="code">{warnings.join(" | ")}</span>
          </div>
        )}

        <div className="row" style={{marginTop:10}}>
          <button className="btnPrimary" onClick={onCreate} disabled={busy || !parsed}>
            {busy ? "Creando..." : "Crear sala + subir quiz"}
          </button>
        </div>
      </div>

      {parsed && (
        <div className="card">
          <h3>Preview</h3>
          <div className="pill"><strong>Título:</strong> {parsed.meta.title}</div>
          <div className="pill"><strong>Preguntas:</strong> {parsed.questions.length}</div>
          <div className="hr" />
          <div style={{color:"var(--muted)"}}>
            <strong>Q1:</strong> {parsed.questions[0]?.prompt}
          </div>
        </div>
      )}
    </div>
  );
}
