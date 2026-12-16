
import numpy as np

_ROOM_CACHE = {}


def check_student_conflicts(schedule, conflict_matrix):
    matrix = np.asarray(conflict_matrix)
    schedule = np.asarray(schedule)

    conflicts = 0

    for slot in np.unique(schedule):
        indexes = np.where(schedule == slot)[0]

        if slot >= 0 and len(indexes) > 1:
            sub_matrix = matrix[np.ix_(indexes, indexes)]
            conflicts += np.triu(sub_matrix, k=1).sum()

    return float(conflicts)


def get_room_options(problem):
    key = id(problem)

    if key in _ROOM_CACHE:
        return _ROOM_CACHE[key]

    courses = problem["courses"]
    rooms = problem["rooms"]

    options = []

    for _, course in courses.iterrows():
        suitable = rooms[
            (rooms["Capacity Min"] >= course["Enrolment Max"])
            &
            (
                (rooms["Three Hour"] == True)
                if course["Duration"] == 3
                else True
            )
        ]

        suitable = suitable.sort_values("Capacity Max")

        options.append([
            (index, room["Name"])
            for index, room in suitable.iterrows()
        ])

    _ROOM_CACHE[key] = options
    return options


def assign_rooms(schedule, problem):
    options = get_room_options(problem)

    assignments = {}
    unassigned = []
    used_rooms = {}

    order = sorted(
        range(len(schedule)),
        key=lambda i: len(options[i])
    )

    for i in order:
        slot = schedule[i]

        if slot not in used_rooms:
            used_rooms[slot] = set()

        assigned = False

        for room_index, room_name in options[i]:
            if room_name not in used_rooms[slot]:
                assignments[i] = room_name
                used_rooms[slot].add(room_name)
                assigned = True
                break

        if not assigned:
            unassigned.append(i)

    return assignments, unassigned


def evaluate_schedule(schedule, problem):

    conflicts = check_student_conflicts(
        schedule,
        problem["conflict_matrix"]
    )

    assignments, unassigned = assign_rooms(
        schedule,
        problem
    )

    room_violations = len(unassigned)

    fitness_value = (
        100 * conflicts
        + 10000 * room_violations
    )

    return {
        "fitness": fitness_value,
        "conflicts": conflicts,
        "room_violations": room_violations,
        "gaps": 0,
        "room_assignments": assignments,
        "unassigned_courses": unassigned
    }


def fitness(schedule, problem):
    return evaluate_schedule(schedule, problem)["fitness"]

