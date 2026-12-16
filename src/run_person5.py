import json
import pickle
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

from evaluation import evaluate_schedule
from fast_fitness import fast_fitness
from greedy_baseline import greedy_baseline
from pso_runner import run_pso_experiments
from statistical_analysis import create_summary


SRC_FOLDER = Path(__file__).resolve().parent
PROJECT_FOLDER = SRC_FOLDER.parent
DATA_FILE = PROJECT_FOLDER / "data" / "processed" / "processed_data.pkl"
OUTPUT_FOLDER = PROJECT_FOLDER / "outputs"


def pad_histories(histories):
    longest = max(len(h) for h in histories)
    return [h + [h[-1]] * (longest - len(h)) for h in histories]


def main():
    if not DATA_FILE.exists():
        print("Processed data file was not found. Run prepare_data.py first.")
        return

    OUTPUT_FOLDER.mkdir(exist_ok=True)

    with open(DATA_FILE, "rb") as file:
        problem = pickle.load(file)

    settings = {
        "swarm_size": 50,
        "iterations": 300,
        "w_max": 0.9,
        "w_min": 0.4,
        "c1": 1.5,
        "c2": 1.5,
        "init_mutation_rate": 0.01,
    }

    seeds = [11, 22, 33, 44, 55]

    print("Number of Courses:", problem["num_courses"])
    print("Number of Rooms:", len(problem["rooms"]))
    print("Number of Time Slots:", problem["num_slots"])

    print("Running Greedy to get an initial solution...")
    greedy_result = greedy_baseline(problem)
    initial_solution = greedy_result["schedule"]
    print("Greedy Fitness:", greedy_result["best_fitness"])

    print("Running PSO...")
    results, schedules, histories = run_pso_experiments(
        problem, fast_fitness, settings, seeds, initial_solution
    )
    histories = pad_histories(histories)

    summary, best_schedule = create_summary(results, schedules)
    evaluation = evaluate_schedule(best_schedule, problem)

    summary["Conflicts"] = evaluation["conflicts"]
    summary["Room Violations"] = evaluation["room_violations"]
    summary["Gaps"] = evaluation["gaps"]
    summary["Greedy Fitness"] = greedy_result["best_fitness"]

    pd.DataFrame(results).to_csv(OUTPUT_FOLDER / "pso_experiment_results.csv", index=False)

    with open(OUTPUT_FOLDER / "pso_summary.json", "w", encoding="utf-8") as file:
        json.dump(summary, file, indent=4)

    courses = problem["courses"].copy()
    time_slots = problem["time_slots"].set_index("ID")

    courses["Assigned Slot"] = best_schedule
    courses["Day"] = courses["Assigned Slot"].map(time_slots["Day"])
    courses["Period"] = courses["Assigned Slot"].map(time_slots["Period"])
    courses["Slot Label"] = courses["Assigned Slot"].map(time_slots["Label"])
    courses["Assigned Room"] = [
        evaluation["room_assignments"].get(index)
        for index in range(len(courses))
    ]
    courses.to_csv(OUTPUT_FOLDER / "best_pso_timetable.csv", index=False)

    history_table = pd.DataFrame()
    history_table["Iteration"] = range(len(histories[0]))
    for index in range(len(seeds)):
        history_table["Seed " + str(seeds[index])] = histories[index]
    history_table.to_csv(OUTPUT_FOLDER / "pso_fitness_history.csv", index=False)

    plt.figure()
    for index in range(len(seeds)):
        plt.plot(histories[index], label="Seed " + str(seeds[index]))
    plt.xlabel("Iteration")
    plt.ylabel("Best Fitness")
    plt.title("PSO Fitness History")
    plt.legend()
    plt.tight_layout()
    plt.savefig(OUTPUT_FOLDER / "pso_fitness_history.png")
    plt.close()

    print("\nPSO Results")
    print("Best Fitness:", summary["Best Fitness"])
    print("Conflicts:", summary["Conflicts"])
    print("Room Violations:", summary["Room Violations"])
    print("Gaps:", summary["Gaps"])
    print("Final Diversity:", round(summary["Final Diversity (%)"], 2), "%")
    print("Best Seed:", summary["Best Run Seed"])
    print("Results saved in:", OUTPUT_FOLDER)


if __name__ == "__main__":
    main()