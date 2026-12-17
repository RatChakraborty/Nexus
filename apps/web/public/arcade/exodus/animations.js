import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
const loader = new GLTFLoader();

const CHARACTER_CONFIG = {
    Player: {
        file: "RobotExpressive.glb",
        height: 1.8
    },

    Sentinel: {
        file: "Enemy_EyeDrone.gltf",
        height: 1.2
    },
    Overseer: {
        file: "Enemy_QuadShell.gltf",
        height: 1.5
    },
    Scout: {
        file: "Enemy_Trilobite.gltf",
        height: 2.2
    }
};

const HUMANOID_ANIMATIONS = {
    idle: "Idle",
    moving: "Walking",
    light: "Punch",
    heavy: "Punch",
    blocking: "Idle",
    hit: "Idle",
    defeated: "Death"
};

const SENTINEL_ANIMATIONS = {
    idle: "Idle",
    moving: "Idle",
    light: "Attack",
    heavy: "Attack",
    blocking: "Idle",
    hit: "Hit",
    defeated: "Idle"
};

const OVERSEER_ANIMATIONS = {
    idle: "Idle",
    moving: "Walk",
    light: "Attack",
    heavy: "Attack",
    blocking: "Idle",
    hit: "Hit",
    defeated: "TurnOff"
};

const SCOUT_ANIMATIONS = {
    idle: "Idle",
    moving: "Walk",
    light: "Attack",
    heavy: "AttackAuto",
    blocking: "Idle",
    hit: "Hit",
    defeated: "TurnOff"
};

const CHARACTER_ANIMATIONS = {
    Player: HUMANOID_ANIMATIONS,
    Sentinel: SENTINEL_ANIMATIONS,
    Overseer: OVERSEER_ANIMATIONS,
    Scout: SCOUT_ANIMATIONS
};

const ONE_SHOT_STATES = ["light", "heavy", "hit", "defeated"];


function normalizeModel(model, targetHeight) {
    const bounds = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();

    bounds.getSize(size);
    const scale = targetHeight / size.y;

    model.scale.multiplyScalar(scale);
    bounds.setFromObject(model);

    model.position.y -= bounds.min.y;
}


async function loadCharacter(name) {
    const config = CHARACTER_CONFIG[name];
    const path = "./assets/characters/" + config.file;
    const gltf = await loader.loadAsync(path);
    const model = gltf.scene;

    normalizeModel(model, config.height);
    const root = new THREE.Group();
    root.add(model);

    const mixer = new THREE.AnimationMixer(model);
    const clips = {};

    for (const clip of gltf.animations) {
        clips[clip.name] = clip;
    }

    const animations = CHARACTER_ANIMATIONS[name];

    return {
        name: name,
        root: root,
        model: model,
        mixer: mixer,
        clips: clips,
        animations: animations,
        currentAction: null,
        currentState: null
    };
}


function getAnimationState(fighterState) {
    if (!fighterState.isAlive) {
        return "defeated";
    }

    if (fighterState.isBlocking) {
        return "blocking";
    }
    return fighterState.action;
}


function playAnimation(character, state) {
    if (state === character.currentState) {
        return;
    }

    const clipName = character.animations[state];

    let clip = character.clips[clipName];

    if (clip === undefined) {
        clip = character.clips[character.animations.idle];
    }

    if (clip === undefined) {
        return;
    }

    const action = character.mixer.clipAction(clip);

    if (character.currentAction !== null) {
        character.currentAction.stop();
    }

    const oneShot = ONE_SHOT_STATES.includes(state);

    if (oneShot) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
    } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = false;
    }

    action.reset();
    action.play();

    character.currentAction = action;
    character.currentState = state;
}

export {loadCharacter, getAnimationState, playAnimation};