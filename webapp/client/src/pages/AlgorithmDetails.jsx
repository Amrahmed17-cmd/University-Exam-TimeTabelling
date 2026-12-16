import { useMemo, useState } from "react";
import { ALGORITHMS, ORDER, defaults } from "../algorithms.js";
import Swarm from "../three/Swarm.jsx";
import { useStore } from "../store.jsx";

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
  const ranked = useMemo(() => problem.courses.map((c) => ({
    ...c,
    halls: problem.rooms.filter((r) => r.capMin >= c.max && (c.duration !== 3 || r.threeHour)).length,
  })).sort((a, b) => a.halls - b.halls || b.conflictDegree - a.conflictDegree).slice(0, 10), [problem]);
  return (
    <div>
      <h3>The first ten courses greedy places</h3>
      <p className="small muted" style={{ margin: "6px 0 12px" }}>Computed from your data with the same ordering rule.</p>
      <table className="table">
        <thead><tr><th>Order</th><th>Course</th><th className="num">Halls it fits</th><th className="num">Shared students</th><th className="num">Hours</th></tr></thead>
        <tbody>
          {ranked.map((c, i) => (
            <tr key={c.code}><td>{i + 1}</td><td><strong>{c.code}</strong></td><td className="num">{c.halls}</td><td className="num">{Math.round(c.conflictDegree)}</td><td className="num">{c.duration}</td></tr>
          ))}
        </tbody>
      </table>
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
      <h3>How likely is a worse move to be kept?</h3>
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
          {tab === "SA" && <SaDemo />}
          {tab === "PSO" && <PsoDemo />}
          {tab === "MA" && <MemeticDemo />}
        </section>
      </div>
    </>
  );
}
