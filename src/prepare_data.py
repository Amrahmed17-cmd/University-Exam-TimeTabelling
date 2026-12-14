import os
import pickle

from data_preprocessing import load_all_data
from problem_model import create_problem


data = load_all_data()

problem = create_problem(data)

os.makedirs("../data/processed", exist_ok=True)

output_path = "../data/processed/processed_data.pkl"

with open(output_path, "wb") as file:
    pickle.dump(problem, file)

print("Data preprocessing completed.")
print("Problem modeling completed.")
print("Processed data saved successfully.")