
import random


def generate_solution():

    base = [
        [(r * 3 + r // 3 + c) % 9 for c in range(9)]
        for r in range(9)
    ]

    bands = random.sample(range(3), 3)

    rows = [
        band * 3 + row
        for band in bands
        for row in random.sample(range(3), 3)
    ]

    stacks = random.sample(range(3), 3)

    cols = [
        stack * 3 + col
        for stack in stacks
        for col in random.sample(range(3), 3)
    ]

    numbers = random.sample(range(1, 10), 9)

    solution = [
        [numbers[base[r][c]] for c in cols]
        for r in rows
    ]

    return solution


def generate_puzzle(empty_cells=40):

    solution = generate_solution()

    puzzle = [row[:] for row in solution]

    positions = [
        (row, col)
        for row in range(9)
        for col in range(9)
    ]

    random.shuffle(positions)

    for row, col in positions[:empty_cells]:
        puzzle[row][col] = 0

    return puzzle, solution
