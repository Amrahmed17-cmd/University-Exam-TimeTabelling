import random


DEFAULT_SETTINGS = {
    "iterations": 750,
    "neighborhood_size": 20,
    "tabu_tenure": 10,
}


def tabu_search(problem, fitness_function, settings=None, seed=None, initial_schedule=None):
    config = DEFAULT_SETTINGS.copy()
    if settings:
        config.update(settings)

    rng = random.Random(seed)
    num_courses = problem["num_courses"]
    num_slots = problem["num_slots"]

    if initial_schedule is None:
        current_schedule = [
            rng.randint(0, num_slots - 1) for _ in range(num_courses)
        ]
    else:
        current_schedule = list(initial_schedule)

    current_fitness = fitness_function(current_schedule, problem)
    best_schedule = current_schedule.copy()
    best_fitness = current_fitness

    tabu_list = []
    history = [best_fitness]

    for _ in range(config["iterations"]):
        best_neighbor = None
        best_neighbor_fitness = float("inf")
        best_move = None

        for _ in range(config["neighborhood_size"]):
            neighbor = current_schedule.copy()
            course_index = rng.randint(0, num_courses - 1)
            old_slot = neighbor[course_index]
            new_slot = rng.randint(0, num_slots - 1)

            while new_slot == old_slot and num_slots > 1:
                new_slot = rng.randint(0, num_slots - 1)

            neighbor[course_index] = new_slot
            move = (course_index, old_slot, new_slot)
            reverse_move = (course_index, new_slot, old_slot)
            neighbor_fitness = fitness_function(neighbor, problem)

            is_tabu = reverse_move in tabu_list
            aspiration = neighbor_fitness < best_fitness

            if (not is_tabu or aspiration) and neighbor_fitness < best_neighbor_fitness:
                best_neighbor = neighbor
                best_neighbor_fitness = neighbor_fitness
                best_move = move

        if best_neighbor is not None:
            current_schedule = best_neighbor
            current_fitness = best_neighbor_fitness

            tabu_list.append(best_move)
            if len(tabu_list) > config["tabu_tenure"]:
                tabu_list.pop(0)

            if current_fitness < best_fitness:
                best_schedule = current_schedule.copy()
                best_fitness = current_fitness

        history.append(best_fitness)

    return best_schedule, history
