import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import HallPlan, { shortRoom } from "../three/HallPlan.jsx";
import SlotScrubber from "../components/SlotScrubber.jsx";
import TimetableSelect from "../components/TimetableSelect.jsx";
import { ConvergenceChart } from "../components/Charts.jsx";
import { evaluate, useStore, useTimetable } from "../store.jsx";
import { colorOf, labelOf } from "../algorithms.js";

export default function Dashboard() {
  const { problem, results, settings, courseIndex } = useStore();
  const [params, setParams] = useSearchParams();
  const source = params.get("source") || settings?.defaultTimetable || "best_overall";
  const rows = useTimetable(source);
  const [slot, setSlot] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    if (!playing || !problem) return;
    const t = setInterval(() => setSlot((s) => (s + 1) % problem.slots.length), 1700);
    return () => clearInterval(t);
  }, [playing, problem]);

  const counts = useMemo(() => {
    const c = problem ? problem.slots.map(() => 0) : [];
    (rows || []).forEach((r) => { if (r.slot >= 0 && r.slot < c.length) c[r.slot] += 1; });
    return c;
  }, [rows, problem]);

  useEffect(() => {
    if (rows && counts.length) setSlot(counts.indexOf(Math.max(...counts)));
  }, [rows]);

  const occupancy = useMemo(() => {
    const map = new Map();
    (rows || []).filter((r) => r.slot === slot && r.room).forEach((r) => map.set(r.room, { ...r, duration: courseIndex.get(r.course)?.duration, programmes: courseIndex.get(r.course)?.programmes || [] }));
    return map;
  }, [rows, slot, courseIndex]);

  const metrics = useMemo(() => (problem && rows ? evaluate(problem, rows) : null), [problem, rows]);

  if (!problem || !settings) return <div className="empty">Loading the exam halls</div>;

  const info = problem.slots[slot];
  const focus = hovered || selected;
  const room = focus && problem.rooms.find((r) => r.name === focus);
  const exam = focus && occupancy.get(focus);
  const ranked = results ? [...results.summary].sort((a, b) => a.best - b.best) : [];
  const winner = ranked[0];
  const threeHour = problem.rooms.filter((r) => r.threeHour).length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Exam hall plan</h1>
          <p className="lede">Every desk on campus, filled slot by slot from the chosen timetable. Drag to orbit, scroll to zoom, click a hall to inspect it.</p>
        </div>
        <div style={{ width: 300 }}>
          <TimetableSelect value={source} onChange={(v) => { setParams({ source: v }); setSelected(null); }} />
        </div>
      </div>

      <section className="hero" aria-label="3D exam hall plan">
        <HallPlan
          rooms={problem.rooms}
          occupancy={occupancy}
          selected={selected}
          hovered={hovered}
          onSelect={setSelected}
          onHover={setHovered}
          quality={settings.quality}
          autoRotate={settings.autoRotate}
          reduceMotion={settings.reduceMotion}
        />
        <div className="hero-overlay">
          <div className="hero-top">
            <div>
              <div className="slot-title">Day {info.day}, period {info.period}</div>
              <div className="slot-sub">{counts[slot]} exams sitting, {[...occupancy.values()].reduce((a, e) => a + Math.round(e.enrolment), 0)} students in {occupancy.size} halls</div>
            </div>
            {room && (
              <div className="inspector">
                <h3>{shortRoom(room.name)}</h3>
                <p className="small muted">{room.name}</p>
                <dl>
                  <dt>Capacity</dt><dd>{room.capMin} to {room.capMax}</dd>
                  <dt>3-hour exams</dt><dd>{room.threeHour ? "Allowed" : "Not allowed"}</dd>
                  <dt>This slot</dt><dd>{exam ? exam.course : "Free"}</dd>
                  {exam && <><dt>Students</dt><dd>{Math.round(exam.enrolment)}</dd></>}
                  {exam && <><dt>Desks used</dt><dd>{Math.round((exam.enrolment / room.capMax) * 100)}%</dd></>}
                  {exam && <><dt>Duration</dt><dd>{exam.duration} hours</dd></>}
                </dl>
              </div>
            )}
          </div>
          <SlotScrubber slots={problem.slots} value={slot} onChange={setSlot} counts={counts} playing={playing} onTogglePlay={() => setPlaying((p) => !p)} />
        </div>
      </section>

      <div className="titlebox">
        <div><div className="v">{problem.courses.length}</div><div className="k">exams to schedule</div></div>
        <div><div className="v">{problem.rooms.length}</div><div className="k">halls, {threeHour} fit 3-hour exams</div></div>
        <div><div className="v">{problem.slots.length}</div><div className="k">slots over 21 days</div></div>
        <div>
          <div className="v">{metrics ? metrics.fitness : "…"}</div>
          <div className="k">fitness of this timetable: {metrics ? `${metrics.conflicts} clashes, ${metrics.roomViolations} room problems, ${metrics.gaps} gaps` : ""}</div>
        </div>
      </div>

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head">
            <h2>Exams in this slot</h2>
            <Link className="small" to="/timetable">Open the full timetable</Link>
          </div>
          <div className="scroll" style={{ maxHeight: 320 }}>
            <table className="table">
              <thead><tr><th>Course</th><th>Hall</th><th className="num">Students</th><th className="num">Hours</th></tr></thead>
              <tbody>
                {[...occupancy.values()].sort((a, b) => b.enrolment - a.enrolment).map((e) => (
                  <tr key={e.course} className={`pick ${selected === e.room ? "selected" : ""}`} onClick={() => setSelected(e.room)}>
                    <td>{e.course}</td>
                    <td>{shortRoom(e.room)}</td>
                    <td className="num">{Math.round(e.enrolment)}</td>
                    <td className="num">{e.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Algorithm standings</h2>
            <Link className="small" to="/results">See all results</Link>
          </div>
          {ranked.map((s, i) => (
            <div key={s.algorithm} className="stack" style={{ gap: 6, marginBottom: 12 }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span className="row" style={{ gap: 8 }}>
                  <i className="algo-swatch" style={{ background: colorOf(s.algorithm) }} />
                  <strong>{labelOf(s.algorithm)}</strong>
                  {i === 0 && <span className="chip core">lowest fitness</span>}
                </span>
                <span className="muted small">best {s.best}, mean {s.mean}</span>
              </div>
              <div className="bar"><span style={{ width: `${Math.max(1.5, (s.best / 23) * 100)}%`, background: colorOf(s.algorithm) }} /></div>
            </div>
          ))}
          {winner && <p className="small muted">All methods keep 0 clashes and 0 room problems. They differ only in gaps.</p>}
        </section>
      </div>

      {results && (
        <section className="panel">
          <div className="panel-head">
            <h2>Convergence, best run of each algorithm</h2>
            <p>About 15 000 fitness evaluations each, same greedy start</p>
          </div>
          <ConvergenceChart history={results.history} />
        </section>
      )}
    </>
  );
}
