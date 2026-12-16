import pickle
from pathlib import Path

import numpy as np
import pandas as pd


FILE_PATH = Path(__file__).resolve().parent.parent / "data" / "processed" / "processed_data.pkl"


# 1. Load Processed Data

with open(FILE_PATH, "rb") as file:
    problem = pickle.load(file)


print("\n========== PROCESSED DATA CONTENTS ==========\n")


# 2. Display Every Item

for key, value in problem.items():

    print("\n" + "=" * 60)
    print(f"KEY: {key}")
    print("=" * 60)

    # DataFrame
    if isinstance(value, pd.DataFrame):

        print("Type: DataFrame")
        print("Shape:", value.shape)

        print("\nColumns:")
        print(value.columns.tolist())

        print("\nData:")
        print(value.to_string(index=False))


    # NumPy Array
    elif isinstance(value, np.ndarray):

        print("Type: NumPy Array")
        print("Shape:", value.shape)
        print("Data Type:", value.dtype)

        print("\nFull Array:")
        print(value)


    # Dictionary
    elif isinstance(value, dict):

        print("Type: Dictionary")
        print("Number of Items:", len(value))

        for sub_key, sub_value in value.items():

            print(f"{sub_key}: {sub_value}")


    # List
    elif isinstance(value, list):

        print("Type: List")
        print("Number of Items:", len(value))

        for index, item in enumerate(value):

            print(f"\nItem {index + 1}:")

            if isinstance(item, dict):
                for sub_key, sub_value in item.items():
                    print(f"  {sub_key}: {sub_value}")
            else:
                print(item)


    # Other Types
    else:

        print("Type:", type(value))
        print("Value:", value)


print("\n========== END OF REPORT ==========\n")