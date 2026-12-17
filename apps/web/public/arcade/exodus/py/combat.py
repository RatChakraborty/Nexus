from constants import *

def getDistance(fighter1, fighter2):
    return abs(fighter1.x - fighter2.x)

def isInFront(attacker, defender):
    return ((defender.x - attacker.x) * attacker.facing > 0)

def isInAttackRange(attacker, defender):
    if not attacker.isAttacking():
        return False

    attackRange = ATTACKS[attacker.action]["range"]

    return getDistance(attacker, defender) <= attackRange

def resolveAttack(attacker, defender):
    if attacker.canHit() and defender.isAlive() and isInFront(attacker, defender) and isInAttackRange(attacker, defender):
        damage = ATTACKS[attacker.action]["damage"]
        defender.takeDamage(damage)
        attacker.hasHit = True
        return True
    else:
        return False

def resolveCollision(fighter1, fighter2):
    distance = getDistance(fighter1, fighter2)

    if distance < FIGHTER_WIDTH:
        overlap = FIGHTER_WIDTH - distance

        if fighter1.x <= fighter2.x:
            fighter1.x -= overlap/2
            fighter2.x += overlap/2
        else:
            fighter1.x += overlap/2
            fighter2.x -= overlap/2

        minX = ARENA_MIN_X + FIGHTER_WIDTH / 2
        maxX = ARENA_MAX_X - FIGHTER_WIDTH / 2
        leftmostX = min(fighter1.x, fighter2.x)
        rightmostX = max(fighter1.x, fighter2.x)

        if leftmostX < minX:
            correction = minX - leftmostX
            fighter1.x += correction
            fighter2.x += correction

        elif rightmostX > maxX:
            correction = rightmostX - maxX
            fighter1.x -= correction
            fighter2.x -= correction

