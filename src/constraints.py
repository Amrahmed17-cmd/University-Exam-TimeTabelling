
import numpy as np


def check_student_conflicts(schedule, conflict_matrix):
    conflict_matrix = np.array(conflict_matrix)
    conflicts = 0
    for i in range(len(schedule)):
        for j in range(i + 1, len(schedule)):
            if schedule[i] == schedule[j] and schedule[i] >= 0:
                conflicts += conflict_matrix[i][j]
    return conflicts


def check_room_capacity(course, room):
    return room["Capacity Min"] >= course["Enrolment Max"]


def check_room_duration(course, room):
    if course["Duration"] == 3:
        return room["Three Hour"]
    return True


def assign_rooms(schedule, courses, rooms):
    assignments = {}
    unassigned = []
    used_rooms = {}

    course_order = []

    for i in range(len(schedule)):
        suitable_rooms = []

        for j, room in rooms.iterrows():
            if check_room_capacity(courses.iloc[i], room):
                if check_room_duration(courses.iloc[i], room):
                    suitable_rooms.append(j)

        course_order.append((i, suitable_rooms))

    course_order.sort(key=lambda x: len(x[1]))

    for i, suitable_rooms in course_order:
        slot = schedule[i]

        if slot not in used_rooms:
            used_rooms[slot] = []

        assigned = False

        suitable_rooms = sorted(
            suitable_rooms,
            key=lambda j: rooms.iloc[j]["Capacity Max"]
        )

        for room_index in suitable_rooms:
            room_name = rooms.iloc[room_index]["Name"]

            if room_name in used_rooms[slot]:
                continue

            assignments[i] = room_name
            used_rooms[slot].append(room_name)
            assigned = True
            break

        if not assigned:
            unassigned.append(i)

    return assignments, unassigned


def validate_schedule(schedule, problem):
    conflicts = check_student_conflicts(
        schedule, problem["conflict_matrix"]
    )

    assignments, unassigned = assign_rooms(
        schedule, problem["courses"], problem["rooms"]
    )

    return {
        "conflicts": conflicts,
        "room_assignments": assignments,
        "unassigned_courses": unassigned
    }
