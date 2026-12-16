import argparse
import contextlib
import io
import json
import pickle
import time
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

from evaluation import evaluate_schedule
from fast_fitness import fast_fitness
from genetic_algorithm import genetic_algorithm
from greedy_baseline import greedy_baseline
from memetic_algorithm import memetic_algorithm
from pso import particle_swarm_optimization
from simulated_annealing import SimulatedAnnealing


SRC_FOLDER = Path(__file__).resolve().parent
PROJECT_FOLDER = SRC_FOLDER.parent
DATA_FILE = PROJECT_FOLDER / "data" / "processed" / "processed_data.pkl"
OUTPUT_FOLDER = PROJECT_FOLDER / "outputs"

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
        "swarm_size": 50, "iterations": 300, "w_max": 0.9, "w_min": 0.4,
        "c1": 1.5, "c2": 1.5, "init_mutation_rate": 0.01,
    },
    "MA": {
        "population_size": 10, "generations": 80,
        "crossover_probability": 0.8, "mutation_probability": 0.01,
        "tournament_size": 3, "elitism_count": 1, "local_search_steps": 20,
    },
}

QUICK = {
    "GA": dict(FULL["GA"], population_size=4, generations=3),
    "SA": {"iterations": 12, "initial_temperature": 1000, "cooling_rate": 0.99},
    "PSO": dict(FULL["PSO"], swarm_size=4, iterations=3),
    "MA": dict(FULL["MA"], population_size=4, generations=3, local_search_steps=2),
}
QUICK_SEEDS = [11, 22]


def run_ga(problem, settings, seed, start):
    best, history, diversity_history = genetic_algorithm(problem, fast_fitness, settings, seed, start)
    return best, history


def run_sa(problem, settings, seed, start):
    algorithm = SimulatedAnnealing(problem, fast_fitness, settings, seed)
    with contextlib.redirect_stdout(io.StringIO()):
        best, history = algorithm.run(start)
    return best, history


def run_pso(problem, settings, seed, start):
    return particle_swarm_optimization(problem, fast_fitness, settings, seed, start)


def run_ma(problem, settings, seed, start):
    return memetic_algorithm(problem, fast_fitness, settings, seed, start)


ALGORITHMS = {"GA": run_ga, "SA": run_sa, "PSO": run_pso, "MA": run_ma}


def build_timetable(problem, schedule, official):
    courses = problem["courses"].copy()
    slots = problem["time_slots"].set_index("ID")
    courses["Assigned Slot"] = schedule
    courses["Day"] = courses["Assigned Slot"].map(slots["Day"])
    courses["Period"] = courses["Assigned Slot"].map(slots["Period"])
    courses["Slot Label"] = courses["Assigned Slot"].map(slots["Label"])
    courses["Assigned Room"] = [official["room_assignments"].get(i) for i in range(len(courses))]
    return courses


def evals_per_step(name, settings):
    if name == "GA":
        return settings["population_size"]
    if name == "PSO":
        return settings["swarm_size"]
    if name == "MA":
        return (settings["population_size"] - settings["elitism_count"]) * (settings["local_search_steps"] + 1)
    return 1


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--quick", action="store_true")
    args = parser.parse_args()

    config = QUICK if args.quick else FULL
    seeds = QUICK_SEEDS if args.quick else SEEDS

    if not DATA_FILE.exists():
        print("Processed data file was not found. Run prepare_data.py first.")
        return

    OUTPUT_FOLDER.mkdir(exist_ok=True)
    with open(DATA_FILE, "rb") as file:
        problem = pickle.load(file)

    print("Courses:", problem["num_courses"],
          "| Rooms:", len(problem["rooms"]),
          "| Slots:", problem["num_slots"])

    print("\n[1/5] Greedy baseline")
    greedy = greedy_baseline(problem)
    start = [int(slot) for slot in greedy["schedule"]]
    print("Greedy fitness:", greedy["best_fitness"])

    runs = []
    best_of = {}

    for number, (name, runner) in enumerate(ALGORITHMS.items(), start=2):
        print(f"\n[{number}/5] {name}")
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

    greedy_eval = greedy["evaluation"]
    rows = [{
        "Algorithm": "Greedy", "Best": greedy["best_fitness"],
        "Mean": greedy["best_fitness"], "Worst": greedy["best_fitness"],
        "Mean Runtime (s)": None,
        "Conflicts": greedy_eval["conflicts"],
        "Room Violations": greedy_eval["room_violations"],
        "Gaps": greedy_eval["gaps"],
    }]
    build_timetable(problem, start, greedy_eval).to_csv(
        OUTPUT_FOLDER / "greedy_timetable.csv", index=False)

    timetables = {}
    histories = []
    for name in ALGORITHMS:
        value, schedule, seed, history = best_of[name]
        official = evaluate_schedule(schedule, problem)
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
        build_timetable(problem, schedule, official).to_csv(
            OUTPUT_FOLDER / f"{name.lower()}_best_timetable.csv", index=False)
        step = evals_per_step(name, config[name])
        for i, value in enumerate(history):
            histories.append({"Algorithm": name, "Seed": seed, "Step": i,
                              "Evaluations": i * step, "Best Fitness": value})

    pd.DataFrame(histories).to_csv(OUTPUT_FOLDER / "fitness_history.csv", index=False)

    summary = pd.DataFrame(rows)
    summary.to_csv(OUTPUT_FOLDER / "comparison_summary.csv", index=False)

    winner = min(ALGORITHMS, key=lambda n: best_of[n][0])
    schedule, official = timetables[winner]
    build_timetable(problem, schedule, official).to_csv(
        OUTPUT_FOLDER / "best_overall_timetable.csv", index=False)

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
