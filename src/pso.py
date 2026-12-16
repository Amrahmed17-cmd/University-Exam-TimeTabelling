import math
import random

DEFAULT_SETTINGS = {
    "swarm_size": 50,
    "iterations": 300,
    "inertia": 0.7,
    "c1": 1.5,
    "c2": 1.5,
    "max_velocity_ratio": 0.3,
    "local_search_passes": 2,
    "init_mutation_rate": 0.05,
}


def _validate_settings(settings):
    config = DEFAULT_SETTINGS.copy()
    if settings:
        config.update(settings)

    if config["swarm_size"] < 2:
        raise ValueError("swarm_size must be at least 2.")
    if config["iterations"] < 1:
        raise ValueError("iterations must be at least 1.")

    return config


def particle_swarm_optimization(
    problem,
    fitness_function,
    settings=None,
    seed=None,
    initial_schedule=None,
):
    num_courses = int(problem["num_courses"])
    num_slots = int(problem["num_slots"])

    config = _validate_settings(settings)
    rng = random.Random(seed)

    max_slot = num_slots - 1
    v_max = config["max_velocity_ratio"] * max_slot

    cache = {}

    def to_schedule(position):
        return [
            min(max_slot, max(0, int(round(x))))
            for x in position
        ]

    def evaluate(schedule):
        key = tuple(schedule)

        if key not in cache:
            score = float(fitness_function(schedule, problem))

            if not math.isfinite(score):
                raise ValueError("Fitness must be finite.")

            cache[key] = score

        return cache[key]

    positions = [
        [rng.uniform(0, max_slot) for _ in range(num_courses)]
        for _ in range(config["swarm_size"])
    ]

    velocities = [
        [rng.uniform(-v_max, v_max) for _ in range(num_courses)]
        for _ in range(config["swarm_size"])
    ]

    if initial_schedule is not None:
        initial_schedule = [int(s) for s in initial_schedule]

        if len(initial_schedule) != num_courses:
            raise ValueError("Invalid initial schedule length.")

        if any(s < 0 or s >= num_slots for s in initial_schedule):
            raise ValueError("Invalid time slot.")

        for i in range(config["swarm_size"]):
            pos = [float(s) for s in initial_schedule]

            if i > 0:
                for d in range(num_courses):
                    if rng.random() < config["init_mutation_rate"]:
                        pos[d] = rng.uniform(0, max_slot)

            positions[i] = pos

    personal_best_pos = [p.copy() for p in positions]
    personal_best_fit = [evaluate(to_schedule(p)) for p in positions]

    best_index = min(
        range(config["swarm_size"]),
        key=lambda i: personal_best_fit[i]
    )

    global_best_pos = personal_best_pos[best_index].copy()
    global_best_fit = personal_best_fit[best_index]

    history = [global_best_fit]

   
    for iteration in range(config["iterations"]):

        for i in range(config["swarm_size"]):
            for d in range(num_courses):

                r1 = rng.random()
                r2 = rng.random()

                velocity = (
                    config["inertia"] * velocities[i][d]
                    + config["c1"] * r1 *
                    (personal_best_pos[i][d] - positions[i][d])
                    + config["c2"] * r2 *
                    (global_best_pos[d] - positions[i][d])
                )

                velocity = max(-v_max, min(v_max, velocity))
                velocities[i][d] = velocity

                new_position = positions[i][d] + velocity

                if new_position < 0 or new_position > max_slot:
                    new_position = max(
                        0.0,
                        min(float(max_slot), new_position)
                    )
                    velocities[i][d] = -velocity * 0.5

                positions[i][d] = new_position

            schedule = to_schedule(positions[i])
            fit = evaluate(schedule)

            if fit < personal_best_fit[i]:
                personal_best_fit[i] = fit
                personal_best_pos[i] = positions[i].copy()

                if fit < global_best_fit:
                    global_best_fit = fit
                    global_best_pos = positions[i].copy()

        history.append(global_best_fit)

    best_schedule = to_schedule(global_best_pos)
    best_fitness = evaluate(best_schedule)

    for _ in range(config["local_search_passes"]):
        improved = False

        course_order = list(range(num_courses))
        rng.shuffle(course_order)

        for course in course_order:
            current_slot = best_schedule[course]
            chosen_slot = current_slot
            chosen_fitness = best_fitness

            for slot in range(num_slots):
                if slot == current_slot:
                    continue

                candidate = best_schedule.copy()
                candidate[course] = slot

                score = evaluate(candidate)

                if score < chosen_fitness:
                    chosen_fitness = score
                    chosen_slot = slot

            if chosen_slot != current_slot:
                best_schedule[course] = chosen_slot
                best_fitness = chosen_fitness
                improved = True

        history.append(best_fitness)

        if not improved:
            break

    return best_schedule, history