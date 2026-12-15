import random


def calculate_diversity(population):

    if len(population) < 2:
        return 0.0

    chromosome_length = len(population[0])

    if chromosome_length == 0:
        return 0.0

    if any(len(chromosome) != chromosome_length
           for chromosome in population):
        raise ValueError("All chromosomes must have the same length.")

    total_distance = 0
    number_of_pairs = 0

    for i in range(len(population)):
        for j in range(i + 1, len(population)):

            differences = sum(
                gene1 != gene2
                for gene1, gene2 in zip(
                    population[i],
                    population[j]
                )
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
    rng=None,
    max_attempts=20,
):
    if not population:
        return []

    if num_courses <= 0:
        raise ValueError("num_courses must be greater than zero.")
    if num_slots <= 0:
        raise ValueError("num_slots must be greater than zero.")
    if not 0.0 <= threshold <= 1.0:
        raise ValueError("threshold must be between 0 and 1.")
    if not 0.0 < immigrant_ratio <= 1.0:
        raise ValueError("immigrant_ratio must be greater than 0 and at most 1.")
    if protected_count < 1:
        raise ValueError("protected_count must be at least 1.")
    if max_attempts < 1:
        raise ValueError("max_attempts must be at least 1.")

    random_generator = rng if rng is not None else random
    copied_population = [list(chromosome) for chromosome in population]

    for chromosome in copied_population:
        if len(chromosome) != num_courses:
            raise ValueError("Every chromosome must have num_courses genes.")
        if any(not isinstance(gene, int) or not 0 <= gene < num_slots
               for gene in chromosome):
            raise ValueError("Chromosome genes must be integers in [0, num_slots).")

    current_diversity = calculate_diversity(copied_population)
    if current_diversity >= threshold or len(copied_population) <= 1:
        return copied_population

    sorted_population = sorted(copied_population, key=fitness_function)

    protected_count = min(protected_count, len(sorted_population) - 1)
    number_of_immigrants = max(
        1,
        int(len(sorted_population) * immigrant_ratio),
    )
    number_of_immigrants = min(
        number_of_immigrants,
        len(sorted_population) - protected_count,
    )

    kept_count = len(sorted_population) - number_of_immigrants
    new_population = [
        chromosome.copy()
        for chromosome in sorted_population[:kept_count]
    ]
    existing = {tuple(chromosome) for chromosome in new_population}

    best_chromosome = sorted_population[0]

    for immigrant_index in range(number_of_immigrants):

        immigrant = None

        for _attempt in range(max_attempts):

            # Half random, half mutated copies of the best chromosome
            if immigrant_index % 2 == 0:

                candidate = [
                    random_generator.randint(0, num_slots - 1)
                    for _ in range(num_courses)
                ]

            else:

                candidate = best_chromosome.copy()

                # Change approximately 3% of the genes
                number_of_changes = max(
                    1,
                    int(num_courses * 0.03)
                )

                positions = random_generator.sample(
                    range(num_courses),
                    number_of_changes
                )

                for position in positions:
                    candidate[position] = random_generator.randint(
                        0, num_slots - 1
                    )

            if tuple(candidate) not in existing:
                immigrant = candidate
                break

        # Fallback if a unique immigrant was not generated
        if immigrant is None:
            immigrant = [
                random_generator.randint(0, num_slots - 1)
                for _ in range(num_courses)
            ]

        new_population.append(immigrant)
        existing.add(tuple(immigrant))

    return new_population
