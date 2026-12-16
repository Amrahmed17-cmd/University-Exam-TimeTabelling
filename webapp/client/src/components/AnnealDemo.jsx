import { useEffect, useRef, useState } from "react";

const W = 900;
const H = 320;
const energy = (x) => 4.2 + 1.9 * Math.sin(13 * x) + 1.2 * Math.sin(31 * x + 1) + 0.7 * Math.sin(57 * x + 2) + 9 * (x - 0.68) * (x - 0.68);
const SAMPLES = Array.from({ length: 601 }, (_, i) => energy(i / 600));
const E_MIN = Math.min(...SAMPLES);
const E_MAX = Math.max(...SAMPLES);
const GLOBAL_X = SAMPLES.indexOf(E_MIN) / 600;
const px = (x) => 40 + x * (W - 60);
const py = (e) => H - 34 - ((e - E_MIN) / (E_MAX - E_MIN)) * (H - 90);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

const fresh = (t0) => ({ x: 0.06, e: energy(0.06), bestX: 0.06, bestE: energy(0.06), T: t0, step: 0, trail: [], rejects: [], window: [], worseTaken: 0, done: false });

export default function AnnealDemo() {
  const canvas = useRef();
  const state = useRef(fresh(6));
  const [t0, setT0] = useState(6);
  const [cooling, setCooling] = useState(0.998);
  const [speed, setSpeed] = useState(4);
  const [playing, setPlaying] = useState(true);
  const [view, setView] = useState({ T: 6, e: 0, best: 0, rate: 0, step: 0, worse: 0, done: false });
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const settings = useRef({ cooling, speed });
  settings.current = { cooling, speed };

  const reset = (temp = t0) => { state.current = fresh(temp); setPlaying(true); };

  useEffect(() => {
    let raf;
    let frame = 0;
    const ctx = canvas.current.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    canvas.current.width = W * dpr;
    canvas.current.height = H * dpr;
    ctx.scale(dpr, dpr);

    const advance = () => {
      const s = state.current;
      if (s.done) return;
      for (let k = 0; k < settings.current.speed; k++) {
        const nx = Math.min(1, Math.max(0, s.x + (Math.random() - 0.5) * 0.18));
        const ne = energy(nx);
        const delta = ne - s.e;
        const ok = delta < 0 || Math.random() < Math.exp(-delta / s.T);
        if (ok) {
          if (delta > 0) s.worseTaken += 1;
          s.x = nx; s.e = ne;
          s.trail.push(nx);
          if (s.trail.length > 40) s.trail.shift();
          if (ne < s.bestE) { s.bestE = ne; s.bestX = nx; }
        } else {
          s.rejects.push({ x: nx, life: 1 });
        }
        s.window.push(ok ? 1 : 0);
        if (s.window.length > 80) s.window.shift();
        s.T *= settings.current.cooling;
        s.step += 1;
        if (s.T < 0.004) { s.done = true; break; }
      }
      s.rejects = s.rejects.map((r) => ({ ...r, life: r.life - 0.06 })).filter((r) => r.life > 0).slice(-20);
    };

    const draw = () => {
      const s = state.current;
      const heat = Math.max(0, Math.min(1, (Math.log10(s.T) + 2.4) / 3.3));
      ctx.fillStyle = "#0a1a2a";
      ctx.fillRect(0, 0, W, H);
      const glow = ctx.createRadialGradient(px(s.x), H, 10, px(s.x), H, 520);
      const [r, g, b] = mix([58, 158, 155], [243, 120, 60], heat);
      glow.addColorStop(0, `rgba(${r},${g},${b},${0.18 + 0.32 * heat})`);
      glow.addColorStop(1, "rgba(10,26,42,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = "rgba(34,69,106,0.6)";
      ctx.lineWidth = 1;
      for (let gx = 40; gx < W; gx += 43) { ctx.beginPath(); ctx.moveTo(gx, 20); ctx.lineTo(gx, H - 34); ctx.stroke(); }

      ctx.beginPath();
      SAMPLES.forEach((e, i) => (i ? ctx.lineTo(px(i / 600), py(e)) : ctx.moveTo(px(0), py(e))));
      ctx.lineTo(px(1), H - 20);
      ctx.lineTo(px(0), H - 20);
      ctx.closePath();
      const fill = ctx.createLinearGradient(0, 40, 0, H);
      fill.addColorStop(0, "rgba(34,69,106,0.55)");
      fill.addColorStop(1, "rgba(16,40,64,0.9)");
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.beginPath();
      SAMPLES.forEach((e, i) => (i ? ctx.lineTo(px(i / 600), py(e)) : ctx.moveTo(px(0), py(e))));
      ctx.strokeStyle = "#9bb2c6";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#52d1be";
      ctx.font = "12px Archivo Variable, Arial";
      ctx.textAlign = "center";
      ctx.fillText("global minimum", px(GLOBAL_X), py(E_MIN) + 22);

      s.trail.forEach((tx, i) => {
        ctx.beginPath();
        ctx.arc(px(tx), py(energy(tx)) - 8, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(230,237,243,${(i / s.trail.length) * 0.6})`;
        ctx.fill();
      });

      s.rejects.forEach((rj) => {
        const x = px(rj.x);
        const y = py(energy(rj.x)) - 8;
        ctx.strokeStyle = `rgba(255,122,107,${rj.life})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke();
      });

      const bx = px(s.bestX);
      const by = py(s.bestE) - 10;
      ctx.fillStyle = "#f3ab3f";
      ctx.beginPath(); ctx.moveTo(bx, by - 9); ctx.lineTo(bx + 7, by); ctx.lineTo(bx, by + 9); ctx.lineTo(bx - 7, by); ctx.closePath(); ctx.fill();

      const wx = px(s.x);
      const wy = py(s.e) - 12;
      const [cr, cg, cb] = mix([82, 209, 190], [255, 122, 107], heat);
      const halo = ctx.createRadialGradient(wx, wy, 2, wx, wy, 34);
      halo.addColorStop(0, `rgba(${cr},${cg},${cb},0.55)`);
      halo.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(wx, wy, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.beginPath(); ctx.arc(wx, wy, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#e6edf3";
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    const loop = () => {
      if (playingRef.current) advance();
      draw();
      frame += 1;
      if (frame % 6 === 0) {
        const s = state.current;
        setView({ T: s.T, e: s.e, best: s.bestE, rate: s.window.length ? s.window.reduce((a, v) => a + v, 0) / s.window.length : 0, step: s.step, worse: s.worseTaken, done: s.done });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const heat = Math.max(0, Math.min(1, (Math.log10(view.T) + 2.4) / 3.3));
  const phase = view.done ? "Frozen" : heat > 0.66 ? "Hot: exploring" : heat > 0.33 ? "Cooling: settling" : "Cold: polishing";
  const found = view.best - E_MIN < 0.05;

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div>
        <h3>Watch the search cool down</h3>
        <p className="small muted" style={{ marginTop: 4 }}>The glowing ball is the current solution on a rugged cost landscape. Red crosses are rejected moves. While hot it jumps out of valleys; as it cools it settles into one. The amber diamond is the best solution found.</p>
      </div>
      <div className="anneal">
        <div className="thermo" aria-label={`Temperature ${view.T.toFixed(3)}`}>
          <div className="thermo-tube"><div className="thermo-level" style={{ height: `${heat * 100}%` }} /></div>
          <span className="thermo-bulb" style={{ background: `rgb(${mix([82, 209, 190], [255, 122, 107], heat).join(",")})` }} />
          <span className="small">{view.T < 0.1 ? view.T.toFixed(3) : view.T.toFixed(2)}</span>
        </div>
        <canvas ref={canvas} style={{ width: "100%", aspectRatio: `${W} / ${H}`, display: "block", border: "1px solid var(--line)" }} aria-label="Simulated annealing on a cost landscape" />
      </div>
      <div className="stat-line">
        <div><span className="v" style={{ color: heat > 0.5 ? "var(--coral)" : "var(--mint)", fontSize: 22 }}>{phase}</span><span className="k">phase</span></div>
        <div><span className="v">{Math.round(view.rate * 100)}%</span><span className="k">moves accepted, last 80</span></div>
        <div><span className="v">{view.worse}</span><span className="k">worse moves taken</span></div>
        <div><span className="v">{view.best.toFixed(2)}</span><span className="k">{found ? "best cost, global minimum found" : "best cost so far"}</span></div>
        <div><span className="v">{view.step.toLocaleString()}</span><span className="k">steps</span></div>
      </div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="row">
          <button className="btn small primary" onClick={() => (view.done ? reset() : setPlaying((p) => !p))}>{view.done ? "Heat it up again" : playing ? "Pause" : "Resume"}</button>
          <button className="btn small" onClick={() => reset()}>Restart</button>
        </div>
        <div className="segmented" role="group" aria-label="Speed">
          {[[1, "Slow"], [4, "Normal"], [16, "Fast"]].map(([v, l]) => <button key={v} className={speed === v ? "on" : ""} onClick={() => setSpeed(v)}>{l}</button>)}
        </div>
      </div>
      <div className="grid-2">
        <div className="field">
          <label>Start temperature: {t0}</label>
          <input type="range" min={0.2} max={20} step={0.2} value={t0} onChange={(e) => { const v = Number(e.target.value); setT0(v); reset(v); }} />
        </div>
        <div className="field">
          <label>Cooling per step: {cooling}{cooling < 0.993 ? ", fast quench" : cooling > 0.998 ? ", slow anneal" : ""}</label>
          <input type="range" min={0.98} max={0.9995} step={0.0005} value={cooling} onChange={(e) => { setCooling(Number(e.target.value)); reset(); }} />
        </div>
      </div>
      <p className="small dim">Try a start temperature near 0.2 with fast cooling: the ball freezes in the first valley. That is a local optimum, the trap SA is built to escape.</p>
    </div>
  );
}
