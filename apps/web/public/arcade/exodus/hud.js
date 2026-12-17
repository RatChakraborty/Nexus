const playerHealthFill = document.getElementById("player-health-fill");
const playerHealthText = document.getElementById("player-health-text");
const enemyHealthFill = document.getElementById("enemy-health-fill");
const enemyHealthText = document.getElementById("enemy-health-text");
const enemyName = document.getElementById("enemy-name");
const roundTimer = document.getElementById("round-timer");
const levelText = document.getElementById("level-text");
const gameOverlay = document.getElementById("game-overlay");
const overlayEyebrow = document.getElementById("overlay-eyebrow");
const overlayTitle = document.getElementById("overlay-title");
const overlayMessage = document.getElementById("overlay-message");
const overlayStats = document.getElementById("overlay-stats");
const overlayProgress = document.getElementById("overlay-progress");
const overlayHint = document.getElementById("overlay-hint");
const startButton = document.getElementById("start-button");

const LEVEL_ORDER = ["Sentinel", "Overseer", "Scout"];

const CONTROLS = [
    {keys: "A / D", action: "Move"},
    {keys: "J", action: "Light"},
    {keys: "K", action: "Heavy"},
    {keys: "S", action: "Block"}
];

const VICTORY_COPY = {
    Sentinel: "The first sector is clear. The next guardian learns how you fight.",
    Overseer: "You overcame the adaptive guardian. One final opponent stands between you and the exit."
};

const campaignRecords = {};


function resetCampaignRecords() {
    for (const key of Object.keys(campaignRecords)) {
        delete campaignRecords[key];
    }
}


function getHealthFraction(fighter) {
    return Math.max(
        0,
        Math.min(1, fighter.health / fighter.maxHealth)
    );
}


function recordResult(state) {
    campaignRecords[state.level] = {
        time: state.elapsedTime,
        health: getHealthFraction(state.player)
    };
}


function formatTime(seconds) {
    const total = Math.max(0, Math.round(seconds));

    return Math.floor(total / 60) + ":" +
        String(total % 60).padStart(2, "0");
}


function getRank(health) {
    if (health >= 0.8) return "S";
    if (health >= 0.6) return "A";
    if (health >= 0.35) return "B";
    return "C";
}


function updateHealthBar(fill, text, fighter) {
    const fraction = getHealthFraction(fighter);

    fill.style.width = fraction * 100 + "%";

    text.textContent =
        Math.ceil(fraction * fighter.maxHealth) +
        " / " + fighter.maxHealth + " HP";
}


function updateHUD(state) {
    updateHealthBar(
        playerHealthFill,
        playerHealthText,
        state.player
    );

    updateHealthBar(
        enemyHealthFill,
        enemyHealthText,
        state.enemies[0]
    );

    enemyName.textContent = state.enemies[0].name;
    roundTimer.textContent = Math.ceil(state.remainingTime);
    levelText.textContent = "LEVEL " + state.level;
}


function hideOverlay() {
    gameOverlay.classList.add("hidden");
}


function renderStats(stats) {
    overlayStats.replaceChildren();

    for (const stat of stats) {
        const item = document.createElement("div");
        item.className = "stat";

        const value = document.createElement("span");
        value.className = "stat-value";
        value.textContent = stat.value;

        const label = document.createElement("span");
        label.className = "stat-label";
        label.textContent = stat.label;

        item.append(value, label);
        overlayStats.appendChild(item);
    }
}


function renderProgress(cleared) {
    overlayProgress.replaceChildren();

    if (cleared === null) return;

    LEVEL_ORDER.forEach(function(name, index) {
        const pip = document.createElement("div");
        pip.className = "pip";

        if (index < cleared) {
            pip.classList.add("done");
        } else if (index === cleared) {
            pip.classList.add("current");
        }

        const bar = document.createElement("div");
        bar.className = "pip-bar";

        const label = document.createElement("span");
        label.className = "pip-label";
        label.textContent = name.toUpperCase();

        pip.append(bar, label);
        overlayProgress.appendChild(pip);
    });
}


function renderHint(options) {
    overlayHint.replaceChildren();

    if (options.controls) {
        for (const control of CONTROLS) {
            const item = document.createElement("span");
            item.className = "control";

            const key = document.createElement("span");
            key.className = "key";
            key.textContent = control.keys;

            const action = document.createElement("span");
            action.textContent = control.action;

            item.append(key, action);
            overlayHint.appendChild(item);
        }
    } else if (options.hint) {
        overlayHint.textContent = options.hint;
    }
}


function showOverlay(title, message, buttonText, options = {}) {
    const theme =
        options.theme || (title === "ERROR" ? "error" : "start");

    gameOverlay.classList.add("hidden");

    for (const name of [...gameOverlay.classList]) {
        if (name.startsWith("theme-")) {
            gameOverlay.classList.remove(name);
        }
    }

    gameOverlay.classList.add("theme-" + theme);

    overlayEyebrow.textContent = options.eyebrow || "";
    overlayTitle.textContent = title;
    overlayMessage.textContent = message;
    startButton.textContent = buttonText;

    renderStats(options.stats || []);
    renderProgress(options.cleared ?? null);
    renderHint(options);

    void gameOverlay.offsetWidth;

    gameOverlay.classList.remove("hidden");
}


function showLoadingScreen() {
    showOverlay(
        "EXODUS",
        "Loading station assets...",
        "LOADING",
        {
            theme: "loading",
            eyebrow: "Initializing"
        }
    );
}


function showStartScreen() {
    showOverlay(
        "EXODUS",
        "Three guardians stand between you and the exit. Fight through each one to escape.",
        "BEGIN MISSION",
        {
            theme: "start",
            eyebrow: "Station alert",
            cleared: 0,
            controls: true
        }
    );
}


function showGameOver(state) {
    const opponent = state.enemies[0];
    const health = getHealthFraction(state.player);

    if (state.state === "victory") {

        recordResult(state);

        const next = LEVEL_ORDER[state.level];

        showOverlay(
            opponent.name.toUpperCase() + " CLEARED",
            VICTORY_COPY[opponent.name] ||
                "Sector cleared. Prepare for the next fight.",
            "NEXT LEVEL",
            {
                theme: "victory",
                eyebrow: "Sector " + state.level + " cleared",
                stats: [
                    {
                        label: "Time",
                        value: formatTime(state.elapsedTime)
                    },
                    {
                        label: "Health",
                        value: Math.round(health * 100) + "%"
                    },
                    {
                        label: "Rank",
                        value: getRank(health)
                    }
                ],
                cleared: state.level,
                hint: next ? "Next opponent: " + next : ""
            }
        );

    } else if (state.state === "defeat") {

        showOverlay(
            "DEFEATED",
            "You lost the round against " + opponent.name +
                ". Regroup and try again.",
            "TRY AGAIN",
            {
                theme: "defeat",
                eyebrow: "System failure",
                cleared: state.level - 1
            }
        );

    } else if (state.state === "draw") {

        showOverlay(
            "DRAW",
            "Neither fighter won the round against " +
                opponent.name + ".",
            "REMATCH",
            {
                theme: "draw",
                eyebrow: "Stalemate",
                cleared: state.level - 1
            }
        );

    } else if (state.state === "campaign_complete") {

        recordResult(state);

        const records = Object.values(campaignRecords);

        const totalTime = records.reduce(
            (sum, record) => sum + record.time, 0
        );

        const averageHealth = records.reduce(
            (sum, record) => sum + record.health, 0
        ) / records.length;

        const complete = records.length === LEVEL_ORDER.length;

        showOverlay(
            "ESCAPE COMPLETE",
            "All three sectors are cleared and the way out is open. You made it off the station.",
            "PLAY AGAIN",
            {
                theme: "final",
                eyebrow: "Mission complete",
                stats: [
                    {
                        label: complete ? "Clear time" : "Recorded time",
                        value: formatTime(totalTime)
                    },
                    {
                        label: "Avg health",
                        value: Math.round(averageHealth * 100) + "%"
                    },
                    {
                        label: "Rank",
                        value: getRank(averageHealth)
                    }
                ],
                cleared: LEVEL_ORDER.length,
                hint: complete
                    ? "Thanks for playing"
                    : "Summary includes recorded rounds only"
            }
        );
    }
}


export {
    updateHUD,
    hideOverlay,
    showOverlay,
    showGameOver,
    showStartScreen,
    showLoadingScreen,
    resetCampaignRecords,
    startButton
};