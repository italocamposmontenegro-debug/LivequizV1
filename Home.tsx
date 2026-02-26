import React from "react";
import { Link } from "react-router-dom";

export default function Home(){
  return (
    <div className="grid" style={{gap:14}}>
      <div className="card">
        <h1>LiveQuizV1</h1>
        <p style={{marginTop:6, color:"var(--muted)"}}>
          MVP para evaluaciones formativas en vivo (estilo Mentimeter).
        </p>
        <div className="row" style={{marginTop:10}}>
          <Link to="/create"><button className="btnPrimary">Crear actividad</button></Link>
        </div>
      </div>

      <div className="card">
        <h3>Flujo mínimo</h3>
        <ol style={{color:"var(--muted)", marginTop:6}}>
          <li>Docente crea sala</li>
          <li>Docente pega quiz (JSON o Texto pegable)</li>
          <li>Alumnos entran con link/QR y nombre</li>
          <li>Host avanza preguntas; ve conteo en vivo</li>
        </ol>
      </div>
    </div>
  );
}
