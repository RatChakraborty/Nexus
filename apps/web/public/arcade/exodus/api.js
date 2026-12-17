/*
 * Site version of api.js. The original game sends each call to a Flask server (main.py). Here the same
 * Python game (py/: game.py, fighter.py, combat.py, constants.py, enemies/) runs in the visitor's browser
 * through Pyodide, and each function below does what the matching route in main.py did. Nothing is sent
 * to a server, and each visitor gets their own game.
 */
import { loadPyodide } from "../vendor/pyodide/pyodide.mjs";

const FILES = [
    "constants.py",
    "combat.py",
    "fighter.py",
    "game.py",
    "enemies/__init__.py",
    "enemies/deterministic.py",
    "enemies/markov.py",
    "enemies/adaptive_markov.py"
];

// The routes of main.py, as Python functions that return the game state as JSON (or None on a refused request).
const ROUTES = `
import json, sys
sys.path.insert(0, "/exodus")
from game import Game
from constants import DT, DEFEAT, DRAW

game = Game()

def api_state():
    return json.dumps(game.getState())

def api_update(raw):
    playerInput = json.loads(raw) if raw else {}
    if playerInput is None:
        playerInput = {}
    if not isinstance(playerInput, dict):
        return None
    game.update(playerInput, DT)
    return api_state()

def api_reset():
    game.reset()
    return api_state()

def api_restart():
    if game.state not in (DEFEAT, DRAW):
        return None
    game.restartLevel()
    return api_state()

def api_next_level():
    if not game.advanceLevel():
        return None
    return api_state()
`;

const python = (async function() {
    const pyodide = await loadPyodide({indexURL: new URL("../vendor/pyodide/", import.meta.url).href});
    pyodide.FS.mkdirTree("/exodus/enemies");

    for (const file of FILES) {
        const response = await fetch(new URL("./py/" + file, import.meta.url));
        if (!response.ok) {
            throw new Error("Failed to load " + file);
        }
        pyodide.FS.writeFile("/exodus/" + file, await response.text());
    }

    pyodide.runPython(ROUTES);
    return pyodide;
})();

async function call(route, failure, argument) {
    const pyodide = await python;
    const result = argument === undefined
        ? pyodide.globals.get(route)()
        : pyodide.globals.get(route)(argument);

    if (result === null || result === undefined) {
        throw new Error(failure);
    }
    return JSON.parse(result);
}

async function getGameState() {
    return call("api_state", "Failed to retrieve game state");
}

async function restartLevel() {
    return call("api_restart", "Restart failed: the level can't be restarted right now");
}

async function advanceLevel() {
    return call("api_next_level", "Advance failed: cannot advance to the next level");
}

async function updateGame(playerInput) {
    return call("api_update", "Failed to update game", JSON.stringify(playerInput));
}

async function resetGame() {
    return call("api_reset", "Reset failed");
}

// The level-select demo mode is switched off on the website, as it is by default in main.py.
export async function loadDemoLevel(level) {
    throw new Error("Unable to load demo level " + level + ": demo mode is disabled");
}

export {getGameState, updateGame, resetGame, restartLevel, advanceLevel};
