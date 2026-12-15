import math
import random

from src.diversity import calculate_diversity, preserve_diversity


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


def create_chromosome(num_courses, num_slots, rng=None):
    if num_courses <= 0:
        raise ValueError("num_courses must be greater than zero.")
    if num_slots <= 0:
        raise ValueError("num_slots must be greater than zero.")

    random_generator = rng if rng is not None else random
    return [
        random_generator.randint(0, num_slots - 1)
        for _ in range(num_courses)
    ]


def create_population(num_courses, num_slots, population_size=POPULATION_SIZE, rng=None):
    if population_size < 2:
        raise ValueError("population_size must be at least 2.")

    random_generator = rng if rng is not None else random
    return [
        create_chromosome(num_courses, num_slots, random_generator)
        for _ in range(population_size)
    ]


def tournament_selection(population, fitness_function, tournament_size=TOURNAMENT_SIZE, rng=None):
    if not population:
        raise ValueError("population must not be empty.")
    if tournament_size < 1:
        raise ValueError("tournament_size must be at least 1.")

    random_generator = rng if rng is not None else random
    sample_size = min(tournament_size, len(population))
    candidates = random_generator.sample(population, sample_size)
    best_candidate = min(candidates, key=fitness_function)
    return list(best_candidate)


def crossover(parent1, parent2, crossover_probability=CROSSOVER_PROBABILITY, rng=None):
    if len(parent1) != len(parent2):
        raise ValueError("Both parents must have the same chromosome length.")
    if not 0.0 <= crossover_probability <= 1.0:
        raise ValueError("crossover_probability must be between 0 and 1.")

    random_generator = rng if rng is not None else random
    parent1 = list(parent1)
    parent2 = list(parent2)

    if len(parent1) < 2 or random_generator.random() >= crossover_probability:
        return parent1.copy(), parent2.copy()

    crossover_point = random_generator.randint(1, len(parent1) - 1)
    child1 = parent1[:crossover_point] + parent2[crossover_point:]
    child2 = parent2[:crossover_point] + parent1[crossover_point:]
    return child1, child2


def mutation(chromosome, num_slots, mutation_probability=MUTATION_PROBABILITY, rng=None):
    if num_slots <= 0:
        raise ValueError("num_slots must be greater than zero.")
    if not 0.0 <= mutation_probability <= 1.0:
        raise ValueError("mutation_probability must be between 0 and 1.")

    random_generator = rng if rng is not None else random
    mutated_chromosome = list(chromosome)

    for index in range(len(mutated_chromosome)):
        if random_generator.random() < mutation_probability:
            mutated_chromosome[index] = random_generator.randint(0, num_slots - 1)

    return mutated_chromosome


def _validate_settings(settings):
    if settings is None:
        settings = {}
    if not isinstance(settings, dict):
        raise TypeError("settings must be a dictionary or None.")

    config = DEFAULT_SETTINGS.copy()
    config.update(settings)

    if config["population_size"] < 2:
        raise ValueError("population_size must be at least 2.")
    if config["generations"] < 1:
        raise ValueError("generations must be at least 1.")
    if config["tournament_size"] < 1:
        raise ValueError("tournament_size must be at least 1.")
    if not 1 <= config["elitism_count"] < config["population_size"]:
        raise ValueError("elitism_count must be at least 1 and smaller than population_size.")
    if not 0.0 <= config["crossover_probability"] <= 1.0:
        raise ValueError("crossover_probability must be between 0 and 1.")
    if not 0.0 <= config["mutation_probability"] <= 1.0:
        raise ValueError("mutation_probability must be between 0 and 1.")
    if not 0.0 <= config["diversity_threshold"] <= 1.0:
        raise ValueError("diversity_threshold must be between 0 and 1.")
    if not 0.0 < config["immigrant_ratio"] <= 1.0:
        raise ValueError("immigrant_ratio must be greater than 0 and at most 1.")
    if not isinstance(config["preserve_diversity"], bool):
        raise ValueError("preserve_diversity must be True or False.")

    return config


def genetic_algorithm( problem,
    fitness_function,
    settings=None,
    seed=None,
    initial_schedule=None):

    if not isinstance(problem, dict):
        raise TypeError("problem must be a dictionary.")
    if "num_courses" not in problem or "num_slots" not in problem:
        raise KeyError("problem must contain 'num_courses' and 'num_slots'.")
    if not callable(fitness_function):
        raise TypeError("fitness_function must be callable.")

    num_courses = int(problem["num_courses"])
    num_slots = int(problem["num_slots"])
    if num_courses <= 0:
        raise ValueError("problem['num_courses'] must be greater than zero.")
    if num_slots <= 0:
        raise ValueError("problem['num_slots'] must be greater than zero.")

    config = _validate_settings(settings)
    rng = random.Random(seed)

    fitness_cache = {}

    def evaluate(chromosome):
        chromosome_key = tuple(chromosome)
        if chromosome_key not in fitness_cache:
            score = fitness_function(list(chromosome), problem)
            try:
                score = float(score)
            except (TypeError, ValueError):
                raise TypeError("fitness_function must return a numeric value.")
            if not math.isfinite(score):
                raise ValueError("fitness_function must return a finite value.")
            fitness_cache[chromosome_key] = score
        return fitness_cache[chromosome_key]

    population = create_population(
        num_courses,
        num_slots,
        config["population_size"],
        rng,
    )

    if initial_schedule is not None:

        initial_schedule = [
            int(slot) for slot in initial_schedule
        ]

        if len(initial_schedule) != num_courses:
            raise ValueError(
                "Greedy schedule length does not match number of courses."
            )

        if any(slot < 0 or slot >= num_slots for slot in initial_schedule):
            raise ValueError(
                "Greedy schedule contains invalid time slots."
            )

        population[0] = initial_schedule.copy()

    if config["preserve_diversity"]:
        population = preserve_diversity(
            population,
            evaluate,
            num_courses,
            num_slots,
            threshold=config["diversity_threshold"],
            immigrant_ratio=config["immigrant_ratio"],
            protected_count=config["elitism_count"],
            rng=rng,
        )

    best_schedule = min(population, key=evaluate).copy()
    best_fitness = evaluate(best_schedule)

    history = [best_fitness]
    diversity_history = [calculate_diversity(population)]

    for _generation in range(1, config["generations"] + 1):
        ranked_population = sorted(population, key=evaluate)

        next_population = [
            chromosome.copy()
            for chromosome in ranked_population[:config["elitism_count"]]
        ]

        while len(next_population) < config["population_size"]:
            parent1 = tournament_selection(
                population,
                evaluate,
                config["tournament_size"],
                rng,
            )
            parent2 = tournament_selection(
                population,
                evaluate,
                config["tournament_size"],
                rng,
            )

            child1, child2 = crossover(
                parent1,
                parent2,
                config["crossover_probability"],
                rng,
            )

            child1 = mutation(
                child1,
                num_slots,
                config["mutation_probability"],
                rng,
            )
            child2 = mutation(
                child2,
                num_slots,
                config["mutation_probability"],
                rng,
            )

            next_population.append(child1)
            if len(next_population) < config["population_size"]:
                next_population.append(child2)

        if config["preserve_diversity"]:
            next_population = preserve_diversity(
                next_population,
                evaluate,
                num_courses,
                num_slots,
                threshold=config["diversity_threshold"],
                immigrant_ratio=config["immigrant_ratio"],
                protected_count=config["elitism_count"],
                rng=rng,
            )

        population = next_population

        generation_best = min(population, key=evaluate)
        generation_best_fitness = evaluate(generation_best)
        if generation_best_fitness < best_fitness:
            best_schedule = generation_best.copy()
            best_fitness = generation_best_fitness

        history.append(best_fitness)
        diversity_history.append(calculate_diversity(population))

    return best_schedule, history, diversity_history
