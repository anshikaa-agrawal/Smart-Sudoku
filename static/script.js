
// ==========================================
// SMART SUDOKU - GAME LOGIC
// ==========================================

// HTML ELEMENTS

const boardElement = document.getElementById("sudokuBoard");
const numberPad = document.getElementById("numberPad");

const timerElement = document.getElementById("timer");
const scoreElement = document.getElementById("score");
const mistakesElement = document.getElementById("mistakes");
const bestTimeElement = document.getElementById("bestTime");

const difficultySelect = document.getElementById("difficulty");
const gameMessage = document.getElementById("gameMessage");

const winPopup = document.getElementById("winPopup");
const finalTimeElement = document.getElementById("finalTime");


// GAME VARIABLES

let puzzle = [];
let solution = [];
let initialPuzzle = [];

let selectedCell = null;

let score = 0;
let mistakes = 0;

let seconds = 0;
let timerInterval = null;

let paused = false;
let completed = false;

let undoStack = [];
let redoStack = [];


// STORAGE KEYS

const HISTORY_KEY = "smartSudokuHistory";
const STREAK_KEY = "smartSudokuStreak";
const BEST_KEY = "smartSudokuBestTimes";
const THEME_KEY = "smartSudokuTheme";


// ==========================================
// LOCAL STORAGE HELPERS
// ==========================================

function getStoredData(key, fallback) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
    } catch (error) {
        return fallback;
    }
}

function saveStoredData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}


// ==========================================
// TIME FUNCTIONS
// ==========================================

function formatTime(totalSeconds) {

    const minutes = Math.floor(totalSeconds / 60);
    const remainingSeconds = totalSeconds % 60;

    return (
        String(minutes).padStart(2, "0") +
        ":" +
        String(remainingSeconds).padStart(2, "0")
    );
}


function updateTimerDisplay() {
    timerElement.textContent = formatTime(seconds);
}


function startTimer() {

    clearInterval(timerInterval);

    timerInterval = setInterval(() => {

        if (!paused && !completed) {

            seconds++;

            updateTimerDisplay();
        }

    }, 1000);
}


// ==========================================
// NEW GAME
// ==========================================

async function newGame() {

    clearInterval(timerInterval);

    completed = false;
    paused = false;

    score = 0;
    mistakes = 0;
    seconds = 0;

    selectedCell = null;

    undoStack = [];
    redoStack = [];

    winPopup.classList.remove("show");

    gameMessage.textContent = "Let's Play!";

    document.getElementById("pauseBtn").textContent = "Ⅱ Pause";

    updateTimerDisplay();
    updateStatus();

    const difficulty = difficultySelect.value;

    try {

        const response = await fetch("/new-game", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                difficulty: difficulty
            })

        });

        if (!response.ok) {
            throw new Error("Unable to generate puzzle.");
        }

        const data = await response.json();

        puzzle = data.puzzle;
        solution = data.solution;

        initialPuzzle = puzzle.map(row => [...row]);

        saveState();

        createBoard();
        createNumberPad();

        updateBestTime();

        startTimer();

    } catch (error) {

        gameMessage.textContent = "Could not load game.";

        console.error(error);

        alert("Unable to start the game. Please check your Flask server.");
    }
}


// ==========================================
// CREATE SUDOKU BOARD
// ==========================================

function createBoard() {

    boardElement.innerHTML = "";

    for (let row = 0; row < 9; row++) {

        for (let col = 0; col < 9; col++) {

            const cell = document.createElement("button");

            cell.type = "button";
            cell.className = "sudoku-cell";

            cell.dataset.row = row;
            cell.dataset.col = col;

            const value = puzzle[row][col];

            if (value !== 0) {

                cell.textContent = value;

                cell.classList.add("given");

                cell.disabled = true;

            } else {

                cell.textContent = "";

                cell.addEventListener("click", () => {

                    if (!paused && !completed) {
                        selectCell(row, col);
                    }

                });

            }

            boardElement.appendChild(cell);
        }
    }

    refreshBoard();
}


// ==========================================
// SELECT CELL
// ==========================================

function selectCell(row, col) {

    if (puzzle[row][col] !== 0) {
        return;
    }

    selectedCell = { row, col };

    refreshBoard();
}



function refreshBoard() {

    const cells = boardElement.querySelectorAll(".sudoku-cell");

    cells.forEach(cell => {

        const row = Number(cell.dataset.row);
        const col = Number(cell.dataset.col);

        // Display the number inside the cell
        cell.textContent = puzzle[row][col] === 0
            ? ""
            : puzzle[row][col];

        // Remove previous styles
        cell.classList.remove(
            "selected",
            "correct",
            "incorrect"
        );

        // Highlight selected cell
        if (
            selectedCell &&
            selectedCell.row === row &&
            selectedCell.col === col
        ) {
            cell.classList.add("selected");
        }

        // Show correct or incorrect feedback
        if (
            puzzle[row][col] !== 0 &&
            initialPuzzle[row][col] === 0
        ) {

            if (puzzle[row][col] === solution[row][col]) {
                cell.classList.add("correct");
            } else {
                cell.classList.add("incorrect");
            }
        }

    });

}


// ==========================================
// NUMBER PAD
// ==========================================

function createNumberPad() {

    numberPad.innerHTML = "";

    for (let number = 1; number <= 9; number++) {

        const button = document.createElement("button");

        button.type = "button";
        button.textContent = number;

        button.className = "number-btn";

        button.addEventListener("click", () => {

            enterNumber(number);

        });

        numberPad.appendChild(button);
    }
}


// ==========================================
// ENTER NUMBER
// ==========================================

function enterNumber(number) {

    if (paused || completed || !selectedCell) {
        return;
    }

    const row = selectedCell.row;
    const col = selectedCell.col;

    if (initialPuzzle[row][col] !== 0) {
        return;
    }

    saveState();

    puzzle[row][col] = number;

    if (number === solution[row][col]) {

        score++;

        gameMessage.textContent = "Correct answer!";

    } else {

        mistakes++;

        gameMessage.textContent = "Incorrect answer!";
    }

    updateStatus();

    refreshBoard();

    checkCompletion();
}


// ==========================================
// UNDO AND REDO
// ==========================================

function getSnapshot() {

    return {
        puzzle: puzzle.map(row => [...row]),
        score: score,
        mistakes: mistakes
    };
}


function saveState() {

    undoStack.push(getSnapshot());

    if (undoStack.length > 100) {
        undoStack.shift();
    }

    redoStack = [];
}


function restoreSnapshot(snapshot) {

    puzzle = snapshot.puzzle.map(row => [...row]);

    score = snapshot.score;
    mistakes = snapshot.mistakes;

    updateStatus();
    refreshBoard();

    checkCompletion();
}


function undoMove() {

    if (paused || completed || undoStack.length === 0) {
        return;
    }

    redoStack.push(getSnapshot());

    const previous = undoStack.pop();

    restoreSnapshot(previous);

    gameMessage.textContent = "Move undone.";
}


function redoMove() {

    if (paused || completed || redoStack.length === 0) {
        return;
    }

    undoStack.push(getSnapshot());

    const next = redoStack.pop();

    restoreSnapshot(next);

    gameMessage.textContent = "Move restored.";
}


// ==========================================
// HINT
// ==========================================

function giveHint() {

    if (paused || completed) {
        return;
    }

    const emptyCells = [];

    for (let row = 0; row < 9; row++) {

        for (let col = 0; col < 9; col++) {

            if (puzzle[row][col] === 0) {

                emptyCells.push({ row, col });
            }
        }
    }

    if (emptyCells.length === 0) {
        return;
    }

    const randomIndex = Math.floor(Math.random() * emptyCells.length);

    const cell = emptyCells[randomIndex];

    saveState();

    puzzle[cell.row][cell.col] = solution[cell.row][cell.col];

    selectedCell = cell;

    score++;

    updateStatus();

    refreshBoard();

    gameMessage.textContent = "Hint added!";

    checkCompletion();
}


// ==========================================
// CHECK BOARD
// ==========================================

function checkBoard() {

    if (paused || completed) {
        return;
    }

    let correct = 0;
    let wrong = 0;
    let empty = 0;

    for (let row = 0; row < 9; row++) {

        for (let col = 0; col < 9; col++) {

            if (puzzle[row][col] === 0) {

                empty++;

            } else if (puzzle[row][col] === solution[row][col]) {

                correct++;

            } else {

                wrong++;
            }
        }
    }

    refreshBoard();

    gameMessage.textContent =
        `${correct} correct, ${wrong} incorrect, ${empty} empty`;

    checkCompletion();
}


// ==========================================
// RESET GAME
// ==========================================

function resetGame() {

    if (completed) {
        return;
    }

    puzzle = initialPuzzle.map(row => [...row]);

    score = 0;
    mistakes = 0;

    selectedCell = null;

    undoStack = [];
    redoStack = [];

    saveState();

    updateStatus();

    createBoard();

    gameMessage.textContent = "Board reset.";
}


// ==========================================
// STATUS DISPLAY
// ==========================================

function updateStatus() {

    scoreElement.textContent = score;

    mistakesElement.textContent = mistakes;
}


// ==========================================
// COMPLETION CHECK
// ==========================================

function checkCompletion() {

    for (let row = 0; row < 9; row++) {

        for (let col = 0; col < 9; col++) {

            if (puzzle[row][col] !== solution[row][col]) {
                return;
            }
        }
    }

    finishGame();
}


// ==========================================
// FINISH GAME
// ==========================================

function finishGame() {

    if (completed) {
        return;
    }

    completed = true;

    clearInterval(timerInterval);

    const finalTime = formatTime(seconds);

    finalTimeElement.textContent = finalTime;

    winPopup.classList.add("show");

    gameMessage.textContent = "Puzzle completed!";

    saveGameHistory();

    updateBestTime();

}


// ==========================================
// BEST TIME
// ==========================================

function updateBestTime() {

    const bestTimes = getStoredData(BEST_KEY, {});

    const difficulty = difficultySelect.value;

    bestTimeElement.textContent =
        bestTimes[difficulty] !== undefined
            ? formatTime(bestTimes[difficulty])
            : "--:--";
}


function saveBestTime() {

    const bestTimes = getStoredData(BEST_KEY, {});

    const difficulty = difficultySelect.value;

    if (
        bestTimes[difficulty] === undefined ||
        seconds < bestTimes[difficulty]
    ) {

        bestTimes[difficulty] = seconds;

        saveStoredData(BEST_KEY, bestTimes);
    }

    updateBestTime();
}


// ==========================================
// GAME HISTORY
// ==========================================

function saveGameHistory() {

    const history = getStoredData(HISTORY_KEY, []);

    const game = {

        date: new Date().toLocaleString(),

        day: getToday(),

        difficulty: difficultySelect.value,

        time: formatTime(seconds),

        seconds: seconds,

        score: score,

        mistakes: mistakes
    };

    history.unshift(game);

    // Keep latest 50 completed games

    saveStoredData(HISTORY_KEY, history.slice(0, 50));

    saveBestTime();

    updateHistory();

    updateStreak();
}


function updateHistory() {

    const history = getStoredData(HISTORY_KEY, []);

    const historyElement = document.getElementById("gameHistory");

    const totalGamesElement = document.getElementById("totalGames");

    totalGamesElement.textContent = history.length;

    historyElement.innerHTML = "";

    if (history.length === 0) {

        historyElement.innerHTML =
            "<p>No games completed yet.</p>";

        return;
    }

    history.slice(0, 10).forEach(game => {

        const item = document.createElement("div");

        item.className = "history-item";

        const details = document.createElement("span");

        details.textContent =
            `${game.difficulty} • ${game.date}`;

        const result = document.createElement("strong");

        result.textContent = game.time;

        item.appendChild(details);
        item.appendChild(result);

        historyElement.appendChild(item);
    });
}


// ==========================================
// DAILY STREAK
// ==========================================

function getToday() {

    const date = new Date();

    const year = date.getFullYear();

    const month = String(date.getMonth() + 1).padStart(2, "0");

    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function dayDifference(date1, date2) {

    const first = new Date(date1 + "T00:00:00Z");

    const second = new Date(date2 + "T00:00:00Z");

    return Math.round(
        (second - first) / (1000 * 60 * 60 * 24)
    );
}


function updateStreak() {

    const streakData = getStoredData(STREAK_KEY, {

        current: 0,

        longest: 0,

        lastDate: null

    });

    const today = getToday();

    if (streakData.lastDate !== today) {

        if (streakData.lastDate === null) {

            streakData.current = 1;

        } else {

            const difference = dayDifference(
                streakData.lastDate,
                today
            );

            if (difference === 1) {

                streakData.current++;

            } else if (difference > 1) {

                streakData.current = 1;
            }
        }

        streakData.lastDate = today;

        streakData.longest = Math.max(
            streakData.longest,
            streakData.current
        );

        saveStoredData(STREAK_KEY, streakData);
    }

    displayStreak();
}


function displayStreak() {

    const streakData = getStoredData(STREAK_KEY, {

        current: 0,

        longest: 0,

        lastDate: null

    });

    const today = getToday();

    let current = streakData.current;

    // Show zero if a day has been missed

    if (
        streakData.lastDate &&
        dayDifference(streakData.lastDate, today) > 1
    ) {
        current = 0;
    }

    document.getElementById("currentStreak").textContent =
        current + (current === 1 ? " Day" : " Days");

    document.getElementById("longestStreak").textContent =
        streakData.longest;
}


// ==========================================
// PAUSE AND RESUME
// ==========================================

function togglePause() {

    if (completed) {
        return;
    }

    paused = !paused;

    const pauseButton = document.getElementById("pauseBtn");

    if (paused) {

        pauseButton.textContent = "▶ Resume";

        gameMessage.textContent = "Game paused.";

    } else {

        pauseButton.textContent = "Ⅱ Pause";

        gameMessage.textContent = "Game resumed.";
    }
}


// ==========================================
// DARK MODE
// ==========================================

function toggleTheme() {

    document.body.classList.toggle("dark-mode");

    const darkMode = document.body.classList.contains("dark-mode");

    localStorage.setItem(THEME_KEY, darkMode ? "dark" : "light");

    document.getElementById("themeBtn").textContent =
        darkMode ? "☀️" : "🌙";
}


function loadTheme() {

    const savedTheme = localStorage.getItem(THEME_KEY);

    if (savedTheme === "dark") {

        document.body.classList.add("dark-mode");

        document.getElementById("themeBtn").textContent = "☀️";
    }
}


// ==========================================
// BUTTON CONNECTIONS
// ==========================================

document.getElementById("undoBtn").addEventListener("click", undoMove);

document.getElementById("redoBtn").addEventListener("click", redoMove);

document.getElementById("hintBtn").addEventListener("click", giveHint);

document.getElementById("checkBtn").addEventListener("click", checkBoard);

document.getElementById("resetBtn").addEventListener("click", resetGame);

document.getElementById("newGameBtn").addEventListener("click", newGame);

document.getElementById("pauseBtn").addEventListener("click", togglePause);

document.getElementById("themeBtn").addEventListener("click", toggleTheme);

document.getElementById("playAgainBtn").addEventListener("click", newGame);

difficultySelect.addEventListener("change", newGame);


// ==========================================
// KEYBOARD SUPPORT
// ==========================================

document.addEventListener("keydown", event => {

    if (paused || completed || !selectedCell) {
        return;
    }

    if (/^[1-9]$/.test(event.key)) {

        enterNumber(Number(event.key));

    } else if (
        event.key === "Backspace" ||
        event.key === "Delete"
    ) {

        const row = selectedCell.row;
        const col = selectedCell.col;

        if (initialPuzzle[row][col] === 0 && puzzle[row][col] !== 0) {

            saveState();

            puzzle[row][col] = 0;

            refreshBoard();
        }
    }

});


// ==========================================
// START APPLICATION
// ==========================================

loadTheme();

updateHistory();

displayStreak();

newGame();


/* ==========================================
   HOW TO PLAY BUTTON CONNECTIONS
========================================== */

const instructionsPopup =
    document.getElementById("instructionsPopup");

const instructionsBtn =
    document.getElementById("instructionsBtn");

const closeInstructions =
    document.getElementById("closeInstructions");

const gotItBtn =
    document.getElementById("gotItBtn");

// Open instructions
instructionsBtn.addEventListener("click", () => {
    instructionsPopup.classList.add("show");
});

// Close using X button
closeInstructions.addEventListener("click", () => {
    instructionsPopup.classList.remove("show");
});

// Close using Got it button
gotItBtn.addEventListener("click", () => {
    instructionsPopup.classList.remove("show");
});

// Close by clicking outside the popup
instructionsPopup.addEventListener("click", (event) => {
    if (event.target === instructionsPopup) {
        instructionsPopup.classList.remove("show");
    }
});

// Close using Escape key
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        instructionsPopup.classList.remove("show");
    }
});
