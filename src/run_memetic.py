import pickle
import time
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

from evaluation import evaluate_schedule
from fast_fitness import fast_fitness
from greedy_baseline import greedy_baseline
from memetic_algorithm import memetic_algorithm


SRC_FOLDER = Path(__file__).resolve().parent
PROJECT_FOLDER = SRC_FOLDER.parent
DATA_FILE = PROJECT_FOLDER / "data" / "processed" / "processed_data.pkl"
OUTPUT_FOLDER = PROJECT_FOLDER / "outputs_memetic"

SEEDS = [11, 22, 33, 44, 55]

SETTINGS = {
    "population_size": 10,
    "generations": 80,
    "crossover_probability": 0.8,
    "mutation_probability": 0.01,
    "tournament_size": 3,
    "elitism_count": 1,
    "local_search_steps": 20,
}


def main():
    OUTPUT_FOLDER.mkdir(exist_ok=True)

    with open(DATA_FILE, "rb") as file:
        problem = pickle.load(file)

    print("Courses:", problem["num_courses"],
          "| Rooms:", len(problem["rooms"]),
          "| Slots:", problem["num_slots"])

    greedy = greedy_baseline(problem)
    initial_schedule = [int(slot) for slot in greedy["schedule"]]
    print("Greedy fitness:", greedy["best_fitness"])

    runs = []
    best_result = None

    print("\nMemetic Algorithm")
    for seed in SEEDS:
        start_time = time.time()
        schedule, history = memetic_algorithm(problem, fast_fitness, SETTINGS, seed, initial_schedule)
        runtime = time.time() - start_time
        fitness = fast_fitness(schedule, problem)

        print(f"  seed {seed}: fitness {fitness} ({runtime:.1f}s)")

        runs.append({
            "Algorithm": "Memetic",
            "Seed": seed,
            "Best Fitness": fitness,
            "Runtime (seconds)": runtime,
        })

        if best_result is None or fitness < best_result[0]:
            best_result = (fitness, schedule, seed, history)

    runs_table = pd.DataFrame(runs)
    runs_table.to_csv(OUTPUT_FOLDER / "memetic_runs.csv", index=False)

    best_fitness, best_schedule, best_seed, best_history = best_result
    official = evaluate_schedule(best_schedule, problem)

    summary = pd.DataFrame([{
        "Algorithm": "Memetic",
        "Best": runs_table["Best Fitness"].min(),
        "Mean": runs_table["Best Fitness"].mean(),
        "Worst": runs_table["Best Fitness"].max(),
        "Mean Runtime (s)": runs_table["Runtime (seconds)"].mean(),
        "Conflicts": official["conflicts"],
        "Room Violations": official["room_violations"],
        "Gaps": official["gaps"],
    }])
    summary.to_csv(OUTPUT_FOLDER / "memetic_summary.csv", index=False)

    courses = problem["courses"].copy()
    slots = problem["time_slots"].set_index("ID")
    courses["Assigned Slot"] = best_schedule
    courses["Day"] = courses["Assigned Slot"].map(slots["Day"])
    courses["Period"] = courses["Assigned Slot"].map(slots["Period"])
    courses["Slot Label"] = courses["Assigned Slot"].map(slots["Label"])
    courses["Assigned Room"] = [
        official["room_assignments"].get(i) for i in range(len(courses))
    ]
    courses.to_csv(OUTPUT_FOLDER / "memetic_best_timetable.csv", index=False)

    plt.figure(figsize=(8, 4))
    plt.plot(range(len(best_history)), best_history)
    plt.xlabel("Generation")
    plt.ylabel("Best Fitness")
    plt.title(f"Memetic Algorithm Convergence (Seed {best_seed})")
    plt.tight_layout()
    plt.savefig(OUTPUT_FOLDER / "memetic_convergence.png")
    plt.close()

    print("\n=== Memetic Algorithm Summary ===")
    print(summary.to_string(index=False))
    print("Best seed:", best_seed)
    print("Results saved in:", OUTPUT_FOLDER)


if __name__ == "__main__":
    main()
