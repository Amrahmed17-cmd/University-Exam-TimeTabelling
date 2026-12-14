import pandas as pd
import re

DATA_FILE = '../data/COMPLETE EXAMINATION TIMETABLE.xlsx'

SLOTS_PER_DAY = 3
TOTAL_DAYS = 21

def parse_range(value):
    if pd.isna(value):
        return 0, 0

    numbers = re.findall(r'\d+', str(value))

    if len(numbers) >= 2:
        lower = int(numbers[0])
        upper = int(numbers[1])

        return lower, upper

    elif len(numbers) == 1:
        number = int(numbers[0])

        return number, number

    return 0, 0

def split_courses(value):
    if pd.isna(value):
        return []

    courses = re.split(r'[,;\n]+', str(value))

    courses = [course.strip() for course in courses if course.strip()]

    return courses

def load_courses(file_path = DATA_FILE):
    course_sheet = pd.read_excel(file_path, sheet_name = "COURSE", header = 0)

    course_records = []

    for row in range(13, len(course_sheet)):
        for col in range(1, 40, 3):
            if col + 1 >= len(course_sheet.columns):
                continue

            course_code = course_sheet.iloc[row, col]
            enrolment_range = course_sheet.iloc[row, col + 1]

            if pd.notna(enrolment_range) and pd.notna(course_code):
                course_code = str(course_code).strip()

                if course_code.startswith("TOTAL"):
                    continue

                lower, upper = parse_range(enrolment_range)

                estimate = (lower + upper) / 2

                course_records.append({
                    "Course": course_code,

                    "Enrolment Range": str(enrolment_range),

                    "Enrolment Min": lower,

                    "Enrolment Max": upper,

                    "Enrolment Estimate": estimate
                })

    course_df = pd.DataFrame(course_records)

    course_df = course_df.drop_duplicates(subset = "Course").reset_index(drop = True)

    return course_df

def load_programmes(file_path = DATA_FILE):
    programme_sheet = pd.read_excel(file_path, sheet_name = "PER PROGRAMME", header = 0)

    programme_groups = []

    course_duration = {}

    programme_course_code = set()

    last_faculty = None
    last_programme = None

    for row_index in range(9, len(programme_sheet)):

        row = programme_sheet.iloc[row_index]

        if pd.notna(row.iloc[1]):
            last_faculty = str(row.iloc[1]).strip()

        if pd.notna(row.iloc[2]):
            last_programme = str(row.iloc[2]).strip()

        year_value = row.iloc[3]

        if pd.isna(year_value):
            continue

        try:

            year = int(year_value)

        except (ValueError, TypeError):

            continue

        duration_text = str(row.iloc[4]).strip()

        if duration_text.startswith("3"):
            duration = 3

        else:
            duration = 2

        core_courses = split_courses(str(row.iloc[5]))

        elective_courses = split_courses(str(row.iloc[6]))

        all_courses = list(dict.fromkeys(core_courses + elective_courses))

        programme_groups.append({
            "Faculty": last_faculty,

            "Programme": last_programme,

            "Year": year,

            "Duration": duration,

            "Core": core_courses,

            "Elective": elective_courses,

            "All Courses": all_courses
        })

        for course in all_courses:
            programme_course_code.add(course)

            if course not in course_duration:
                course_duration[course] = duration

            else:
                course_duration[course] = max(course_duration[course], duration)


    course_codes_in_file = set()

    for group in programme_groups:
        for course in group["All Courses"]:
            course_codes_in_file.add(course)

    unmatched_courses = sorted(programme_course_code - course_codes_in_file)

    return programme_groups, course_duration, unmatched_courses

def load_rooms(file_path = DATA_FILE):
    venue_sheet = pd.read_excel(file_path, sheet_name = "VENUE", header = 3)

    rooms = []

    for _, row in venue_sheet.iterrows():

        venue_name = row.get("Venue")

        if pd.isna(venue_name):
            continue

        lower, upper = parse_range(row.get("Capacity"))

        three_hour_value = row.get("3-hour Venue")

        rooms.append({
            "Name": str(venue_name).strip(),

            "Capacity Min": lower,

            "Capacity Max": upper,

            "Capacity Estimate": (lower + upper) / 2,

            "Three Hour": pd.notna(three_hour_value)
        })

        rooms_df = pd.DataFrame(rooms)

        return rooms_df

def load_time_slots(file_path = DATA_FILE):
    time_sheet = pd.read_excel(file_path, sheet_name = "TIME SLOT", header = 0)

    day_count = 0

    for col in [1, 4, 7]:
        if col >= len(time_sheet.columns):
            continue

        for value in time_sheet.iloc[:, col]:
            if isinstance(value, str):
                if value.strip().lower().startswith("day"):
                    day_count += 1

    if day_count == 0:
        day_count = TOTAL_DAYS

    time_slots = []

    for day in range(1, day_count + 1):
        for period in range(1, SLOTS_PER_DAY + 1):

            time_slots.append({
                "ID": len(time_slots),

                "Day": day,

                "Period": period,

                "Label": f"Day {day} - Slot {period}"
            })
    time_slots_df = pd.DataFrame(time_slots)

    return time_slots_df

def load_all_data(file_path=DATA_FILE):

    courses_df = load_courses(file_path)

    programme_groups, course_duration, unmatched_courses = load_programmes(
        file_path
    )

    courses_df["Duration"] = (
        courses_df["Course"]
        .map(course_duration)
        .fillna(2)
        .astype(int)
    )

    rooms_df = load_rooms(file_path)

    time_slots_df = load_time_slots(file_path)

    return {

        "courses": courses_df,

        "programmes": programme_groups,

        "rooms": rooms_df,

        "time_slots": time_slots_df,

        "unmatched_courses": unmatched_courses

    }

