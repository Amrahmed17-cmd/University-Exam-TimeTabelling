import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api.js";

const StoreContext = createContext(null);

export const evaluate = (problem, timetable) => {
  const bySlot = new Map();
  const slotOf = new Map(timetable.map((t) => [t.course, t]));
  const slots = problem.courses.map((c) => (slotOf.get(c.code) ? slotOf.get(c.code).slot : -1));
  let conflicts = 0;
  problem.conflicts.forEach(([i, j, v]) => {
    if (slots[i] >= 0 && slots[i] === slots[j]) conflicts += v;
  });
  const roomViolations = timetable.filter((t) => !t.room).length;
  const slotInfo = problem.slots;
  const gapsByProgramme = problem.programmes.map((p) => {
    const days = new Map();
    [...p.core, ...p.elective].forEach((code) => {
      const t = slotOf.get(code);
      if (!t || t.slot < 0 || !slotInfo[t.slot]) return;
      const { day, period } = slotInfo[t.slot];
      if (!days.has(day)) days.set(day, new Set());
      days.get(day).add(period);
    });
    const gapCells = [];
    days.forEach((set, day) => {
      const periods = [...set].sort((a, b) => a - b);
      for (let k = 0; k < periods.length - 1; k++) {
        for (let g = periods[k] + 1; g < periods[k + 1]; g++) gapCells.push({ day, period: g });
      }
    });
    return gapCells;
  });
  timetable.forEach((t) => {
    if (!bySlot.has(t.slot)) bySlot.set(t.slot, []);
    bySlot.get(t.slot).push(t);
  });
  const gaps = gapsByProgramme.reduce((a, g) => a + g.length, 0);
  return { conflicts, roomViolations, gaps, fitness: 100 * conflicts + 10000 * roomViolations + gaps, gapsByProgramme, bySlot };
};

export function StoreProvider({ children }) {
  const [problem, setProblem] = useState(null);
  const [results, setResults] = useState(null);
  const [timetableList, setTimetableList] = useState([]);
  const [settings, setSettings] = useState(null);
  const [python, setPython] = useState(null);
  const [cache, setCache] = useState({});
  const [apiOnline, setApiOnline] = useState(null);

  const refreshProblem = useCallback(() => api.problem().then(setProblem), []);
  const refreshResults = useCallback(() => api.results().then(setResults), []);
  const refreshTimetables = useCallback(() => api.timetables().then(setTimetableList), []);
  const refreshPython = useCallback((refresh) => api.python(refresh).then(setPython), []);

  useEffect(() => {
    Promise.all([refreshProblem(), refreshResults(), refreshTimetables(), api.settings().then(setSettings)])
      .then(() => setApiOnline(true))
      .catch(() => setApiOnline(false));
    refreshPython().catch(() => setPython({ ok: false }));
  }, [refreshProblem, refreshResults, refreshTimetables, refreshPython]);

  const loadTimetable = useCallback(
    (id) => {
      if (cache[id]) return Promise.resolve(cache[id]);
      return api.timetable(id).then((rows) => {
        setCache((c) => ({ ...c, [id]: rows }));
        return rows;
      });
    },
    [cache]
  );

  const saveSettings = useCallback((next) => api.saveSettings(next).then((s) => { setSettings(s); return api.python().then((p) => { setPython(p); return s; }); }), []);

  const courseIndex = useMemo(() => (problem ? new Map(problem.courses.map((c) => [c.code, c])) : new Map()), [problem]);

  const value = {
    problem, results, timetableList, settings, python, apiOnline, courseIndex,
    refreshProblem, refreshResults, refreshTimetables, refreshPython, loadTimetable, saveSettings,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);

export function useTimetable(id) {
  const { loadTimetable } = useStore();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (!id) return;
    let live = true;
    setRows(null);
    loadTimetable(id).then((r) => live && setRows(r));
    return () => { live = false; };
  }, [id]);
  return rows;
}
