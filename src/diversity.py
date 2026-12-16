import random


def calculate_diversity(population):
    if len(population) < 2:
        return 0.0

    chromosome_length = len(population[0])
    total_distance = 0
    number_of_pairs = 0

    for i in range(len(population)):
        for j in range(i + 1, len(population)):
            differences = sum(
                gene1 != gene2
                for gene1, gene2 in zip(population[i], population[j])
            )
            total_distance += differences / chromosome_length
            number_of_pairs += 1

    return total_distance / number_of_pairs


def preserve_diversity(
    population,
    fitness_function,
    num_courses,
    num_slots,
    threshold=0.5,
    immigrant_ratio=0.2,
    protected_count=1,
    rng=random,
    max_attempts=20,
):
    copied_population = [list(chromosome) for chromosome in population]

    if calculate_diversity(copied_population) >= threshold:
        return copied_population

    sorted_population = sorted(copied_population, key=fitness_function)

    protected_count = min(protected_count, len(sorted_population) - 1)
    number_of_immigrants = max(1, int(len(sorted_population) * immigrant_ratio))
    number_of_immigrants = min(number_of_immigrants, len(sorted_population) - protected_count)

    kept_count = len(sorted_population) - number_of_immigrants
    new_population = [chromosome.copy() for chromosome in sorted_population[:kept_count]]
    existing = {tuple(chromosome) for chromosome in new_population}

    best_chromosome = sorted_population[0]

    for immigrant_index in range(number_of_immigrants):
        immigrant = None

        for _ in range(max_attempts):

            # Half random, half mutated copies of the best chromosome
            if immigrant_index % 2 == 0:
                candidate = [rng.randint(0, num_slots - 1) for _ in range(num_courses)]
            else:
                candidate = best_chromosome.copy()
                number_of_changes = max(1, int(num_courses * 0.03))
                for position in rng.sample(range(num_courses), number_of_changes):
                    candidate[position] = rng.randint(0, num_slots - 1)

            if tuple(candidate) not in existing:
                immigrant = candidate
                break

        if immigrant is None:
            immigrant = [rng.randint(0, num_slots - 1) for _ in range(num_courses)]

        new_population.append(immigrant)
        existing.add(tuple(immigrant))

    return new_population
