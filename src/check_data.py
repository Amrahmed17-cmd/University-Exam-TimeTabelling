import pickle

with open("data/processed_data.pkl", "rb") as file:
    problem = pickle.load(file)

print("Data loaded successfully!")

print("\nFirst Course:")
print(problem["courses"].iloc[0])

print("\nFirst Time Slot:")
print(problem["time_slots"].iloc[0])

print("\nConflict Matrix Shape:")
print(problem["conflict_matrix"].shape)