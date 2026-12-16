import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from genetic_algorithm import (
    create_chromosome,
    create_population,
    tournament_selection,
    crossover,
    mutation,
    genetic_algorithm,
)
from diversity import calculate_diversity, preserve_diversity


class TestGeneticAlgorithm(unittest.TestCase):

    def test_create_chromosome(self):
        chromosome = create_chromosome(10, 15)
        self.assertEqual(len(chromosome), 10)
        self.assertTrue(all(isinstance(gene, int) for gene in chromosome))
        self.assertTrue(all(0 <= gene < 15 for gene in chromosome))

    def test_create_population(self):
        population = create_population(8, 6, population_size=12)
        self.assertEqual(len(population), 12)
        self.assertTrue(all(len(chromosome) == 8 for chromosome in population))
        self.assertTrue(
            all(0 <= gene < 6 for chromosome in population for gene in chromosome)
        )

    def test_tournament_selection_returns_copy(self):
        population = [[0, 0], [1, 1], [2, 2]]
        selected = tournament_selection(
            population,
            fitness_function=lambda chromosome: sum(chromosome),
            tournament_size=3,
        )
        self.assertEqual(selected, [0, 0])
        self.assertIsNot(selected, population[0])

    def test_crossover_children_have_valid_length(self):
        parent1 = [0, 0, 0, 0, 0]
        parent2 = [1, 1, 1, 1, 1]
        child1, child2 = crossover(
            parent1,
            parent2,
            crossover_probability=1.0,
        )
        self.assertEqual(len(child1), 5)
        self.assertEqual(len(child2), 5)
        self.assertEqual(parent1, [0, 0, 0, 0, 0])
        self.assertEqual(parent2, [1, 1, 1, 1, 1])

    def test_mutation_with_probability_one(self):
        chromosome = [0, 0, 0, 0]
        mutated = mutation(
            chromosome,
            num_slots=5,
            mutation_probability=1.0,
        )
        self.assertEqual(len(mutated), len(chromosome))
        self.assertTrue(all(0 <= gene < 5 for gene in mutated))
        self.assertIsNot(mutated, chromosome)

    def test_calculate_diversity(self):
        population = [
            [1, 2, 3],
            [1, 2, 3],
            [2, 3, 4],
            [3, 4, 5],
        ]
        self.assertAlmostEqual(calculate_diversity(population), 5 /6 )
        self.assertEqual(calculate_diversity([]), 0.0)

    def test_preserve_diversity_keeps_best_chromosome(self):
        population = [
            [0, 0, 0],
            [0, 0, 0],
            [0, 0, 0],
            [2, 2, 2],
            [2, 2, 2],
        ]
        preserved = preserve_diversity(
            population,
            fitness_function=lambda chromosome: sum(chromosome),
            num_courses=3,
            num_slots=3,
            threshold=0.8,
            immigrant_ratio=0.4,
            protected_count=1,
        )
        self.assertEqual(len(preserved), len(population))
        self.assertIn([0, 0, 0], preserved)
        self.assertEqual(population[0], [0, 0, 0])

    def test_genetic_algorithm_is_reproducible(self):
        problem = {"num_courses": 8, "num_slots": 4}

        def sample_fitness(schedule, _problem):
            return sum(1 for slot in schedule if slot != 0)

        settings = {
            "population_size": 12,
            "generations": 15,
            "crossover_probability": 0.8,
            "mutation_probability": 0.05,
            "tournament_size": 3,
            "elitism_count": 1,
            "preserve_diversity": True,
            "diversity_threshold": 0.5,
            "immigrant_ratio": 0.2,
        }

        first = genetic_algorithm(problem, sample_fitness, settings, seed=42)
        second = genetic_algorithm(problem, sample_fitness, settings, seed=42)

        self.assertEqual(first, second)
        best_schedule, history, diversity_history = first

        self.assertEqual(len(best_schedule), problem["num_courses"])
        self.assertTrue(all(0 <= gene < problem["num_slots"] for gene in best_schedule))
        self.assertEqual(len(history), settings["generations"] + 1)
        self.assertEqual(len(diversity_history), settings["generations"] + 1)
        self.assertTrue(all(history[i] <= history[i - 1] for i in range(1, len(history))))
        self.assertTrue(all(0.0 <= value <= 1.0 for value in diversity_history))

    def test_genetic_algorithm_without_diversity(self):
        problem = {"num_courses": 5, "num_slots": 3}

        def sample_fitness(schedule, _problem):
            return sum(schedule)

        best_schedule, history, diversity_history = genetic_algorithm(
            problem,
            sample_fitness,
            settings={
                "population_size": 8,
                "generations": 4,
                "preserve_diversity": False,
            },
            seed=7,
        )

        self.assertEqual(len(best_schedule), 5)
        self.assertEqual(len(history), 5)
        self.assertEqual(len(diversity_history), 5)


if __name__ == "__main__":
    unittest.main(verbosity=2)
