import random


DEFAULT_SETTINGS = {
    "population_size": 10,
    "generations": 80,
    "crossover_probability": 0.8,
    "mutation_probability": 0.01,
    "tournament_size": 3,
    "elitism_count": 1,
    "local_search_steps": 20,
}


def memetic_algorithm(problem, fitness_function, settings=None, seed=None, initial_schedule=None):
    config = DEFAULT_SETTINGS.copy()
    if settings:
        config.update(settings)

    rng = random.Random(seed)
    num_courses = problem["num_courses"]
    num_slots = problem["num_slots"]
    population_size = config["population_size"]

    fitness_cache = {}

    def evaluate(schedule):
        key = tuple(schedule)
        if key not in fitness_cache:
            fitness_cache[key] = fitness_function(list(schedule), problem)
        return fitness_cache[key]

    def tournament_selection(population):
        candidates = rng.sample(population, config["tournament_size"])
        return min(candidates, key=evaluate).copy()

    def crossover(parent1, parent2):
        if rng.random() >= config["crossover_probability"]:
            return parent1.copy(), parent2.copy()
        point = rng.randint(1, num_courses - 1)
        child1 = parent1[:point] + parent2[point:]
        child2 = parent2[:point] + parent1[point:]
        return child1, child2

    def mutation(schedule):
        for i in range(num_courses):
            if rng.random() < config["mutation_probability"]:
                schedule[i] = rng.randint(0, num_slots - 1)
        return schedule

    def local_search(schedule):
        fitness = evaluate(schedule)
        for _ in range(config["local_search_steps"]):
            neighbor = schedule.copy()
            course = rng.randint(0, num_courses - 1)
            neighbor[course] = rng.randint(0, num_slots - 1)
            neighbor_fitness = evaluate(neighbor)
            if neighbor_fitness < fitness:
                schedule = neighbor
                fitness = neighbor_fitness
        return schedule

    population = [
        [rng.randint(0, num_slots - 1) for _ in range(num_courses)]
        for _ in range(population_size)
    ]

    if initial_schedule is not None:
        population[0] = [int(slot) for slot in initial_schedule]

    best_schedule = min(population, key=evaluate).copy()
    best_fitness = evaluate(best_schedule)
    history = [best_fitness]

    for generation in range(config["generations"]):
        ranked_population = sorted(population, key=evaluate)
        next_population = [s.copy() for s in ranked_population[:config["elitism_count"]]]

        while len(next_population) < population_size:
            parent1 = tournament_selection(population)
            parent2 = tournament_selection(population)

            child1, child2 = crossover(parent1, parent2)

            next_population.append(local_search(mutation(child1)))
            if len(next_population) < population_size:
                next_population.append(local_search(mutation(child2)))

        population = next_population

        generation_best = min(population, key=evaluate)
        if evaluate(generation_best) < best_fitness:
            best_schedule = generation_best.copy()
            best_fitness = evaluate(generation_best)

        history.append(best_fitness)

    return best_schedule, history
