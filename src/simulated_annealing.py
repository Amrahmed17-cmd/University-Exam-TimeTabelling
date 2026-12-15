import math
import random


class SimulatedAnnealing:

    def __init__(self, problem, fitness_function, settings, seed):
        self.problem = problem
        self.fitness_function = fitness_function
        self.settings = settings
        self.random_generator = random.Random(seed)
        self.iterations = settings["iterations"]
        self.temperature = settings["initial_temperature"]
        self.cooling_rate = settings["cooling_rate"]

    def create_solution(self):
        solution = []

        for _ in range(self.problem["num_courses"]):
            slot = self.random_generator.randint(0, self.problem["num_slots"] - 1)
            solution.append(slot)

        return solution

    def create_neighbor(self, solution):
        neighbor = solution.copy()
        course_index = self.random_generator.randint(0, len(neighbor) - 1)
        new_slot = self.random_generator.randint(0, self.problem["num_slots"] - 1)

        while new_slot == neighbor[course_index] and self.problem["num_slots"] > 1:
            new_slot = self.random_generator.randint(0, self.problem["num_slots"] - 1)

        neighbor[course_index] = new_slot
        return neighbor

    def acceptance_probability(self, current_fitness, new_fitness, temperature):
        if new_fitness < current_fitness:
            return 1

        if temperature <= 0:
            return 0

        return math.exp((current_fitness - new_fitness) / temperature)

    def run(self, initial_solution=None):
        if initial_solution is None:
            current_solution = self.create_solution()
        else:
            current_solution = list(initial_solution)

        current_fitness = self.fitness_function(current_solution, self.problem)
        best_solution = current_solution.copy()
        best_fitness = current_fitness
        temperature = self.temperature
        history = [best_fitness]

        
     
        for i in range(self.iterations):
            new_solution = self.create_neighbor(current_solution)
            new_fitness = self.fitness_function(new_solution, self.problem)

            probability = self.acceptance_probability(
                current_fitness,
                new_fitness,
                temperature
            )

            if self.random_generator.random() < probability:
                current_solution = new_solution
                current_fitness = new_fitness

            if current_fitness < best_fitness:
                best_solution = current_solution.copy()
                best_fitness = current_fitness

            temperature = temperature * self.cooling_rate
            history.append(best_fitness)

            if (i + 1) % 10 == 0:
                print(
                    "Iteration:", i + 1,
                    "Best Fitness:", best_fitness,
                    flush=True
                )

        return best_solution, history
