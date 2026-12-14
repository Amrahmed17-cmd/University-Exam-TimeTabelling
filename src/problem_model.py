import numpy as np

def build_course_index(courses_df):

    course_to_index = {}

    for index, row in courses_df.iterrows():

        course_code = row["Course"]

        course_to_index[course_code] = index

    return course_to_index

def build_conflict_matrix(
    courses_df,
    programme_groups,
    course_to_index
):

    num_courses = len(courses_df)

    conflict_matrix = np.zeros(
        (num_courses, num_courses)
    )

    for group in programme_groups:

        core_courses = [
            course for course in group["Core"]
            if course in course_to_index and str(course).lower() != "nan"
        ]

        elective_courses = [
            course for course in group["Elective"]
            if course in course_to_index and str(course).lower() != "nan"
        ]

        all_group_courses = list(
            dict.fromkeys(core_courses + elective_courses)
        )

        for i in range(len(all_group_courses)):

            for j in range(i + 1, len(all_group_courses)):

                course_a = all_group_courses[i]

                course_b = all_group_courses[j]

                index_a = course_to_index[course_a]

                index_b = course_to_index[course_b]

                # Determine overlap ratio.

                if (
                    course_a in core_courses
                    and course_b in core_courses
                ):

                    overlap_ratio = 1.00

                elif (
                    course_a in elective_courses
                    and course_b in elective_courses
                ):

                    overlap_ratio = 0.25

                else:

                    overlap_ratio = 0.50

                enrolment_a = courses_df.loc[
                    index_a,
                    "Enrolment Estimate"
                ]

                enrolment_b = courses_df.loc[
                    index_b,
                    "Enrolment Estimate"
                ]

                estimated_overlap = (
                    min(enrolment_a, enrolment_b)
                    * overlap_ratio
                )

                conflict_matrix[index_a, index_b] = max(
                    conflict_matrix[index_a, index_b],
                    estimated_overlap
                )

                conflict_matrix[index_b, index_a] = (
                    conflict_matrix[index_a, index_b]
                )

    return conflict_matrix

def define_decision_variables(num_courses, num_slots):

    decision_variables = {

        "Number of Variables": num_courses,

        "Number of Possible Values": num_slots,

        "Lower Bound": 0,

        "Upper Bound": num_slots - 1,

        "Variable Type": "Integer"

    }

    return decision_variables

def create_problem(data):

    courses_df = data["courses"]

    programme_groups = data["programmes"]

    rooms_df = data["rooms"]

    time_slots_df = data["time_slots"]

    course_to_index = build_course_index(
        courses_df
    )

    conflict_matrix = build_conflict_matrix(
        courses_df,
        programme_groups,
        course_to_index
    )

    num_courses = len(courses_df)

    num_slots = len(time_slots_df)

    decision_variables = define_decision_variables(
        num_courses,
        num_slots
    )

    problem = {

        "courses": courses_df,

        "rooms": rooms_df,

        "time_slots": time_slots_df,

        "programme_groups": programme_groups,

        "course_to_index": course_to_index,

        "conflict_matrix": conflict_matrix,

        "num_courses": num_courses,

        "num_slots": num_slots,

        "decision_variables": decision_variables,

        "unmatched_courses": data["unmatched_courses"]

    }

    return problem