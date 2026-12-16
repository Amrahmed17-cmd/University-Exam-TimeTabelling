# University Exam Timetabling

Solving a real university exam timetabling problem with intelligent optimisation algorithms, and comparing them against a greedy baseline.

The project builds a timetable for **419 courses**, **26 rooms** and **63 time slots** (21 days × 3 periods per day). It compares four metaheuristics, all starting from the same greedy solution and given the same evaluation budget:

- Genetic Algorithm (GA) with diversity preservation
- Simulated Annealing (SA)
- Particle Swarm Optimization (PSO)
- Memetic Algorithm (MA)

---

## Table of Contents

1. [Problem Description](#problem-description)
2. [Problem Formulation](#problem-formulation)
3. [Algorithms](#algorithms)
4. [Results](#results)
5. [Project Structure](#project-structure)
6. [Installation](#installation)
7. [Usage](#usage)
8. [Outputs](#outputs)
9. [Web App](#web-app)
10. [Testing](#testing)
11. [Team](#team)

---

## Problem Description

Each course needs an exam slot and a room. A good timetable must satisfy the following rules:

| Type | Constraint |
|------|------------|
| Hard | No student may have two exams in the same time slot |
| Hard | The room capacity must cover the course enrolment |
| Hard | 3-hour exams must be held in venues that support 3-hour exams |
| Hard | A room can host only one exam per time slot |
| Soft | Avoid idle periods (gaps) between a programme's exams on the same day |

The data comes from `data/COMPLETE EXAMINATION TIMETABLE.xlsx`, which has four sheets:

| Sheet | Content |
|-------|---------|
| `COURSE` | Course codes and enrolment ranges |
| `PER PROGRAMME` | Core and elective courses of each programme (125 programme groups) |
| `VENUE` | Rooms, capacity ranges and 3-hour availability |
| `TIME SLOT` | The 21 exam days and their periods |

---

## Problem Formulation

### Representation

A timetable is a list of 419 integers. Position `i` holds the time slot (0–62) of course `i`:

```
schedule = [12, 40, 3, 3, 57, ..., 21]
```

Rooms are not part of the search. After a timetable is built, each course gets the smallest suitable free room in its slot.

### Student conflicts

There are no individual student enrolment lists, so conflicts are estimated from the programme structure. Courses that belong to the same programme share students with an overlap ratio:

| Course pair | Overlap ratio |
|-------------|---------------|
| Core – Core | 1.00 |
| Core – Elective | 0.50 |
| Elective – Elective | 0.25 |

These ratios are combined with the enrolment estimates to form the `419 × 419` conflict matrix.

### Objective function (minimised)

```
fitness = 100 × conflicts + 10000 × room_violations + 1 × gaps
```

The large weights on hard constraints mean that any feasible timetable is always better than an infeasible one. A fitness of **0** means no conflicts, no room violations and no gaps, which is the best possible value.

---

## Algorithms

All metaheuristics start from the greedy timetable and are given about **15,000 fitness evaluations** per run, so the comparison is fair.

### Greedy baseline

Courses are sorted so that the most constrained come first: those with the fewest suitable rooms, then those with the highest conflict degree. Each course is then placed in the slot and room with the lowest added cost. The baseline is fast and feasible, but it never revisits a decision.

### Genetic Algorithm (GA)

| Parameter | Value |
|-----------|-------|
| Population size | 50 |
| Generations | 300 |
| Selection | Tournament (size 3) |
| Crossover | One-point, probability 0.8 |
| Mutation | Random slot change, probability 0.02 per gene |
| Elitism | 1 |
| Diversity preservation | Adds immigrants (20%) when diversity falls below 0.70 |

### Simulated Annealing (SA)

| Parameter | Value |
|-----------|-------|
| Iterations | 15,000 |
| Initial temperature | 1000 |
| Cooling rate | 0.9995 (geometric) |
| Neighbourhood | Move one random course to another slot |

### Particle Swarm Optimization (PSO)

Each particle holds a continuous slot value for every course, which is rounded to get a timetable.

| Parameter | Value |
|-----------|-------|
| Swarm size | 50 |
| Iterations | 300 |
| Inertia weight | Linearly decreasing from 0.9 to 0.4 |
| c1, c2 | 1.5, 1.5 |
| Initial velocity | Uniform in [-1, 1] |
| Initial swarm | Greedy timetable, plus copies with 1% of courses changed at random |

### Memetic Algorithm (MA)

A genetic algorithm in which each child is improved by a short local search (hill climbing) after mutation.

| Parameter | Value |
|-----------|-------|
| Population size | 10 |
| Generations | 80 |
| Selection | Tournament (size 3) |
| Crossover | One-point, probability 0.8 |
| Mutation | Random slot change, probability 0.01 per gene |
| Elitism | 1 |
| Local search | 20 random single-course moves per child; only improvements are kept |

---

## Results

Five independent runs (seeds 11, 22, 33, 44, 55) per algorithm. Lower fitness is better.

| Algorithm | Best | Mean | Worst | Mean Runtime (s) | Conflicts | Room Violations | Gaps |
|-----------|-----:|-----:|------:|-----------------:|----------:|----------------:|-----:|
| Greedy    | 23   | 23.0 | 23    | –                | 0 | 0 | 23 |
| GA        | 10   | 12.8 | 16    | 23.5             | 0 | 0 | 10 |
| SA        | 2    | 5.4  | 7     | 11.8             | 0 | 0 | 2  |
| PSO       | 15   | 16.6 | 18    | 14.3             | 0 | 0 | 15 |
| **MA**    | **0**| **1.6** | **4** | **11.3**      | 0 | 0 | **0** |

Conflicts, room violations and gaps are those of each algorithm's best run.

![Comparison chart](outputs/comparison_chart.png)

### Discussion

- **All hard constraints are satisfied.** Every algorithm, including the greedy baseline, ends with 0 conflicts and 0 room violations. The algorithms therefore compete only on the soft constraint (gaps).
- **The Memetic Algorithm performs best.** Crossover combines good parts of different timetables, and local search quickly fixes the remaining gaps. Its best run reaches the optimal fitness of 0.
- **SA is a strong single-solution method.** It closely follows MA, and its runtime is similar.
- **GA improves clearly on greedy,** but needs more evaluations to converge.
- **PSO performs weakest.** It was designed for continuous search spaces, while time slots are categories: slot 12 is not "close" to slot 13 in any meaningful way, so rounding continuous positions makes the search less effective.

Runtimes were measured on a 2-core machine and will vary on other hardware.

---

## Project Structure

```
University Exam TimeTabelling/
├── data/
│   ├── COMPLETE EXAMINATION TIMETABLE.xlsx   # Raw dataset
│   └── processed/
│       └── processed_data.pkl                # Problem model built from the dataset
├── outputs/                                  # All results (see "Outputs")
├── src/
│   ├── data_preprocessing.py                 # Reads and cleans the Excel sheets
│   ├── problem_model.py                      # Builds the conflict matrix and problem model
│   ├── prepare_data.py                       # Creates processed_data.pkl
│   ├── check_data.py                         # Prints a short summary of the processed data
│   ├── data_information_read.py              # Detailed view of the processed data
│   ├── constraints.py                        # Conflict, room and capacity checks
│   ├── evaluation.py                         # Official objective function
│   ├── fast_fitness.py                       # Faster objective function (same values)
│   ├── fitness.py                            # Alternative evaluation (not used by the runners)
│   ├── greedy_baseline.py                    # Greedy baseline
│   ├── genetic_algorithm.py                  # Genetic Algorithm
│   ├── diversity.py                          # Diversity measure and preservation for GA
│   ├── simulated_annealing.py                # Simulated Annealing
│   ├── pso.py                                # Particle Swarm Optimization
│   ├── memetic_algorithm.py                  # Memetic Algorithm
│   ├── experiment_runner.py                  # Multi-seed experiments (SA)
│   ├── pso_runner.py                         # Multi-seed experiments (PSO)
│   ├── statistical_analysis.py               # Summary statistics of experiments
│   ├── run_person2.py                        # Runs the greedy baseline
│   ├── run_person3.py                        # Runs the GA
│   ├── run_person4.py                        # Runs SA experiments
│   ├── run_person5.py                        # Runs PSO experiments
│   ├── run_pso.py                            # Single PSO run
│   ├── run_memetic.py                        # Runs Memetic Algorithm experiments
│   ├── run_all.py                            # Runs and compares all algorithms
│   └── test_pso.py                           # PSO unit tests
├── tests/
│   ├── test_data.py                          # Data and problem model tests
│   └── test_ga.py                            # GA unit tests
├── webapp/                                   # React + Node.js interface (see webapp/README.md)
├── requirements.txt
└── README.md
```

---

## Installation

Requires **Python 3.10 or later**.

```bash
git clone https://github.com/Amrahmed17-cmd/University-Exam-TimeTabelling.git
cd University-Exam-TimeTabelling
pip install -r requirements.txt
```

---

## Usage

Run all scripts from the `src` folder:

```bash
cd src
```

**1. Prepare the data.** This step is only needed if `data/processed/processed_data.pkl` is missing or the Excel file has changed.

```bash
python prepare_data.py
```

**2. Run the full comparison.** This runs all algorithms with 5 seeds each and takes about 5 minutes.

```bash
python run_all.py
```

For a fast check that everything works (a few seconds):

```bash
python run_all.py --quick
```

**3. Run a single algorithm (optional).**

```bash
python run_person2.py        # Greedy baseline
python run_person3.py        # Genetic Algorithm
python run_person4.py        # Simulated Annealing
python run_person5.py        # Particle Swarm Optimization
python run_memetic.py        # Memetic Algorithm
```

---

## Outputs

`run_all.py` writes all results to the `outputs/` folder:

| File | Description |
|------|-------------|
| `comparison_summary.csv` / `.json` | Best, mean and worst fitness, runtime and constraint breakdown per algorithm |
| `comparison_runs.csv` | Result of every run (algorithm × seed) |
| `comparison_chart.png` | Best fitness per algorithm and convergence curves |
| `fitness_history.csv` | Convergence history of each algorithm's best run |
| `best_overall_timetable.csv` | Full timetable of the best algorithm |
| `greedy_timetable.csv` | Greedy baseline timetable |
| `ga_best_timetable.csv` | Best GA timetable |
| `sa_best_timetable.csv` | Best SA timetable |
| `pso_best_timetable.csv` | Best PSO timetable |
| `ma_best_timetable.csv` | Best Memetic Algorithm timetable |

Each timetable lists every course with its assigned day, period, slot label and room.

The single-algorithm scripts also save their own results in `outputs/`.

---

## Web App

The `webapp/` folder holds a React and Node.js interface: a 3D plan of the exam halls filled slot by slot, data exploration, live algorithm runs, results, the full timetable and interactive algorithm explanations.

```bash
cd webapp
npm install
npm run app
```

Then open http://localhost:5175. It needs Node.js 20.19 or later and the same Python environment as the rest of the project. See [webapp/README.md](webapp/README.md) for details.

---

## Testing

```bash
python tests/test_data.py
python -m unittest tests/test_ga.py
cd src && python -m unittest test_pso
```

---

## Team

| Role | Responsibilities |
|------|------------------|
| Data Preparation & Problem Formulation | Reading the dataset, building the conflict matrix and the problem model |
| Objective Function, Constraints & Baseline | Constraint checks, fitness function and greedy baseline |
| GA & Diversity Preservation | Genetic Algorithm and population diversity mechanisms |
| SA & Experiments | Simulated Annealing and multi-seed experiments |
| PSO & Integration | Particle Swarm Optimization and the combined comparison |
