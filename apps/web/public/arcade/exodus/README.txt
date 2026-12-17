###############################################
EXODUS:
###############################################
Play EXODUS, where you are a robot trying to fight your way out of a hostile spacecraft, and are forced to face three enemies on your journey outside!

The game pits you against a combination of deterministic enemies that always react in the same way to a given situation via casework, as well as adaptive enemies that use markovian processes to develop their attack. All players and enemies have access to the same combat mechanics, namely:

Light attacks: Fast attacks with relatively low damage and short recovery times.

Heavy attacks: More powerful attacks with greater reach, but longer windup and recovery periods.

Blocking: Reduces incoming damage while preventing the fighter from attacking.

Movement: Players can approach or retreat from opponents.

In-game features I've added to improve gameplay include:

Collision detection: Prevents fighters from occupying the same physical space.

Attack phases: Each attack consists of windup, active and recovery phases.

Round timer: Players must defeat their opponent or finish with greater remaining health before time expires.

HUD: Displays player and enemy health, remaining time, current level and opponent information in real time.

Animations: Characters have distinct animations for movement, attacks, idle states and defeat, synchronized with their gameplay states.

Dynamic camera: Automatically adjusts its position and zoom based on the distance between fighters, keeping both characters visible throughout combat.

Blocking effects: A translucent energy shield appears around fighters when blocking, providing visual feedback about their defensive state.

Attack effects: Light attacks produce amber energy effects, while heavy attacks produce red energy effects during their windup and active phases.

Damage feedback: Fighters briefly flash red and emit impact particles when receiving damage.

Combat balancing: Light and heavy attacks differ in damage, range, speed and recovery time, encouraging players to use different strategies.

Campaign progression: Players progress through three levels, each featuring an opponent with a distinct decision-making algorithm.

Performance statistics: Players receive campaign statistics and performance rankings based on their combat performance.

Immersive environment: A detailed 3D spacecraft arena featuring metallic textures, dynamic lighting, shadows and environmental props.

This game was primarily designed as a way to test how far one can take non-ML based dynamic intelligence systems, and also see how they fair against more tradtional deterministic enemies.

###############################################
Grading Shortcuts and Exempt Code
###############################################
To enable Demo Mode, launch the game using:

EXODUS_DEMO=1 python main.py

Then navigate to http://127.0.0.1:5000/?demo=1 in your browser.

The following keyboard shortcuts are available:

1: Load Sentinel (Context-Sensitive Markov Chain).
2: Load Overseer (Adaptive Markov Chain).
3: Load Scout (Deterministic Tactical Policy).
N: Advance to the next level.
R: Restart the current level.
