importScripts("./cube.js", "./solve.js");

let solverReady = false;

function isPermutation(values, size) {
    if (!values || values.length !== size) return false;
    const seen = new Set(values);
    return seen.size === size &&
        values.every(value => Number.isInteger(value) && value >= 0 && value < size);
}

function isValidCube(cube) {
    if (!isPermutation(cube.cp, 8) || !isPermutation(cube.ep, 12)) return false;

    const cornerTwist = cube.co.reduce((sum, value) => sum + value, 0) % 3;
    const edgeFlip = cube.eo.reduce((sum, value) => sum + value, 0) % 2;

    if (cornerTwist !== 0 || edgeFlip !== 0) return false;
    return cube.cornerParity() === cube.edgeParity();
}

self.onmessage = function (event) {
    const facelets = event.data && event.data.facelets;

    try {
        if (typeof facelets !== "string" || !/^[URFDLB]{54}$/.test(facelets)) {
            throw new Error("The cube input is incomplete or contains an unknown colour.");
        }

        if (!solverReady) {
            self.postMessage({ type: "status", message: "Preparing the offline solver…" });
            Cube.initSolver();
            solverReady = true;
        }

        const cube = Cube.fromString(facelets);

        if (!isValidCube(cube)) {
            throw new Error("Those colours do not describe a physically possible cube. Double-check the sticker positions.");
        }

        const solution = cube.isSolved() ? "" : cube.solve();

        if (solution == null) {
            throw new Error("The solver couldn't find a solution for that cube.");
        }

        self.postMessage({ type: "result", solution: solution.trim() });
    } catch (error) {
        self.postMessage({
            type: "error",
            message: error && error.message
                ? error.message
                : "Something went wrong while solving the cube."
        });
    }
};
