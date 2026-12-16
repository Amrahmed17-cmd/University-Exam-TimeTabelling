import argparse
import json
import pickle
from pathlib import Path

import pandas as pd

from evaluation import evaluate_schedule
from fast_fitness import fast_fitness
from genetic_algorithm import genetic_algorithm
from greedy_baseline import greedy_baseline

SRC_DIR = Path(__file__).resolve().parent
PROJECT_DIR = SRC_DIR.parent


def parse_args():
    parser = argparse.ArgumentParser()
    parser.add_argument("--population", type=int, default=10)
    parser.add_argument("--generations", type=int, default=5)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--no-diversity", action="store_true")
    return parser.parse_args()


def main():
    args = parse_args()
    processed_path = PROJECT_DIR / "data" / "processed" / "processed_data.pkl"
    output_dir = PROJECT_DIR / "outputs"
    output_dir.mkdir(parents=True, exist_ok=True)

    with processed_path.open("rb") as file:
        problem = pickle.load(file)

    settings = {
        "population_size": args.population,
        "generations": args.generations,
        "crossover_probability": 0.8,
        "mutation_probability": 0.02,
        "tournament_size": 3,
        "elitism_count": 1,
        "preserve_diversity": not args.no_diversity,
        "diversity_threshold": 0.70,
        "immigrant_ratio": 0.2,
    }

    print(f"Loaded problem: {problem['num_courses']} courses, "
          f"{problem['num_slots']} time slots.")

    print("\nRunning Greedy Baseline...")

    greedy_result = greedy_baseline(problem)

    greedy_schedule = greedy_result["schedule"]

    print("Greedy fitness:", greedy_result["best_fitness"])

    print("\nRunning Genetic Algorithm...")

    best_schedule, history, diversity_history = genetic_algorithm(
        problem=problem,
        fitness_function=fast_fitness,
        settings=settings,
        seed=args.seed,
        initial_schedule=greedy_schedule
    )

    evaluation = evaluate_schedule(best_schedule, problem)

    courses = problem["courses"].copy()
    time_slots = problem["time_slots"].set_index("ID")
    courses["Assigned Slot"] = best_schedule
    courses["Day"] = courses["Assigned Slot"].map(time_slots["Day"])
    courses["Period"] = courses["Assigned Slot"].map(time_slots["Period"])
    courses["Slot Label"] = courses["Assigned Slot"].map(time_slots["Label"])
    courses["Assigned Room"] = [
        evaluation["room_assignments"].get(i)
        for i in range(len(courses))
    ]

    schedule_path = output_dir / "ga_schedule.csv"
    history_path = output_dir / "ga_history.csv"
    summary_path = output_dir / "ga_summary.json"

    courses.to_csv(schedule_path, index=False)

    pd.DataFrame({
        "Generation": range(len(history)),
        "Best Fitness": history,
        "Diversity": diversity_history,
    }).to_csv(history_path, index=False)

    summary = {
        "best_fitness": evaluation["fitness"],
        "conflicts": evaluation["conflicts"],
        "room_violations": evaluation["room_violations"],
        "gaps": evaluation["gaps"],
        "num_courses": problem["num_courses"],
        "num_slots": problem["num_slots"],
        "population_size": args.population,
        "generations": args.generations,
        "seed": args.seed,
        "diversity_preservation": not args.no_diversity,
        "initial_diversity": diversity_history[0],
        "final_diversity": diversity_history[-1],
        "unmatched_courses": problem.get("unmatched_courses", []),
    }
    with summary_path.open("w", encoding="utf-8") as file:
        json.dump(summary, file, indent=4, ensure_ascii=False)

    person2_summary_path = output_dir / "summary.json"
    if person2_summary_path.exists():
        with person2_summary_path.open("r", encoding="utf-8") as file:
            person2_summary = json.load(file)
        if "fitness" in person2_summary:
            print(f"Person 2 greedy fitness: {person2_summary['fitness']}")
            print(f"Person 3 GA fitness:     {evaluation['fitness']}")

    print("\nGA run completed.")
    print(f"Best fitness: {evaluation['fitness']}")
    print(f"Conflicts: {evaluation['conflicts']}")
    print(f"Room violations: {evaluation['room_violations']}")
    print(f"Gaps: {evaluation['gaps']}")
    print(f"Final diversity: {diversity_history[-1]:.4f}")
    print(f"Schedule saved to: {schedule_path}")
    print(f"History saved to: {history_path}")
    print(f"Summary saved to: {summary_path}")


if __name__ == "__main__":
    main()
