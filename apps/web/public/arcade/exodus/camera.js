import * as THREE from "three";

const MIN_DISTANCE = 8;
const TRACK_SPEED = 5;
const ZOOM_SPEED = 4;

const targetPosition = new THREE.Vector3();
const focusPosition = new THREE.Vector3(0, 1.2, 0);


export function updateCamera(camera, player, enemy, delta) {
    if (!player || !enemy) {
        return;
    }
    const playerX = player.root.position.x;
    const enemyX = enemy.root.position.x;
    const midpoint = (playerX + enemyX) / 2;
    const separation = Math.abs(playerX - enemyX);
    const verticalFOV = THREE.MathUtils.degToRad(
        camera.fov
    );
    const horizontalFOV = 2 * Math.atan(
        Math.tan(verticalFOV / 2) * camera.aspect
    );
    const requiredWidth = separation + 4;
    const requiredDistance =
        requiredWidth /
        (2 * Math.tan(horizontalFOV / 2));
    const distance = Math.max(
        MIN_DISTANCE,
        requiredDistance
    );
    const height = 1.8 + distance * 0.12;
    targetPosition.set(
        midpoint,
        height,
        distance
    );
    const trackFactor =
        1 - Math.exp(-TRACK_SPEED * delta);
    const zoomFactor =
        1 - Math.exp(-ZOOM_SPEED * delta);
    camera.position.x = THREE.MathUtils.lerp(
        camera.position.x,
        targetPosition.x,
        trackFactor
    );
    camera.position.y = THREE.MathUtils.lerp(
        camera.position.y,
        targetPosition.y,
        zoomFactor
    );
    camera.position.z = THREE.MathUtils.lerp(
        camera.position.z,
        targetPosition.z,
        zoomFactor
    );

    focusPosition.x = THREE.MathUtils.lerp(
        focusPosition.x,
        midpoint,
        trackFactor
    );
    camera.lookAt(focusPosition);
}