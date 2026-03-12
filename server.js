var express = require("express");
var http = require("http");
var socketIO = require("socket.io");
var path = require("path");

var app = express();
var server = http.createServer(app);
var io = socketIO(server, { cors: { origin: "*" } });

// Serve static files from /public
app.use(express.static(path.join(__dirname, "public")));

// === LEADERBOARD (in memory) ===
var leaderboard = [];
var activePlayers = {};

io.on("connection", function(socket) {
  console.log("Player connected: " + socket.id);

  // Send current leaderboard + player count
  socket.emit("leaderboard", leaderboard);
  socket.emit("playerCount", Object.keys(activePlayers).length);

  // Player joins a game
  socket.on("playerJoin", function(data) {
    activePlayers[socket.id] = {
      name: data.name || "Anonymous",
      score: 0,
      alive: true
    };
    io.emit("playerCount", Object.keys(activePlayers).length);
    io.emit("activePlayers", getActiveList());
  });

  // Live score update during gameplay
  socket.on("scoreUpdate", function(data) {
    if (activePlayers[socket.id]) {
      activePlayers[socket.id].score = data.score;
      activePlayers[socket.id].alive = true;
      io.emit("activePlayers", getActiveList());
    }
  });

  // Game over - submit final score
  socket.on("gameOver", function(data) {
    if (activePlayers[socket.id]) {
      activePlayers[socket.id].alive = false;
      activePlayers[socket.id].score = data.score;
    }

    leaderboard.push({
      name: data.name || "Anonymous",
      score: data.score,
      caught: data.caught,
      turtles: data.turtles,
      distance: data.distance,
      time: Date.now()
    });

    // Sort descending, keep top 20
    leaderboard.sort(function(a, b) { return b.score - a.score; });
    if (leaderboard.length > 20) leaderboard = leaderboard.slice(0, 20);

    io.emit("leaderboard", leaderboard);
    io.emit("activePlayers", getActiveList());
  });

  // Player leaves
  socket.on("playerLeave", function() {
    delete activePlayers[socket.id];
    io.emit("playerCount", Object.keys(activePlayers).length);
    io.emit("activePlayers", getActiveList());
  });

  // Disconnect
  socket.on("disconnect", function() {
    console.log("Player disconnected: " + socket.id);
    delete activePlayers[socket.id];
    io.emit("playerCount", Object.keys(activePlayers).length);
    io.emit("activePlayers", getActiveList());
  });

  // Admin: reset leaderboard
  socket.on("resetLeaderboard", function() {
    leaderboard = [];
    io.emit("leaderboard", leaderboard);
    console.log("Leaderboard reset!");
  });
});

function getActiveList() {
  var list = [];
  var keys = Object.keys(activePlayers);
  for (var i = 0; i < keys.length; i++) {
    list.push(activePlayers[keys[i]]);
  }
  // Sort by score descending
  list.sort(function(a, b) { return b.score - a.score; });
  return list;
}

var PORT = process.env.PORT || 3000;
server.listen(PORT, function() {
  console.log("");
  console.log("========================================");
  console.log("  EEZ PATROL LEAGUE - Server Running!");
  console.log("  http://localhost:" + PORT);
  console.log("========================================");
  console.log("");
});
