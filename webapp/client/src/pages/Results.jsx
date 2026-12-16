import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { ConvergenceChart, StripPlot } from "../components/Charts.jsx";
import { colorOf, labelOf, ALGORITHMS } from "../algorithms.js";
import { useStore } from "../store.jsx";

export default function Results() {
  const { results } = useStore();
  const [runs, setRuns] = useState([]);
  const [picked, setPicked] = useState(null);

  useEffect(() => { api.runs().then(setRuns); }, []);

  if (!results) return <div className="empty">Loading results</div>;
  if (!results.summary.length) return <div className="empty">No results yet. Run the full comparison from Optimization setup.</div>;

  const ranked = [...results.summary].sort((a, b) => a.best - b.best || a.mean - b.mean);
  const greedy = results.summary.find((s) => s.algorithm === "Greedy");
  const winner = ranked[0];
  const runHistory = picked ? picked.history.map((v, i) => ({ algorithm: picked.algorithm, evaluations: i, fitness: v })) : null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Optimization results</h1>
          <p className="lede">
            {ALGORITHMS[winner.algorithm]?.name || winner.algorithm} reaches the lowest fitness, {winner.best}, against {greedy ? greedy.best : "—"} for the greedy start.
            Every method keeps all hard rules, so the scores below count gaps only.
          </p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Leaderboard</h2>
          <p>5 runs per algorithm, seeds 11 to 55, about 15 000 evaluations each</p>
        </div>
        <div className="scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Rank</th><th>Algorithm</th><th className="num">Best</th><th className="num">Mean</th><th className="num">Worst</th>
                <th className="num">Mean runtime</th><th className="num">Clashes</th><th className="num">Room problems</th><th className="num">Gaps</th><th>Improvement on greedy</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((s, i) => (
                <tr key={s.algorithm}>
                  <td>{i + 1}</td>
                  <td><span className="row" style={{ gap: 8 }}><i className="algo-swatch" style={{ background: colorOf(s.algorithm) }} />{ALGORITHMS[s.algorithm]?.name || s.algorithm}</span></td>
                  <td className="num"><strong>{s.best}</strong></td>
                  <td className="num">{s.mean}</td>
                  <td className="num">{s.worst}</td>
                  <td className="num">{s.runtime === null ? "—" : `${s.runtime.toFixed(1)} s`}</td>
                  <td className="num">{s.conflicts}</td>
                  <td className="num">{s.roomViolations}</td>
                  <td className="num">{s.gaps}</td>
                  <td style={{ width: 180 }}>
                    {greedy && s.algorithm !== "Greedy" ? (
                      <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                        <div className="bar" style={{ flex: 1 }}><span style={{ width: `${((greedy.best - s.best) / greedy.best) * 100}%`, background: colorOf(s.algorithm) }} /></div>
                        <span className="small">{Math.round(((greedy.best - s.best) / greedy.best) * 100)}%</span>
                      </div>
                    ) : <span className="dim small">baseline</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head"><h2>Every run</h2><p>Dots are seeds, the white tick is the mean</p></div>
          <StripPlot summary={results.summary} runs={results.runs} />
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Convergence</h2><p>Best run of each algorithm</p></div>
          <ConvergenceChart history={results.history} height={260} greedy={greedy ? greedy.best : null} />
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Runs made in this app</h2>
          <p>Saved in webapp/server/runs</p>
        </div>
        {runs.length === 0 ? (
          <div className="empty">No runs yet. <Link to="/setup">Set up a run</Link> and it will appear here.</div>
        ) : (
          <div className="split" style={{ gridTemplateColumns: "minmax(0, 1.2fr) 1fr" }}>
            <div className="scroll" style={{ maxHeight: 360 }}>
              <table className="table">
                <thead><tr><th>When</th><th>Algorithm</th><th className="num">Seed</th><th className="num">Fitness</th><th className="num">Gaps</th><th className="num">Runtime</th><th /></tr></thead>
                <tbody>
                  {runs.map((r) => (
                    <tr key={r.id} className={`pick ${picked?.id === r.id ? "selected" : ""}`} onClick={() => setPicked(r)}>
                      <td>{new Date(r.createdAt).toLocaleString()}</td>
                      <td><span className="row" style={{ gap: 8 }}><i className="algo-swatch" style={{ background: colorOf(r.algorithm) }} />{labelOf(r.algorithm)}</span></td>
                      <td className="num">{r.seed}</td>
                      <td className="num"><strong>{r.fitness}</strong></td>
                      <td className="num">{r.gaps}</td>
                      <td className="num">{r.runtime.toFixed(1)} s</td>
                      <td><Link className="small" to={`/timetable?source=${encodeURIComponent(`run:${r.id}`)}`} onClick={(e) => e.stopPropagation()}>Timetable</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              {picked ? (
                <>
                  <p className="small muted" style={{ marginBottom: 8 }}>{labelOf(picked.algorithm)}, seed {picked.seed}: best fitness per step</p>
                  <ConvergenceChart history={runHistory} height={220} greedy={null} unit="steps" />
                </>
              ) : <div className="empty">Pick a run to see how it converged.</div>}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
