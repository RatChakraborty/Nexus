import random

from constants import LIGHT_RANGE, HEAVY_RANGE
from combat import getDistance


class MarkovEnemy:

    ACTIONS = (
        "approach",
        "light",
        "heavy",
        "block",
        "retreat"
    )

    TRANSITION_MATRIX = (
        (.15, .45, .30, .08, .02),
        (.15, .35, .35, .10, .05),
        (.20, .45, .15, .15, .05),
        (.20, .40, .30, .05, .05),
        (.75, .10, .05, .08, .02)
    )

    ACTION_DURATION = {
        "approach": 12,
        "retreat": 8,
        "block": 10,
        "light": 1,
        "heavy": 1
    }

    TACTICAL_WEIGHTS = {
        "neutral":      (1.0, 1.5, 1.5, 1.0, 0.5),
        "lightWindup":  (0.3, 0.5, 0.1, 8.0, 2.0),
        "heavyWindup":  (0.3, 1.0, 0.1, 10.0, 3.0),
        "active":       (0.1, 0.1, 0.1, 15.0, 2.0),
        "recovery":     (1.0, 5.0, 3.0, 0.1, 0.1),
        "blocking":     (0.5, 0.5, 2.0, 0.1, 2.0)
    }

    def __init__(self, seed=None):

        self.rng = random.Random(seed)

        self.previousAction = "approach"
        self.currentAction = "idle"
        self.remainingTicks = 0
        self.previousContext = None

    def getFeasibleActions(self, enemy, player):
        distance = getDistance(enemy, player)

        if distance > HEAVY_RANGE:
            return {"approach"}

        feasible = {"approach", "retreat", "block", "heavy"}

        if distance <= LIGHT_RANGE:
            feasible.add("light")

        return feasible

    def getTransitionWeights(self):
        index = self.ACTIONS.index(self.previousAction)
        return self.TRANSITION_MATRIX[index]

    def getTacticalContext(self, player):
        if player.isBlocking:
            return "blocking"

        if not player.isAttacking():
            return "neutral"

        phase = player.getAttackPhase()

        if phase == "windup":
            if player.action == "heavy":
                return "heavyWindup"
            return "lightWindup"

        if phase == "active":
            return "active"

        if phase == "recovery":
            return "recovery"

        return "neutral"

    def getProbabilities(self, enemy, player):
        weights = self.getTransitionWeights()
        feasible = self.getFeasibleActions(enemy, player)

        context = self.getTacticalContext(player)
        tacticalWeights = self.TACTICAL_WEIGHTS[context]

        masked = [
            weight * tactical if action in feasible else 0.0
            for action, weight, tactical in zip(
                self.ACTIONS, weights, tacticalWeights
            )
        ]

        total = sum(masked)

        if total <= 0:
            uniform = 1.0 / len(feasible)

            return [
                uniform if action in feasible else 0.0
                for action in self.ACTIONS
            ]

        return [weight / total for weight in masked]

    def sampleAction(self, probabilities):
        return self.rng.choices(self.ACTIONS, weights=probabilities, k=1)[0]

    def decide(self, enemy, player):

        if not enemy.isAlive() or not player.isAlive():
            return "idle"

        if enemy.isAttacking():
            return "idle"

        context = self.getTacticalContext(player)
        feasible = self.getFeasibleActions(enemy, player)

        shouldContinue = (
            self.remainingTicks > 0
            and self.currentAction in feasible
            and context == self.previousContext
        )

        if shouldContinue:
            self.remainingTicks -= 1
            return self.currentAction

        probabilities = self.getProbabilities(enemy, player)
        action = self.sampleAction(probabilities)

        self.previousAction = action
        self.currentAction = action
        self.remainingTicks = self.ACTION_DURATION[action] - 1

        self.previousContext = context

        return action