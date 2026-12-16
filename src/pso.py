import random

DEFAULT_SETTINGS = {
    "swarm_size": 50,
    "iterations": 300,
    "w_max": 0.9,
    "w_min": 0.4,
    "c1": 1.5,
    "c2": 1.5,
    "init_mutation_rate": 0.01,
}


def particle_swarm_optimization(problem, fitness_function, settings=None, seed=None, initial_schedule=None):
    config = DEFAULT_SETTINGS.copy()
    if settings:
        config.update(settings)

    rng = random.Random(seed)
    num_courses = problem["num_courses"]
    max_slot = problem["num_slots"] - 1
    swarm_size = config["swarm_size"]
    iterations = config["iterations"]

    def to_schedule(position):
        return [int(round(x)) for x in position]

    # Particle 0 starts at the greedy schedule, the others are small random changes of it
    positions = []
    for i in range(swarm_size):
        if initial_schedule is None:
            position = [rng.uniform(0, max_slot) for _ in range(num_courses)]
        else:
            position = [float(slot) for slot in initial_schedule]
            if i > 0:
                for d in range(num_courses):
                    if rng.random() < config["init_mutation_rate"]:
                        position[d] = float(rng.randint(0, max_slot))
        positions.append(position)

    velocities = [
        [rng.uniform(-1, 1) for _ in range(num_courses)]
        for _ in range(swarm_size)
    ]

    pbest_positions = [position.copy() for position in positions]
    pbest_fitness = [fitness_function(to_schedule(p), problem) for p in positions]

    best_index = min(range(swarm_size), key=lambda i: pbest_fitness[i])
    gbest_position = pbest_positions[best_index].copy()
    gbest_fitness = pbest_fitness[best_index]

    history = [gbest_fitness]

    for iteration in range(iterations):

        # Linearly decrease inertia weight
        w = config["w_max"] - (config["w_max"] - config["w_min"]) * iteration / iterations

        for i in range(swarm_size):
            for d in range(num_courses):
                r1 = rng.random()
                r2 = rng.random()

                velocities[i][d] = (
                    w * velocities[i][d]
                    + config["c1"] * r1 * (pbest_positions[i][d] - positions[i][d])
                    + config["c2"] * r2 * (gbest_position[d] - positions[i][d])
                )

                # Keep the particle inside the slot range
                positions[i][d] = min(max_slot, max(0, positions[i][d] + velocities[i][d]))

            fitness = fitness_function(to_schedule(positions[i]), problem)

            if fitness < pbest_fitness[i]:
                pbest_positions[i] = positions[i].copy()
                pbest_fitness[i] = fitness

            if pbest_fitness[i] < gbest_fitness:
                gbest_position = pbest_positions[i].copy()
                gbest_fitness = pbest_fitness[i]

        history.append(gbest_fitness)

    return to_schedule(gbest_position), history
