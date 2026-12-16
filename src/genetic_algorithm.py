import random

from diversity import calculate_diversity, preserve_diversity


POPULATION_SIZE = 30
GENERATIONS = 100
CROSSOVER_PROBABILITY = 0.8
MUTATION_PROBABILITY = 0.02
TOURNAMENT_SIZE = 3
ELITISM_COUNT = 1
DIVERSITY_THRESHOLD = 0.5
IMMIGRANT_RATIO = 0.2

DEFAULT_SETTINGS = {
    "population_size": POPULATION_SIZE,
    "generations": GENERATIONS,
    "crossover_probability": CROSSOVER_PROBABILITY,
    "mutation_probability": MUTATION_PROBABILITY,
    "tournament_size": TOURNAMENT_SIZE,
    "elitism_count": ELITISM_COUNT,
    "preserve_diversity": True,
    "diversity_threshold": DIVERSITY_THRESHOLD,
    "immigrant_ratio": IMMIGRANT_RATIO,
}


def create_chromosome(num_courses, num_slots, rng=random):
    return [rng.randint(0, num_slots - 1) for _ in range(num_courses)]


def create_population(num_courses, num_slots, population_size=POPULATION_SIZE, rng=random):
    return [
        create_chromosome(num_courses, num_slots, rng)
        for _ in range(population_size)
    ]


def tournament_selection(population, fitness_function, tournament_size=TOURNAMENT_SIZE, rng=random):
    candidates = rng.sample(population, min(tournament_size, len(population)))
    return list(min(candidates, key=fitness_function))


def crossover(parent1, parent2, crossover_probability=CROSSOVER_PROBABILITY, rng=random):
    parent1 = list(parent1)
    parent2 = list(parent2)

    if rng.random() >= crossover_probability:
        return parent1.copy(), parent2.copy()

    point = rng.randint(1, len(parent1) - 1)
    child1 = parent1[:point] + parent2[point:]
    child2 = parent2[:point] + parent1[point:]
    return child1, child2


def mutation(chromosome, num_slots, mutation_probability=MUTATION_PROBABILITY, rng=random):
    mutated = list(chromosome)

    for i in range(len(mutated)):
        if rng.random() < mutation_probability:
            mutated[i] = rng.randint(0, num_slots - 1)

    return mutated


def genetic_algorithm(problem, fitness_function, settings=None, seed=None, initial_schedule=None):
    config = DEFAULT_SETTINGS.copy()
    if settings:
        config.update(settings)

    num_courses = problem["num_courses"]
    num_slots = problem["num_slots"]
    rng = random.Random(seed)

    fitness_cache = {}

    def evaluate(chromosome):
        key = tuple(chromosome)
        if key not in fitness_cache:
            fitness_cache[key] = fitness_function(list(chromosome), problem)
        return fitness_cache[key]

    population = create_population(num_courses, num_slots, config["population_size"], rng)

    if initial_schedule is not None:
        population[0] = [int(slot) for slot in initial_schedule]

    if config["preserve_diversity"]:
        population = preserve_diversity(
            population, evaluate, num_courses, num_slots,
            threshold=config["diversity_threshold"],
            immigrant_ratio=config["immigrant_ratio"],
            protected_count=config["elitism_count"],
            rng=rng,
        )

    best_schedule = min(population, key=evaluate).copy()
    best_fitness = evaluate(best_schedule)

    history = [best_fitness]
    diversity_history = [calculate_diversity(population)]

    for generation in range(config["generations"]):
        ranked_population = sorted(population, key=evaluate)

        # Elitism: keep the best chromosomes
        next_population = [
            chromosome.copy()
            for chromosome in ranked_population[:config["elitism_count"]]
        ]

        while len(next_population) < config["population_size"]:
            parent1 = tournament_selection(population, evaluate, config["tournament_size"], rng)
            parent2 = tournament_selection(population, evaluate, config["tournament_size"], rng)

            child1, child2 = crossover(parent1, parent2, config["crossover_probability"], rng)

            child1 = mutation(child1, num_slots, config["mutation_probability"], rng)
            child2 = mutation(child2, num_slots, config["mutation_probability"], rng)

            next_population.append(child1)
            if len(next_population) < config["population_size"]:
                next_population.append(child2)

        if config["preserve_diversity"]:
            next_population = preserve_diversity(
                next_population, evaluate, num_courses, num_slots,
                threshold=config["diversity_threshold"],
                immigrant_ratio=config["immigrant_ratio"],
                protected_count=config["elitism_count"],
                rng=rng,
            )

        population = next_population

        generation_best = min(population, key=evaluate)
        if evaluate(generation_best) < best_fitness:
            best_schedule = generation_best.copy()
            best_fitness = evaluate(generation_best)

        history.append(best_fitness)
        diversity_history.append(calculate_diversity(population))

    return best_schedule, history, diversity_history
