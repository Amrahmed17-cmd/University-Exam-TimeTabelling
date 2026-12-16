import { NavLink, Outlet } from "react-router-dom";
import { useStore } from "../store.jsx";

const LINKS = [
  { to: "/", sheet: "A1", label: "Dashboard", end: true },
  { to: "/data", sheet: "A2", label: "Data Management" },
  { to: "/setup", sheet: "A3", label: "Optimization Setup" },
  { to: "/results", sheet: "A4", label: "Optimization Results" },
  { to: "/timetable", sheet: "A5", label: "Exam Timetable" },
  { to: "/algorithms", sheet: "A6", label: "Algorithm Details" },
];

export default function Layout() {
  const { apiOnline, python, problem } = useStore();
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="titleblock">
          <h1>University Exam Optimizer</h1>
          <p>{problem ? `${problem.courses.length} exams, ${problem.rooms.length} halls, ${problem.slots.length} slots` : "Loading the problem"}</p>
        </div>
        <nav className="nav" aria-label="Main">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>
              <span className="sheet">{l.sheet}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="bottom">
          <nav className="nav" aria-label="Preferences">
            <NavLink to="/settings">
              <span className="sheet">A7</span>
              Settings
            </NavLink>
          </nav>
          <div className="status">
            <span className={`dot ${apiOnline === null ? "" : apiOnline ? "ok" : "bad"}`} />
            {apiOnline === false ? "Server offline: run npm run app" : "Server connected"}
          </div>
          <div className="status">
            <span className={`dot ${python === null ? "" : python.ok ? "ok" : "bad"}`} />
            {python === null ? "Checking Python" : python.ok ? `Python ${python.version}` : python.found ? <NavLink to="/settings">Python {python.version} is missing {python.missing.join(", ")}</NavLink> : <NavLink to="/settings">Python not found: set it in Settings</NavLink>}
          </div>
        </div>
      </aside>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
