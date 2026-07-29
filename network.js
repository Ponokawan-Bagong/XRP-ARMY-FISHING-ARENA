/* 4-Player Multiplayer P2P Synchronization Engine */
class MultiplayerNetworkManager {
  constructor() {
    this.peer = null;
    this.roomId = null;
    this.isHost = false;
    this.playerIndex = 0; // 0, 1, 2, 3
    this.players = [
      { id: 'p1', name: 'Player 1', isMe: true, isAI: false, weight: 0, count: 0, inventory: [], state: 'idle', targetX: 0, targetY: 0 },
      { id: 'p2', name: 'Player 2 (AI)', isMe: false, isAI: true, weight: 0, count: 0, inventory: [], state: 'idle', targetX: 0, targetY: 0 },
      { id: 'p3', name: 'Player 3 (AI)', isMe: false, isAI: true, weight: 0, count: 0, inventory: [], state: 'idle', targetX: 0, targetY: 0 },
      { id: 'p4', name: 'Player 4 (AI)', isMe: false, isAI: true, weight: 0, count: 0, inventory: [], state: 'idle', targetX: 0, targetY: 0 }
    ];

    // Local Multi-Tab channel fallback
    this.broadcastChannel = null;
    this.connections = [];
    this.onStateUpdateCallback = null;
  }

  init(roomId = null, isHost = true, playerName = "Angler 1") {
    this.isHost = isHost;
    this.roomId = roomId || this.generateRoomCode();
    this.players[0].name = playerName;

    // Initialize BroadcastChannel for multi-tab sync
    if ('BroadcastChannel' in window) {
      this.broadcastChannel = new BroadcastChannel(`xrp_fishing_room_${this.roomId}`);
      this.broadcastChannel.onmessage = (event) => {
        this.handleMessage(event.data);
      };
    }

    // Attempt PeerJS WebRTC initialization if available via CDN
    this.initPeerJS();
  }

  generateRoomCode() {
    return Math.floor(1000 + Math.random() * 9000).toString();
  }

  initPeerJS() {
    if (typeof Peer !== 'undefined') {
      try {
        const peerId = this.isHost ? `xrp-fish-${this.roomId}-host` : `xrp-fish-${this.roomId}-p${Date.now().toString().slice(-4)}`;
        this.peer = new Peer(peerId);

        this.peer.on('open', (id) => {
          console.log("[PeerJS Connected] ID:", id);
        });

        this.peer.on('connection', (conn) => {
          this.connections.push(conn);
          conn.on('data', (data) => {
            this.handleMessage(data);
          });
        });
      } catch (err) {
        console.warn("[PeerJS Fallback to BroadcastChannel]", err);
      }
    }
  }

  joinRoom(roomId, playerName = "Angler Guest") {
    this.init(roomId, false, playerName);
    // Send JOIN request to host
    this.broadcastMessage({
      type: 'PLAYER_JOIN',
      name: playerName,
      timestamp: Date.now()
    });
  }

  fillWithAIBots() {
    const aiNames = ["CryptoFisher_AI", "RippleCaster_AI", "TroutMaster_AI"];
    for (let i = 1; i < 4; i++) {
      if (!this.players[i].isHuman) {
        this.players[i].isAI = true;
        this.players[i].name = aiNames[i - 1];
      }
    }
    this.broadcastState();
  }

  updatePlayerCatch(playerIndex, weight, fishName) {
    if (this.players[playerIndex]) {
      this.players[playerIndex].weight = +(this.players[playerIndex].weight + weight).toFixed(1);
      this.players[playerIndex].count += 1;
      this.players[playerIndex].inventory.push({ name: fishName, weight: weight, time: new Date().toLocaleTimeString() });
      this.broadcastState();
    }
  }

  broadcastState() {
    const payload = {
      type: 'STATE_UPDATE',
      roomId: this.roomId,
      players: this.players,
      timestamp: Date.now()
    };
    this.broadcastMessage(payload);
    if (this.onStateUpdateCallback) {
      this.onStateUpdateCallback(this.players);
    }
  }

  broadcastMessage(data) {
    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage(data);
    }
    this.connections.forEach(conn => {
      if (conn && conn.open) {
        conn.send(data);
      }
    });
  }

  handleMessage(data) {
    if (!data || !data.type) return;

    if (data.type === 'STATE_UPDATE') {
      if (!this.isHost) {
        // Update local players array from host authority
        data.players.forEach((p, idx) => {
          if (idx !== this.playerIndex) {
            this.players[idx] = p;
          }
        });
        if (this.onStateUpdateCallback) {
          this.onStateUpdateCallback(this.players);
        }
      }
    } else if (data.type === 'PLAYER_JOIN' && this.isHost) {
      // Find empty slot for joining player
      let emptyIdx = this.players.findIndex(p => p.isAI);
      if (emptyIdx !== -1) {
        this.players[emptyIdx] = {
          id: `p${emptyIdx + 1}`,
          name: data.name,
          isMe: false,
          isAI: false,
          isHuman: true,
          weight: 0,
          count: 0,
          inventory: [],
          state: 'idle',
          targetX: 0,
          targetY: 0
        };
        this.broadcastState();
      }
    }
  }
}

window.networkManager = new MultiplayerNetworkManager();
