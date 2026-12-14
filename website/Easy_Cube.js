const toggleButton = document.getElementById("toggle-btn");
const sidebar = document.getElementById("sidebar");

function toggleSidebar() {
    sidebar.classList.toggle("close");
    toggleButton.classList.toggle("rotate");

    Array.from(sidebar.getElementsByClassName("show")).forEach(ul => {
        ul.classList.remove("show");
        ul.previousElementSibling.classList.remove("rotate");
    });
}

function toggleSubMenu(button) {
    const submenu = button.nextElementSibling;
    const isAlreadyOpen = submenu.classList.contains("show");

    sidebar.querySelectorAll(".sub-menu.show").forEach(menu => {
        menu.classList.remove("show");
        menu.previousElementSibling.classList.remove("rotate");
    });

    if (!isAlreadyOpen) {
        submenu.classList.add("show");
        button.classList.add("rotate");
    }

    if (sidebar.classList.contains("close")) {
        sidebar.classList.remove("close");
        toggleButton.classList.remove("rotate");
    }
}

const learningPages = [
    "Easy_Cube_Learning_basics.html",
    "Easy_Cube_Learning_BeginnerMeth.html",
    "Easy_Cube_Learning_CFOPMeth.html"
];

const currentPage = window.location.pathname.split("/").pop();

if (learningPages.includes(currentPage)) {
    const learnButton = document.getElementById("learn-btn");

    if (learnButton) {
        learnButton.classList.add("active", "rotate");
        learnButton.nextElementSibling.classList.add("show");
    }
}

const extoolPages = [
    "Easy_Cube_extool_Timer.html",
    "Easy_Cube_extool_OLLalgs.html",
    "Easy_Cube_extool_PLLalgs.html"
];

if (extoolPages.includes(currentPage)) {
    const extoolButton = document.getElementById("extool-btn");

    if (extoolButton) {
        extoolButton.classList.add("active", "rotate");
        extoolButton.nextElementSibling.classList.add("show");
    }
}




function generateScramble(length = 20) {
    const moves = ["U", "D", "L", "R", "F", "B"];
    const modifiers = ["", "'", "2"];

    let scramble = [];
    let lastMove = "";

    for (let i = 0; i < length; i++) {
        let move;

        do {
            move = moves[Math.floor(Math.random() * moves.length)];
        } while (move === lastMove);

        lastMove = move;

        const modifier =
            modifiers[Math.floor(Math.random() * modifiers.length)];

        scramble.push(move + modifier);
    }

    return scramble.join(" ");
}




const cubeColors = {
    U: "#ffffff",
    R: "#ed2929",
    F: "#16c94a",
    D: "#ffe600",
    L: "#ff8a00",
    B: "#1745ed"
};

const cubeFaces = ["U", "L", "F", "R", "B", "D"];

let cube = {};

function resetCube() {
    cube = {};

    cubeFaces.forEach(face => {
        cube[face] = Array(9).fill(face);
    });
}




function stickerPosition(face, row, col) {
    const x = col - 1;
    const y = 1 - row;
    const z = row - 1;

    const positions = {
        U: [x, 1, z],
        R: [1, y, -col + 1],
        F: [x, y, 1],
        D: [x, -1, 1 - row],
        L: [-1, y, col - 1],
        B: [1 - col, y, -1]
    };

    const normals = {
        U: [0, 1, 0],
        R: [1, 0, 0],
        F: [0, 0, 1],
        D: [0, -1, 0],
        L: [-1, 0, 0],
        B: [0, 0, -1]
    };

    return {
        position: positions[face],
        normal: normals[face]
    };
}


function findSticker(position, normal) {
    const key = normal.join(",");

    const face = {
        "0,1,0": "U",
        "1,0,0": "R",
        "0,0,1": "F",
        "0,-1,0": "D",
        "-1,0,0": "L",
        "0,0,-1": "B"
    }[key];

    let [x, y, z] = position;
    let row, col;

    switch (face) {
        case "U":
            row = z + 1;
            col = x + 1;
            break;

        case "D":
            row = 1 - z;
            col = x + 1;
            break;

        case "F":
            row = 1 - y;
            col = x + 1;
            break;

        case "B":
            row = 1 - y;
            col = 1 - x;
            break;

        case "R":
            row = 1 - y;
            col = 1 - z;
            break;

        case "L":
            row = 1 - y;
            col = z + 1;
            break;
    }

    return {
        face,
        index: row * 3 + col
    };
}


function rotateVector(vector, axis, direction) {
    const dot =
        axis[0] * vector[0] +
        axis[1] * vector[1] +
        axis[2] * vector[2];

    const cross = [
        axis[1] * vector[2] - axis[2] * vector[1],
        axis[2] * vector[0] - axis[0] * vector[2],
        axis[0] * vector[1] - axis[1] * vector[0]
    ];

    return [
        axis[0] * dot + direction * cross[0],
        axis[1] * dot + direction * cross[1],
        axis[2] * dot + direction * cross[2]
    ];
}


function turnFace(move) {
    const face = move[0];
    const modifier = move.slice(1);

    const axis = {
        U: [0, 1, 0],
        D: [0, -1, 0],
        R: [1, 0, 0],
        L: [-1, 0, 0],
        F: [0, 0, 1],
        B: [0, 0, -1]
    }[face];

    const direction = modifier === "'" ? 1 : -1;
    const turns = modifier === "2" ? 2 : 1;

    for (let t = 0; t < turns; t++) {
        const newCube = {};

        cubeFaces.forEach(f => {
            newCube[f] = [...cube[f]];
        });

        cubeFaces.forEach(f => {
            for (let i = 0; i < 9; i++) {
                const row = Math.floor(i / 3);
                const col = i % 3;

                const { position, normal } =
                    stickerPosition(f, row, col);

                const dot =
                    position[0] * axis[0] +
                    position[1] * axis[1] +
                    position[2] * axis[2];

                if (dot === 1) {
                    const newPosition =
                        rotateVector(position, axis, direction);

                    const newNormal =
                        rotateVector(normal, axis, direction);

                    const destination =
                        findSticker(newPosition, newNormal);

                    newCube[destination.face][destination.index] =
                        cube[f][i];
                }
            }
        });

        cube = newCube;
    }
}


function renderCube() {
    const net = document.getElementById("cube-net");

    if (!net) return;

    net.innerHTML = "";

    cubeFaces.forEach(face => {
        const faceElement = document.createElement("div");

        faceElement.className = "cube-face";
        faceElement.dataset.face = face;

        cube[face].forEach(color => {
            const sticker = document.createElement("div");

            sticker.className = "cube-sticker";
            sticker.style.backgroundColor = cubeColors[color];

            faceElement.appendChild(sticker);
        });

        net.appendChild(faceElement);
    });
}


function displayScramble(scramble) {
    resetCube();

    scramble
        .split(" ")
        .filter(Boolean)
        .forEach(move => {
            turnFace(move);
        });

    renderCube();
}


resetCube();
renderCube();


const scrambleButton = document.getElementById("scramble-btn");

if (scrambleButton) {
    scrambleButton.addEventListener("click", function () {
        const scrambleOutput = document.getElementById("scramble");

        if (scrambleOutput) {
            const scramble = generateScramble();

            scrambleOutput.textContent = scramble;
            displayScramble(scramble);
        }
    });
}



(() => {
    const net = document.getElementById("solver-cube-net");

    if (!net) return;


    const centerTooltip = document.createElement("div");
    centerTooltip.className = "solver-tooltip";
    centerTooltip.textContent = "Centre pieces cannot be changed.";
    document.body.appendChild(centerTooltip);


    const faceOrder = ["U", "L", "F", "R", "B", "D"];

    const colours = [
        {
            key: "U",
            name: "White",
            hex: "#ffffff"
        },
        {
            key: "R",
            name: "Red",
            hex: "#ed2929"
        },
        {
            key: "F",
            name: "Green",
            hex: "#16c94a"
        },
        {
            key: "D",
            name: "Yellow",
            hex: "#ffe600"
        },
        {
            key: "L",
            name: "Orange",
            hex: "#ff8a00"
        },
        {
            key: "B",
            name: "Blue",
            hex: "#1745ed"
        }
    ];

    const colorByKey = Object.fromEntries(
        colours.map(color => [color.key, color])
    );

    let selectedColor = "U";
    let stickers = {};

    
    const solverFaceOrder = ["U", "R", "F", "D", "L", "B"];

    function getFacelets() {
        return solverFaceOrder
            .map(face => (stickers[face] || Array(9).fill(face)).join(""))
            .join("");
    }

    function notifyCubeChanged() {
        window.dispatchEvent(new CustomEvent("easycube:stickers-updated", {
            detail: { facelets: getFacelets() }
        }));
    }

    window.easyCubeGetFacelets = getFacelets;

    const palette =
        document.getElementById("solver-palette");

    const label =
        document.getElementById("selected-colour-label");

    const message =
        document.getElementById("solver-message");

    const solution =
        document.getElementById("solver-solution-output");


    function setMessage(text, kind = "") {
        if (!message) return;

        message.textContent = text;

        message.className =
            "solver-message" +
            (kind ? " is-" + kind : "");
    }


    function resetInput() {
        stickers = {};

        faceOrder.forEach(face => {
            stickers[face] = Array(9).fill(face);
        });

        selectedColor = "U";

        renderPalette();
        renderStickers();
        notifyCubeChanged();

        setMessage(
            "Cube reset. Match the colours on your physical cube."
        );

        if (solution) {
            solution.textContent =
                "Your solution moves will appear here.";
        }
    }


    function renderPalette() {
        if (!palette) return;

        palette.innerHTML = "";

        colours.forEach(color => {
            const button = document.createElement("button");

            button.type = "button";
            button.className = "solver-color-choice";
            button.style.backgroundColor = color.hex;
            button.title = color.name;

            button.setAttribute(
                "aria-label",
                color.name
            );

            button.setAttribute(
                "aria-pressed",
                String(color.key === selectedColor)
            );

            button.addEventListener("click", () => {
                selectedColor = color.key;

                renderPalette();

                if (label) {
                    label.textContent =
                        "Selected: " + color.name;
                }
            });

            palette.appendChild(button);
        });

        if (label) {
            label.textContent =
                "Selected: " +
                colorByKey[selectedColor].name;
        }
    }


    function renderStickers() {
        net.innerHTML = "";

        faceOrder.forEach(face => {
            const faceBox = document.createElement("div");

            faceBox.className = "solver-face";
            faceBox.dataset.face = face;

            faceBox.setAttribute(
                "aria-label",
                face + " face"
            );

            stickers[face].forEach((colorKey, index) => {
                const sticker =
                    document.createElement("button");

                sticker.type = "button";
                sticker.className = "solver-sticker";

                sticker.style.backgroundColor =
                    colorByKey[colorKey].hex;

                sticker.setAttribute(
                    "aria-label",
                    face +
                    " sticker " +
                    (index + 1) +
                    ": " +
                    colorByKey[colorKey].name
                );


                if (index === 4) {
                    sticker.setAttribute("aria-disabled", "true");
                    sticker.classList.add("solver-center");

                    sticker.title = "Centre pieces cannot be changed.";

                    sticker.addEventListener("mouseenter", () => {
                    centerTooltip.style.display = "block";
                    });

                    sticker.addEventListener("mousemove", (event) => {
                    centerTooltip.style.left = `${event.clientX + 15}px`;
                    centerTooltip.style.top = `${event.clientY + 15}px`;
                    });

                    sticker.addEventListener("mouseleave", () => {
                    centerTooltip.style.display = "none";
                    });

                } else {
                    sticker.title =
                        "Click to set " +
                        colorByKey[selectedColor].name;

                    sticker.addEventListener("click", () => {
                        stickers[face][index] =
                            selectedColor;

                        sticker.style.backgroundColor =
                            colorByKey[selectedColor].hex;

                        sticker.setAttribute(
                            "aria-label",
                            face +
                            " sticker " +
                            (index + 1) +
                            ": " +
                            colorByKey[selectedColor].name
                        );

                        notifyCubeChanged();
                    });
                }

                faceBox.appendChild(sticker);
            });

            net.appendChild(faceBox);
        });
    }


    function checkColors() {
        const counts = Object.fromEntries(
            colours.map(color => [color.key, 0])
        );

        faceOrder.forEach(face => {
            stickers[face].forEach(key => {
                counts[key]++;
            });
        });

        const incorrect = colours.filter(
            color => counts[color.key] !== 9
        );

        if (incorrect.length) {
            const detail = incorrect
                .map(color =>
                    color.name + ": " + counts[color.key]
                )
                .join("; ");

            setMessage(
                "Each colour must appear exactly 9 times. Check: " +
                detail +
                ".",
                "error"
            );

            return false;
        }

        setMessage(
            "Colour counts look good (9 stickers of each colour). " +
            "This does not yet verify every cube-state rule.",
            "success"
        );

        return true;
    }



    const resetButton =
        document.getElementById("solver-reset");

    const solveButton =
        document.getElementById("solver-solve");


    if (resetButton) {
        resetButton.addEventListener("click", resetInput);
    }


    let solverWorker = null;
    let solverRequestPending = false;
    let requestedFacelets = "";

    function getSolverWorker() {
        if (solverWorker) return solverWorker;

        solverWorker = new Worker("./lib/solver-worker.js");
        solverWorker.addEventListener("message", event => {
            const data = event.data || {};

            if (data.type === "status") {
                setMessage(data.message || "Preparing solver…");
                return;
            }

            solverRequestPending = false;
            if (solveButton) {
                solveButton.disabled = false;
                solveButton.textContent = "Solve cube";
            }

            if (data.type === "error") {
                setMessage(data.message || "The cube could not be solved.", "error");
                if (solution) solution.textContent = "No solution was generated.";
                return;
            }

            if (data.type === "result") {
                const facelets = getFacelets();

                if (facelets !== requestedFacelets) {
                    setMessage("The cube was changed while it was solving. Press Solve cube again.", "error");
                    return;
                }

                const moves = (data.solution || "").trim();

                if (solution) {
                    solution.textContent = moves || "This cube is already solved.";
                }

                setMessage(
                    moves ? "Solution found! Use the 3D controls to watch it." : "This cube is already solved.",
                    "success"
                );

                window.dispatchEvent(new CustomEvent("easycube:solution", {
                    detail: { solution: moves, facelets }
                }));
            }
        });

        solverWorker.addEventListener("error", () => {
            solverRequestPending = false;
            if (solveButton) {
                solveButton.disabled = false;
                solveButton.textContent = "Solve cube";
            }
            setMessage("The offline solver worker could not start. Check that lib/solver-worker.js exists.", "error");
        });

        return solverWorker;
    }

    if (solveButton) {
        solveButton.addEventListener("click", () => {
            if (solverRequestPending || !checkColors()) return;

            solverRequestPending = true;
            solveButton.disabled = true;
            solveButton.textContent = "Solving…";
            setMessage("Starting the offline solver…");

            try {
                requestedFacelets = getFacelets();
                getSolverWorker().postMessage({ facelets: requestedFacelets });
            } catch (error) {
                solverRequestPending = false;
                solveButton.disabled = false;
                solveButton.textContent = "Solve cube";
                setMessage("Could not start the solver: " + error.message, "error");
            }
        });
    }

    resetInput();

})();


(() => {
    const timerDisplay = document.getElementById("timer-display");

    if (!timerDisplay) return;

    let timerState = "idle";
    let startTime = 0;
    let elapsedTime = 0;
    let animationFrame = null;

    function formatTime(milliseconds) {
        const totalCentiseconds = Math.floor(milliseconds / 10);

        const minutes = Math.floor(totalCentiseconds / 6000);
        const seconds = Math.floor((totalCentiseconds % 6000) / 100);
        const centiseconds = totalCentiseconds % 100;

        if (minutes > 0) {
            return `${minutes}:${String(seconds).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
        }

        return `${seconds}.${String(centiseconds).padStart(2, "0")}`;
    }

    function updateTimer() {
        if (timerState !== "running") return;

        elapsedTime = performance.now() - startTime;
        timerDisplay.textContent = formatTime(elapsedTime);

        animationFrame = requestAnimationFrame(updateTimer);
    }

    function startTimer() {
        elapsedTime = 0;
        startTime = performance.now();
        timerState = "running";

        timerDisplay.classList.remove("is-ready", "is-stopped");
        timerDisplay.classList.add("is-running");

        updateTimer();
    }

    function stopTimer() {
        if (timerState !== "running") return;

        elapsedTime = performance.now() - startTime;
        timerState = "stopped";

        cancelAnimationFrame(animationFrame);

        timerDisplay.textContent = formatTime(elapsedTime);

        timerDisplay.classList.remove("is-running", "is-ready");
        timerDisplay.classList.add("is-stopped");
    }

    function isTyping(element) {
        return (
            element.tagName === "INPUT" ||
            element.tagName === "TEXTAREA" ||
            element.isContentEditable
        );
    }

    document.addEventListener("keydown", function(event) {
        if (event.code !== "Space") return;
        if (isTyping(event.target)) return;

        event.preventDefault();

        if (event.repeat) return;

        if (timerState === "running") {
            stopTimer();
            return;
        }

        if (timerState === "idle" || timerState === "stopped") {
            timerState = "ready";
            timerDisplay.textContent = "0.00";

            timerDisplay.classList.remove("is-running", "is-stopped");
            timerDisplay.classList.add("is-ready");
        }
    });

    document.addEventListener("keyup", function(event) {
        if (event.code !== "Space") return;
        if (isTyping(event.target)) return;

        event.preventDefault();

        if (timerState === "ready") {
            startTimer();
        }
    });

    window.addEventListener("blur", function() {
        if (timerState === "ready") {
            timerState = "idle";
            timerDisplay.textContent = "0.00";
            timerDisplay.classList.remove("is-ready");
        }
    });
})();