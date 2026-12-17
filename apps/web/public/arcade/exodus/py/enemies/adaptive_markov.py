from enemies.markov import MarkovEnemy


class AdaptiveMarkovEnemy(MarkovEnemy):

    PLAYER_ACTIONS = (
        "idle",
        "moving",
        "light",
        "heavy",
        "blocking"
    )

    COUNTER_MATRIX = (
        (0.40, 0.20, 0.30, 0.05, 0.05),
        (0.50, 0.15, 0.15, 0.10, 0.10),
        (0.05, 0.15, 0.10, 0.55, 0.15),
        (0.05, 0.15, 0.05, 0.40, 0.35),
        (0.10, 0.10, 0.45, 0.05, 0.30)
    )

    SMOOTHING = 1.0
    MAX_ADAPTATION = 0.65
    LEARNING_THRESHOLD = 20

    def __init__(self, seed=None):

        super().__init__(seed)

        size = len(self.PLAYER_ACTIONS)

        self.transitionCounts = [[0] * size for _ in range(size)]
        self.previousPlayerAction = None
        self.totalObservations = 0

    def observePlayer(self, player):

        current = player.action

        if current not in self.PLAYER_ACTIONS:
            return

        if self.previousPlayerAction is None:
            self.previousPlayerAction = current
            return

        if current == self.previousPlayerAction:
            return

        previousIndex = self.PLAYER_ACTIONS.index(self.previousPlayerAction)
        currentIndex = self.PLAYER_ACTIONS.index(current)

        self.transitionCounts[previousIndex][currentIndex] += 1
        self.totalObservations += 1
        self.previousPlayerAction = current

    def getPlayerProbabilities(self):

        size = len(self.PLAYER_ACTIONS)

        if self.previousPlayerAction is None:
            return [1.0 / size] * size

        row = self.transitionCounts[
            self.PLAYER_ACTIONS.index(self.previousPlayerAction)
        ]

        denominator = sum(row) + size * self.SMOOTHING

        return [(count + self.SMOOTHING) / denominator for count in row]

    def getCounterProbabilities(self):

        playerProbabilities = self.getPlayerProbabilities()

        result = []

        for j in range(len(self.ACTIONS)):
            result.append(
                sum(
                    playerProbabilities[i] * self.COUNTER_MATRIX[i][j]
                    for i in range(len(self.PLAYER_ACTIONS))
                )
            )

        return result

    def getAdaptationStrength(self):

        progress = min(
            self.totalObservations / self.LEARNING_THRESHOLD,
            1.0
        )

        return progress * self.MAX_ADAPTATION

    def getTransitionWeights(self):

        fixedWeights = super().getTransitionWeights()
        counterProbabilities = self.getCounterProbabilities()
        strength = self.getAdaptationStrength()

        return [
            (1 - strength) * fixed + strength * counter
            for fixed, counter in zip(fixedWeights, counterProbabilities)
        ]