
import numpy as np

from evaluation import evaluate_schedule


def greedy_baseline(problem):
    courses = problem["courses"]
    rooms = problem["rooms"]
    conflict_matrix = np.array(problem["conflict_matrix"])

    num_courses = problem["num_courses"]
    num_slots = problem["num_slots"]

    conflict_degree = conflict_matrix.sum(axis=1)

    suitable_rooms = {}

    for i in range(num_courses):
        suitable_rooms[i] = []

        for j, room in rooms.iterrows():
            if room["Capacity Min"] >= courses.iloc[i]["Enrolment Max"]:
                if courses.iloc[i]["Duration"] != 3 or room["Three Hour"]:
                    suitable_rooms[i].append(j)

    course_order = sorted(
        range(num_courses),
        key=lambda i: (
            len(suitable_rooms[i]),
            -conflict_degree[i]
        )
    )

    schedule = np.full(num_courses, -1, dtype=int)

    slot_courses = {
        slot: []
        for slot in range(num_slots)
    }

    slot_rooms = {
        slot: []
        for slot in range(num_slots)
    }

    room_assignments = {}

    for course_index in course_order:
        best_slot = None
        best_room = None
        best_cost = float("inf")

        for slot in range(num_slots):
            conflicts = sum(
                conflict_matrix[course_index][other]
                for other in slot_courses[slot]
            )

            available_rooms = [
                j for j in suitable_rooms[course_index]
                if rooms.iloc[j]["Name"] not in slot_rooms[slot]
            ]

            if not available_rooms:
                continue

            available_rooms.sort(
                key=lambda j: rooms.iloc[j]["Capacity Max"]
            )

            room_index = available_rooms[0]

            cost = conflicts * 100000 + len(slot_courses[slot])

            if cost < best_cost:
                best_cost = cost
                best_slot = slot
                best_room = room_index

        if best_slot is not None:
            schedule[course_index] = best_slot
            slot_courses[best_slot].append(course_index)

            room_name = rooms.iloc[best_room]["Name"]
            slot_rooms[best_slot].append(room_name)
            room_assignments[course_index] = room_name

    evaluation = evaluate_schedule(schedule, problem)

    return {
        "schedule": schedule,
        "best_schedule": schedule.copy(),
        "best_fitness": evaluation["fitness"],
        "evaluation": evaluation
    }
