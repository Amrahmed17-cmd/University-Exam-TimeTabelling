import unittest

from pso import particle_swarm_optimization


PROBLEM = {"num_courses": 12, "num_slots": 6}

SMALL = {"swarm_size": 6, "iterations": 15}


def toy_fitness(schedule, problem):
    return float(sum((slot - 3) ** 2 for slot in schedule))


class TestPSO(unittest.TestCase):

    def test_schedule_length_and_slot_range(self):
        best, history = particle_swarm_optimization(PROBLEM, toy_fitness, SMALL, seed=1)
        self.assertEqual(len(best), PROBLEM["num_courses"])
        for slot in best:
            self.assertIsInstance(slot, int)
            self.assertGreaterEqual(slot, 0)
            self.assertLess(slot, PROBLEM["num_slots"])

    def test_history_never_gets_worse(self):
        best, history = particle_swarm_optimization(PROBLEM, toy_fitness, SMALL, seed=2)
        self.assertEqual(len(history), SMALL["iterations"] + 1)
        for a, b in zip(history, history[1:]):
            self.assertLessEqual(b, a)

    def test_same_seed_same_result(self):
        r1 = particle_swarm_optimization(PROBLEM, toy_fitness, SMALL, seed=7)
        r2 = particle_swarm_optimization(PROBLEM, toy_fitness, SMALL, seed=7)
        self.assertEqual(r1, r2)

    def test_it_actually_improves(self):
        best, history = particle_swarm_optimization(
            PROBLEM, toy_fitness, {"swarm_size": 20, "iterations": 60}, seed=3
        )
        self.assertLess(history[-1], history[0])
        self.assertEqual(toy_fitness(best, PROBLEM), history[-1])

    def test_initial_schedule_is_respected(self):
        start = [3] * PROBLEM["num_courses"]
        best, history = particle_swarm_optimization(
            PROBLEM, toy_fitness, SMALL, seed=4, initial_schedule=start
        )
        self.assertEqual(history[0], 0.0)
        self.assertEqual(history[-1], 0.0)

    def test_final_not_worse_than_initial_schedule(self):
        start = [0] * PROBLEM["num_courses"]
        best, history = particle_swarm_optimization(
            PROBLEM, toy_fitness, SMALL, seed=5, initial_schedule=start
        )
        self.assertLessEqual(history[-1], toy_fitness(start, PROBLEM))


if __name__ == "__main__":
    unittest.main(verbosity=2)
