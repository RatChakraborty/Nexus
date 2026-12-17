from constants import *

class Fighter:
    def __init__(self, name, x):
        self.name = name
        self.x = x
        self.y = 0.0
        self.z = 0.0

        self.health = MAX_HEALTH
        self.speed = FIGHTER_SPEED

        self.facing = 1
        self.action = "idle"
        self.actionTime = 0.0
        self.isBlocking = False

        self.hasHit = False

    def __repr__(self):
        return f'Fighter({self.name}, health={self.health}, x={self.x})'

    def isAlive(self):
        if self.health <= 0:
            return False
        else:
            return True

    def takeDamage(self, amount):
        if self.health >= 0:
            if self.isBlocking:
                self.health -= amount * BLOCK_DAMAGE_MULTIPLIER
            else:
                self.health -= amount
        else:
            self.health = 0

        if self.health <= 0:
            self.health = 0

    def faceOpponent(self, otherFighter):
        if isinstance(otherFighter, Fighter):
            if otherFighter.x > self.x:
                self.facing = 1
            elif otherFighter.x < self.x:
                self.facing = -1
            else:
                pass

    def move(self, direction, dt):
        self.x += self.speed * direction * dt

        if self.x < ARENA_MIN_X + FIGHTER_WIDTH / 2:
            self.x = ARENA_MIN_X + FIGHTER_WIDTH / 2

        elif self.x > ARENA_MAX_X - FIGHTER_WIDTH / 2:
            self.x = ARENA_MAX_X - FIGHTER_WIDTH / 2

    def isAttacking(self):
        return self.action in ATTACKS

    def canAttack(self):
        return self.isAlive() and not self.isAttacking() and not self.isBlocking

    def startAttack(self, attackType):
        if self.isAlive() == True:
            if self.canAttack() == True:
                if attackType == 'light' or attackType == 'heavy':
                    self.action = attackType
                    self.actionTime = 0.0
                    self.hasHit = False
                    return True
        return False

    def getAttackPhase(self):
        if not self.isAttacking():
            return 'idle'
        else:
            attack = ATTACKS[self.action]
            w = attack["windup"]
            a = attack["active"]
            r = attack["recovery"]

            if self.actionTime < w and self.actionTime >= 0:
                return 'windup'
            elif self.actionTime < w + a:
                return 'active'
            elif self.actionTime < w + a + r:
                return 'recovery'
            else:
                return 'idle'

    def update(self, dt):
        if not self.isAttacking():
            pass
        else:
            self.actionTime += dt

            if self.getAttackPhase() == 'idle':
                self.actionTime = 0.0
                self.action = 'idle'

    def canHit(self):
        if self.isAlive() == True:
            if self.getAttackPhase() == 'active' and not self.hasHit:
                return True
            else:
                return False
        else:
            return False

    def startBlock(self):
        if self.isAlive() == True and self.canAttack():
            self.isBlocking = True
            self.action = 'blocking'
            return True
        return False

    def stopBlock(self):
        if self.isBlocking == True:
            self.isBlocking = False
            self.action = 'idle'

    def isBusy(self):
        return not self.canAttack()

    def getState(self):
        return {
            "name": self.name,
            "x": self.x,
            "y": self.y,
            "z": self.z,
            "health": self.health,
            "maxHealth": MAX_HEALTH,
            "facing": self.facing,
            "action": self.action,
            "attackPhase": self.getAttackPhase(),
            "actionTime": self.actionTime,
            "isBlocking": self.isBlocking,
            "isAlive": self.isAlive()
        }




