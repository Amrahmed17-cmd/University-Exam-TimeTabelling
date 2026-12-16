import { useEffect, useState } from "react";
import TimetableSelect from "../components/TimetableSelect.jsx";
import { useStore } from "../store.jsx";

export default function Settings() {
  const { settings, saveSettings, python, refreshPython } = useStore();
  const [draft, setDraft] = useState(settings);
  const [saved, setSaved] = useState(false);

  useEffect(() => { setDraft(settings); }, [settings]);

  if (!draft) return <div className="empty">Loading settings</div>;

  const set = (k, v) => { setDraft((d) => ({ ...d, [k]: v })); setSaved(false); };
  const save = () => saveSettings(draft).then(() => { setSaved(true); refreshPython(); });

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
          <p className="small muted">Use the same Python that runs run_all.py, for example C:\Users\you\AppData\Local\Programs\Python\Python312\python.exe. It needs pandas, numpy and matplotlib.</p>
          <div className="row">
            <span className="status"><span className={`dot ${python?.ok ? "ok" : "bad"}`} />{python?.ok ? python.version : "Not found with the saved setting"}</span>
            <button className="btn small" onClick={save}>Save and check</button>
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
