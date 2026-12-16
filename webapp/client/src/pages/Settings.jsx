import { useEffect, useState } from "react";
import { api } from "../api.js";
import TimetableSelect from "../components/TimetableSelect.jsx";
import { useStore } from "../store.jsx";

export default function Settings() {
  const { settings, saveSettings, python } = useStore();
  const [draft, setDraft] = useState(settings);
  const [saved, setSaved] = useState(false);
  const [found, setFound] = useState(null);

  useEffect(() => { setDraft(settings); }, [settings]);
  useEffect(() => { api.pythons().then(setFound); }, []);

  if (!draft) return <div className="empty">Loading settings</div>;

  const set = (k, v) => { setDraft((d) => ({ ...d, [k]: v })); setSaved(false); };
  const save = () => saveSettings(draft).then(() => setSaved(true));
  const use = (path) => saveSettings({ ...draft, python: path }).then(() => setSaved(true));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="lede">Stored in webapp/server/settings.json on this computer.</p>
        </div>
        <div className="row">
          {saved && <span className="muted small">Settings saved</span>}
          <button className="btn primary" onClick={save}>Save settings</button>
        </div>
      </div>

      <div className="grid-2">
        <section className="panel stack" style={{ gap: 16 }}>
          <h2>Python</h2>
          <div className="field">
            <label htmlFor="python">Python command or full path</label>
            <input id="python" className="input" value={draft.python} onChange={(e) => set("python", e.target.value)} placeholder="python" />
          </div>
          <p className="small muted">Use the same Python that runs run_all.py. It needs pandas, numpy, matplotlib, pyarrow and openpyxl.</p>
          <div className="row">
            <span className="status">
              <span className={`dot ${python?.ok ? "ok" : "bad"}`} />
              {python?.ok ? `Python ${python.version} has every package` : python?.found ? `Python ${python.version} is missing ${python.missing.join(", ")}` : "No Python found with this setting"}
            </span>
            <button className="btn small" onClick={save}>Save and check</button>
          </div>
          {python?.switchedFrom && <p className="small muted">The app switched from {python.switchedFrom} because it was missing packages.</p>}
          {python?.found && !python.ok && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="small muted">Install the missing packages with:</span>
              <code className="console" style={{ height: "auto" }}>"{python.path}" -m pip install {python.missing.join(" ")}</code>
            </div>
          )}
          <div className="stack" style={{ gap: 8 }}>
            <h3>Pythons on this computer</h3>
            {found === null && <span className="small muted">Looking for Python installations…</span>}
            {found && found.length === 0 && <span className="small muted">None found. Enter the full path above.</span>}
            {found && found.map((p) => (
              <div key={p.path} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--line-soft)", paddingTop: 8 }}>
                <span className="small">
                  <strong>Python {p.version}</strong> <span className="muted">{p.path}</span><br />
                  {p.missing.length ? <span style={{ color: "var(--coral)" }}>Missing {p.missing.join(", ")}</span> : <span style={{ color: "var(--mint)" }}>Has every package</span>}
                </span>
                <button className="btn small" disabled={python?.path === p.path} onClick={() => use(p.path)}>{python?.path === p.path ? "In use" : "Use this one"}</button>
              </div>
            ))}
          </div>
        </section>

        <section className="panel stack" style={{ gap: 16 }}>
          <h2>Hall plan</h2>
          <div className="field">
            <label>3D quality</label>
            <div className="segmented" role="group" aria-label="3D quality">
              {[["high", "High, with shadows"], ["low", "Low, faster"]].map(([v, l]) => (
                <button key={v} className={draft.quality === v ? "on" : ""} onClick={() => set("quality", v)}>{l}</button>
              ))}
            </div>
          </div>
          <label className="toggle"><input type="checkbox" checked={draft.autoRotate} onChange={(e) => set("autoRotate", e.target.checked)} />Slowly turn the campus when idle</label>
          <label className="toggle"><input type="checkbox" checked={draft.reduceMotion} onChange={(e) => set("reduceMotion", e.target.checked)} />Reduce motion: fill desks and move the camera instantly</label>
          <TimetableSelect label="Timetable shown first" value={draft.defaultTimetable} onChange={(v) => set("defaultTimetable", v)} />
        </section>
      </div>

      <section className="panel">
        <h2>About</h2>
        <p className="muted" style={{ marginTop: 8, maxWidth: "75ch" }}>
          The app reads the processed problem from data/processed, the report results from outputs/, and runs the algorithms in src/ through webapp/bridge/run_algorithm.py.
          Runs started here are saved in webapp/server/runs and appear under Optimization results and in every timetable picker.
        </p>
      </section>
    </>
  );
}
