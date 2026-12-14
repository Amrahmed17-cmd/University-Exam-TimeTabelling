import json
import pickle
from pathlib import Path

import pandas as pd

from greedy_baseline import greedy_baseline


src_path = Path(__file__).resolve().parent
project_path = src_path.parent

data_path = project_path / "data" / "processed" / "processed_data.pkl"
output_path = project_path / "outputs"

output_path.mkdir(exist_ok=True)

with open(data_path, "rb") as file:
    problem = pickle.load(file)

result = greedy_baseline(problem)

schedule = result["schedule"]
courses = problem["courses"].copy()
time_slots = problem["time_slots"]

slot_info = time_slots.set_index("ID")[["Day", "Period", "Label"]]

courses["Slot"] = schedule
courses["Day"] = courses["Slot"].map(slot_info["Day"])
courses["Period"] = courses["Slot"].map(slot_info["Period"])
courses["Slot Label"] = courses["Slot"].map(slot_info["Label"])

courses["Assigned Room"] = [
    result["evaluation"]["room_assignments"].get(i)
    for i in range(len(courses))
]

courses.to_csv(output_path / "greedy_schedule.csv", index=False)

summary = {
    "fitness": result["best_fitness"],
    "conflicts": result["evaluation"]["conflicts"],
    "room_violations": result["evaluation"]["room_violations"],
    "gaps": result["evaluation"]["gaps"],
    "unmatched_courses": problem["unmatched_courses"]
}

with open(output_path / "summary.json", "w") as file:
    json.dump(summary, file, indent=4)

print("Schedule saved successfully.")
print("Fitness:", result["best_fitness"])
print("Conflicts:", summary["conflicts"])
print("Room violations:", summary["room_violations"])
print("Gaps:", summary["gaps"])