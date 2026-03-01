 

const socket = io();
const chess = new Chess();
const boardElement = document.querySelector(".chessboard");

if (!boardElement) {
    console.error("Chessboard element not found. Ensure .chessboard exists in HTML.");
}

let draggedPiece = null;
let sourceSquare = null;
let playerRole = null;

const playerTitleElement = document.getElementById("playerTitle");

const renderBoard = () => {
    if (!boardElement) return;

    const board = chess.board();
    boardElement.innerHTML = "";

    board.forEach((row, rowIndex) => {
        row.forEach((square, colIndex) => {
            const squareElement = document.createElement("div");
            squareElement.classList.add(
                "square",
                (rowIndex + colIndex) % 2 === 0 ? "light" : "dark"
            );

            squareElement.dataset.row = rowIndex;
            squareElement.dataset.col = colIndex;

            if (square) {
                const pieceElement = document.createElement("div");
                pieceElement.classList.add(
                    "piece",
                    square.color === "w" ? "white" : "black"
                );

                pieceElement.innerHTML = `
                    <img src="/pieces/${square.color}${square.type}.svg" width="40">
                `;
                pieceElement.draggable = playerRole === square.color;

                pieceElement.addEventListener("dragstart", () => {
                    if (!pieceElement.draggable) return;
                    draggedPiece = pieceElement;
                    sourceSquare = { row: rowIndex, col: colIndex };
                });

                pieceElement.addEventListener("dragend", () => {
                    draggedPiece = null;
                    sourceSquare = null;
                });

                squareElement.appendChild(pieceElement);
            }

            squareElement.addEventListener("dragover", (e) => {
                e.preventDefault();
            });

            squareElement.addEventListener("drop", (e) => {
                e.preventDefault();
                if (!draggedPiece) return;

                const targetSquare = {
                    row: parseInt(squareElement.dataset.row),
                    col: parseInt(squareElement.dataset.col)
                };

                handleMove(sourceSquare, targetSquare);
            });

            boardElement.appendChild(squareElement);
        });
    });

    // Flip board for black
    if (playerRole === "b") {
        boardElement.classList.add("flipped");
    } else {
        boardElement.classList.remove("flipped");
    }
};

const handleMove = (source, target) => {
    if (!source || !target) return;
    if (source.row === target.row && source.col === target.col) return;

    const move = {
        from: `${String.fromCharCode(97 + source.col)}${8 - source.row}`,
        to: `${String.fromCharCode(97 + target.col)}${8 - target.row}`,
        promotion: "q"
    };

    socket.emit("move", move);
};

const getPieceUnicode = (piece) => {
    const pieces = {
        p: { w: "♙", b: "♟" },
        r: { w: "♖", b: "♜" },
        n: { w: "♘", b: "♞" },
        b: { w: "♗", b: "♝" },
        q: { w: "♕", b: "♛" },
        k: { w: "♔", b: "♚" }
    };
    return pieces[piece.type][piece.color];
};

socket.on("playerRole", (role) => {
    playerRole = role;
    if (playerTitleElement) {
        if (role === "w") {
            playerTitleElement.textContent = "You are Player A (White)";
            playerTitleElement.classList.add("text-white");
        } else if (role === "b") {
            playerTitleElement.textContent = "You are Player B (Black)";
            playerTitleElement.classList.add("text-white");
        }
    }
    // Show reset button for players
    const resetBtn = document.getElementById("resetBtn");
    if (resetBtn) {
        resetBtn.style.display = "block";
    }
    if (boardElement) {
        renderBoard();
    } else {
        console.error("Cannot render board: element not found.");
    }
});

socket.on("spectatorRole", () => {
    playerRole = null;
    if (playerTitleElement) {
        playerTitleElement.textContent = "You are only a Spectator";
        playerTitleElement.classList.remove("text-white");
        playerTitleElement.classList.add("text-yellow-400");
    }
    // Hide reset button for spectators
    const resetBtn = document.getElementById("resetBtn");
    if (resetBtn) {
        resetBtn.style.display = "none";
    }
    alert("You are only a spectator. You cannot make moves.");
});

socket.on("boardState", (fen) => {
    chess.load(fen);
    renderBoard();
});

socket.on("check", (playerInCheck) => {
    const side = playerInCheck ? playerInCheck.toUpperCase() : "A player";
    alert(`CHECK! You are in Check by ${side}.`);
});

socket.on("checkmate", (loser) => {
    if (playerRole) return;
    const winner = loser === "w" ? "Black" : "White";
    alert(`CHECKMATE! ${winner} wins!`);
});

socket.on("draw", () => {
    alert("Game Draw!");
});

socket.on("gameOver", (result) => {
    alert(result?.message || "Game Over!");
});

socket.on("invalidMove", () => {
    alert("Invalid Move!");
});

socket.on("gameReset", () => {
    alert("Game has been reset!");
});

// Reset button functionality
const resetBtn = document.getElementById("resetBtn");
if (resetBtn) {
    resetBtn.addEventListener("click", () => {
        if (confirm("Are you sure you want to reset the game?")) {
            socket.emit("resetGame");
        }
    });
}

renderBoard();