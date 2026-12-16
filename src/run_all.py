"""Runs the whole project in one go and compares the algorithms.

Greedy -> GA -> SA -> PSO, on the same data, with the same fitness
(fast_fitness == evaluation.fitness, only faster), the same seeds and
roughly the same number of fitness evaluations per run.

Usage:
    python run_all.py            # full experiment
    python run_all.py --quick    # tiny settings, just to check everything is connected
"""
import argparse
import contextlib
import io
import json
import pickle
import time
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

import sys
import types


import diversity as _diversity
_src_package = types.ModuleType("src")
_src_package.__path__ = []
sys.modules.setdefault("src", _src_package)
sys.modules.setdefault("src.diversity", _diversity)

from evaluation import evaluate_schedule
from fast_fitness import fast_fitness
from genetic_algorithm import genetic_algorithm
from greedy_baseline import greedy_baseline
from pso import particle_swarm_optimization
from simulated_annealing import SimulatedAnnealing


SRC_FOLDER = Path(__file__).resolve().parent
PROJECT_FOLDER = SRC_FOLDER.parent
OUTPUT_FOLDER = PROJECT_FOLDER / "outputs"

DATA_CANDIDATES = [
    PROJECT_FOLDER / "data" / "processed" / "processed_data.pkl",
    PROJECT_FOLDER / "data" / "processed_data.pkl",
    PROJECT_FOLDER / "Data" / "processed" / "processed_data.pkl",
    PROJECT_FOLDER / "Data" / "processed_data.pkl",
    SRC_FOLDER / "data" / "processed" / "processed_data.pkl",
    SRC_FOLDER / "data" / "processed_data.pkl",
]

SEEDS = [11, 22, 33, 44, 55]

FULL = {
    "GA": {
        "population_size": 50, "generations": 300,
        "crossover_probability": 0.8, "mutation_probability": 0.02,
        "tournament_size": 3, "elitism_count": 1,
        "preserve_diversity": True, "diversity_threshold": 0.70,
        "immigrant_ratio": 0.2,
    },
    "SA": {"iterations": 15000, "initial_temperature": 1000, "cooling_rate": 0.9995},
    "PSO": {
        "swarm_size": 50, "iterations": 300, "inertia": 0.7,
        "c1": 1.5, "c2": 1.5, "local_search_passes": 2,
    },
}

QUICK = {
    "GA": dict(FULL["GA"], population_size=4, generations=3),
    "SA": {"iterations": 12, "initial_temperature": 1000, "cooling_rate": 0.99},
    "PSO": dict(FULL["PSO"], swarm_size=4, iterations=3, local_search_passes=0),
}
QUICK_SEEDS = [11, 22]


def find_data_file():
    for path in DATA_CANDIDATES:
        if path.exists():
            return path
    return None


def run_ga(problem, settings, seed, start):
    best, history, _diversity = genetic_algorithm(
        problem=problem, fitness_function=fast_fitness,
        settings=settings, seed=seed, initial_schedule=start,
    )
    return best, history


def run_sa(problem, settings, seed, start):
    algorithm = SimulatedAnnealing(problem, fast_fitness, settings, seed)
    with contextlib.redirect_stdout(io.StringIO()):   # SA prints every 10 iterations
        best, history = algorithm.run(start)
    return best, history


def run_pso(problem, settings, seed, start):
    return particle_swarm_optimization(
        problem=problem, fitness_function=fast_fitness,
        settings=settings, seed=seed, initial_schedule=start,
    )


ALGORITHMS = {"GA": run_ga, "SA": run_sa, "PSO": run_pso}


def evals_per_step(name, settings):
   
    if name == "GA":
        return settings["population_size"]
    if name == "PSO":
        return settings["swarm_size"]
    return 1


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--quick", action="store_true",
                        help="tiny settings to test that everything is connected")
    args = parser.parse_args()

    config = QUICK if args.quick else FULL
    seeds = QUICK_SEEDS if args.quick else SEEDS

    data_file = find_data_file()
    if data_file is None:
        print("Processed data file was not found. Looked in:")
        for path in DATA_CANDIDATES:
            print(" -", path)
        return

    OUTPUT_FOLDER.mkdir(exist_ok=True)
    with open(data_file, "rb") as file:
        problem = pickle.load(file)

    print("Courses:", problem["num_courses"],
          "| Rooms:", len(problem["rooms"]),
          "| Slots:", problem["num_slots"])

    print("\n[1/4] Greedy baseline")
    greedy = greedy_baseline(problem)
    start = greedy["schedule"]
    print("Greedy fitness:", greedy["best_fitness"])

    runs = []         
    best_of = {}      

    for number, (name, runner) in enumerate(ALGORITHMS.items(), start=2):
        print(f"\n[{number}/4] {name}")
        for seed in seeds:
            t = time.time()
            schedule, history = runner(problem, config[name], seed, start)
            seconds = time.time() - t
            value = fast_fitness(schedule, problem)
            print(f"  seed {seed}: fitness {value} ({seconds:.1f}s)")
            runs.append({"Algorithm": name, "Seed": seed,
                         "Best Fitness": value, "Runtime (seconds)": seconds})
            if name not in best_of or value < best_of[name][0]:
                best_of[name] = (value, schedule, seed, history)

    runs_table = pd.DataFrame(runs)
    runs_table.to_csv(OUTPUT_FOLDER / "comparison_runs.csv", index=False)

    rows = [{
        "Algorithm": "Greedy", "Best": greedy["best_fitness"],
        "Mean": greedy["best_fitness"], "Worst": greedy["best_fitness"],
        "Mean Runtime (s)": None,
        "Conflicts": evaluate_schedule(start, problem)["conflicts"],
        "Room Violations": evaluate_schedule(start, problem)["room_violations"],
        "Gaps": evaluate_schedule(start, problem)["gaps"],
    }]
    timetables = {}
    for name in ALGORITHMS:
        value, schedule, seed, _history = best_of[name]
        official = evaluate_schedule(schedule, problem)
        if official["fitness"] != value:
            raise RuntimeError(
                f"{name}: fast_fitness ({value}) differs from evaluation.py "
                f"({official['fitness']}). Integration check failed."
            )
        part = runs_table[runs_table["Algorithm"] == name]
        rows.append({
            "Algorithm": name, "Best": part["Best Fitness"].min(),
            "Mean": part["Best Fitness"].mean(), "Worst": part["Best Fitness"].max(),
            "Mean Runtime (s)": part["Runtime (seconds)"].mean(),
            "Conflicts": official["conflicts"],
            "Room Violations": official["room_violations"],
            "Gaps": official["gaps"],
        })
        timetables[name] = (schedule, official)

    summary = pd.DataFrame(rows)
    summary.to_csv(OUTPUT_FOLDER / "comparison_summary.csv", index=False)

    winner = min(ALGORITHMS, key=lambda n: best_of[n][0])
    schedule, official = timetables[winner]
    courses = problem["courses"].copy()
    slots = problem["time_slots"].set_index("ID")
    courses["Assigned Slot"] = schedule
    courses["Day"] = courses["Assigned Slot"].map(slots["Day"])
    courses["Period"] = courses["Assigned Slot"].map(slots["Period"])
    courses["Slot Label"] = courses["Assigned Slot"].map(slots["Label"])
    courses["Assigned Room"] = [official["room_assignments"].get(i)
                                for i in range(len(courses))]
    courses.to_csv(OUTPUT_FOLDER / "best_overall_timetable.csv", index=False)

    with open(OUTPUT_FOLDER / "comparison_summary.json", "w", encoding="utf-8") as f:
        json.dump({"winner": winner, "best_fitness": float(best_of[winner][0]),
                   "greedy_fitness": float(greedy["best_fitness"]),
                   "settings": config, "seeds": seeds}, f, indent=4)

    fig, axes = plt.subplots(1, 2, figsize=(11, 4))
    axes[0].bar(summary["Algorithm"], summary["Best"])
    axes[0].set_ylabel("Best Fitness (lower is better)")
    axes[0].set_title("Best fitness per algorithm")
    for name in ALGORITHMS:
        history = best_of[name][3]
        step = evals_per_step(name, config[name])
        axes[1].plot([i * step for i in range(len(history))], history, label=name)
    axes[1].set_xlabel("Fitness evaluations (approx.)")
    axes[1].set_ylabel("Best Fitness")
    axes[1].set_title("Convergence (best seed of each algorithm)")
    axes[1].legend()
    plt.tight_layout()
    plt.savefig(OUTPUT_FOLDER / "comparison_chart.png")
    plt.close()

    print("\n=== Comparison ===")
    print(summary.to_string(index=False))
    print("\nBest algorithm:", winner)
    print("Results saved in:", OUTPUT_FOLDER)


if __name__ == "__main__":
    main()