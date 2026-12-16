export const ALGORITHMS = {
  Greedy: {
    name: "Greedy baseline",
    short: "Greedy",
    color: "#9bb2c6",
    blurb: "Places the hardest exams first, each in the cheapest slot. Fast, never revisits a choice.",
    params: [],
  },
  GA: {
    name: "Genetic Algorithm",
    short: "GA",
    color: "#52d1be",
    blurb: "Evolves a population of timetables with selection, crossover, mutation and diversity control.",
    params: [
      { key: "population_size", label: "Population size", min: 4, max: 200, step: 1, value: 50 },
      { key: "generations", label: "Generations", min: 1, max: 1000, step: 1, value: 300 },
      { key: "crossover_probability", label: "Crossover probability", min: 0, max: 1, step: 0.05, value: 0.8 },
      { key: "mutation_probability", label: "Mutation probability per course", min: 0, max: 0.2, step: 0.005, value: 0.02 },
      { key: "tournament_size", label: "Tournament size", min: 2, max: 10, step: 1, value: 3 },
      { key: "elitism_count", label: "Elite timetables kept", min: 0, max: 10, step: 1, value: 1 },
      { key: "preserve_diversity", label: "Preserve diversity", type: "bool", value: true },
      { key: "diversity_threshold", label: "Diversity threshold", min: 0, max: 1, step: 0.05, value: 0.7, hint: "Below this, the worst timetables are replaced by immigrants." },
      { key: "immigrant_ratio", label: "Immigrant share", min: 0, max: 0.8, step: 0.05, value: 0.2 },
    ],
    budget: (s) => s.population_size * s.generations,
  },
  SA: {
    name: "Simulated Annealing",
    short: "SA",
    color: "#f3ab3f",
    blurb: "Moves one exam at a time and sometimes accepts a worse timetable while the temperature is high.",
    params: [
      { key: "iterations", label: "Iterations", min: 100, max: 60000, step: 100, value: 15000 },
      { key: "initial_temperature", label: "Start temperature", min: 1, max: 5000, step: 1, value: 1000 },
      { key: "cooling_rate", label: "Cooling rate per step", min: 0.99, max: 0.99999, step: 0.00001, value: 0.9995 },
    ],
    budget: (s) => s.iterations,
  },
  PSO: {
    name: "Particle Swarm Optimization",
    short: "PSO",
    color: "#a594ff",
    blurb: "A swarm of timetables, each pulled toward its own best and the swarm's best.",
    params: [
      { key: "swarm_size", label: "Particles", min: 4, max: 200, step: 1, value: 50 },
      { key: "iterations", label: "Iterations", min: 1, max: 1000, step: 1, value: 300 },
      { key: "w_max", label: "Inertia at start", min: 0, max: 1.2, step: 0.05, value: 0.9 },
      { key: "w_min", label: "Inertia at end", min: 0, max: 1.2, step: 0.05, value: 0.4 },
      { key: "c1", label: "Pull to own best (c1)", min: 0, max: 4, step: 0.1, value: 1.5 },
      { key: "c2", label: "Pull to swarm best (c2)", min: 0, max: 4, step: 0.1, value: 1.5 },
      { key: "init_mutation_rate", label: "Start-swarm spread", min: 0, max: 0.2, step: 0.005, value: 0.01, hint: "Share of courses moved at random in each starting particle." },
    ],
    budget: (s) => s.swarm_size * s.iterations,
  },
  MA: {
    name: "Memetic Algorithm",
    short: "Memetic",
    color: "#ff7a6b",
    blurb: "A genetic algorithm where every child is polished by a short local search.",
    params: [
      { key: "population_size", label: "Population size", min: 4, max: 100, step: 1, value: 10 },
      { key: "generations", label: "Generations", min: 1, max: 500, step: 1, value: 80 },
      { key: "crossover_probability", label: "Crossover probability", min: 0, max: 1, step: 0.05, value: 0.8 },
      { key: "mutation_probability", label: "Mutation probability per course", min: 0, max: 0.2, step: 0.005, value: 0.01 },
      { key: "tournament_size", label: "Tournament size", min: 2, max: 10, step: 1, value: 3 },
      { key: "elitism_count", label: "Elite timetables kept", min: 0, max: 5, step: 1, value: 1 },
      { key: "local_search_steps", label: "Local-search moves per child", min: 0, max: 100, step: 1, value: 20 },
    ],
    budget: (s) => (s.population_size - s.elitism_count) * (s.local_search_steps + 1) * s.generations,
  },
};

export const ORDER = ["Greedy", "GA", "SA", "PSO", "MA"];

export const defaults = (key) => Object.fromEntries(ALGORITHMS[key].params.map((p) => [p.key, p.value]));

export const quick = (key) => {
  const d = defaults(key);
  if (key === "GA") return { ...d, population_size: 20, generations: 40 };
  if (key === "SA") return { ...d, iterations: 3000, cooling_rate: 0.998 };
  if (key === "PSO") return { ...d, swarm_size: 20, iterations: 60 };
  if (key === "MA") return { ...d, population_size: 8, generations: 20 };
  return d;
};

export const colorOf = (name) => (ALGORITHMS[name] ? ALGORITHMS[name].color : "#9bb2c6");
export const labelOf = (name) => (ALGORITHMS[name] ? ALGORITHMS[name].short : name);
