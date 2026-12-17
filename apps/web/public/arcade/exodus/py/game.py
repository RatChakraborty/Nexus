from constants import *
from enemies.deterministic import DeterministicEnemy
from enemies.markov import MarkovEnemy
from enemies.adaptive_markov import AdaptiveMarkovEnemy
from fighter import Fighter
from combat import *
import math


class Game:
    LEVEL_CONFIG = {
    1: {
        "name": "Sentinel",
        "policy": MarkovEnemy
    },
    2: {
        "name": "Overseer",
        "policy": AdaptiveMarkovEnemy
    },
    3: {
        "name": "Scout",
        "policy": DeterministicEnemy
    }
    }

    def __init__(self):
        self.loadLevel(1)

    def loadLevel(self, level):
        if level not in self.LEVEL_CONFIG:
            raise ValueError(f"Invalid level: {level}")

        config = self.LEVEL_CONFIG[level]

        self.level = level

        self.player = Fighter("Player", PLAYER_START_X)

        self.enemies = [
            Fighter(config["name"], ENEMY_START_X)
        ]

        self.remainingTime = ROUND_DURATION
        self.elapsedTime = 0.0
        self.state = PLAYING

        for enemy in self.enemies:
            enemy.faceOpponent(self.player)

        policyClass = config["policy"]
        self.enemyPolicy = policyClass()

    def getLivingEnemies(self):
        return [enemy for enemy in self.enemies if enemy.isAlive()]

    def getNearestEnemy(self):
        nearestEnemy = None
        nearestDistance = float("inf")

        for enemy in self.getLivingEnemies():
            if getDistance(self.player, enemy) < nearestDistance:
                nearestEnemy = enemy
                nearestDistance = getDistance(self.player, enemy)

        return nearestEnemy

    def handlePlayerInput(self, playerInput, dt):
        if not self.player.isAlive() or self.player.isAttacking():
            return

        if playerInput.get("block", False):
            self.player.startBlock()
            return

        self.player.stopBlock()

        if playerInput.get("heavy", False):
            self.player.startAttack("heavy")
            return

        if playerInput.get("light", False):
            self.player.startAttack("light")
            return

        direction = 0

        if playerInput.get("left", False):
            direction -= 1

        if playerInput.get("right", False):
            direction += 1

        self.player.move(direction, dt)

        if direction == 0:
            self.player.action = "idle"
        else:
            self.player.action = "moving"

    def resolveCollisions(self):
        fighters = self.getLivingEnemies()

        if self.player.isAlive():
            fighters.append(self.player)

        for i in range(len(fighters)):
            for j in range(i + 1, len(fighters)):
                resolveCollision(fighters[i], fighters[j])

    def resolveCombat(self):
        enemies = self.getLivingEnemies()

        enemies.sort(key=lambda enemy: getDistance(self.player, enemy))

        for enemy in enemies:
            if resolveAttack(self.player, enemy):
                break

        for enemy in self.getLivingEnemies():
            resolveAttack(enemy, self.player)

    def checkGameOver(self):
        playerAlive = self.player.isAlive()
        enemiesAlive = len(self.getLivingEnemies()) > 0

        if self.isFinalLevel():
            winState = CAMPAIGN_COMPLETE
        else:
            winState = VICTORY

        if not playerAlive and not enemiesAlive:
            self.state = DRAW

        elif not playerAlive:
            self.state = DEFEAT

        elif not enemiesAlive:
            self.state = winState

        elif self.remainingTime <= 0:
            totalEnemyHealth = sum(enemy.health for enemy in self.enemies)
            averageEnemyHealth = totalEnemyHealth / len(self.enemies)

            if math.isclose(self.player.health, averageEnemyHealth):
                self.state = DRAW

            elif self.player.health > averageEnemyHealth:
                self.state = winState

            else:
                self.state = DEFEAT

    def update(self, playerInput, dt):
        if self.state != PLAYING:
            return

        nearestEnemy = self.getNearestEnemy()

        if nearestEnemy is not None and not self.player.isBusy():
            self.player.faceOpponent(nearestEnemy)

        self.handlePlayerInput(playerInput, dt)

        self.observePlayerBehavior()

        self.handleEnemyActions(dt)

        self.resolveCollisions()
        self.player.update(dt)

        for enemy in self.getLivingEnemies():
            enemy.update(dt)

        self.resolveCombat()
        self.elapsedTime += dt
        self.remainingTime = max(0.0, self.remainingTime - dt)
        self.checkGameOver()

    def observePlayerBehavior(self):
        if isinstance(self.enemyPolicy, AdaptiveMarkovEnemy):
            self.enemyPolicy.observePlayer(self.player)

    def handleEnemyActions(self, dt):
        for enemy in self.getLivingEnemies():

            if not self.player.isAlive() or enemy.isAttacking():
                continue

            enemy.faceOpponent(self.player)

            action = self.enemyPolicy.decide(enemy, self.player)

            if action == "block":
                enemy.startBlock()
                continue

            enemy.stopBlock()

            if action in ATTACKS:
                enemy.startAttack(action)

            elif action == "approach":
                enemy.move(enemy.facing, dt)
                enemy.action = "moving"

            elif action == "retreat":
                enemy.move(-enemy.facing, dt)
                enemy.action = "moving"

            else:
                enemy.action = "idle"

    def reset(self):
        self.loadLevel(1)

    def isFinalLevel(self):
        return self.level == MAX_LEVEL

    def restartLevel(self):
        self.loadLevel(self.level)

    def advanceLevel(self):
        if self.state != VICTORY:
            return False

        if self.isFinalLevel():
            return False

        self.loadLevel(self.level + 1)

        return True

    def getState(self):
        return {
            "player": self.player.getState(),
            "enemies": [enemy.getState() for enemy in self.enemies],
            "level": self.level,
            "remainingTime": self.remainingTime,
            "elapsedTime": self.elapsedTime,
            "state": self.state,
            "enemyPolicy": type(self.enemyPolicy).__name__
        }



