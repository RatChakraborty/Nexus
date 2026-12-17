const playerInput = {
    left: false,
    right: false,
    light: false,
    heavy: false,
    block: false
};

const keyMap = {
    KeyA: "left",
    KeyD: "right",
    KeyJ: "light",
    KeyK: "heavy",
    KeyS: "block"
};

window.addEventListener("keydown", function(event) {
    const action = keyMap[event.code];
    if (action === undefined) return;

    playerInput[action] = true;
    console.log(JSON.stringify(playerInput));
});

window.addEventListener("keyup", function(event) {
    const action = keyMap[event.code];
    if (action === undefined) return;

    playerInput[action] = false;
    console.log(JSON.stringify(playerInput));
});

window.addEventListener("blur", function() {
    for (const action in playerInput) {
        playerInput[action] = false;
    }

    console.log(JSON.stringify(playerInput));
});

export { playerInput };
