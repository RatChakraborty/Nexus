ARENA_MIN_X = -8.0
ARENA_MAX_X = 8.0

MAX_HEALTH = 100
FIGHTER_SPEED = 3.0
FIGHTER_WIDTH = 1.3
FIGHTER_HEIGHT = 1.8

TICK_RATE = 60
DT = 1 / TICK_RATE

LIGHT_DAMAGE = 8
LIGHT_RANGE = 1.5
LIGHT_WINDUP = 0.12
LIGHT_ACTIVE = 0.10
LIGHT_RECOVERY = 0.22

HEAVY_DAMAGE = 20
HEAVY_RANGE = 2.0
HEAVY_WINDUP = 0.40
HEAVY_ACTIVE = 0.15
HEAVY_RECOVERY = 0.65

BLOCK_DAMAGE_MULTIPLIER = 0.2

ATTACKS = {
    "light": {
        "damage": LIGHT_DAMAGE,
        "range": LIGHT_RANGE,
        "windup": LIGHT_WINDUP,
        "active": LIGHT_ACTIVE,
        "recovery": LIGHT_RECOVERY
    },
    "heavy": {
        "damage": HEAVY_DAMAGE,
        "range": HEAVY_RANGE,
        "windup": HEAVY_WINDUP,
        "active": HEAVY_ACTIVE,
        "recovery": HEAVY_RECOVERY
    }
}

ROUND_DURATION = 99.0
PLAYER_START_X = -3.0
ENEMY_START_X = 3.0

PLAYING = "playing"
VICTORY = "victory"
DEFEAT = "defeat"
DRAW = "draw"

MAX_LEVEL = 3
CAMPAIGN_COMPLETE = "campaign_complete"