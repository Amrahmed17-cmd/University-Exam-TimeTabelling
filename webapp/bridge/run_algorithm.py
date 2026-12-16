import contextlib
import io
import json
import pickle
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))

import pandas as pd

from evaluation import evaluate_schedule
from fast_fitness import fast_fitness
from genetic_algorithm import genetic_algorithm
from greedy_baseline import greedy_baseline
from memetic_algorithm import memetic_algorithm
from pso import particle_swarm_optimization
from simulated_annealing import SimulatedAnnealing

DATA_FILE = ROOT / "data" / "processed" / "processed_data.pkl"
GREEDY_FILE = ROOT / "outputs" / "greedy_timetable.csv"
OUT = sys.stdout


def emit(message):
    OUT.write(json.dumps(message) + "\n")
    OUT.flush()


def greedy_start(problem):
    if GREEDY_FILE.exists():
        return [int(slot) for slot in pd.read_csv(GREEDY_FILE)["Assigned Slot"]]
    return [int(slot) for slot in greedy_baseline(problem)["schedule"]]


def main():
    config = json.loads(sys.argv[1])
    algorithm = config["algorithm"]
    settings = config.get("settings", {})
    seed = int(config.get("seed", 11))

    with open(DATA_FILE, "rb") as file:
        problem = pickle.load(file)

    state = {"evaluations": 0, "best": None, "last": 0}
    every = max(1, int(config.get("reportEvery", 150)))

    def tracked(schedule, data):
        value = float(fast_fitness(schedule, data))
        state["evaluations"] += 1
        if state["best"] is None or value < state["best"]:
            state["best"] = value
        if state["evaluations"] - state["last"] >= every:
            state["last"] = state["evaluations"]
            emit({"type": "progress", "evaluations": state["evaluations"], "best": state["best"],
                  "elapsed": time.time() - start})
        return value

    start = time.time()
    emit({"type": "start", "algorithm": algorithm, "seed": seed})

    if algorithm == "Greedy":
        with contextlib.redirect_stdout(io.StringIO()):
            schedule = [int(slot) for slot in greedy_baseline(problem)["schedule"]]
        history = [float(fast_fitness(schedule, problem))]
    else:
        initial = greedy_start(problem) if config.get("greedyStart", True) else None
        with contextlib.redirect_stdout(io.StringIO()):
            if algorithm == "GA":
                schedule, history, _ = genetic_algorithm(problem, tracked, settings, seed, initial)
            elif algorithm == "SA":
                schedule, history = SimulatedAnnealing(problem, tracked, settings, seed).run(initial)
            elif algorithm == "PSO":
                schedule, history = particle_swarm_optimization(problem, tracked, settings, seed, initial)
            else:
                schedule, history = memetic_algorithm(problem, tracked, settings, seed, initial)

    schedule = [int(slot) for slot in schedule]
    official = evaluate_schedule(schedule, problem)
    slots = problem["time_slots"].set_index("ID")
    courses = problem["courses"]

    timetable = [
        {
            "course": courses.loc[i, "Course"],
            "slot": schedule[i],
            "day": int(slots.loc[schedule[i], "Day"]) if schedule[i] in slots.index else None,
            "period": int(slots.loc[schedule[i], "Period"]) if schedule[i] in slots.index else None,
            "room": official["room_assignments"].get(i),
            "enrolment": float(courses.loc[i, "Enrolment Estimate"]),
        }
        for i in range(len(schedule))
    ]

    emit({
        "type": "result",
        "algorithm": algorithm,
        "seed": seed,
        "settings": settings,
        "fitness": float(official["fitness"]),
        "conflicts": float(official["conflicts"]),
        "roomViolations": int(official["room_violations"]),
        "gaps": int(official["gaps"]),
        "runtime": time.time() - start,
        "evaluations": state["evaluations"],
        "history": [float(value) for value in history],
        "timetable": timetable,
    })


if __name__ == "__main__":
    main()
