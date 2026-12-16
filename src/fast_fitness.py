"""Fast version of evaluation.fitness: same numbers, computed much faster.

The slow part of the original is rebuilding the list of suitable rooms for
every course on every call. Here we build it once per problem and reuse it.
"""
import numpy as np

from constraints import (
    check_student_conflicts,
    check_room_capacity,
    check_room_duration,
)
from evaluation import WEIGHTS

_CACHE = {}


def _prepare(problem):
    key = id(problem)
    if key in _CACHE:
        return _CACHE[key]

    courses = problem["courses"]
    rooms = problem["rooms"]

    room_names = [rooms.iloc[j]["Name"] for j in range(len(rooms))]
    room_cap = [rooms.iloc[j]["Capacity Max"] for j in range(len(rooms))]

    options = []
    for i in range(len(courses)):
        course = courses.iloc[i]
        suitable = []
        for j in range(len(rooms)):
            room = rooms.iloc[j]
            if check_room_capacity(course, room) and check_room_duration(course, room):
                suitable.append(j)
        suitable = sorted(suitable, key=lambda j: room_cap[j])
        options.append([room_names[j] for j in suitable])

    # same processing order as the original (stable sort by number of options)
    order = sorted(range(len(courses)), key=lambda i: len(options[i]))

    slot_info = {
        slot["ID"]: (slot["Day"], slot["Period"])
        for _, slot in problem["time_slots"].iterrows()
    }
    course_index = {row["Course"]: i for i, row in courses.iterrows()}
    groups = []
    for group in problem["programme_groups"]:
        groups.append([course_index[c] for c in group["All Courses"] if c in course_index])

    data = (options, order, slot_info, groups)
    _CACHE[key] = data
    return data


def _count_unassigned(schedule, options, order):
    used = {}
    unassigned = 0
    for i in order:
        slot = schedule[i]
        taken = used.setdefault(slot, set())
        for name in options[i]:
            if name not in taken:
                taken.add(name)
                break
        else:
            unassigned += 1
    return unassigned


def _count_gaps(schedule, slot_info, groups):
    total = 0
    for members in groups:
        by_day = {}
        for index in members:
            slot = schedule[index]
            if slot not in slot_info:
                continue
            day, period = slot_info[slot]
            by_day.setdefault(day, []).append(period)
        for periods in by_day.values():
            periods = sorted(set(periods))
            for k in range(len(periods) - 1):
                total += max(0, periods[k + 1] - periods[k] - 1)
    return total


def fast_fitness(schedule, problem):
    options, order, slot_info, groups = _prepare(problem)
    conflicts = check_student_conflicts(schedule, problem["conflict_matrix"])
    room_violations = _count_unassigned(schedule, options, order)
    gaps = _count_gaps(schedule, slot_info, groups)
    return (
        WEIGHTS["conflict"] * conflicts
        + WEIGHTS["room"] * room_violations
        + WEIGHTS["gap"] * gaps
    )