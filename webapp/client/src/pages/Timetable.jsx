import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TimetableSelect from "../components/TimetableSelect.jsx";
import { shortRoom } from "../three/HallPlan.jsx";
import { evaluate, useStore, useTimetable } from "../store.jsx";

export default function Timetable() {
  const { problem, settings, courseIndex } = useStore();
  const [params, setParams] = useSearchParams();
  const source = params.get("source") || settings?.defaultTimetable || "best_overall";
  const rows = useTimetable(source);
  const [programme, setProgramme] = useState("");
  const [query, setQuery] = useState("");
  const [room, setRoom] = useState("");
  const [open, setOpen] = useState(null);

  const metrics = useMemo(() => (problem && rows ? evaluate(problem, rows) : null), [problem, rows]);

  if (!problem || !rows || !metrics) return <div className="empty">Loading the timetable</div>;

  const days = [...new Set(problem.slots.map((s) => s.day))];
  const prog = programme === "" ? null : problem.programmes[Number(programme)];
  const members = prog ? new Set([...prog.core, ...prog.elective]) : null;
  const gapCells = prog ? metrics.gapsByProgramme[prog.id] : [];
  const q = query.trim().toLowerCase();
  const filtering = Boolean(members || q || room);
  const hit = (r) => (!members || members.has(r.course)) && (!q || r.course.toLowerCase().includes(q)) && (!room || r.room === room);
  const slotRows = (slotId) => (metrics.bySlot.get(slotId) || []).slice().sort((a, b) => b.enrolment - a.enrolment);

  const course = open && courseIndex.get(open.course);
  const partners = open ? problem.conflicts.filter(([i, j]) => i === course.index || j === course.index).map(([i, j, v]) => {
    const other = problem.courses[i === course.index ? j : i];
    const t = rows.find((r) => r.course === other.code);
    return { code: other.code, v, slot: t ? t.slot : null };
  }) : [];
  const worstProgrammes = metrics.gapsByProgramme.map((g, i) => ({ i, n: g.length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Exam timetable</h1>
          <p className="lede">
            {rows.length} exams over 21 days. Fitness {metrics.fitness}: {metrics.conflicts} clashes, {metrics.roomViolations} exams without a room, {metrics.gaps} gaps.
            Pick a programme to see its students’ exams and any idle period between them.
          </p>
        </div>
        <div style={{ width: 300 }}><TimetableSelect value={source} onChange={(v) => setParams({ source: v })} /></div>
      </div>

      <div className="row" style={{ gap: 16, alignItems: "flex-end" }}>
        <div className="field" style={{ width: 240 }}>
          <label htmlFor="prog">Programme</label>
          <select id="prog" className="select" value={programme} onChange={(e) => setProgramme(e.target.value)}>
            <option value="">All programmes</option>
            {problem.programmes.map((p) => <option key={p.id} value={p.id}>{p.name}{metrics.gapsByProgramme[p.id].length ? `, ${metrics.gapsByProgramme[p.id].length} gaps` : ""}</option>)}
          </select>
        </div>
        <div className="field" style={{ width: 200 }}>
          <label htmlFor="hall">Hall</label>
          <select id="hall" className="select" value={room} onChange={(e) => setRoom(e.target.value)}>
            <option value="">All halls</option>
            {problem.rooms.map((r) => <option key={r.name} value={r.name}>{shortRoom(r.name)}</option>)}
          </select>
        </div>
        <div className="field" style={{ width: 200 }}>
          <label htmlFor="q">Course</label>
          <input id="q" className="input" placeholder="e.g. AC001" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="legend" style={{ marginLeft: "auto" }}>
          <span><i className="algo-swatch" style={{ background: "var(--violet)" }} />3-hour exam</span>
          <span><i className="algo-swatch" style={{ background: "var(--amber)" }} />Matches the filter</span>
          <span><i className="algo-swatch" style={{ background: "repeating-linear-gradient(135deg, #ff7a6b 0 3px, transparent 3px 6px)" }} />Idle gap for the programme</span>
        </div>
      </div>

      {prog && (
        <div className="row small">
          <span className="muted">{prog.name} sits {rows.filter((r) => members.has(r.course)).length} exams{gapCells.length ? `, with ${gapCells.length} idle ${gapCells.length === 1 ? "period" : "periods"}` : ", with no idle periods"}:</span>
          {rows.filter((r) => members.has(r.course)).sort((a, b) => a.slot - b.slot).map((r) => (
            <button key={r.course} className={`chip ${prog.core.includes(r.course) ? "core" : "elective"}`} style={{ cursor: "pointer", background: "transparent" }} onClick={() => setOpen(r)}>
              {r.course}: day {problem.slots[r.slot]?.day}, period {problem.slots[r.slot]?.period}
            </button>
          ))}
        </div>
      )}

      {worstProgrammes.length > 0 && !prog && (
        <div className="row small">
          <span className="muted">Programmes with gaps:</span>
          {worstProgrammes.slice(0, 12).map((x) => (
            <button key={x.i} className="chip warn" style={{ cursor: "pointer", background: "transparent" }} onClick={() => setProgramme(String(x.i))}>{problem.programmes[x.i].name}: {x.n}</button>
          ))}
        </div>
      )}

      <div className="panel" style={{ padding: 0 }}>
        <div className="scroll" style={{ maxHeight: "70vh" }}>
          <div className="board">
            <div className="head" style={{ left: 0, zIndex: 3, position: "sticky" }} />
            {days.map((d) => <div key={d} className="head">Day {d}</div>)}
            {[1, 2, 3].map((p) => (
              <div key={p} style={{ display: "contents" }}>
                <div className="period">Period {p}</div>
                {days.map((d) => {
                  const s = problem.slots.find((x) => x.day === d && x.period === p);
                  const isGap = gapCells.some((g) => g.day === d && g.period === p);
                  return (
                    <div key={d} className={`cell ${isGap ? "gap" : ""}`}>
                      {isGap && <span className="gap-note">Idle period for {prog.name}</span>}
                      {slotRows(s.id).map((r) => {
                        const c = courseIndex.get(r.course);
                        const match = filtering && hit(r);
                        return (
                          <button key={r.course} className={`exam ${c?.duration === 3 ? "three" : ""} ${match ? "hit" : ""} ${filtering && !match ? "faded" : ""}`} onClick={() => setOpen(r)}>
                            <span>{r.course}</span>
                            <span className="room">{r.room ? shortRoom(r.room).replace("Room ", "R") : "no room"}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {open && course && (
        <aside className="drawer" aria-label={`Details for ${open.course}`}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2>{open.course}</h2>
            <button className="btn small" onClick={() => setOpen(null)}>Close</button>
          </div>
          <dl className="stack" style={{ marginTop: 16 }}>
            <div className="row" style={{ justifyContent: "space-between" }}><dt className="muted">Slot</dt><dd>{problem.slots[open.slot]?.label}</dd></div>
            <div className="row" style={{ justifyContent: "space-between" }}><dt className="muted">Hall</dt><dd>{open.room || "No suitable hall"}</dd></div>
            <div className="row" style={{ justifyContent: "space-between" }}><dt className="muted">Students</dt><dd>{course.estimate} (range {course.range})</dd></div>
            <div className="row" style={{ justifyContent: "space-between" }}><dt className="muted">Length</dt><dd>{course.duration} hours</dd></div>
          </dl>
          <h3 style={{ marginTop: 24 }}>Programmes</h3>
          <div className="row" style={{ gap: 6, marginTop: 8 }}>
            {course.programmes.map((pid) => {
              const p = problem.programmes[pid];
              const kind = p.core.includes(open.course) ? "core" : "elective";
              return <button key={pid} className={`chip ${kind}`} style={{ background: "transparent", cursor: "pointer" }} onClick={() => { setProgramme(String(pid)); setOpen(null); }}>{p.name}, {kind}</button>;
            })}
          </div>
          <h3 style={{ marginTop: 24 }}>Shares students with {partners.length} courses</h3>
          <p className="small muted" style={{ margin: "6px 0 10px" }}>None of them may sit in the same slot.</p>
          <table className="table">
            <thead><tr><th>Course</th><th className="num">Shared</th><th>Its slot</th></tr></thead>
            <tbody>
              {partners.sort((a, b) => b.v - a.v).map((p) => (
                <tr key={p.code}>
                  <td>{p.code}</td>
                  <td className="num">{p.v}</td>
                  <td className={p.slot === open.slot ? "" : "muted"} style={p.slot === open.slot ? { color: "var(--coral)" } : undefined}>{problem.slots[p.slot]?.label}{p.slot === open.slot ? ", clash" : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ marginTop: 20 }}><Link to={`/?source=${encodeURIComponent(source)}`}>See the halls in 3D</Link></p>
        </aside>
      )}
    </>
  );
}
