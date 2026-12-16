import pickle
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "processed" / "processed_data.pkl"

with open(DATA_FILE, "rb") as file:
    problem = pickle.load(file)

print("Data loaded successfully!")

print("\nFirst Course:")
print(problem["courses"].iloc[0])

print("\nFirst Time Slot:")
print(problem["time_slots"].iloc[0])

print("\nConflict Matrix Shape:")
print(problem["conflict_matrix"].shape)