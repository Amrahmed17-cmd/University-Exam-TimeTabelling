
import numpy as np

from constraints import check_student_conflicts, assign_rooms


WEIGHTS = {
    "conflict": 100,
    "room": 10000,
    "gap": 1
}


def calculate_gaps(schedule, problem):

    courses = problem["courses"]
    programme_groups = problem["programme_groups"]
    time_slots = problem["time_slots"]

    slot_info = {}

    for _, slot in time_slots.iterrows():
        slot_info[slot["ID"]] = (
            slot["Day"],
            slot["Period"]
        )

    course_index = {
        row["Course"]: i
        for i, row in courses.iterrows()
    }

    total_gaps = 0

    for group in programme_groups:

        periods_by_day = {}

        for course in group["All Courses"]:

            if course not in course_index:
                continue

            index = course_index[course]
            slot = schedule[index]

            if slot not in slot_info:
                continue

            day, period = slot_info[slot]

            if day not in periods_by_day:
                periods_by_day[day] = []

            periods_by_day[day].append(period)

        for periods in periods_by_day.values():

            periods = sorted(set(periods))

            for i in range(len(periods) - 1):
                total_gaps += max(
                    0,
                    periods[i + 1] - periods[i] - 1
                )

    return total_gaps


def evaluate_schedule(schedule, problem):

    conflicts = check_student_conflicts(
        schedule,
        problem["conflict_matrix"]
    )

    room_assignments, unassigned = assign_rooms(
        schedule,
        problem["courses"],
        problem["rooms"]
    )

    gaps = calculate_gaps(schedule, problem)

    room_violations = len(unassigned)

    total_fitness = (
        WEIGHTS["conflict"] * conflicts
        + WEIGHTS["room"] * room_violations
        + WEIGHTS["gap"] * gaps
    )

    return {
        "fitness": total_fitness,
        "conflicts": conflicts,
        "room_violations": room_violations,
        "gaps": gaps,
        "room_assignments": room_assignments,
        "unassigned_courses": unassigned
    }


def fitness(schedule, problem):

    result = evaluate_schedule(schedule, problem)

    return result["fitness"]
