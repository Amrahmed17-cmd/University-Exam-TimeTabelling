import pickle
from pathlib import Path

from data_preprocessing import load_all_data
from problem_model import create_problem


data = load_all_data()

problem = create_problem(data)

output_folder = Path(__file__).resolve().parent.parent / "data" / "processed"
output_folder.mkdir(parents=True, exist_ok=True)

output_path = output_folder / "processed_data.pkl"

with open(output_path, "wb") as file:
    pickle.dump(problem, file)

print("Data preprocessing completed.")
print("Problem modeling completed.")
print("Processed data saved successfully.")