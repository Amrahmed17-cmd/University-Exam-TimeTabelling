import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from data_preprocessing import load_all_data
from problem_model import create_problem


# 1. Test Courses

def test_courses(problem):

    courses_df = problem["courses"]

    assert len(courses_df) > 0, "Courses DataFrame is empty"

    assert courses_df["Course"].is_unique, "Duplicate Course IDs found"

    assert courses_df["Enrolment Min"].min() >= 0

    assert courses_df["Enrolment Max"].min() >= 0

    assert courses_df["Enrolment Estimate"].min() >= 0

    assert courses_df["Duration"].isin([2, 3]).all()

    print("Courses Test Passed")


# 2. Test Rooms

def test_rooms(problem):

    rooms_df = problem["rooms"]

    assert len(rooms_df) > 0, "Rooms DataFrame is empty"

    assert rooms_df["Name"].is_unique, "Duplicate Room Names found"

    assert rooms_df["Capacity Min"].min() >= 0

    assert rooms_df["Capacity Max"].min() >= 0

    assert rooms_df["Capacity Estimate"].min() > 0

    assert rooms_df["Three Hour"].map(lambda value: isinstance(value, (bool, np.bool_))).all()

    print("Rooms Test Passed")


# 3. Test Time Slots

def test_time_slots(problem):

    time_slots_df = problem["time_slots"]

    assert len(time_slots_df) > 0, "Time Slots are empty"

    assert time_slots_df["ID"].is_unique, "Duplicate Slot IDs found"

    assert time_slots_df["Label"].is_unique, "Duplicate Slot Labels found"

    assert time_slots_df["ID"].min() == 0

    assert time_slots_df["ID"].max() == len(time_slots_df) - 1

    assert time_slots_df["Period"].isin([1, 2, 3]).all()

    print("Time Slots Test Passed")


# 4. Test Conflict Matrix

def test_conflict_matrix(problem):

    conflict_matrix = problem["conflict_matrix"]

    num_courses = problem["num_courses"]

    assert conflict_matrix.shape == (
        num_courses,
        num_courses
    ), "Incorrect Conflict Matrix Shape"

    assert np.allclose(
        conflict_matrix,
        conflict_matrix.T
    ), "Conflict Matrix is not symmetric"

    assert np.all(
        np.diag(conflict_matrix) == 0
    ), "Diagonal values must be zero"

    assert np.all(
        conflict_matrix >= 0
    ), "Negative conflict values found"

    print("Conflict Matrix Test Passed")


# 5. Test Complete Problem Model

def test_problem_model(problem):

    assert problem["num_courses"] == len(problem["courses"])

    assert problem["num_slots"] == len(problem["time_slots"])

    assert len(problem["course_to_index"]) == problem["num_courses"]

    assert "nan" not in problem["course_to_index"]

    assert problem["conflict_matrix"].shape == (
        problem["num_courses"],
        problem["num_courses"]
    )

    assert problem["decision_variables"]["Lower Bound"] == 0

    assert (
        problem["decision_variables"]["Upper Bound"]
        == problem["num_slots"] - 1
    )

    print("Problem Model Test Passed")


# 6. Run All Tests

def run_all_tests(problem):

    print("Starting Data Tests...\n")

    test_courses(problem)

    test_rooms(problem)

    test_time_slots(problem)

    test_conflict_matrix(problem)

    test_problem_model(problem)

    print("\nAll Tests Passed Successfully!")

if __name__ == "__main__":

    data = load_all_data()

    problem = create_problem(data)

    run_all_tests(problem)