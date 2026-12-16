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
  const map = useRef();
  const n = problem.courses.length;
  const usable = useMemo(() => problem.programmes.filter((p) => p.core.length + p.elective.length >= 2).sort((a, b) => (b.core.length + b.elective.length) - (a.core.length + a.elective.length)), [problem]);
  const [progId, setProgId] = useState(() => {
    const mixed = usable.find((p) => p.core.length >= 3 && p.elective.length >= 2);
    return (mixed || usable[0]).id;
  });
  const [query, setQuery] = useState("");
  const [cell, setCell] = useState(null);
  const [focusCourse, setFocusCourse] = useState(null);

  const lookup = useMemo(() => { const m = new Map(); problem.conflicts.forEach(([i, j, v]) => { m.set(`${i}-${j}`, v); m.set(`${j}-${i}`, v); }); return m; }, [problem]);
  const index = useMemo(() => new Map(problem.courses.map((c) => [c.code, c])), [problem]);
  const order = useMemo(() => {
    const first = problem.courses.map((c) => (c.programmes.length ? Math.min(...c.programmes) : 1e6));
    return [...problem.courses.keys()].sort((a, b) => first[a] - first[b] || a - b);
  }, [problem]);
  const pos = useMemo(() => { const p = new Array(n); order.forEach((c, i) => { p[c] = i; }); return p; }, [order, n]);
  const max = useMemo(() => Math.max(...problem.conflicts.map((c) => c[2])), [problem]);

  const prog = problem.programmes[progId];
  const members = [...prog.core.map((c) => ({ code: c, kind: "core" })), ...prog.elective.map((c) => ({ code: c, kind: "elective" }))].map((m) => ({ ...m, course: index.get(m.code) }));
  const size = Math.min(46, Math.floor(620 / members.length));

  useEffect(() => {
    const ctx = map.current.getContext("2d");
    const S = map.current.width;
    const c = S / n;
    ctx.fillStyle = "#0a1a2a";
    ctx.fillRect(0, 0, S, S);
    problem.conflicts.forEach(([i, j, v]) => {
      const t = Math.sqrt(v / max);
      ctx.fillStyle = `rgba(82, 209, 190, ${0.35 + 0.65 * t})`;
      ctx.fillRect(pos[i] * c, pos[j] * c, Math.max(c, 1.5), Math.max(c, 1.5));
      ctx.fillRect(pos[j] * c, pos[i] * c, Math.max(c, 1.5), Math.max(c, 1.5));
    });
    ctx.fillStyle = "rgba(243, 171, 63, 0.9)";
    members.forEach((m) => {
      const k = pos[m.course.index] * c;
      ctx.fillRect(k, 0, Math.max(c, 2), 6);
      ctx.fillRect(0, k, 6, Math.max(c, 2));
    });
    members.forEach((a) => members.forEach((b) => {
      if (a === b) return;
      ctx.fillRect(pos[a.course.index] * c - 1.5, pos[b.course.index] * c - 1.5, 4, 4);
    }));
  }, [problem, pos, max, n, progId]);

  const pickFromMap = (e) => {
    const rect = map.current.getBoundingClientRect();
    const a = Math.floor(((e.clientX - rect.left) / rect.width) * n);
    const course = problem.courses[order[Math.max(0, Math.min(n - 1, a))]];
    if (course.programmes.length) { setProgId(course.programmes[0]); setFocusCourse(course.code); setCell(null); }
  };

  const findCourse = (code) => {
    setQuery(code);
    const c = index.get(code.trim().toUpperCase());
    if (c && c.programmes.length) { setProgId(c.programmes[0]); setFocusCourse(c.code); setCell(null); }
  };

  const ratio = (a, b) => (a.kind === "core" && b.kind === "core" ? 1 : a.kind === "elective" && b.kind === "elective" ? 0.25 : 0.5);
  const shade = (v) => {
    const t = Math.sqrt(v / max);
    return `rgb(${Math.round(18 + 64 * t)}, ${Math.round(48 + 161 * t)}, ${Math.round(75 + 115 * t)})`;
  };
  const focus = focusCourse ? index.get(focusCourse) : null;
  const partners = focus ? problem.conflicts.filter(([i, j]) => i === focus.index || j === focus.index).map(([i, j, v]) => ({ code: problem.courses[i === focus.index ? j : i].code, v })).sort((a, b) => b.v - a.v) : [];
  const explain = cell && (() => {
    const a = members[cell.r];
    const b = members[cell.c];
    const v = lookup.get(`${a.course.index}-${b.course.index}`) || 0;
    const mine = Math.min(a.course.estimate, b.course.estimate) * ratio(a, b);
    return { a, b, v, mine };
  })();

  return (
    <div className="shared">
      <div className="stack" style={{ gap: 14 }}>
        <div className="field">
          <label htmlFor="sp-prog">Programme</label>
          <select id="sp-prog" className="select" value={progId} onChange={(e) => { setProgId(Number(e.target.value)); setCell(null); setFocusCourse(null); }}>
            {usable.map((p) => <option key={p.id} value={p.id}>{p.name}: {p.core.length} core, {p.elective.length} elective</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="sp-find">Find a course</label>
          <input id="sp-find" className="input" list="sp-codes" placeholder="e.g. MG206" value={query} onChange={(e) => findCourse(e.target.value)} />
          <datalist id="sp-codes">{problem.courses.filter((c) => c.programmes.length).map((c) => <option key={c.code} value={c.code} />)}</datalist>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <span className="small muted">Map of all {n} courses. Amber dots are the pairs shown on the right. Click anywhere to jump to that part of the map.</span>
          <canvas ref={map} width={600} height={600} onClick={pickFromMap} style={{ width: "100%", aspectRatio: "1", border: "1px solid var(--line)", cursor: "pointer", display: "block" }} aria-label="Overview of all shared-student pairs" />
        </div>
        <p className="small dim">{problem.conflicts.length} course pairs share students in total.</p>
      </div>

      <div className="stack" style={{ gap: 16 }}>
        <div>
          <h3>{prog.name}: students shared by each pair of its courses</h3>
          <p className="small muted" style={{ marginTop: 4 }}>Shared students = the smaller enrolment × 1.00 for two core courses, 0.50 for core and elective, 0.25 for two electives. Point at a cell to see the sum.</p>
        </div>
        <div className="matrix-zoom" style={{ gridTemplateColumns: `92px repeat(${members.length}, ${size}px)` }} onMouseLeave={() => setCell(null)}>
          <span />
          {members.map((m, c) => (
            <span key={m.code} className={`mz-col ${m.kind} ${cell?.c === c || focusCourse === m.code ? "on" : ""}`} style={{ height: 70 }}>{m.code}</span>
          ))}
          {members.map((a, r) => (
            <div key={a.code} style={{ display: "contents" }}>
              <span className={`mz-row ${a.kind} ${cell?.r === r || focusCourse === a.code ? "on" : ""}`}>{a.code}</span>
              {members.map((b, c) => {
                if (r === c) return <span key={b.code} className="mz-cell self" style={{ height: size }}>—</span>;
                const v = lookup.get(`${a.course.index}-${b.course.index}`) || 0;
                const hot = cell && (cell.r === r || cell.c === c);
                return (
                  <span key={b.code} className={`mz-cell ${hot ? "hot" : ""}`} onMouseEnter={() => setCell({ r, c })}
                    style={{ height: size, background: v ? shade(v) : "#0e2236", color: Math.sqrt(v / max) > 0.55 ? "#0c1e30" : "#e6edf3", fontSize: size < 36 ? 10 : 12 }}>
                    {v ? (v >= 100 ? Math.round(v) : v) : ""}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <div className="legend">
          <span><i className="algo-swatch" style={{ background: "var(--mint)" }} />Core course</span>
          <span><i className="algo-swatch" style={{ background: "var(--amber)" }} />Elective course</span>
          <span><i className="algo-swatch" style={{ background: shade(max) }} />More shared students</span>
        </div>
        <div className="panel" style={{ padding: 16, minHeight: 92 }}>
          {explain ? (
            <>
              <p><strong>{explain.a.code}</strong> ({explain.a.kind}, {explain.a.course.estimate} students) and <strong>{explain.b.code}</strong> ({explain.b.kind}, {explain.b.course.estimate} students)</p>
              <p className="muted" style={{ marginTop: 6 }}>
                min({explain.a.course.estimate}, {explain.b.course.estimate}) × {ratio(explain.a, explain.b).toFixed(2)} = <strong style={{ color: "var(--chalk)" }}>{explain.mine}</strong> shared students
                {explain.v > explain.mine ? `, but another programme they both belong to gives ${explain.v}, and the larger value is kept.` : "."}
              </p>
              <p className="small dim" style={{ marginTop: 6 }}>These two exams must never sit in the same slot.</p>
            </>
          ) : <p className="muted">Point at a cell to see how its number is worked out.</p>}
        </div>
        {focus && (
          <div className="panel" style={{ padding: 16 }}>
            <div className="panel-head" style={{ marginBottom: 10 }}>
              <h3>{focus.code} shares students with {partners.length} courses</h3>
              <button className="btn small" onClick={() => setFocusCourse(null)}>Clear</button>
            </div>
            <div className="stack" style={{ gap: 6 }}>
              {partners.slice(0, 12).map((p) => (
                <div key={p.code} className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                  <span style={{ width: 70 }} className="small">{p.code}</span>
                  <div className="bar" style={{ flex: 1, height: 8 }}><span style={{ width: `${(p.v / partners[0].v) * 100}%`, background: "var(--mint)" }} /></div>
                  <span className="small" style={{ width: 44, textAlign: "right" }}>{p.v}</span>
                </div>
              ))}
              {partners.length > 12 && <span className="small dim">and {partners.length - 12} more</span>}
            </div>
          </div>
        )}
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
