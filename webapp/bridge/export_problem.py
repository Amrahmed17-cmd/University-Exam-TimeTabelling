import json
import pickle
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DATA_FILE = ROOT / "data" / "processed" / "processed_data.pkl"
OUTPUT_FILE = Path(__file__).resolve().parents[1] / "server" / "data" / "problem.json"


def main():
    with open(DATA_FILE, "rb") as file:
        problem = pickle.load(file)

    courses = problem["courses"]
    course_index = problem["course_to_index"]
    programmes_of = {code: [] for code in courses["Course"]}

    programmes = []
    for group in problem["programme_groups"]:
        core = [c for c in dict.fromkeys(group["Core"]) if c in course_index]
        elective = [c for c in dict.fromkeys(group["Elective"]) if c in course_index and c not in core]
        name = f"{group['Programme']} Year {group['Year']}"
        programmes.append({
            "id": len(programmes),
            "faculty": group["Faculty"],
            "programme": group["Programme"],
            "year": int(group["Year"]),
            "name": name,
            "core": core,
            "elective": elective,
        })
        for code in core + elective:
            programmes_of[code].append(len(programmes) - 1)

    matrix = np.array(problem["conflict_matrix"])
    rows, cols = np.nonzero(np.triu(matrix, 1))
    conflicts = [[int(i), int(j), float(matrix[i, j])] for i, j in zip(rows, cols)]

    data = {
        "courses": [
            {
                "index": i,
                "code": row["Course"],
                "range": row["Enrolment Range"],
                "min": int(row["Enrolment Min"]),
                "max": int(row["Enrolment Max"]),
                "estimate": float(row["Enrolment Estimate"]),
                "duration": int(row["Duration"]),
                "programmes": programmes_of[row["Course"]],
                "conflictDegree": float(matrix[i].sum()),
            }
            for i, row in courses.iterrows()
        ],
        "rooms": [
            {
                "index": i,
                "name": row["Name"],
                "capMin": int(row["Capacity Min"]),
                "capMax": int(row["Capacity Max"]),
                "threeHour": bool(row["Three Hour"]),
            }
            for i, row in problem["rooms"].iterrows()
        ],
        "slots": [
            {"id": int(row["ID"]), "day": int(row["Day"]), "period": int(row["Period"]), "label": row["Label"]}
            for _, row in problem["time_slots"].iterrows()
        ],
        "programmes": programmes,
        "conflicts": conflicts,
        "unmatched": list(problem.get("unmatched_courses", [])),
    }

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_FILE, "w", encoding="utf-8") as file:
        json.dump(data, file)

    print(json.dumps({"courses": len(data["courses"]), "rooms": len(data["rooms"]), "pairs": len(conflicts)}))
    sys.stdout.flush()


if __name__ == "__main__":
    main()
