import React from "react";
import { Routes, Route, Link } from "react-router-dom";
import Home from "./pages/Home";
import Create from "./pages/Create";
import Host from "./pages/Host";
import Join from "./pages/Join";

export default function App() {
  return (
    <div className="container">
      <div className="row" style={{justifyContent:"space-between", marginBottom: 14}}>
        <div className="row" style={{gap:12}}>
          <Link to="/" className="pill"><strong>LiveQuizV1</strong></Link>
          <small>Evaluaciones formativas en vivo</small>
        </div>
        <div className="row" style={{gap:10}}>
          <Link to="/create" className="pill">Crear actividad</Link>
        </div>
      </div>

      <Routes>
        <Route path="/" element={<Home/>} />
        <Route path="/create" element={<Create/>} />
        <Route path="/host/:roomCode" element={<Host/>} />
        <Route path="/join/:roomCode" element={<Join/>} />
      </Routes>

      <div style={{marginTop:18}}>
        <small>Backend realtime requerido (Cloudflare Worker + Durable Objects). MVP incluye Worker.</small>
      </div>
    </div>
  );
}
