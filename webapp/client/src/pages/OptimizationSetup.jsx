import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ALGORITHMS, ORDER, defaults, quick } from "../algorithms.js";
import { api, streamJob } from "../api.js";
import { LiveChart } from "../components/Charts.jsx";
import { useStore } from "../store.jsx";

function Param({ spec, value, onChange }) {
  if (spec.type === "bool") {
    return (
      <label className="toggle">
        <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
        {spec.label}
      </label>
    );
  }
  const id = `p-${spec.key}`;
  return (
    <div className="param">
      <label htmlFor={id}>{spec.label}</label>
      <input id={id} className="input" type="number" min={spec.min} max={spec.max} step={spec.step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <input type="range" min={spec.min} max={spec.max} step={spec.step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={spec.label} style={{ gridColumn: "1 / -1" }} />
      {spec.hint && <span className="hint">{spec.hint}</span>}
    </div>
  );
}

export default function OptimizationSetup() {
  const { refreshTimetables, refreshResults } = useStore();
  const [algo, setAlgo] = useState("MA");
  const [settings, setSettings] = useState(defaults("MA"));
  const [seed, setSeed] = useState(11);
  const [greedyStart, setGreedyStart] = useState(true);
  const [run, setRun] = useState(null);
  const [points, setPoints] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [compare, setCompare] = useState({ busy: false, log: [] });
  const stop = useRef(null);
  const consoleRef = useRef(null);

  useEffect(() => () => stop.current && stop.current(), []);
  useEffect(() => { if (consoleRef.current) consoleRef.current.scrollTop = consoleRef.current.scrollHeight; }, [compare.log]);

  const choose = (key) => { setAlgo(key); setSettings(defaults(key)); };
  const spec = ALGORITHMS[algo];
  const budget = spec.budget ? spec.budget(settings) : null;
  const running = run && !result && !error;

  const start = () => {
    setPoints([]); setResult(null); setError(null);
    api.startRun({ algorithm: algo, settings, seed, greedyStart, reportEvery: Math.max(50, Math.round((budget || 1000) / 120)) }).then(({ id }) => {
      setRun({ id, startedAt: Date.now() });
      stop.current = streamJob(id, (e) => {
        if (e.type === "progress") setPoints((p) => [...p, { evaluations: e.evaluations, best: e.best, elapsed: e.elapsed }]);
        if (e.type === "result") { setPoints((p) => [...p, { evaluations: e.evaluations, best: e.fitness, elapsed: e.runtime }]); setResult(e); refreshTimetables(); }
        if (e.type === "error") setError(e.message);
        if (e.type === "end" && e.code !== 0) setError((m) => m || "The run stopped before it finished.");
      });
    });
  };

  const cancel = () => { api.stopRun(run.id); setError("Run stopped."); };

  const runComparison = () => {
    setCompare({ busy: true, log: ["Full comparison: 5 seeds for every algorithm. This takes a few minutes."] });
    api.compare(false).then(({ id }) => streamJob(id, (e) => {
      if (e.type === "log") setCompare((c) => ({ ...c, log: [...c.log, e.line] }));
      if (e.type === "error") setCompare((c) => ({ ...c, log: [...c.log, e.message] }));
      if (e.type === "end") { setCompare((c) => ({ busy: false, log: [...c.log, e.code === 0 ? "Finished. Results and timetables are updated." : "Stopped."] })); refreshResults(); refreshTimetables(); }
    }));
  };

  const last = points[points.length - 1];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Optimization setup</h1>
          <p className="lede">Pick an algorithm, tune it and run it on the real problem. Progress streams in while Python works.</p>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="algo-list" role="radiogroup" aria-label="Algorithm">
            {ORDER.map((key) => (
              <button key={key} role="radio" aria-checked={algo === key} className={`algo-option ${algo === key ? "on" : ""}`} onClick={() => choose(key)} disabled={running}>
                <i className="algo-swatch" style={{ background: ALGORITHMS[key].color }} />
                <span><strong>{ALGORITHMS[key].name}</strong><span className="muted">{ALGORITHMS[key].blurb}</span></span>
              </button>
            ))}
          </div>
          <section className="panel">
            <h3>Run every algorithm</h3>
            <p className="small muted" style={{ marginBottom: 12 }}>Runs src/run_all.py with 5 seeds per algorithm, about 5 minutes. It replaces the files in outputs/, then refreshes the results and the saved timetables.</p>
            <button className="btn" disabled={compare.busy} onClick={runComparison}>{compare.busy ? "Comparison running…" : "Run full comparison"}</button>
          </section>
        </div>

        <div className="stack" style={{ gap: 20 }}>
          <section className="panel">
            <div className="panel-head">
              <h2>{spec.name}</h2>
              {spec.params.length > 0 && (
                <div className="row">
                  <button className="btn small" onClick={() => setSettings(defaults(algo))}>Report settings</button>
                  <button className="btn small" onClick={() => setSettings(quick(algo))}>Quick test</button>
                </div>
              )}
            </div>
            {spec.params.length === 0 && <p className="muted">The greedy baseline has no settings. It takes about 15 to 30 seconds.</p>}
            <div className="grid-2" style={{ gap: "18px 28px" }}>
              {spec.params.map((p) => <Param key={p.key} spec={p} value={settings[p.key]} onChange={(v) => setSettings((s) => ({ ...s, [p.key]: v }))} />)}
            </div>
            <div className="row" style={{ marginTop: 20, justifyContent: "space-between" }}>
              <div className="row" style={{ gap: 20 }}>
                <div className="field" style={{ width: 110 }}>
                  <label htmlFor="seed">Random seed</label>
                  <input id="seed" className="input" type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
                </div>
                {algo !== "Greedy" && (
                  <label className="toggle" style={{ marginTop: 22 }}>
                    <input type="checkbox" checked={greedyStart} onChange={(e) => setGreedyStart(e.target.checked)} />
                    Start from the greedy timetable
                  </label>
                )}
              </div>
              <div className="row">
                {budget !== null && <span className="small muted">About {budget.toLocaleString()} fitness evaluations</span>}
                {running ? <button className="btn danger" onClick={cancel}>Stop run</button> : <button className="btn primary" onClick={start}>Run optimization</button>}
              </div>
            </div>
          </section>

          {run && (
            <section className="panel" aria-live="polite">
              <div className="panel-head">
                <h2>{result ? "Run finished" : error ? "Run stopped" : "Running"}</h2>
                <p>{spec.name}, seed {seed}</p>
              </div>
              <div className="stat-line" style={{ marginBottom: 16 }}>
                <div><span className="v">{result ? result.fitness : last ? last.best : "…"}</span><span className="k">best fitness</span></div>
                <div><span className="v">{(result ? result.evaluations : last ? last.evaluations : 0).toLocaleString()}</span><span className="k">evaluations</span></div>
                <div><span className="v">{result ? result.runtime.toFixed(1) : last ? last.elapsed.toFixed(1) : "0.0"} s</span><span className="k">elapsed</span></div>
                {result && <div><span className="v">{result.conflicts}</span><span className="k">clashes</span></div>}
                {result && <div><span className="v">{result.roomViolations}</span><span className="k">room problems</span></div>}
                {result && <div><span className="v">{result.gaps}</span><span className="k">gaps</span></div>}
              </div>
              {points.length > 1 && <LiveChart points={points} color={spec.color} />}
              {error && <p className="chip warn" style={{ whiteSpace: "pre-wrap", borderRadius: 4, padding: 10 }}>{error}</p>}
              {result && (
                <div className="row" style={{ marginTop: 14 }}>
                  <Link className="btn primary" to={`/timetable?source=${encodeURIComponent(`run:${result.id}`)}`}>Open this timetable</Link>
                  <Link className="btn" to={`/?source=${encodeURIComponent(`run:${result.id}`)}`}>See it in the hall plan</Link>
                </div>
              )}
            </section>
          )}

          {compare.log.length > 0 && (
            <section className="panel">
              <h3>Comparison log</h3>
              <div className="console" ref={consoleRef}>{compare.log.join("\n")}</div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
