// Simple WebSocket sync server for multi-device music control

// Simple WebSocket sync server for multi-device music control
// Run with: node sync-server.js

const WebSocket = require('ws');

const PORT = 5501;

const wss = new WebSocket.Server({ port: PORT }, () => {
  console.log(`Sync WebSocket server running on ws://localhost:${PORT}`);
});

// roomId -> Set of clients
const rooms = new Map();

function joinRoom(ws, roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Set());
  }
  rooms.get(roomId).add(ws);
  ws.roomId = roomId;
}

function leaveRoom(ws) {
  const roomId = ws.roomId;
  if (!roomId) return;
  const room = rooms.get(roomId);
  if (room) {
    room.delete(ws);
    if (room.size === 0) {
      rooms.delete(roomId);
    }
  }
}

function broadcastToRoom(roomId, data, excludeWs) {
  const room = rooms.get(roomId);
  if (!room) return;
  for (const client of room) {
    if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}

wss.on('connection', (ws) => {
  ws.on('message', (message) => {
    let payload;
    try {
      payload = JSON.parse(message.toString());
    } catch (e) {
      console.error('Invalid JSON from client:', e);
      return;
    }

    const { type, roomId } = payload;

    if (type === 'join' && roomId) {
      joinRoom(ws, roomId);
      // Acknowledge join
      ws.send(JSON.stringify({ type: 'joined', roomId }));
      return;
    }

    // For all other messages, broadcast to the room
    if (ws.roomId) {
      broadcastToRoom(ws.roomId, JSON.stringify(payload), ws);
    }
  });

  ws.on('close', () => {
    leaveRoom(ws);
  });

  ws.on('error', () => {
    leaveRoom(ws);
  });
});

