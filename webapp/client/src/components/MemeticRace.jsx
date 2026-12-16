import { useEffect, useMemo, useRef, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const COURSES = 80;
const DAYS = 5;
const SLOTS = DAYS * 3;
const PROGRAMMES = 30;
const PER = 8;
const BUDGET = 4000;
const HUES = [172, 36, 252, 8, 205];
const slotColor = (v) => `hsl(${HUES[Math.floor(v / 3)]}, 62%, ${44 + (v % 3) * 14}%)`;

const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const makeProblem = (seed) => {
  const r = rng(seed);
  const programmes = Array.from({ length: PROGRAMMES }, () => {
    const set = new Set();
    while (set.size < PER) set.add(Math.floor(r() * COURSES));
    return [...set];
  });
  const pairs = new Set();
  programmes.forEach((p) => p.forEach((a) => p.forEach((b) => { if (a < b) pairs.add(a * 1000 + b); })));
  const edges = [...pairs].map((x) => [Math.floor(x / 1000), x % 1000]);
  const degree = new Array(COURSES).fill(0);
  edges.forEach(([i, j]) => { degree[i] += 1; degree[j] += 1; });
  const greedy = new Array(COURSES).fill(-1);
  const load = new Array(SLOTS).fill(0);
  [...Array(COURSES).keys()].sort((a, b) => degree[b] - degree[a]).forEach((c) => {
    let best = 0;
    let bestCost = Infinity;
    for (let k = 0; k < SLOTS; k++) {
      const clash = edges.reduce((a, [i, j]) => a + ((i === c && greedy[j] === k) || (j === c && greedy[i] === k) ? 1 : 0), 0);
      const cost = clash * 100000 + load[k];
      if (cost < bestCost) { bestCost = cost; best = k; }
    }
    greedy[c] = best;
    load[best] += 1;
  });
  return { programmes, edges, greedy };
};

const score = (problem, s) => {
  let clashes = 0;
  problem.edges.forEach(([i, j]) => { if (s[i] === s[j]) clashes += 1; });
  let gaps = 0;
  problem.programmes.forEach((p) => {
    const days = new Map();
    p.forEach((c) => {
      const d = Math.floor(s[c] / 3);
      if (!days.has(d)) days.set(d, new Set());
      days.get(d).add(s[c] % 3);
    });
    days.forEach((set) => {
      const a = [...set].sort((x, y) => x - y);
      for (let k = 0; k < a.length - 1; k++) gaps += a[k + 1] - a[k] - 1;
    });
  });
  return clashes * 100 + gaps;
};

const createRun = (problem, seed, memetic) => {
  const r = rng(seed);
  const size = memetic ? 8 : 30;
  const mutation = memetic ? 0.01 : 0.02;
  const run = { evals: 0, history: [], lastChild: null, polished: [], generation: 0 };
  const evaluate = (s) => { run.evals += 1; return score(problem, s); };
  run.pop = Array.from({ length: size }, () => Array.from({ length: COURSES }, () => Math.floor(r() * SLOTS))).map((s) => ({ s, f: evaluate(s) }));
  run.pop[0] = { s: [...problem.greedy], f: evaluate(problem.greedy) };
  run.best = run.pop.reduce((a, b) => (b.f < a.f ? b : a));
  run.history.push({ evals: run.evals, best: run.best.f });
  const tour = () => { let w = null; for (let k = 0; k < 3; k++) { const c = run.pop[Math.floor(r() * run.pop.length)]; if (!w || c.f < w.f) w = c; } return w.s; };
  run.step = () => {
    const ranked = [...run.pop].sort((a, b) => a.f - b.f);
    const next = [{ s: [...ranked[0].s], f: ranked[0].f }];
    while (next.length < size) {
      const a = tour();
      const b = tour();
      let child = [...a];
      if (r() < 0.8) { const cut = 1 + Math.floor(r() * (COURSES - 1)); child = [...a.slice(0, cut), ...b.slice(cut)]; }
      child = child.map((v) => (r() < mutation ? Math.floor(r() * SLOTS) : v));
      let f = evaluate(child);
      const changed = [];
      if (memetic) {
        for (let m = 0; m < 20; m++) {
          const i = Math.floor(r() * COURSES);
          const trial = [...child];
          trial[i] = Math.floor(r() * SLOTS);
          const tf = evaluate(trial);
          if (tf < f) { child = trial; f = tf; changed.push(i); }
        }
      }
      next.push({ s: child, f });
      if (!memetic || changed.length || !run.lastChild) { run.lastChild = child; run.polished = changed; }
    }
    run.pop = next;
    run.generation += 1;
    const best = next.reduce((a, b) => (b.f < a.f ? b : a));
    if (best.f < run.best.f) run.best = best;
    run.history.push({ evals: run.evals, best: run.best.f });
  };
  return run;
};

function Strips({ run, title, color, memetic }) {
  const rows = [...run.pop].sort((a, b) => a.f - b.f).slice(0, 8);
  return (
    <div className="race-lane">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="row" style={{ gap: 8 }}><i className="algo-swatch" style={{ background: color }} /><strong>{title}</strong></span>
        <span className="small muted">generation {run.generation}</span>
      </div>
      <div className="race-score" style={{ color }}>{run.best.f}</div>
      <span className="small muted">best cost{run.best.f === 0 ? ": a perfect timetable" : `, ${run.best.f >= 100 ? "with clashes" : "all idle gaps"}`}</span>
      <div className="stack" style={{ gap: 3, marginTop: 10 }}>
        {rows.map((p, i) => (
          <div key={i} className="dna">
            {p.s.map((v, g) => <span key={g} style={{ background: slotColor(v) }} />)}
            <b>{p.f}</b>
          </div>
        ))}
      </div>
      {memetic && run.lastChild && (
        <div className="stack" style={{ gap: 4, marginTop: 10 }}>
          <span className="small muted">Last child after local search, outlined genes were improved</span>
          <div className="dna polished">
            {run.lastChild.map((v, g) => <span key={g} className={run.polished.includes(g) ? "hit" : ""} style={{ background: slotColor(v) }} />)}
          </div>
        </div>
      )}
    </div>
  );
}

export default function MemeticRace() {
  const [seed, setSeed] = useState(7);
  const problem = useMemo(() => makeProblem(seed), [seed]);
  const runs = useRef(null);
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(false);

  if (!runs.current || runs.current.seed !== seed) {
    runs.current = { seed, ga: createRun(problem, seed * 3 + 1, false), ma: createRun(problem, seed * 3 + 2, true), target: 0 };
  }

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      const R = runs.current;
      if (R.target >= BUDGET) { setPlaying(false); return; }
      R.target += 40;
      while (R.ga.evals < R.target) R.ga.step();
      while (R.ma.evals < R.target) R.ma.step();
      setTick((t) => t + 1);
    }, 110);
    return () => clearInterval(id);
  }, [playing, seed]);

  const R = runs.current;
  const data = useMemo(() => {
    const merge = new Map();
    R.ga.history.forEach((h) => merge.set(h.evals, { evals: h.evals, ga: h.best }));
    R.ma.history.forEach((h) => merge.set(h.evals, { ...(merge.get(h.evals) || { evals: h.evals }), ma: h.best }));
    return [...merge.values()].sort((a, b) => a.evals - b.evals);
  }, [tick, seed]);

  const finished = R.target >= BUDGET;
  const restart = () => { runs.current = null; setTick((t) => t + 1); setPlaying(true); };
  const winner = R.ma.best.f < R.ga.best.f ? "Memetic" : R.ga.best.f < R.ma.best.f ? "GA" : null;

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div>
        <h3>Race: plain GA against the Memetic Algorithm</h3>
        <p className="small muted" style={{ marginTop: 4 }}>
          A small copy of our problem: {COURSES} courses, {PROGRAMMES} programmes, {DAYS} days of 3 periods. Both start from the same greedy timetable (cost {score(problem, problem.greedy)}) with the same budget of {BUDGET.toLocaleString()} evaluations and the report’s settings.
          Each strip is one timetable: colour = day, shade = period. Cost = 100 per clash + 1 per idle gap.
        </p>
      </div>
      <div className="row">
        <button className="btn small primary" onClick={() => (finished ? restart() : setPlaying((p) => !p))}>
          {finished ? "Race again" : playing ? "Pause" : R.target === 0 ? "Start the race" : "Resume"}
        </button>
        <button className="btn small" onClick={() => { setPlaying(false); setSeed((s) => s + 1); }}>New problem</button>
        <span className="small muted">{Math.min(R.target, BUDGET).toLocaleString()} of {BUDGET.toLocaleString()} evaluations used</span>
      </div>
      <div className="bar" style={{ height: 4 }}><span style={{ width: `${(Math.min(R.target, BUDGET) / BUDGET) * 100}%`, background: "var(--amber)" }} /></div>
      <div className="grid-2">
        <Strips run={R.ga} title="Genetic Algorithm, 30 timetables" color="#52d1be" />
        <Strips run={R.ma} title="Memetic, 8 timetables + local search" color="#ff7a6b" memetic />
      </div>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -14 }}>
          <CartesianGrid stroke="#183552" />
          <XAxis dataKey="evals" type="number" domain={[0, BUDGET]} stroke="#6f8aa3" fontSize={12} tickLine={false} />
          <YAxis stroke="#6f8aa3" fontSize={12} tickLine={false} allowDecimals={false} domain={[0, Math.max(5, score(problem, problem.greedy) + 2)]} />
          <ReferenceLine y={score(problem, problem.greedy)} stroke="#9bb2c6" strokeDasharray="5 5" />
          <Tooltip contentStyle={{ background: "#102840", border: "1px solid #22456a", color: "#e6edf3", fontSize: 13 }} labelFormatter={(v) => `${v} evaluations`} />
          <Line dataKey="ga" name="GA best" type="stepAfter" stroke="#52d1be" strokeWidth={2.5} dot={false} connectNulls isAnimationActive={false} />
          <Line dataKey="ma" name="Memetic best" type="stepAfter" stroke="#ff7a6b" strokeWidth={2.5} dot={false} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      {finished && (
        <p className="race-verdict">
          {winner ? `${winner} wins this race, ${Math.min(R.ga.best.f, R.ma.best.f)} against ${Math.max(R.ga.best.f, R.ma.best.f)}.` : `A tie at ${R.ga.best.f}.`}{" "}
          On the real problem the same idea took the Memetic Algorithm to 0 gaps, against 10 for the GA.
        </p>
      )}
    </div>
  );
}
