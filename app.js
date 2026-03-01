const express = require("express");
const socket = require("socket.io");
const http = require("http");
const { Chess } = require("chess.js");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = socket(server);

const chess = new Chess();
let players = {};

app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
    res.render("index", { title: "Chess Game" });
});

io.on("connection", (socket) => {
    console.log("Connected:", socket.id);

    // Assign roles
    if (!players.white) {
        players.white = socket.id;
        socket.emit("playerRole", "w");
    } else if (!players.black) {
        players.black = socket.id;
        socket.emit("playerRole", "b");
    } else {
        socket.emit("spectatorRole");
    }

    // Send current board
    socket.emit("boardState", chess.fen());

    socket.on("disconnect", () => {
        if (players.white === socket.id) delete players.white;
        else if (players.black === socket.id) delete players.black;
    });

    socket.on("move", (move) => {
    try {

        if (chess.turn() === "w" && socket.id !== players.white) return;
        if (chess.turn() === "b" && socket.id !== players.black) return;

        let result;
        result = chess.move(move);

        if (result) {

            io.emit("boardState", chess.fen());

            if (chess.isCheck()) {

                const playerInCheck = chess.turn(); 
                // After move, turn() returns player who must play now
                // That player is in check

                if (playerInCheck === "w" && players.white) {
                    io.to(players.white).emit("check", "w");
                }

                if (playerInCheck === "b" && players.black) {
                    io.to(players.black).emit("check", "b");
                }
            }

            if (chess.isCheckmate()) {

                const loser = chess.turn();
                const winner = loser === "w" ? "Black" : "White";
                io.emit("checkmate", loser);
                if (winner === "White") {
                    if (players.white) {
                        io.to(players.white).emit("gameOver", {
                            result: "win",
                            message: "You won! White wins."
                        });
                    }
                    if (players.black) {
                        io.to(players.black).emit("gameOver", {
                            result: "loss",
                            message: "You lost! White wins."
                        });
                    }
                } else {
                    if (players.black) {
                        io.to(players.black).emit("gameOver", {
                            result: "win",
                            message: "You won! Black wins."
                        });
                    }
                    if (players.white) {
                        io.to(players.white).emit("gameOver", {
                            result: "loss",
                            message: "You lost! Black wins."
                        });
                    }
                }

            }

            if (chess.isDraw()) {
                io.emit("draw");
            }

        }

    } catch (error) {
        console.log(error);
        socket.emit("invalidMove");
    }
});

    socket.on("resetGame", () => {
        // Only allow actual players to reset, not spectators
        if (socket.id !== players.white && socket.id !== players.black) {
            socket.emit("invalidMove");
            return;
        }
        chess.reset();
        io.emit("boardState", chess.fen());
        io.emit("gameReset");
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});