const json = (r) => r.json();

export const api = {
  problem: () => fetch("/api/problem").then(json),
  results: () => fetch("/api/results").then(json),
  timetables: () => fetch("/api/timetables").then(json),
  timetable: (id) => fetch(`/api/timetables/${encodeURIComponent(id)}`).then(json),
  runs: () => fetch("/api/runs").then(json),
  startRun: (body) => fetch("/api/runs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(json),
  stopRun: (id) => fetch(`/api/runs/${id}`, { method: "DELETE" }).then(json),
  compare: (quick) => fetch("/api/compare", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ quick }) }).then(json),
  rebuild: () => fetch("/api/problem/rebuild", { method: "POST" }).then(json),
  settings: () => fetch("/api/settings").then(json),
  saveSettings: (body) => fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(json),
  python: (refresh) => fetch(`/api/python${refresh ? "?refresh=1" : ""}`).then(json),
  pythons: () => fetch("/api/pythons").then(json),
};

export const streamJob = (id, onEvent) => {
  const source = new EventSource(`/api/jobs/${id}/stream`);
  source.onmessage = (message) => {
    const event = JSON.parse(message.data);
    onEvent(event);
    if (event.type === "end") source.close();
  };
  return () => source.close();
};
