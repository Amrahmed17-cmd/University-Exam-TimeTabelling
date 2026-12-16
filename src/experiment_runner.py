
import time

from simulated_annealing import SimulatedAnnealing


def run_experiments(problem, fitness_function, settings, seeds, initial_solution):
    results = []
    schedules = []
    histories = []

    for seed in seeds:
        start_time = time.time()

        algorithm = SimulatedAnnealing(
            problem,
            fitness_function,
            settings,
            seed
        )

        best_schedule, history = algorithm.run(initial_solution)
        run_time = time.time() - start_time
        best_fitness = fitness_function(best_schedule, problem)

        results.append({
            "Seed": seed,
            "Best Fitness": best_fitness,
            "Iterations": settings["iterations"],
            "Runtime (seconds)": run_time
        })

        schedules.append(best_schedule)
        histories.append(history)

    return results, schedules, histories
