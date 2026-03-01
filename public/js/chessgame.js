 

const socket = io();
const chess = new Chess();
const boardElement = document.querySelector(".chessboard");

if (!boardElement) {
    console.error("Chessboard element not found. Ensure .chessboard exists in HTML.");
}

let draggedPiece = null;
let sourceSquare = null;
let playerRole = null;
let selectedSquare = null;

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

                // Mobile touch support - click/tap to select, click/tap again to move
                pieceElement.addEventListener("click", (e) => {
                    if (!pieceElement.draggable) return;
                    
                    e.stopPropagation();
                    
                    // If this piece is already selected, deselect it
                    if (selectedSquare && 
                        selectedSquare.row === rowIndex && 
                        selectedSquare.col === colIndex) {
                        clearSelection();
                        return;
                    }
                    
                    // Select this piece and show valid moves
                    clearSelection();
                    selectedSquare = { row: rowIndex, col: colIndex };
                    squareElement.classList.add("selected");
                    highlightValidMoves(rowIndex, colIndex);
                });

                // Touch event for mobile devices
                pieceElement.addEventListener("touchend", (e) => {
                    if (!pieceElement.draggable) return;
                    
                    e.preventDefault();
                    e.stopPropagation();
                    
                    // If this piece is already selected, deselect it
                    if (selectedSquare && 
                        selectedSquare.row === rowIndex && 
                        selectedSquare.col === colIndex) {
                        clearSelection();
                        return;
                    }
                    
                    // Select this piece and show valid moves
                    clearSelection();
                    selectedSquare = { row: rowIndex, col: colIndex };
                    squareElement.classList.add("selected");
                    highlightValidMoves(rowIndex, colIndex);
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

            // Click handler for moving to an empty square or capturing
            squareElement.addEventListener("click", () => {
                if (selectedSquare) {
                    const targetSquare = {
                        row: parseInt(squareElement.dataset.row),
                        col: parseInt(squareElement.dataset.col)
                    };
                    handleMove(selectedSquare, targetSquare);
                    clearSelection();
                }
            });

            // Touch handler for mobile
            squareElement.addEventListener("touchend", (e) => {
                if (selectedSquare) {
                    e.preventDefault();
                    e.stopPropagation();
                    const targetSquare = {
                        row: parseInt(squareElement.dataset.row),
                        col: parseInt(squareElement.dataset.col)
                    };
                    handleMove(selectedSquare, targetSquare);
                    clearSelection();
                }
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

const clearSelection = () => {
    selectedSquare = null;
    const allSquares = document.querySelectorAll(".square");
    allSquares.forEach(sq => {
        sq.classList.remove("selected");
        sq.classList.remove("highlight");
        sq.classList.remove("valid-move");
        sq.classList.remove("valid-capture");
    });
};

const highlightValidMoves = (rowIndex, colIndex) => {
    const from = `${String.fromCharCode(97 + colIndex)}${8 - rowIndex}`;
    const moves = chess.moves({ square: from, verbose: true });
    
    moves.forEach(move => {
        const toCol = move.to.charCodeAt(0) - 97;
        const toRow = 8 - parseInt(move.to[1]);
        
        const targetSquare = document.querySelector(
            `.square[data-row="${toRow}"][data-col="${toCol}"]`
        );
        
        if (targetSquare) {
            if (move.captured) {
                targetSquare.classList.add("valid-capture");
            } else {
                targetSquare.classList.add("valid-move");
            }
        }
    });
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
    clearSelection();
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