def calculate_diversity(schedules):
    if len(schedules) < 2:
        return 0

    total_difference = 0
    number_of_pairs = 0
    number_of_courses = len(schedules[0])

    if number_of_courses == 0:
        return 0

    for i in range(len(schedules)):
        for j in range(i + 1, len(schedules)):
            differences = 0

            for course in range(number_of_courses):
                if schedules[i][course] != schedules[j][course]:
                    differences += 1

            total_difference += differences / number_of_courses
            number_of_pairs += 1

    return (total_difference / number_of_pairs) * 100


def create_summary(results, schedules):
    fitness_values = [result["Best Fitness"] for result in results]
    runtime_values = [result["Runtime (seconds)"] for result in results]
    best_index = fitness_values.index(min(fitness_values))

    summary = {
        "Best Fitness": min(fitness_values),
        "Worst Fitness": max(fitness_values),
        "Mean Fitness": sum(fitness_values) / len(fitness_values),
        "Mean Runtime (seconds)": sum(runtime_values) / len(runtime_values),
        "Final Diversity (%)": calculate_diversity(schedules),
        "Best Run Seed": results[best_index]["Seed"]
    }

    return summary, schedules[best_index]
