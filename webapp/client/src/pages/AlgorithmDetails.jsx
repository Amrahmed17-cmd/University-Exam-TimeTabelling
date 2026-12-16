import { useEffect, useMemo, useState } from "react";
import { ALGORITHMS, ORDER, defaults } from "../algorithms.js";
import Swarm from "../three/Swarm.jsx";
import AnnealDemo from "../components/AnnealDemo.jsx";
import MemeticRace from "../components/MemeticRace.jsx";
import { evaluate, useStore } from "../store.jsx";
import { greedyTrace } from "../lib/greedyTrace.js";

const STEPS = {
  Greedy: [
    "Count the halls each course fits in, and how many students it shares with other courses.",
    "Sort courses so the hardest come first: fewest suitable halls, then most shared students.",
    "For each course, try all 63 slots and keep the one that adds the least cost.",
    "Give the exam the smallest free hall that fits it, and never change the decision again.",
  ],
  GA: [
    "Start with 50 timetables: the greedy one plus random ones.",
    "Pick parents by tournament: the best of 3 random timetables.",
    "Cut both parents at one point and swap the tails (80% of the time).",
    "Move each course to a random slot with a 2% chance.",
    "Keep the best timetable unchanged, and add immigrants when diversity drops below 0.70.",
  ],
  SA: [
    "Start from the greedy timetable at temperature 1000.",
    "Move one random course to a random slot.",
    "Keep the move if it is better. If it is worse by Δ, keep it with probability exp(−Δ / T).",
    "Multiply the temperature by 0.9995 and repeat, 15 000 times.",
  ],
  PSO: [
    "Each particle holds 419 real numbers, one per course, rounded to a slot.",
    "Velocity = w·v + c1·r1·(own best − x) + c2·r2·(swarm best − x).",
    "Inertia w falls from 0.9 to 0.4, so the swarm explores first and focuses later.",
    "50 particles move for 300 iterations, remembering the best timetable seen.",
  ],
  MA: [
    "Run the genetic algorithm: tournament selection, one-point crossover, mutation.",
    "Polish every child with 20 local-search moves: one course to a random slot, kept only if better.",
    "Keep the best timetable, and repeat for 80 generations.",
  ],
};

const hue = (v) => `hsl(${(v * 360) / 63}, 62%, 64%)`;

function GreedyDemo({ problem }) {
  const steps = useMemo(() => greedyTrace(problem), [problem]);
  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const n = steps.length;

  useEffect(() => {
    if (!playing) return;
    if (k >= n) { setPlaying(false); return; }
    const t = setTimeout(() => setK((x) => Math.min(n, x + (speed === 25 ? 3 : 1))), speed === 1 ? 650 : speed === 5 ? 140 : 40);
    return () => clearTimeout(t);
  }, [playing, k, speed, n]);

  const loads = useMemo(() => {
    const l = problem.slots.map(() => 0);
    for (let i = 0; i < k; i++) if (steps[i].slot >= 0) l[steps[i].slot] += 1;
    return l;
  }, [k, steps, problem]);

  const done = k >= n;
  const step = done ? null : steps[k];
  const course = step && problem.courses[step.course];
  const days = [...new Set(problem.slots.map((s) => s.day))];
  const blocked = step ? step.costs.filter((c) => c.blocked).length : 0;
  const clashing = step ? step.costs.filter((c) => !c.blocked && c.shared > 0).length : 0;
  const chosen = step && step.slot >= 0 ? step.costs[step.slot] : null;
  const maxLoad = Math.max(1, ...loads);
  const summary = useMemo(() => {
    if (!done) return null;
    const timetable = steps.map((s) => ({ course: problem.courses[s.course].code, slot: s.slot, room: s.room === null ? null : problem.rooms[s.room].name }));
    return evaluate(problem, timetable);
  }, [done, steps, problem]);

  const cellState = (slotId) => {
    if (!step) return "";
    const c = step.costs[slotId];
    if (slotId === step.slot) return "pick";
    if (c.blocked) return "blocked";
    if (c.shared > 0) return "clash";
    return "open";
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div>
        <h3>Watch greedy build the timetable</h3>
        <p className="small muted" style={{ marginTop: 4 }}>A replay of the real run on your data, one decision at a time. It places every course in exactly the slot the Python baseline chose.</p>
      </div>

      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="row">
          <button className="btn small" onClick={() => { setPlaying(false); setK(0); }}>Restart</button>
          <button className="btn small" onClick={() => { setPlaying(false); setK((x) => Math.max(0, x - 1)); }} disabled={k === 0}>Back</button>
          <button className="btn small primary" onClick={() => (done ? (setK(0), setPlaying(true)) : setPlaying((p) => !p))}>{playing ? "Pause" : done ? "Replay" : "Play"}</button>
          <button className="btn small" onClick={() => { setPlaying(false); setK((x) => Math.min(n, x + 1)); }} disabled={done}>Place next</button>
        </div>
        <div className="segmented" role="group" aria-label="Speed">
          {[1, 5, 25].map((v) => <button key={v} className={speed === v ? "on" : ""} onClick={() => setSpeed(v)}>{v}×</button>)}
        </div>
      </div>
      <div className="field">
        <label htmlFor="greedy-step">{done ? `All ${n} courses placed` : `Course ${k + 1} of ${n}`}</label>
        <input id="greedy-step" type="range" min={0} max={n} value={k} onChange={(e) => { setPlaying(false); setK(Number(e.target.value)); }} />
      </div>

      <div className="greedy-board" role="img" aria-label="Exam slots with the cost of placing the current course in each">
        <span />
        {days.map((d) => <span key={d} className="gb-day">{d}</span>)}
        {[1, 2, 3].map((p) => (
          <div key={p} style={{ display: "contents" }}>
            <span className="gb-period">P{p}</span>
            {days.map((d) => {
              const s = problem.slots.find((x) => x.day === d && x.period === p);
              const c = step ? step.costs[s.id] : null;
              const state = cellState(s.id);
              return (
                <div key={d} className={`gb-cell ${state}`} title={`${s.label}: ${loads[s.id]} exams placed${c ? c.blocked ? ", no free hall" : c.shared ? `, shares ${c.shared} students` : ", free of clashes" : ""}`}>
                  <span className="gb-fill" style={{ height: `${(loads[s.id] / maxLoad) * 100}%` }} />
                  <span className="gb-num">{state === "clash" ? `−${Math.round(c.shared)}` : state === "blocked" ? "×" : loads[s.id] || ""}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="legend">
        <span><i className="algo-swatch" style={{ background: "var(--amber)" }} />Chosen slot</span>
        <span><i className="algo-swatch" style={{ background: "rgba(82,209,190,0.5)" }} />No clash</span>
        <span><i className="algo-swatch" style={{ background: "var(--coral)" }} />Shares students (number shown)</span>
        <span><i className="algo-swatch" style={{ background: "#3b4f66" }} />No free hall</span>
        <span><i className="algo-swatch" style={{ background: "#2c5a86" }} />Height = exams already there</span>
      </div>

      {step && (
        <div className="grid-2">
          <div className="panel" style={{ padding: 16 }}>
            <p className="small muted">Now placing</p>
            <h3 style={{ fontSize: 26 }}>{course.code}</h3>
            <p className="small" style={{ marginTop: 6 }}>{course.estimate} students, {course.duration} hours. Fits {step.halls} {step.halls === 1 ? "hall" : "halls"}, shares students with {problem.conflicts.filter(([i, j]) => i === course.index || j === course.index).length} courses.</p>
            <p className="small muted" style={{ marginTop: 8 }}>{blocked} slots have no free hall that fits, {clashing} would put shared students together.</p>
          </div>
          <div className="panel" style={{ padding: 16, borderColor: chosen ? "var(--amber)" : "var(--coral)" }}>
            <p className="small muted">Decision</p>
            {chosen ? (
              <>
                <h3 style={{ fontSize: 22 }}>{problem.slots[step.slot].label.replace(" - ", ", ")}</h3>
                <p className="small" style={{ marginTop: 6 }}>{chosen.shared ? `${chosen.shared} shared students, the fewest possible.` : "No shared students."} {chosen.load} {chosen.load === 1 ? "exam is" : "exams are"} already there, the lowest load among {chosen.shared ? "those slots" : "clash-free slots"}. Hall reserved: {problem.rooms[step.room].name}.</p>
              </>
            ) : <p className="small" style={{ color: "var(--coral)" }}>No slot has a free hall that fits. The course stays unplaced.</p>}
          </div>
        </div>
      )}

      {step && (
        <div className="row small">
          <span className="muted">Next in line:</span>
          {steps.slice(k + 1, k + 7).map((s) => <span key={s.course} className="chip">{problem.courses[s.course].code}, {s.halls} {s.halls === 1 ? "hall" : "halls"}</span>)}
        </div>
      )}

      {summary && (
        <div className="stat-line">
          <div><span className="v">{steps.filter((s) => s.slot >= 0).length}</span><span className="k">courses placed</span></div>
          <div><span className="v">{summary.conflicts}</span><span className="k">clashes</span></div>
          <div><span className="v">{summary.gaps}</span><span className="k">gaps</span></div>
          <div><span className="v">{summary.fitness}</span><span className="k">fitness, the baseline every algorithm starts from</span></div>
        </div>
      )}
    </div>
  );
}

function GaDemo() {
  const [cut, setCut] = useState(9);
  const [rate, setRate] = useState(0.08);
  const [seed, setSeed] = useState(1);
  const rand = useMemo(() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }, []);
  const parents = useMemo(() => [Array.from({ length: 24 }, () => Math.floor(rand() * 63)), Array.from({ length: 24 }, () => Math.floor(rand() * 63))], [rand]);
  const mutations = useMemo(() => {
    let s = seed * 48271;
    const r = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
    return Array.from({ length: 24 }, () => (r() < rate ? Math.floor(r() * 63) : null));
  }, [seed, rate]);
  const child = [...parents[0].slice(0, cut), ...parents[1].slice(cut)].map((v, i) => (mutations[i] === null ? v : mutations[i]));
  const strip = (genes, from, mark) => (
    <div className="genes">
      {genes.map((g, i) => (
        <div key={i} className={`gene ${i === cut ? "cut" : ""} ${mark && mutations[i] !== null ? "mut" : ""}`} style={{ background: hue(g), opacity: from && from(i) ? 1 : 0.35 }} title={`Course ${i + 1}: slot ${g}`}>{g}</div>
      ))}
    </div>
  );
  return (
    <div className="stack" style={{ gap: 16 }}>
      <h3>Crossover and mutation on a 24-course timetable</h3>
      <div className="stack" style={{ gap: 6 }}><span className="small muted">Parent A</span>{strip(parents[0], (i) => i < cut)}</div>
      <div className="stack" style={{ gap: 6 }}><span className="small muted">Parent B</span>{strip(parents[1], (i) => i >= cut)}</div>
      <div className="stack" style={{ gap: 6 }}><span className="small muted">Child: A before the cut, B after it, red outline = mutated</span>{strip(child, () => true, true)}</div>
      <div className="grid-2">
        <div className="field"><label>Cut point: after course {cut}</label><input type="range" min={1} max={23} value={cut} onChange={(e) => setCut(Number(e.target.value))} /></div>
        <div className="field"><label>Mutation probability: {Math.round(rate * 100)}%</label><input type="range" min={0} max={0.3} step={0.01} value={rate} onChange={(e) => setRate(Number(e.target.value))} /></div>
      </div>
      <div><button className="btn small" onClick={() => setSeed((s) => s + 1)}>Mutate again</button></div>
    </div>
  );
}

function SaDemo() {
  const [iteration, setIteration] = useState(2000);
  const [delta, setDelta] = useState(1);
  const T = 1000 * Math.pow(0.9995, iteration);
  const p = Math.exp(-delta / T);
  const W = 560;
  const H = 180;
  const path = Array.from({ length: 101 }, (_, k) => {
    const it = (k / 100) * 15000;
    const t = 1000 * Math.pow(0.9995, it);
    const y = H - ((Math.log10(t) + 1) / 4) * H;
    return `${k === 0 ? "M" : "L"}${(k / 100) * W},${y}`;
  }).join(" ");
  const cx = (iteration / 15000) * W;
  const cy = H - ((Math.log10(T) + 1) / 4) * H;
  return (
    <div className="stack" style={{ gap: 16 }}>
      <h3>On the real timetable: how likely is a worse move to be kept?</h3>
      <svg viewBox={`0 0 ${W} ${H + 20}`} width="100%" role="img" aria-label="Temperature falling from 1000 to 0.55 over 15 000 iterations">
        <rect x={0} y={0} width={W / 3} height={H} fill="rgba(243,171,63,0.08)" />
        <rect x={(2 * W) / 3} y={0} width={W / 3} height={H} fill="rgba(82,209,190,0.08)" />
        <path d={path} fill="none" stroke="#f3ab3f" strokeWidth="3" />
        <circle cx={cx} cy={cy} r="7" fill="#e6edf3" />
        <text x={6} y={H + 16} fill="#6f8aa3" fontSize="12">iteration 0, T = 1000</text>
        <text x={W - 6} y={H + 16} fill="#6f8aa3" fontSize="12" textAnchor="end">15 000, T ≈ 0.55</text>
      </svg>
      <div className="grid-2">
        <div className="field"><label>Iteration {iteration.toLocaleString()}: temperature {T < 10 ? T.toFixed(2) : Math.round(T)}</label><input type="range" min={0} max={15000} step={100} value={iteration} onChange={(e) => setIteration(Number(e.target.value))} /></div>
        <div className="field"><label>Move is worse by Δ = {delta} {delta === 1 ? "(one gap)" : delta >= 100 ? "(a clash)" : ""}</label><input type="range" min={1} max={200} value={delta} onChange={(e) => setDelta(Number(e.target.value))} /></div>
      </div>
      <div className="stat-line">
        <div><span className="v">{(p * 100).toFixed(p < 0.01 ? 3 : 1)}%</span><span className="k">chance to keep the worse timetable</span></div>
        <div><span className="v">{T > 100 ? "Exploring" : T > 2 ? "Settling" : "Polishing"}</span><span className="k">search phase</span></div>
      </div>
    </div>
  );
}

function PsoDemo() {
  const [params, setParams] = useState({ wMax: 0.9, wMin: 0.4, c1: 1.5, c2: 1.5 });
  const [seed, setSeed] = useState(3);
  const set = (k) => (e) => setParams((p) => ({ ...p, [k]: Number(e.target.value) }));
  return (
    <div className="stack" style={{ gap: 16 }}>
      <h3>A swarm searching a landscape</h3>
      <p className="small muted">Purple particles look for the lowest point. The amber marker is the swarm’s best so far. Drag to orbit, then change the pulls and restart.</p>
      <div className="canvas-box" style={{ height: 380 }}><Swarm key={seed} params={params} seed={seed} /></div>
      <div className="grid-2">
        <div className="field"><label>Inertia at start: {params.wMax}</label><input type="range" min={0} max={1.2} step={0.05} value={params.wMax} onChange={set("wMax")} /></div>
        <div className="field"><label>Inertia at end: {params.wMin}</label><input type="range" min={0} max={1.2} step={0.05} value={params.wMin} onChange={set("wMin")} /></div>
        <div className="field"><label>Pull to own best, c1: {params.c1}</label><input type="range" min={0} max={4} step={0.1} value={params.c1} onChange={set("c1")} /></div>
        <div className="field"><label>Pull to swarm best, c2: {params.c2}</label><input type="range" min={0} max={4} step={0.1} value={params.c2} onChange={set("c2")} /></div>
      </div>
      <div><button className="btn small" onClick={() => setSeed((s) => s + 1)}>Restart with new particles</button></div>
      <p className="small dim">In the timetable, each particle has 419 dimensions instead of 2. Rounding to a slot is why PSO fits this problem less well: slot 12 is not close to slot 13 in any useful way.</p>
    </div>
  );
}

function MemeticDemo() {
  return (
    <div className="stack" style={{ gap: 12 }}>
      <h3>Where the memetic step fits</h3>
      <div className="row" style={{ gap: 10, alignItems: "stretch" }}>
        {["Select parents", "Crossover", "Mutate", "Local search: 20 moves", "Next generation"].map((s, i) => (
          <div key={s} className="row" style={{ gap: 10 }}>
            <div className="panel" style={{ padding: "12px 14px", borderColor: i === 3 ? "var(--coral)" : undefined }}><strong>{s}</strong></div>
            {i < 4 && <span className="muted">→</span>}
          </div>
        ))}
      </div>
      <p className="muted">The genetic part finds good regions; local search fixes the last gaps inside them. With the same 15 000 evaluations, this mix reached a perfect score in our runs.</p>
    </div>
  );
}

export default function AlgorithmDetails() {
  const { problem, results } = useStore();
  const [tab, setTab] = useState("GA");
  if (!problem) return <div className="empty">Loading</div>;
  const spec = ALGORITHMS[tab];
  const row = results?.summary.find((s) => s.algorithm === tab);
  const params = spec.params.length ? defaults(tab) : null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Algorithm details</h1>
          <p className="lede">How each method builds or improves a timetable, the settings used for the report, and a small experiment you can play with.</p>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {ORDER.map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            <span className="row" style={{ gap: 8 }}><i className="algo-swatch" style={{ background: ALGORITHMS[k].color }} />{ALGORITHMS[k].name}</span>
          </button>
        ))}
      </div>
      <div className="split" style={{ gridTemplateColumns: "minmax(0, 0.9fr) minmax(0, 1.3fr)" }}>
        <div className="stack" style={{ gap: 20 }}>
          <section className="panel">
            <h2>{spec.name}</h2>
            <p className="muted" style={{ marginBottom: 16 }}>{spec.blurb}</p>
            <ol className="steps">{STEPS[tab].map((s) => <li key={s}><span>{s}</span></li>)}</ol>
          </section>
          {row && (
            <section className="panel">
              <h3>In our experiment</h3>
              <div className="stat-line" style={{ marginTop: 12 }}>
                <div><span className="v">{row.best}</span><span className="k">best fitness</span></div>
                <div><span className="v">{row.mean}</span><span className="k">mean of 5 runs</span></div>
                <div><span className="v">{row.runtime === null ? "—" : `${row.runtime.toFixed(0)} s`}</span><span className="k">per run</span></div>
              </div>
            </section>
          )}
          {params && (
            <section className="panel">
              <h3>Settings used</h3>
              <table className="table" style={{ marginTop: 8 }}>
                <tbody>{spec.params.map((p) => <tr key={p.key}><td className="muted">{p.label}</td><td className="num">{String(params[p.key])}</td></tr>)}</tbody>
              </table>
            </section>
          )}
        </div>
        <section className="panel">
          {tab === "Greedy" && <GreedyDemo problem={problem} />}
          {tab === "GA" && <GaDemo />}
          {tab === "SA" && <div className="stack" style={{ gap: 28 }}><AnnealDemo /><hr className="rule" /><SaDemo /></div>}
          {tab === "PSO" && <PsoDemo />}
          {tab === "MA" && <div className="stack" style={{ gap: 28 }}><MemeticRace /><hr className="rule" /><MemeticDemo /></div>}
        </section>
      </div>
    </>
  );
}
