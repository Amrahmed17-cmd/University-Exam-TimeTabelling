import pickle

from pso import particle_swarm_optimization
from evaluation import evaluate_schedule
from fast_fitness import fast_fitness as fitness
from greedy_baseline import greedy_baseline

with open("data/processed_data.pkl", "rb") as file:
    problem = pickle.load(file)


greedy_result = greedy_baseline(problem)
print("Greedy fitness:", greedy_result["best_fitness"])

best_schedule, history = particle_swarm_optimization(
    problem=problem,
    fitness_function=fitness,
    settings={
        "swarm_size": 50,
        "iterations": 300,
        "inertia": 0.7,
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