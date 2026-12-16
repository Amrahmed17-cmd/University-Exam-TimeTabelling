"""PSO version of experiment_runner.run_experiments (same return format)."""
import time

from pso import particle_swarm_optimization


def run_pso_experiments(problem, fitness_function, settings, seeds, initial_solution):
    results = []
    schedules = []
    histories = []

    for seed in seeds:
        start_time = time.time()

        best_schedule, history = particle_swarm_optimization(
            problem=problem,
            fitness_function=fitness_function,
            settings=settings,
            seed=seed,
            initial_schedule=initial_solution,
        )

        run_time = time.time() - start_time
        best_fitness = fitness_function(best_schedule, problem)

        results.append({
            "Seed": seed,
            "Best Fitness": best_fitness,
            "Iterations": settings["iterations"],
            "Runtime (seconds)": run_time,
        })

        schedules.append(best_schedule)
        histories.append(history)

    return results, schedules, histories