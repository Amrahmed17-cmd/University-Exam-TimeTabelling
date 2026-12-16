import express from "express";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const WEBAPP = resolve(HERE, "..");
const ROOT = resolve(WEBAPP, "..");
const OUTPUTS = join(ROOT, "outputs");
const RUNS = join(HERE, "runs");
const SETTINGS_FILE = join(HERE, "settings.json");
const PROBLEM_FILE = join(HERE, "data", "problem.json");
const DIST = join(WEBAPP, "client", "dist");
const PORT = Number(process.env.PORT || 5175);

mkdirSync(RUNS, { recursive: true });

const defaultSettings = {
  python: process.env.PYTHON || (process.platform === "win32" ? "python" : "python3"),
  quality: "high",
  autoRotate: true,
  reduceMotion: false,
  defaultTimetable: "best_overall",
};

const readSettings = () =>
  existsSync(SETTINGS_FILE) ? { ...defaultSettings, ...JSON.parse(readFileSync(SETTINGS_FILE, "utf8")) } : defaultSettings;

const writeSettings = (next) => writeFileSync(SETTINGS_FILE, JSON.stringify(next, null, 2));

const PROBE = "import importlib.util, json, sys; print(json.dumps({'version': sys.version.split()[0], 'path': sys.executable, 'missing': [m for m in ['pandas', 'numpy', 'matplotlib', 'pyarrow', 'openpyxl'] if importlib.util.find_spec(m) is None]}))";

const probe = (command) => {
  const out = spawnSync(command, ["-c", PROBE], { encoding: "utf8", timeout: 20000 });
  if (out.status !== 0 || !out.stdout) return null;
  return { command, ...JSON.parse(out.stdout.trim().split(/\r?\n/).pop()) };
};

const candidates = () => {
  const list = [readSettings().python];
  if (process.platform === "win32") {
    const launcher = spawnSync("py", ["-0p"], { encoding: "utf8", timeout: 10000 });
    if (launcher.stdout) launcher.stdout.split(/\r?\n/).map((l) => l.match(/([A-Za-z]:\\.*python\.exe)/i)).filter(Boolean).forEach((m) => list.push(m[1].trim()));
    const installs = join(process.env.LOCALAPPDATA || "", "Programs", "Python");
    if (existsSync(installs)) readdirSync(installs).sort().reverse().forEach((d) => existsSync(join(installs, d, "python.exe")) && list.push(join(installs, d, "python.exe")));
    list.push("python", "python3");
  } else list.push("python3", "python");
  return [...new Set(list)];
};

const findPythons = () => {
  const seen = new Set();
  return candidates().map(probe).filter((p) => p && !seen.has(p.path) && seen.add(p.path));
};

const resolvePython = () => {
  const current = probe(readSettings().python);
  if (current && current.missing.length === 0) return current;
  const best = findPythons().sort((a, b) => a.missing.length - b.missing.length)[0];
  if (best && (!current || best.missing.length < current.missing.length)) {
    writeSettings({ ...readSettings(), python: best.path });
    return { ...best, switchedFrom: current ? current.path : readSettings().python };
  }
  return current;
};

let pythonStatus = resolvePython();

const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
};

const readCsv = (name) => {
  const file = join(OUTPUTS, name);
  return existsSync(file) ? parseCsv(readFileSync(file, "utf8")) : [];
};

const num = (v) => (v === "" || v === undefined ? null : Number(v));

const TIMETABLES = [
  { id: "best_overall", label: "Best overall", file: "best_overall_timetable.csv" },
  { id: "ma", label: "Memetic Algorithm", file: "ma_best_timetable.csv" },
  { id: "sa", label: "Simulated Annealing", file: "sa_best_timetable.csv" },
  { id: "ga", label: "Genetic Algorithm", file: "ga_best_timetable.csv" },
  { id: "pso", label: "Particle Swarm", file: "pso_best_timetable.csv" },
  { id: "greedy", label: "Greedy baseline", file: "greedy_timetable.csv" },
];

const timetableFromCsv = (file) =>
  readCsv(file).map((r) => ({
    course: r["Course"],
    slot: num(r["Assigned Slot"]),
    day: num(r["Day"]),
    period: num(r["Period"]),
    room: r["Assigned Room"] || null,
    enrolment: num(r["Enrolment Estimate"]),
  }));

const listRuns = () =>
  readdirSync(RUNS)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(RUNS, f), "utf8")))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const jobs = new Map();

const startJob = (id, args, onLine, onExit, needs = ["pandas", "numpy", "pyarrow"]) => {
  const job = { id, events: [], listeners: new Set(), done: false, log: [] };
  jobs.set(id, job);
  const push = (event) => {
    job.events.push(event);
    job.listeners.forEach((res) => res.write(`data: ${JSON.stringify(event)}\n\n`));
  };
  const lacking = pythonStatus ? pythonStatus.missing.filter((m) => needs.includes(m)) : [];
  if (lacking.length) {
    setTimeout(() => {
      push({ type: "error", message: `Python ${pythonStatus.version} (${pythonStatus.path}) is missing ${lacking.join(", ")}. Install with:\n"${pythonStatus.path}" -m pip install ${lacking.join(" ")}\nor choose another Python in Settings.` });
      job.done = true;
      push({ type: "end", code: 1 });
      job.listeners.forEach((res) => res.end());
    }, 50);
    return job;
  }
  const child = spawn(readSettings().python, args, { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" } });
  job.child = child;
  let buffer = "";
  child.stdout.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop();
    lines.filter(Boolean).forEach((line) => push(onLine(line)));
  });
  child.stderr.on("data", (chunk) => job.log.push(chunk.toString()));
  child.on("error", (error) => push({ type: "error", message: `Python could not start: ${error.message}. Set the Python path in Settings.` }));
  child.on("close", (code) => {
    const extra = onExit ? onExit(code, job) : null;
    if (extra) push(extra);
    if (code !== 0 && !job.events.some((e) => e.type === "error")) {
      push({ type: "error", message: job.log.join("").trim().split("\n").slice(-6).join("\n") || `Python exited with code ${code}` });
    }
    job.done = true;
    push({ type: "end", code });
    job.listeners.forEach((res) => res.end());
  });
  return job;
};

const streamJob = (req, res) => {
  const job = jobs.get(req.params.id);
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
  res.flushHeaders();
  if (!job) {
    res.write(`data: ${JSON.stringify({ type: "end", code: -1 })}\n\n`);
    return res.end();
  }
  job.events.forEach((event) => res.write(`data: ${JSON.stringify(event)}\n\n`));
  if (job.done) return res.end();
  job.listeners.add(res);
  req.on("close", () => job.listeners.delete(res));
};

const app = express();
app.use(express.json({ limit: "2mb" }));

app.get("/api/problem", (req, res) => res.sendFile(PROBLEM_FILE));

app.post("/api/problem/rebuild", (req, res) => {
  const id = `rebuild-${Date.now()}`;
  const script = "import runpy,sys,os; os.chdir('src'); sys.path.insert(0,'.'); runpy.run_path('prepare_data.py', run_name='__main__'); os.chdir('..'); runpy.run_path('webapp/bridge/export_problem.py', run_name='__main__')";
  startJob(id, ["-c", script], (line) => ({ type: "log", line }), null, ["pandas", "numpy", "pyarrow", "openpyxl"]);
  res.json({ id });
});

app.get("/api/results", (req, res) => {
  const summaryJson = join(OUTPUTS, "comparison_summary.json");
  res.json({
    summary: readCsv("comparison_summary.csv").map((r) => ({
      algorithm: r["Algorithm"],
      best: num(r["Best"]),
      mean: num(r["Mean"]),
      worst: num(r["Worst"]),
      runtime: num(r["Mean Runtime (s)"]),
      conflicts: num(r["Conflicts"]),
      roomViolations: num(r["Room Violations"]),
      gaps: num(r["Gaps"]),
    })),
    runs: readCsv("comparison_runs.csv").map((r) => ({
      algorithm: r["Algorithm"],
      seed: num(r["Seed"]),
      fitness: num(r["Best Fitness"]),
      runtime: num(r["Runtime (seconds)"]),
    })),
    history: readCsv("fitness_history.csv").map((r) => ({
      algorithm: r["Algorithm"],
      seed: num(r["Seed"]),
      step: num(r["Step"]),
      evaluations: num(r["Evaluations"]),
      fitness: num(r["Best Fitness"]),
    })),
    meta: existsSync(summaryJson) ? JSON.parse(readFileSync(summaryJson, "utf8")) : null,
  });
});

app.get("/api/timetables", (req, res) => {
  const saved = TIMETABLES.filter((t) => existsSync(join(OUTPUTS, t.file))).map(({ id, label }) => ({ id, label, source: "outputs" }));
  const runs = listRuns().map((r) => ({ id: `run:${r.id}`, label: `${r.algorithm} run · seed ${r.seed} · fitness ${r.fitness}`, source: "gui" }));
  res.json([...saved, ...runs]);
});

app.get("/api/timetables/:id", (req, res) => {
  if (req.params.id.startsWith("run:")) {
    const file = join(RUNS, `${req.params.id.slice(4)}.json`);
    return res.json(existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).timetable : []);
  }
  const entry = TIMETABLES.find((t) => t.id === req.params.id);
  res.json(entry ? timetableFromCsv(entry.file) : []);
});

app.get("/api/runs", (req, res) => res.json(listRuns().map(({ timetable, ...rest }) => rest)));

app.post("/api/runs", (req, res) => {
  const id = `${Date.now()}`;
  const config = { algorithm: req.body.algorithm, settings: req.body.settings || {}, seed: req.body.seed ?? 11, greedyStart: req.body.greedyStart !== false, reportEvery: req.body.reportEvery || 150 };
  startJob(id, ["-u", join("webapp", "bridge", "run_algorithm.py"), JSON.stringify(config)], (line) => {
    const event = JSON.parse(line);
    if (event.type === "result") {
      writeFileSync(join(RUNS, `${id}.json`), JSON.stringify({ id, createdAt: new Date().toISOString(), greedyStart: config.greedyStart, ...event }));
      const { timetable, ...light } = event;
      return { ...light, id };
    }
    return event;
  });
  res.json({ id });
});

app.delete("/api/runs/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (job && !job.done) job.child.kill();
  res.json({ stopped: Boolean(job) });
});

app.get("/api/jobs/:id/stream", streamJob);

app.post("/api/compare", (req, res) => {
  const id = `compare-${Date.now()}`;
  startJob(id, ["-u", join("src", "run_all.py"), ...(req.body.quick ? ["--quick"] : [])], (line) => ({ type: "log", line }), null, ["pandas", "numpy", "pyarrow", "matplotlib"]);
  res.json({ id });
});

app.get("/api/settings", (req, res) => res.json(readSettings()));

app.put("/api/settings", (req, res) => {
  const next = { ...readSettings(), ...req.body };
  writeSettings(next);
  pythonStatus = probe(next.python);
  res.json(next);
});

app.get("/api/python", (req, res) => {
  if (req.query.refresh) pythonStatus = resolvePython();
  res.json(pythonStatus ? { ok: pythonStatus.missing.length === 0, found: true, ...pythonStatus } : { ok: false, found: false });
});

app.get("/api/pythons", (req, res) => res.json(findPythons()));

if (existsSync(DIST)) {
  app.use(express.static(DIST));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(join(DIST, "index.html")));
}

app.listen(PORT, () => console.log(`University Exam Optimizer API on http://localhost:${PORT}`));
