export function greedyTrace(problem) {
  const { courses, rooms, slots, conflicts } = problem;
  const adj = courses.map(() => new Map());
  conflicts.forEach(([i, j, v]) => { adj[i].set(j, v); adj[j].set(i, v); });
  const suitable = courses.map((c) => rooms.filter((r) => r.capMin >= c.max && (c.duration !== 3 || r.threeHour)).map((r) => r.index));
  const order = courses.map((c) => c.index).sort((a, b) => suitable[a].length - suitable[b].length || courses[b].conflictDegree - courses[a].conflictDegree);
  const slotCourses = slots.map(() => []);
  const slotRooms = slots.map(() => new Set());
  const steps = order.map((ci) => {
    const costs = slots.map((s) => {
      const shared = slotCourses[s.id].reduce((a, o) => a + (adj[ci].get(o) || 0), 0);
      const free = suitable[ci].filter((r) => !slotRooms[s.id].has(r)).sort((a, b) => rooms[a].capMax - rooms[b].capMax);
      if (!free.length) return { blocked: true, shared, load: slotCourses[s.id].length };
      return { blocked: false, shared, load: slotCourses[s.id].length, room: free[0], cost: shared * 100000 + slotCourses[s.id].length };
    });
    let best = -1;
    costs.forEach((c, s) => { if (!c.blocked && (best < 0 || c.cost < costs[best].cost)) best = s; });
    if (best >= 0) {
      slotCourses[best].push(ci);
      slotRooms[best].add(costs[best].room);
    }
    return { course: ci, halls: suitable[ci].length, costs, slot: best, room: best >= 0 ? costs[best].room : null };
  });
  return steps;
}
