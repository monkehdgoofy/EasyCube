import * as THREE from "./lib/three.module.js";

(() => {
    const canvas = document.getElementById("solver-3d-canvas");
    if (!canvas) return;

    const host = canvas.parentElement;
    const notation = document.getElementById("solver-3d-notation");
    const status = document.getElementById("solver-3d-status");
    const playButton = document.getElementById("solver-3d-play");
    const stepButton = document.getElementById("solver-3d-step");
    const restartButton = document.getElementById("solver-3d-restart");

    const FACE_ORDER = ["U", "R", "F", "D", "L", "B"];
    const FACE_COLOURS = {
        U: "#ffffff",
        R: "#ed2929",
        F: "#16c94a",
        D: "#ffe600",
        L: "#ff8a00",
        B: "#1745ed"
    };

    // These face directions match cube.js's URFDLB facelet order.
    const FACE_LAYOUT = {
        U: { normal: [0, 1, 0], column: [1, 0, 0], row: [0, 0, 1] },
        R: { normal: [1, 0, 0], column: [0, 0, -1], row: [0, -1, 0] },
        F: { normal: [0, 0, 1], column: [1, 0, 0], row: [0, -1, 0] },
        D: { normal: [0, -1, 0], column: [1, 0, 0], row: [0, 0, -1] },
        L: { normal: [-1, 0, 0], column: [0, 0, 1], row: [0, -1, 0] },
        B: { normal: [0, 0, -1], column: [-1, 0, 0], row: [0, -1, 0] }
    };

    const AXES = {
        x: new THREE.Vector3(1, 0, 0),
        y: new THREE.Vector3(0, 1, 0),
        z: new THREE.Vector3(0, 0, 1)
    };
    const QUARTER_TURN = Math.PI / 2;

    // Clockwise directions follow standard Singmaster notation.
    const BASE_MOVES = {
        R: { axis: "x", layers: [1], cw: -1 },
        L: { axis: "x", layers: [-1], cw: 1 },
        U: { axis: "y", layers: [1], cw: -1 },
        D: { axis: "y", layers: [-1], cw: 1 },
        F: { axis: "z", layers: [1], cw: -1 },
        B: { axis: "z", layers: [-1], cw: 1 }
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#020414");

    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor("#020414", 1);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(5.2, 4.7, 6.4);
    camera.lookAt(0, 0, 0);

    const cubeRoot = new THREE.Group();
    cubeRoot.rotation.set(-0.38, 0.62, 0);
    scene.add(cubeRoot);

    const bodyGeometry = new THREE.BoxGeometry(0.94, 0.94, 0.94);
    const stickerGeometry = new THREE.PlaneGeometry(0.82, 0.82);
    const bodyMaterial = new THREE.MeshBasicMaterial({ color: "#090b12" });

    let cubies = [];
    let initialFacelets = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
    let solutionText = "";
    let solutionMoves = [];
    let currentIndex = 0;
    let activeIndex = -1;
    let playing = false;
    let playbackToken = 0;
    let animationFrame = null;
    let animationPivot = null;
    let animationAffected = null;
    let animationResolve = null;
    let turnDuration = 440;

    function vectorFrom(values) {
        return new THREE.Vector3(values[0], values[1], values[2]);
    }

    function positionKey(x, y, z) {
        return `${Math.round(x)},${Math.round(y)},${Math.round(z)}`;
    }

    function getFaceletPosition(layout, row, column) {
        const n = vectorFrom(layout.normal);
        const c = vectorFrom(layout.column).multiplyScalar(column - 1);
        const r = vectorFrom(layout.row).multiplyScalar(row - 1);
        return n.add(c).add(r);
    }

    function makeSticker(letter, normal) {
        const material = new THREE.MeshBasicMaterial({
            color: FACE_COLOURS[letter] || "#222222",
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(stickerGeometry, material);
        mesh.position.copy(normal).multiplyScalar(0.476);
        mesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            normal
        );
        return mesh;
    }

    function buildCube(facelets) {
        stopPlayback();
        cubeRoot.clear();
        cubies = [];

        const groups = new Map();

        for (let x = -1; x <= 1; x++) {
            for (let y = -1; y <= 1; y++) {
                for (let z = -1; z <= 1; z++) {
                    const group = new THREE.Group();
                    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
                    group.add(body);
                    group.position.set(x, y, z);
                    cubeRoot.add(group);

                    const cubie = {
                        object: group,
                        home: new THREE.Vector3(x, y, z),
                        position: new THREE.Vector3(x, y, z),
                        quaternion: new THREE.Quaternion()
                    };

                    cubies.push(cubie);
                    groups.set(positionKey(x, y, z), cubie);
                }
            }
        }

        FACE_ORDER.forEach((face, faceIndex) => {
            const layout = FACE_LAYOUT[face];
            const normal = vectorFrom(layout.normal);

            for (let index = 0; index < 9; index++) {
                const row = Math.floor(index / 3);
                const column = index % 3;
                const position = getFaceletPosition(layout, row, column);
                const cubie = groups.get(positionKey(position.x, position.y, position.z));
                const letter = facelets[faceIndex * 9 + index];

                if (cubie && FACE_COLOURS[letter]) {
                    cubie.object.add(makeSticker(letter, normal));
                }
            }
        });

        currentIndex = 0;
        activeIndex = -1;
        renderNotation();
        updateControls();
        renderFromModel();
    }

    function renderFromModel() {
        for (const cubie of cubies) {
            cubie.object.position.copy(cubie.position);
            cubie.object.quaternion.copy(cubie.quaternion);
        }
    }

    function affectedCubies(move) {
        return cubies.filter(cubie =>
            move.layers.includes(Math.round(cubie.position[move.axis]))
        );
    }

    function applyMoveInstant(move) {
        const quaternion = new THREE.Quaternion()
            .setFromAxisAngle(AXES[move.axis], move.dir * QUARTER_TURN);

        for (const cubie of affectedCubies(move)) {
            cubie.position.applyQuaternion(quaternion);
            cubie.position.set(
                Math.round(cubie.position.x),
                Math.round(cubie.position.y),
                Math.round(cubie.position.z)
            );
            cubie.quaternion.premultiply(quaternion).normalize();
        }

        renderFromModel();
    }

    function cancelAnimation() {
        if (animationFrame !== null) {
            cancelAnimationFrame(animationFrame);
            animationFrame = null;
        }

        if (animationPivot) {
            if (animationAffected) {
                animationAffected.forEach(cubie => cubeRoot.attach(cubie.object));
            }
            cubeRoot.remove(animationPivot);
            animationPivot = null;
            animationAffected = null;
        }

        if (animationResolve) {
            const resolve = animationResolve;
            animationResolve = null;
            resolve(false);
        }

        renderFromModel();
    }

    function stopPlayback() {
        playbackToken++;
        playing = false;
        cancelAnimation();
        if (playButton) playButton.textContent = "Play solution";
        updateControls();
    }

    function animateMove(move, token) {
        return new Promise(resolve => {
            const pivot = new THREE.Group();
            cubeRoot.add(pivot);

            const affected = affectedCubies(move);
            affected.forEach(cubie => pivot.attach(cubie.object));

            animationPivot = pivot;
            animationAffected = affected;
            animationResolve = resolve;

            const totalRotation = move.dir * QUARTER_TURN;
            const start = performance.now();

            function frame(now) {
                if (token !== playbackToken) {
                    cancelAnimation();
                    return;
                }

                const progress = Math.min(1, (now - start) / turnDuration);
                const eased = progress < 0.5
                    ? 4 * progress * progress * progress
                    : 1 - Math.pow(-2 * progress + 2, 3) / 2;

                pivot.quaternion.setFromAxisAngle(
                    AXES[move.axis],
                    totalRotation * eased
                );

                if (progress < 1) {
                    animationFrame = requestAnimationFrame(frame);
                    return;
                }

                affected.forEach(cubie => cubeRoot.attach(cubie.object));
                cubeRoot.remove(pivot);
                animationFrame = null;
                animationPivot = null;
                animationAffected = null;
                animationResolve = null;

                applyMoveInstant(move);
                resolve(true);
            }

            animationFrame = requestAnimationFrame(frame);
        });
    }

    function parseSolution(text) {
        const tokens = (text || "").trim().split(/\s+/).filter(Boolean);
        const moves = [];

        for (const token of tokens) {
            const match = token.match(/^([URFDLB])([2']?)$/);
            if (!match) throw new Error(`Unsupported solver move: ${token}`);

            const base = BASE_MOVES[match[1]];
            const makeMove = direction => ({
                axis: base.axis,
                layers: base.layers.slice(),
                dir: direction
            });

            if (match[2] === "2") {
                moves.push(makeMove(base.cw), makeMove(base.cw));
            } else if (match[2] === "'") {
                moves.push(makeMove(-base.cw));
            } else {
                moves.push(makeMove(base.cw));
            }
        }

        return { tokens, moves };
    }

    function renderNotation() {
        if (!notation) return;

        if (!solutionText.trim()) {
            notation.textContent = "Solve the cube to see the move sequence here.";
            return;
        }

        const tokens = solutionText.trim().split(/\s+/).filter(Boolean);
        notation.innerHTML = tokens.map((token, index) => {
            let className = "solver-move-token";
            if (index === activeIndex) className += " active";
            else if (index < currentIndex) className += " done";
            return `<span class="${className}">${token}</span>`;
        }).join(" ");
    }

    function updateControls() {
        const hasMoves = solutionMoves.length > 0;
        if (playButton) playButton.disabled = !hasMoves;
        if (stepButton) stepButton.disabled = !hasMoves || playing || currentIndex >= solutionMoves.length;
        if (restartButton) restartButton.disabled = !hasMoves;
        if (status) {
            if (!hasMoves) status.textContent = "Enter your cube colours, then choose Solve cube.";
            else if (currentIndex >= solutionMoves.length) status.textContent = "Cube solved!";
            else status.textContent = `Move ${currentIndex} of ${solutionMoves.length}`;
        }
    }

    async function playFromCurrent() {
        if (!solutionMoves.length || playing) return;

        if (currentIndex >= solutionMoves.length) {
            buildCube(initialFacelets);
        }

        playing = true;
        const token = playbackToken;
        if (playButton) playButton.textContent = "Pause";

        while (currentIndex < solutionMoves.length && token === playbackToken) {
            activeIndex = currentIndex;
            renderNotation();
            updateControls();

            const completed = await animateMove(solutionMoves[currentIndex], token);
            if (!completed || token !== playbackToken) return;

            currentIndex++;
            activeIndex = -1;
            renderNotation();
            updateControls();
        }

        if (token === playbackToken) {
            playing = false;
            if (playButton) playButton.textContent = "Play again";
            updateControls();
        }
    }

    async function stepForward() {
        if (!solutionMoves.length || playing || currentIndex >= solutionMoves.length) return;

        const token = playbackToken;
        activeIndex = currentIndex;
        renderNotation();
        updateControls();

        const completed = await animateMove(solutionMoves[currentIndex], token);
        if (!completed || token !== playbackToken) return;

        currentIndex++;
        activeIndex = -1;
        renderNotation();
        updateControls();
    }

    function restartSolution() {
        stopPlayback();
        if (initialFacelets) buildCube(initialFacelets);
    }

    function setSolution(text, facelets) {
        stopPlayback();
        initialFacelets = facelets || initialFacelets;
        solutionText = (text || "").trim();

        try {
            const parsed = parseSolution(solutionText);
            solutionMoves = parsed.moves;
            if (notation) {
                notation.innerHTML = parsed.tokens.map(token =>
                    `<span class="solver-move-token">${token}</span>`
                ).join(" ") || "This cube is already solved.";
            }
            if (status) {
                status.textContent = solutionMoves.length
                    ? `${solutionMoves.length} quarter-turns ready. Press Play solution.`
                    : "This cube is already solved.";
            }
        } catch (error) {
            solutionMoves = [];
            if (status) status.textContent = error.message;
        }

        currentIndex = 0;
        activeIndex = -1;
        buildCube(initialFacelets);
        renderNotation();
        updateControls();
    }

    function resize() {
        const width = Math.max(1, host.clientWidth);
        const height = Math.max(1, host.clientHeight);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
    }

    // Simple drag-to-rotate controls keep the page self-contained: no extra addon is needed.
    let dragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    canvas.addEventListener("pointerdown", event => {
        dragging = true;
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;
        canvas.setPointerCapture(event.pointerId);
    });

    canvas.addEventListener("pointermove", event => {
        if (!dragging) return;
        const deltaX = event.clientX - lastPointerX;
        const deltaY = event.clientY - lastPointerY;
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;

        cubeRoot.rotation.y += deltaX * 0.009;
        cubeRoot.rotation.x += deltaY * 0.009;
        cubeRoot.rotation.x = Math.max(-1.35, Math.min(1.35, cubeRoot.rotation.x));
    });

    function stopDragging() {
        dragging = false;
    }
    canvas.addEventListener("pointerup", stopDragging);
    canvas.addEventListener("pointercancel", stopDragging);
    canvas.addEventListener("lostpointercapture", stopDragging);

    playButton?.addEventListener("click", () => {
        if (playing) stopPlayback();
        else playFromCurrent();
    });
    stepButton?.addEventListener("click", stepForward);
    restartButton?.addEventListener("click", restartSolution);

    window.addEventListener("easycube:stickers-updated", event => {
        const facelets = event.detail && event.detail.facelets;
        if (!facelets || facelets.length !== 54) return;

        stopPlayback();
        initialFacelets = facelets;
        solutionText = "";
        solutionMoves = [];
        currentIndex = 0;
        activeIndex = -1;
        buildCube(initialFacelets);
        if (status) status.textContent = "Cube preview updated.";
    });

    window.addEventListener("easycube:solution", event => {
        const detail = event.detail || {};
        setSolution(detail.solution || "", detail.facelets || initialFacelets);
    });

    window.addEventListener("resize", resize);
    if ("ResizeObserver" in window) {
        new ResizeObserver(resize).observe(host);
    }

    resize();
    buildCube(initialFacelets);

    if (typeof window.easyCubeGetFacelets === "function") {
        initialFacelets = window.easyCubeGetFacelets();
        buildCube(initialFacelets);
    }

    function renderLoop() {
        renderer.render(scene, camera);
        requestAnimationFrame(renderLoop);
    }
    renderLoop();

    window.EasyCube3D = {
        play: playFromCurrent,
        step: stepForward,
        restart: restartSolution
    };
})();
