import pickle
import time
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

from evaluation import evaluate_schedule
from fast_fitness import fast_fitness
from greedy_baseline import greedy_baseline
from tabu_search import tabu_search


SRC_FOLDER = Path(__file__).resolve().parent
PROJECT_FOLDER = SRC_FOLDER.parent
DATA_FILE = PROJECT_FOLDER / "data" / "processed" / "processed_data.pkl"
OUTPUT_FOLDER = PROJECT_FOLDER / "outputs_tabu"

SEEDS = [11, 22, 33, 44, 55]

SETTINGS = {
    "iterations": 750,
    "neighborhood_size": 20,
    "tabu_tenure": 10,
}


def main():
    if not DATA_FILE.exists():
        print("Processed data file was not found. Run prepare_data.py first.")
        return

    OUTPUT_FOLDER.mkdir(exist_ok=True)

    with open(DATA_FILE, "rb") as file:
        problem = pickle.load(file)

    print("Courses:", problem["num_courses"],
          "| Rooms:", len(problem["rooms"]),
          "| Slots:", problem["num_slots"])

    print("\nPreparing initial schedule using Greedy baseline...")
    greedy = greedy_baseline(problem)
    initial_schedule = [int(slot) for slot in greedy["schedule"]]
    print("Greedy fitness:", greedy["best_fitness"])

    runs = []
    best_result = None

    print("\nTabu Search")
    for seed in SEEDS:
        start_time = time.time()
        schedule, history = tabu_search(
            problem,
            fast_fitness,
            SETTINGS,
            seed,
            initial_schedule
        )
        runtime = time.time() - start_time
        fitness = fast_fitness(schedule, problem)

        print(f"  seed {seed}: fitness {fitness} ({runtime:.1f}s)")

        runs.append({
            "Algorithm": "Tabu Search",
            "Seed": seed,
            "Best Fitness": fitness,
            "Runtime (seconds)": runtime,
        })

        if best_result is None or fitness < best_result[0]:
            best_result = (fitness, schedule, seed, history)

    runs_table = pd.DataFrame(runs)
    runs_table.to_csv(OUTPUT_FOLDER / "tabu_search_runs.csv", index=False)

    best_fitness, best_schedule, best_seed, best_history = best_result
    official = evaluate_schedule(best_schedule, problem)

    summary = pd.DataFrame([{
        "Algorithm": "Tabu Search",
        "Best": runs_table["Best Fitness"].min(),
        "Mean": runs_table["Best Fitness"].mean(),
        "Worst": runs_table["Best Fitness"].max(),
        "Mean Runtime (s)": runs_table["Runtime (seconds)"].mean(),
        "Conflicts": official["conflicts"],
        "Room Violations": official["room_violations"],
        "Gaps": official["gaps"],
    }])
    summary.to_csv(OUTPUT_FOLDER / "tabu_search_summary.csv", index=False)

    courses = problem["courses"].copy()
    slots = problem["time_slots"].set_index("ID")
    courses["Assigned Slot"] = best_schedule
    courses["Day"] = courses["Assigned Slot"].map(slots["Day"])
    courses["Period"] = courses["Assigned Slot"].map(slots["Period"])
    courses["Slot Label"] = courses["Assigned Slot"].map(slots["Label"])
    courses["Assigned Room"] = [
        official["room_assignments"].get(i) for i in range(len(courses))
    ]
    courses.to_csv(OUTPUT_FOLDER / "tabu_search_best_timetable.csv", index=False)

    plt.figure(figsize=(8, 4))
    plt.plot(range(len(best_history)), best_history)
    plt.xlabel("Iteration")
    plt.ylabel("Best Fitness")
    plt.title(f"Tabu Search Convergence (Seed {best_seed})")
    plt.tight_layout()
    plt.savefig(OUTPUT_FOLDER / "tabu_search_convergence.png")
    plt.close()

    print("\n=== Tabu Search Summary ===")
    print(summary.to_string(index=False))
    print("Best seed:", best_seed)
    print("Best fitness:", best_fitness)
    print("Results saved in:", OUTPUT_FOLDER)


if __name__ == "__main__":
    main()
