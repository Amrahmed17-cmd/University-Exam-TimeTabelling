import express from "express";
import { spawn } from "node:child_process";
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

const startJob = (id, args, onLine, onExit) => {
  const job = { id, events: [], listeners: new Set(), done: false, log: [] };
  jobs.set(id, job);
  const push = (event) => {
    job.events.push(event);
    job.listeners.forEach((res) => res.write(`data: ${JSON.stringify(event)}\n\n`));
  };
  const child = spawn(readSettings().python, args, { cwd: ROOT });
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
  startJob(id, ["-c", script], (line) => ({ type: "log", line }));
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
  startJob(id, ["-u", join("src", "run_all.py"), ...(req.body.quick ? ["--quick"] : [])], (line) => ({ type: "log", line }));
  res.json({ id });
});

app.get("/api/settings", (req, res) => res.json(readSettings()));

app.put("/api/settings", (req, res) => {
  const next = { ...readSettings(), ...req.body };
  writeFileSync(SETTINGS_FILE, JSON.stringify(next, null, 2));
  res.json(next);
});

app.get("/api/python", (req, res) => {
  const child = spawn(readSettings().python, ["--version"]);
  let out = "";
  child.stdout.on("data", (c) => (out += c));
  child.stderr.on("data", (c) => (out += c));
  child.on("error", () => res.json({ ok: false, version: null }));
  child.on("close", (code) => !res.headersSent && res.json({ ok: code === 0, version: out.trim() }));
});

if (existsSync(DIST)) {
  app.use(express.static(DIST));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(join(DIST, "index.html")));
}

app.listen(PORT, () => console.log(`University Exam Optimizer API on http://localhost:${PORT}`));
