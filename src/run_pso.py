import pickle
from pathlib import Path

from pso import particle_swarm_optimization
from evaluation import evaluate_schedule
from fast_fitness import fast_fitness as fitness
from greedy_baseline import greedy_baseline

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "processed" / "processed_data.pkl"

with open(DATA_FILE, "rb") as file:
    problem = pickle.load(file)


greedy_result = greedy_baseline(problem)
print("Greedy fitness:", greedy_result["best_fitness"])

best_schedule, history = particle_swarm_optimization(
    problem=problem,
    fitness_function=fitness,
    settings={
        "swarm_size": 50,
        "iterations": 300,
        "w_max": 0.9,
        "w_min": 0.4,
        "c1": 1.5,
        "c2": 1.5,
    },
    seed=42,
    initial_schedule=greedy_result["schedule"],
)

print("Initial Fitness:", history[0])
print("Best Fitness:", history[-1])
print("Schedule Length:", len(best_schedule))
print("History Length:", len(history))

report = evaluate_schedule(best_schedule, problem)

print("Detailed Evaluation:")
print("Conflicts:", report["conflicts"])
print("Room Violations:", report["room_violations"])
print("Gaps:", report["gaps"])