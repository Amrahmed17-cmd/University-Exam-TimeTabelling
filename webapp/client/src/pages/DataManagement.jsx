import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../store.jsx";
import { api, streamJob } from "../api.js";
import { shortRoom } from "../three/HallPlan.jsx";

const TABS = ["Courses", "Halls", "Programmes", "Shared students", "Time slots"];

function Courses({ problem }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState({ key: "code", dir: 1 });
  const [duration, setDuration] = useState("all");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return problem.courses
      .filter((c) => !q || c.code.toLowerCase().includes(q))
      .filter((c) => duration === "all" || String(c.duration) === duration)
      .map((c) => ({ ...c, nProg: c.programmes.length }))
      .sort((a, b) => (a[sort.key] > b[sort.key] ? 1 : a[sort.key] < b[sort.key] ? -1 : 0) * sort.dir);
  }, [problem, query, sort, duration]);
  const maxEnrol = Math.max(...problem.courses.map((c) => c.max));
  const head = (key, label, num) => (
    <th className={`sort ${num ? "num" : ""}`} onClick={() => setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }))}>
      {label}{sort.key === key ? (sort.dir > 0 ? " ▲" : " ▼") : ""}
    </th>
  );
  return (
    <div className="stack">
      <div className="row">
        <input className="input" placeholder="Search a course code" value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: 240 }} aria-label="Search courses" />
        <div className="segmented" role="group" aria-label="Exam length">
          {[["all", "All"], ["2", "2-hour"], ["3", "3-hour"]].map(([v, l]) => (
            <button key={v} className={duration === v ? "on" : ""} onClick={() => setDuration(v)}>{l}</button>
          ))}
        </div>
        <span className="muted small">{rows.length} of {problem.courses.length} courses</span>
      </div>
      <div className="scroll" style={{ maxHeight: 560 }}>
        <table className="table">
          <thead>
            <tr>
              {head("code", "Course")}
              {head("estimate", "Students (estimate)", true)}
              <th>Enrolment range</th>
              {head("duration", "Hours", true)}
              {head("nProg", "Programmes", true)}
              {head("conflictDegree", "Shared students, total", true)}
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.code}>
                <td><strong>{c.code}</strong></td>
                <td className="num">{c.estimate}</td>
                <td style={{ width: 200 }}>
                  <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                    <div className="bar" style={{ flex: 1 }}><span style={{ left: `${(c.min / maxEnrol) * 100}%`, width: `${Math.max(1, ((c.max - c.min) / maxEnrol) * 100)}%`, background: "var(--mint)" }} /></div>
                    <span className="small muted" style={{ width: 64 }}>{c.range}</span>
                  </div>
                </td>
                <td className="num">{c.duration}</td>
                <td className="num">{c.nProg}</td>
                <td className="num">{Math.round(c.conflictDegree)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DeskGrid({ cap }) {
  const cols = Math.ceil(Math.sqrt(cap * 1.5));
  const rows = Math.ceil(cap / cols);
  const size = 4;
  return (
    <svg viewBox={`0 0 ${cols * size} ${rows * size}`} width="100%" height="64" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {Array.from({ length: cap }, (_, k) => (
        <rect key={k} x={(k % cols) * size + 0.6} y={Math.floor(k / cols) * size + 0.6} width={size - 1.2} height={size - 1.2} fill="#3b6a96" />
      ))}
    </svg>
  );
}

function Halls({ problem }) {
  const usage = useMemo(() => {
    const m = new Map();
    problem.rooms.forEach((r) => m.set(r.name, problem.courses.filter((c) => c.max <= r.capMin && (c.duration !== 3 || r.threeHour)).length));
    return m;
  }, [problem]);
  return (
    <div className="grid-3">
      {problem.rooms.map((r) => (
        <div key={r.name} className="panel" style={{ padding: 16 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h3>{shortRoom(r.name)}</h3>
            <span className={`chip ${r.threeHour ? "core" : ""}`}>{r.threeHour ? "3-hour exams" : "2-hour only"}</span>
          </div>
          <p className="small muted" style={{ margin: "4px 0 10px" }}>{r.capMin} to {r.capMax} desks. {usage.get(r.name)} courses fit here.</p>
          <DeskGrid cap={r.capMax} />
        </div>
      ))}
    </div>
  );
}

function Programmes({ problem }) {
  const [query, setQuery] = useState("");
  const faculties = [...new Set(problem.programmes.map((p) => p.faculty))];
  const q = query.trim().toLowerCase();
  const match = (p) => !q || p.name.toLowerCase().includes(q) || [...p.core, ...p.elective].some((c) => c.toLowerCase().includes(q));
  return (
    <div className="stack">
      <input className="input" placeholder="Search a programme or course" value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: 280 }} aria-label="Search programmes" />
      {faculties.map((f) => {
        const list = problem.programmes.filter((p) => p.faculty === f && match(p));
        if (!list.length) return null;
        return (
          <div key={f} className="stack">
            <h3>Faculty {f.replace("F", "")}</h3>
            {list.map((p) => (
              <div key={p.id} className="row" style={{ alignItems: "flex-start", borderTop: "1px solid var(--line-soft)", paddingTop: 10 }}>
                <strong style={{ width: 120 }}>{p.name}</strong>
                <div className="row" style={{ flex: 1, gap: 6 }}>
                  {p.core.map((c) => <span key={c} className="chip core">{c}</span>)}
                  {p.elective.map((c) => <span key={c} className="chip elective">{c}</span>)}
                </div>
              </div>
            ))}
          </div>
        );
      })}
      <div className="legend"><span><i className="chip core">core</i></span><span><i className="chip elective">elective</i></span></div>
    </div>
  );
}

function SharedStudents({ problem }) {
  const canvas = useRef();
  const [hover, setHover] = useState(null);
  const [focus, setFocus] = useState(null);
  const n = problem.courses.length;
  const order = useMemo(() => {
    const first = problem.courses.map((c) => (c.programmes.length ? Math.min(...c.programmes) : 1e6));
    return [...problem.courses.keys()].sort((a, b) => first[a] - first[b] || a - b);
  }, [problem]);
  const pos = useMemo(() => { const p = new Array(n); order.forEach((c, i) => { p[c] = i; }); return p; }, [order, n]);
  const lookup = useMemo(() => { const m = new Map(); problem.conflicts.forEach(([i, j, v]) => { m.set(`${i}-${j}`, v); m.set(`${j}-${i}`, v); }); return m; }, [problem]);
  const max = Math.max(...problem.conflicts.map((c) => c[2]));

  useEffect(() => {
    const ctx = canvas.current.getContext("2d");
    const size = canvas.current.width;
    const cell = size / n;
    ctx.fillStyle = "#0a1a2a";
    ctx.fillRect(0, 0, size, size);
    problem.conflicts.forEach(([i, j, v]) => {
      const t = Math.sqrt(v / max);
      ctx.fillStyle = `rgba(${Math.round(82 + 161 * t)}, ${Math.round(209 - 38 * t)}, ${Math.round(190 - 127 * t)}, ${0.35 + 0.65 * t})`;
      ctx.fillRect(pos[i] * cell, pos[j] * cell, Math.max(cell, 1.2), Math.max(cell, 1.2));
      ctx.fillRect(pos[j] * cell, pos[i] * cell, Math.max(cell, 1.2), Math.max(cell, 1.2));
    });
    if (focus !== null) {
      ctx.strokeStyle = "rgba(230,237,243,0.7)";
      ctx.lineWidth = 1;
      ctx.strokeRect(0, pos[focus] * cell, size, cell);
      ctx.strokeRect(pos[focus] * cell, 0, cell, size);
    }
  }, [problem, pos, max, n, focus]);

  const onMove = (e) => {
    const rect = canvas.current.getBoundingClientRect();
    const a = Math.floor(((e.clientX - rect.left) / rect.width) * n);
    const b = Math.floor(((e.clientY - rect.top) / rect.height) * n);
    if (a < 0 || b < 0 || a >= n || b >= n) return setHover(null);
    const i = order[a];
    const j = order[b];
    setHover({ i, j, v: lookup.get(`${i}-${j}`) || 0 });
  };

  const partners = focus === null ? [] : problem.conflicts.filter(([i, j]) => i === focus || j === focus).map(([i, j, v]) => ({ code: problem.courses[i === focus ? j : i].code, v })).sort((a, b) => b.v - a.v);

  return (
    <div className="split" style={{ gridTemplateColumns: "minmax(0, 620px) 1fr" }}>
      <div className="canvas-box">
        <canvas ref={canvas} width={838} height={838} style={{ width: "100%", aspectRatio: "1", display: "block", cursor: "crosshair" }}
          onMouseMove={onMove} onMouseLeave={() => setHover(null)} onClick={() => hover && setFocus(hover.i)} aria-label="Matrix of students shared between every pair of courses" />
      </div>
      <div className="stack">
        <p className="muted">Each dot is a pair of courses that share students. Courses are grouped by programme, so programmes show up as squares on the diagonal. Brighter means more shared students. Click a dot to list a course’s partners.</p>
        <div className="panel">
          {hover ? (
            <p><strong>{problem.courses[hover.i].code}</strong> and <strong>{problem.courses[hover.j].code}</strong>: {hover.i === hover.j ? "same course" : `${hover.v} shared students`}</p>
          ) : <p className="muted">Point at the matrix to read a pair.</p>}
        </div>
        {focus !== null && (
          <div className="panel">
            <div className="panel-head"><h3>{problem.courses[focus].code} shares students with {partners.length} courses</h3><button className="btn small" onClick={() => setFocus(null)}>Clear</button></div>
            <div className="row" style={{ gap: 6 }}>
              {partners.map((p) => <span key={p.code} className="chip">{p.code}: {p.v}</span>)}
            </div>
          </div>
        )}
        <p className="small dim">{problem.conflicts.length} course pairs share students. Shared students = smaller enrolment × 1.00 (core–core), 0.50 (core–elective) or 0.25 (elective–elective).</p>
      </div>
    </div>
  );
}

function TimeSlots({ problem }) {
  const days = [...new Set(problem.slots.map((s) => s.day))];
  return (
    <div className="scroll">
      <div style={{ display: "grid", gridTemplateColumns: `80px repeat(${days.length}, minmax(40px, 1fr))`, gap: 4, minWidth: 900 }}>
        <span />
        {days.map((d) => <span key={d} className="small muted" style={{ textAlign: "center" }}>Day {d}</span>)}
        {[1, 2, 3].map((p) => (
          <div key={p} style={{ display: "contents" }}>
            <span className="small muted">Period {p}</span>
            {days.map((d) => {
              const s = problem.slots.find((x) => x.day === d && x.period === p);
              return <div key={d} title={s.label} style={{ border: "1px solid var(--line)", padding: "8px 0", textAlign: "center", fontSize: 12 }}>{s.id}</div>;
            })}
          </div>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 12 }}>Slot numbers are what the algorithms store for each course: slot = (day − 1) × 3 + period − 1.</p>
    </div>
  );
}

export default function DataManagement() {
  const { problem, refreshProblem } = useStore();
  const [tab, setTab] = useState(TABS[0]);
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState(false);

  const rebuild = () => {
    setBusy(true);
    setLog(["Reading the Excel file and rebuilding the problem model…"]);
    api.rebuild().then(({ id }) => streamJob(id, (e) => {
      if (e.type === "log") setLog((l) => [...l, e.line]);
      if (e.type === "error") setLog((l) => [...l, e.message]);
      if (e.type === "end") { setBusy(false); setLog((l) => [...l, e.code === 0 ? "Done. The data below is up to date." : "Rebuild stopped."]); refreshProblem(); }
    }));
  };

  if (!problem) return <div className="empty">Loading data</div>;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Data management</h1>
          <p className="lede">The problem as the algorithms see it, read from COMPLETE EXAMINATION TIMETABLE.xlsx: {problem.courses.length} courses, {problem.rooms.length} halls, {problem.programmes.length} programme groups and {problem.slots.length} slots.</p>
        </div>
        <button className="btn" onClick={rebuild} disabled={busy}>{busy ? "Rebuilding…" : "Rebuild from the Excel file"}</button>
      </div>
      {log.length > 0 && <div className="console" style={{ height: 120 }}>{log.join("\n")}</div>}
      <div className="tabs" role="tablist">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      <section>
        {tab === "Courses" && <Courses problem={problem} />}
        {tab === "Halls" && <Halls problem={problem} />}
        {tab === "Programmes" && <Programmes problem={problem} />}
        {tab === "Shared students" && <SharedStudents problem={problem} />}
        {tab === "Time slots" && <TimeSlots problem={problem} />}
      </section>
      {problem.unmatched.length > 0 && (
        <p className="small dim">{problem.unmatched.length} programme courses have no exam entry in the course sheet and are left out: {problem.unmatched.join(", ")}.</p>
      )}
    </>
  );
}
