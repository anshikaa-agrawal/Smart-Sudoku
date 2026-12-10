
from flask import Flask, render_template, jsonify, request
from sudoku_core import generate_puzzle

app = Flask(__name__)

DIFFICULTIES = {
    "Easy": 35,
    "Medium": 45,
    "Hard": 55
}


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/new-game", methods=["POST"])
def new_game():

    data = request.get_json(silent=True) or {}

    difficulty = data.get("difficulty", "Easy")

    if difficulty not in DIFFICULTIES:
        difficulty = "Easy"

    puzzle, solution = generate_puzzle(
        DIFFICULTIES[difficulty]
    )

    return jsonify({
        "puzzle": puzzle,
        "solution": solution,
        "difficulty": difficulty
    })


if __name__ == "__main__":
    app.run(debug=True)
