from constants import *
from combat import getDistance

from constants import *
from combat import getDistance

class DeterministicEnemy:

    def decide(self, enemy, player):
        if (not enemy.isAlive() or
            not player.isAlive() or
            enemy.isAttacking()):
            return "idle"

        distance = getDistance(enemy, player)

        if player.isAttacking():
            playerAttackRange = ATTACKS[player.action]["range"]

            if distance <= playerAttackRange:
                return "block"

        if distance <= LIGHT_RANGE:
            return "light"

        if distance <= HEAVY_RANGE:
            return "heavy"

        return "approach"


