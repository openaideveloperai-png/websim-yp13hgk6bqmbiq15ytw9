import { EntityMinecart } from "/Minecarts.js";
import { EntityBoat } from "/Boats.js";
import RemotePlayerEntity from "./src/js/net/minecraft/client/entity/RemotePlayerEntity.js";
import World from "./src/js/net/minecraft/client/world/World.js";
import { Peer } from "peerjs";
import DroppedItem from "./src/js/net/minecraft/client/entity/DroppedItem.js";
import EntityCow from "./src/js/net/minecraft/client/entity/passive/EntityCow.js";
import EntityChicken from "./src/js/net/minecraft/client/entity/passive/EntityChicken.js";
import EntityPig, { EntitySaddledPig } from "./src/js/net/minecraft/client/entity/passive/EntityPig.js";
import EntityZombie from "./src/js/net/minecraft/client/entity/monster/EntityZombie.js";
import EntityCreeper from "./src/js/net/minecraft/client/entity/monster/EntityCreeper.js";
import EntitySkeleton from "./src/js/net/minecraft/client/entity/monster/EntitySkeleton.js";
import EntitySnowZombie from "./src/js/net/minecraft/client/entity/monster/EntitySnowZombie.js";
import EntityHusk from "./src/js/net/minecraft/client/entity/monster/EntityHusk.js";
import EntityDrowned from "./src/js/net/minecraft/client/entity/monster/EntityDrowned.js";
import EntityVillager from "./src/js/net/minecraft/client/entity/passive/EntityVillager.js";
import EntitySnowGolem from "./src/js/net/minecraft/client/entity/passive/EntitySnowGolem.js";
import EntitySheep from "./src/js/net/minecraft/client/entity/passive/EntitySheep.js";
import EntitySpider from "./src/js/net/minecraft/client/entity/monster/EntitySpider.js";
import EntitySlime from "./src/js/net/minecraft/client/entity/monster/EntitySlime.js";
import EntityEnderman from "./src/js/net/minecraft/client/entity/monster/EntityEnderman.js";

export default class Multiplayer {

    constructor(minecraft) {
        this.minecraft = minecraft;
        
        this.connected = false;
        this.isHosting = false;
        this.lanCode = null;
        
        this.peer = null;
        this.connections = new Map(); // For host: peerId -> DataConnection
        this.hostConn = null; // For client: DataConnection to host
        this.presence = {}; // Map of peerId -> presence data

        this.remotePlayers = new Map();
        this.banList = new Set();
        this.permissions = new Map(); // clientId -> { canBuild: true, canCommand: true, canFly: false }
        this.playerGameModes = new Map(); // clientId -> gamemode id

        this.lastPresenceUpdate = 0;
        this.lastPosUpdate = 0;
        this.lastInvUpdate = 0;
        
        this.lastSentX = 0;
        this.lastSentY = 0;
        this.lastSentZ = 0;
        this.lastSentYaw = 0;

        this.timeSyncTimer = 0;
        this.mobUpdateTimer = 0;

        this.blockUpdateBuffer = [];
        this.isProcessingRemoteUpdate = false;
        this.remoteItems = new Map(); // serverID -> DroppedItem

        this.mobClassMap = {
            "EntityCow": EntityCow,
            "EntityChicken": EntityChicken,
            "EntityPig": EntityPig,
            "EntitySaddledPig": EntitySaddledPig,
            "EntityZombie": EntityZombie,
            "EntityCreeper": EntityCreeper,
            "EntitySkeleton": EntitySkeleton,
            "EntitySnowZombie": EntitySnowZombie,
            "EntityHusk": EntityHusk,
            "EntityDrowned": EntityDrowned,
            "EntityVillager": EntityVillager,
            "EntitySnowGolem": EntitySnowGolem,
            "EntitySheep": EntitySheep,
            "EntitySpider": EntitySpider,
            "EntitySlime": EntitySlime,
            "EntityEnderman": EntityEnderman,
            "EntityMinecart": EntityMinecart,
            "EntityBoat": EntityBoat
        };

    }

    getPeerId(code) {
        return "wsmc-" + code.toLowerCase();
    }

    generateCode() {
        return Math.random().toString(36).substring(2, 8).toUpperCase();
    }

    async host(world) {
        if (this.connected) return this.lanCode;

        this.lanCode = this.generateCode();
        const peerId = this.getPeerId(this.lanCode);
        console.log("Hosting LAN Game via PeerJS. Code: " + this.lanCode);
        
        return new Promise((resolve, reject) => {
            this.peer = new Peer(peerId);
            
            this.peer.on('open', (id) => {
                this.connected = true;
                this.isHosting = true;
                this.minecraft.addMessageToChat("§eLAN Game hosted. Code: " + this.lanCode);
                resolve(this.lanCode);
            });

            this.peer.on('connection', (conn) => {
                if (this.banList.has(conn.peer)) {
                    console.log("Blocking connection from banned peer: " + conn.peer);
                    conn.close();
                    return;
                }
                this.setupConnection(conn);
                // Send initial world info to new client
                setTimeout(() => {
                    conn.send({
                        type: "world_info",
                        seed: world.getSeed().toString(),
                        worldType: world.worldType,
                        gameType: world._gameType || 'normal'
                    });
                }, 500);
            });

            this.peer.on('error', (err) => {
                console.error("PeerJS Error:", err);
                if (err.type === 'unavailable-id') {
                    this.minecraft.addMessageToChat("§cLAN code already in use. Retrying...");
                    this.host(world).then(resolve);
                } else {
                    this.connected = false;
                    reject(err);
                }
            });
        });
    }

    async join(code) {
        if (!code) return;
        this.disconnect();
        
        this.lanCode = code.toUpperCase();
        const peerId = this.getPeerId(this.lanCode);
        console.log("Joining LAN Game via PeerJS: " + this.lanCode);
        
        return new Promise((resolve) => {
            this.peer = new Peer();
            
            this.peer.on('open', (id) => {
                const conn = this.peer.connect(peerId);
                this.setupConnection(conn);
                this.hostConn = conn;
                this.connected = true;
                this.isHosting = false;
                
                conn.on('open', () => {
                    let username = this.minecraft.settings.username || "Player";
                    if (window.websim && window.websim.user && window.websim.user.username && username === "Player") {
                        username = window.websim.user.username;
                    }

                    conn.send({
                        type: "client_join",
                        username: username
                    });
                    resolve();
                });
            });

            this.peer.on('error', (err) => {
                console.error("Join PeerJS Error:", err);
                this.minecraft.addMessageToChat("§cCould not find LAN game with code: " + this.lanCode);
                this.connected = false;
            });
        });
    }

    setupConnection(conn) {
        if (this.isHosting) {
            this.connections.set(conn.peer, conn);
        }

        conn.on('data', (data) => {
            this.handleIncomingData(data, conn.peer);
        });

        conn.on('close', () => {
            if (this.isHosting) {
                this.connections.delete(conn.peer);
                // Remove player from presence
                delete this.presence[conn.peer];
                this.handlePresenceUpdate(this.presence);
                this.broadcast({ type: "player_left", clientId: conn.peer });
            } else {
                this.minecraft.addMessageToChat("§cDisconnected from host.");
                this.disconnect();
                this.minecraft.loadWorld(null);
            }
        });
    }

    handleIncomingData(data, fromPeerId) {
        // Relay messages if host
        if (this.isHosting) {
            // Permission checks for clients
            const perms = this.getPlayerPermissions(fromPeerId);
            if ((data.type === "block_update" || data.type === "block_batch") && !perms.canBuild) return;
            
            if (data.type === "chat" && data.message && data.message.startsWith("/")) {
                if (!perms.canCommand) {
                    const conn = this.connections.get(fromPeerId);
                    if (conn) conn.send({ type: "chat", message: "§cYou do not have permission to use commands." });
                    return;
                }
                // Host executes command
                this.minecraft.commandHandler.handleMessage(data.message.substring(1));
            }

            // Relay position, chat, presence, and block batches
            if (data.type === "pos" || data.type === "chat" || data.type === "presence" || data.type === "block_batch") {
                // Use shallow copy to ensure we're broadcasting a clean data object 
                // and not any non-serializable internal PeerJS properties.
                this.broadcast({ ...data }, fromPeerId);
            }
        }

        if (data.type === "world_info" && !this.isHosting) {
            const world = new World(this.minecraft, data.seed, "mp_" + this.lanCode);
            world.worldType = data.worldType;
            world._gameType = data.gameType;
            world.name = "LAN: " + this.lanCode;
            this.minecraft.loadWorld(world);
        } else if (data.type === "pos") {
            this.handlePositionUpdate({ ...data, clientId: fromPeerId });
        } else if (data.type === "presence") {
            this.presence[fromPeerId] = data.presence;
            this.handlePresenceUpdate(this.presence);
        } else if (data.type === "player_left") {
            delete this.presence[data.clientId];
            this.handlePresenceUpdate(this.presence);
        } else if (data.type === "block_update") {
            this.handleBlockUpdate(data, fromPeerId);
        } else if (data.type === "block_batch") {
            this.handleBlockBatch(data, fromPeerId);
        } else if (data.type === "chat") {
            this.minecraft.addMessageToChat(data.message);
        } else if (data.type === "mob_spawn") {
            this.handleMobSpawn(data);
        } else if (data.type === "mob_update") {
            this.handleMobUpdate(data);
        } else if (data.type === "mob_remove") {
            this.handleMobRemove(data);
        } else if (data.type === "client_join" && this.isHosting) {
            this.handleClientJoin({ username: data.username, clientId: fromPeerId });
        } else if (data.type === "client_save" && this.isHosting) {
            this.handleClientSave(data);
        } else if (data.type === "client_load" && !this.isHosting) {
            this.handleClientLoad(data);
        } else if (data.type === "set_gamemode" && !this.isHosting) {
            if (this.minecraft.player) {
                this.minecraft.commandHandler.handleMessage("gamemode " + data.mode);
            }
        } else if (data.type === "set_permissions" && !this.isHosting) {
            // Locally enforce permissions (visual/logic feedback)
            this._localPermissions = data.perms;
            if (this.minecraft.player) {
                this.minecraft.player.capabilities.allowFlying = data.perms.canFly;
                if (!data.perms.canFly && this.minecraft.player.flying) {
                    this.minecraft.player.flying = false;
                }
            }
        } else if (data.type === "time" && !this.isHosting) {
            if (this.minecraft.world) {
                let diff = Math.abs(this.minecraft.world.time - data.time);
                if (diff > 20) this.minecraft.world.time = data.time;
            }
        } else if (data.type === "items_sync" && !this.isHosting) {
            this.handleItemsSync(data.items);
        }
    }



    broadcast(data, excludePeerId = null) {
        if (!this.isHosting) {
            if (this.hostConn) this.hostConn.send(data);
            return;
        }
        for (let [id, conn] of this.connections) {
            if (id !== excludePeerId) {
                conn.send(data);
            }
        }
    }

    disconnect() {
        if (this.connected && !this.isHosting) {
            this.saveClientData();
        }
        
        if (this.peer) {
            this.peer.destroy();
            this.peer = null;
        }

        this.connected = false;
        this.isHosting = false;
        this.connections.clear();
        this.hostConn = null;
        
        this.remotePlayers.forEach(entity => {
            if (this.minecraft.world) this.minecraft.world.removeEntityById(entity.id);
        });
        this.remotePlayers.clear();
    }

    onTick() {
        if (!this.connected || !this.minecraft.player) return;

        const now = Date.now();
        const p = this.minecraft.player;

        // Position sync with movement threshold to reduce spam
        if (now - this.lastPosUpdate > 50) {
            const distSq = (p.x - this.lastSentX)**2 + (p.y - this.lastSentY)**2 + (p.z - this.lastSentZ)**2;
            const yawDiff = Math.abs(p.rotationYaw - this.lastSentYaw);

            if (distSq > 0.0001 || yawDiff > 0.1) {
                const posData = {
                    type: "pos",
                    x: p.x, y: p.y, z: p.z,
                    yaw: p.rotationYaw, pitch: p.rotationPitch,
                    sneaking: p.sneaking
                };
                this.broadcast(posData);
                this.lastPosUpdate = now;
                this.lastSentX = p.x; this.lastSentY = p.y; this.lastSentZ = p.z;
                this.lastSentYaw = p.rotationYaw;
            }
        }
        
        // Flush block update batch
        if (this.blockUpdateBuffer.length > 0) {
            this.broadcast({ type: "block_batch", b: this.blockUpdateBuffer });
            this.blockUpdateBuffer = [];
        }
        
        if (now - this.lastPresenceUpdate > 2000) {
            this.updateMyPresence();
            this.lastPresenceUpdate = now;
        }

        if (this.isHosting) {
            if (now - this.timeSyncTimer > 1000) {
                this.broadcast({ type: "time", time: this.minecraft.world.time });
                this.timeSyncTimer = now;
            }
            if (now - this.mobUpdateTimer > 100) {
                this.syncMobs();
                this.mobUpdateTimer = now;
            }
        }
    }

    syncMobs() {
        if (!this.minecraft.world) return;
        
        // Sync standard entities
        for (let entity of this.minecraft.world.entities) {
            if (!(entity instanceof RemotePlayerEntity) && entity !== this.minecraft.player) {
                this.broadcast({
                    type: "mob_update",
                    id: entity.id,
                    class: entity.constructor.name,
                    x: entity.x, y: entity.y, z: entity.z,
                    yaw: entity.rotationYaw, pitch: entity.rotationPitch
                });
            }
        }

        // Sync dropped items
        const itemStates = this.minecraft.world.droppedItems.map(item => ({
            sId: item.serverID,
            id: item.blockId,
            x: item.x, y: item.y, z: item.z,
            count: item.count
        }));
        this.broadcast({ type: "items_sync", items: itemStates });
    }

    handleItemsSync(items) {
        if (!this.minecraft.world) return;
        const world = this.minecraft.world;
        
        const currentItemIds = new Set(items.map(it => it.sId));

        // 1. Remove items no longer in world
        for (let i = world.droppedItems.length - 1; i >= 0; i--) {
            const item = world.droppedItems[i];
            // If item has a serverID and is not in the sync list, it was picked up/despawned
            if (item.serverID && !currentItemIds.has(item.serverID)) {
                world.group.remove(item.mesh);
                world.droppedItems.splice(i, 1);
                this.remoteItems.delete(item.serverID);
            }
        }

        // 2. Update or create items
        for (const data of items) {
            let item = this.remoteItems.get(data.sId);
            
            // Try matching local items by proximity to avoid flicker on block breaks
            if (!item) {
                item = world.droppedItems.find(it => !it.serverID_synced && it.blockId === data.id && Math.abs(it.x - data.x) < 1.5 && Math.abs(it.z - data.z) < 1.5);
                if (item) {
                    item.serverID = data.sId;
                    item.serverID_synced = true;
                    this.remoteItems.set(data.sId, item);
                }
            }

            if (item) {
                // Update position (host is source of truth)
                item.x = data.x;
                item.y = data.y;
                item.z = data.z;
                item.count = data.count;
                item.remote = true; // Adopt remote behavior
                if (item.mesh) item.mesh.position.set(item.x, item.y, item.z);
            } else {
                // Check if this item already exists in world but not in remote map
                item = world.droppedItems.find(it => it.serverID === data.sId);
                if (item) {
                    this.remoteItems.set(data.sId, item);
                    return;
                }

                // Create new networked item
                item = new DroppedItem(world, data.x, data.y, data.z, data.id, data.count);
                item.serverID = data.sId;
                item.serverID_synced = true;
                item.remote = true; 
                this.remoteItems.set(data.sId, item);
                world.droppedItems.push(item);
            }
        }
    }

    broadcastMobSpawn(entity) {
        if (!this.isHosting) return;
        this.broadcast({
            type: "mob_spawn",
            id: entity.id,
            class: entity.constructor.name,
            x: entity.x, y: entity.y, z: entity.z
        });
    }

    broadcastMobRemove(id) {
        if (!this.isHosting) return;
        this.broadcast({ type: "mob_remove", id: id });
    }

    onBlockChanged(x, y, z, typeId, meta = 0) {
        if (!this.connected) return;
        // Batch updates to prevent network flood and thread freezing
        this.blockUpdateBuffer.push({ x, y, z, id: typeId, m: meta });
    }

    handleBlockUpdate(data, fromPeerId) {
        if (!this.minecraft.world) return;

        // If host receives a block update where ID is air (0), treat it as a block break
        // to trigger drop logic and particles on the server side.
        if (this.isHosting && (data.id === 0 || data.typeId === 0)) {
            this.minecraft.breakBlock(data.x, data.y, data.z, true);
            return;
        }

        this.isProcessingRemoteUpdate = true;
        const id = data.id !== undefined ? data.id : data.typeId;
        const meta = data.m !== undefined ? data.m : data.meta;
        this.minecraft.world.setBlockAt(data.x, data.y, data.z, id, meta, false);
        this.isProcessingRemoteUpdate = false;
        if (this.minecraft.worldRenderer) this.minecraft.worldRenderer.flushRebuild = true;
    }

    handleBlockBatch(data, fromPeerId) {
        if (!this.minecraft.world || !data.b) return;

        // On host, we check if blocks are being broken to trigger collective sync
        if (this.isHosting) {
            for (const b of data.b) {
                if (b.id === 0) {
                    this.minecraft.breakBlock(b.x, b.y, b.z, true);
                } else {
                    this.minecraft.world.setBlockAt(b.x, b.y, b.z, b.id, b.m);
                }
            }
            return;
        }

        const world = this.minecraft.world;
        
        this.isProcessingRemoteUpdate = true;
        const affectedSections = new Set();

        for (const b of data.b) {
            // Apply blocks silently to collect modified sections for a single batch rebuild
            world.setBlockAt(b.x, b.y, b.z, b.id, b.m, true);
            
            // Still trigger neighbor updates for logic (water, redstone, etc)
            world.notifyNeighborsOfStateChange(b.x, b.y, b.z, b.id);
            
            // Mark surrounding sections for rebuild
            for (let ox = -1; ox <= 1; ox++) {
                for (let oy = -1; oy <= 1; oy++) {
                    for (let oz = -1; oz <= 1; oz++) {
                        const sx = (b.x + ox) >> 4;
                        const sy = (b.y + oy) >> 4;
                        const sz = (b.z + oz) >> 4;
                        if (sy >= 0 && sy < 16) {
                            affectedSections.add(`${sx},${sy},${sz}`);
                        }
                    }
                }
            }
        }

        // Apply visual updates once for all modified sections
        for (const sectionKey of affectedSections) {
            const [sx, sy, sz] = sectionKey.split(',').map(Number);
            if (world.chunkExists(sx, sz)) {
                world.getChunkSectionAt(sx, sy, sz).isModified = true;
            }
        }

        this.isProcessingRemoteUpdate = false;
        if (this.minecraft.worldRenderer) this.minecraft.worldRenderer.flushRebuild = true;
    }

    updateMyPresence() {
        const p = this.minecraft.player;
        const presence = {
            skin: this.minecraft.settings.skin,
            attributeScale: p.attributeScale,
            username: this.minecraft.settings.username || "Player"
        };
        this.broadcast({ type: "presence", presence });
    }

    handlePresenceUpdate(allPresence) {
        const activePeerIds = Object.keys(allPresence);
        const myPeerId = this.peer ? this.peer.id : null;

        for (const peerId of activePeerIds) {
            if (peerId === myPeerId) continue;
            const data = allPresence[peerId];
            let remotePlayer = this.remotePlayers.get(peerId);
            if (!remotePlayer) {
                remotePlayer = new RemotePlayerEntity(this.minecraft, this.minecraft.world, data.skin);
                remotePlayer.id = peerId;
                remotePlayer.username = data.username || "Guest";
                this.minecraft.world.addEntity(remotePlayer);
                this.remotePlayers.set(peerId, remotePlayer);
                this.minecraft.addMessageToChat("§e" + remotePlayer.username + " joined");
            }
            remotePlayer.skin = data.skin;
        }

        for (const [peerId, entity] of this.remotePlayers) {
            if (!allPresence[peerId]) {
                this.minecraft.world.removeEntityById(entity.id);
                this.remotePlayers.delete(peerId);
                this.minecraft.addMessageToChat("§e" + (entity.username || "Guest") + " left");
            }
        }
    }

    handlePositionUpdate(data) {
        const remotePlayer = this.remotePlayers.get(data.clientId);
        if (remotePlayer) remotePlayer.updateFromPresence(data);
    }

    sendChat(message) {
        if (!this.connected || !this.minecraft.player) return;
        const username = this.minecraft.player.username || "Player";
        this.broadcast({ type: "chat", message: `<${username}> ${message}` });
    }

    saveClientData() {
        if (!this.connected || this.isHosting || !this.minecraft.player) return;
        const p = this.minecraft.player;
        this.broadcast({
            type: "client_save",
            username: p.username || "Player",
            inventory: p.inventory.items.map(i => ({id: i.id, count: i.count, damage: i.damage})),
            armor: p.inventory.armor.map(i => ({id: i.id, count: i.count, damage: i.damage})),
            pos: {x: p.x, y: p.y, z: p.z, yaw: p.rotationYaw, pitch: p.rotationPitch},
            gameMode: p.gameMode
        });
    }

    handleMobSpawn(data) {
        if (this.isHosting || !this.minecraft.world) return;
        if (this.minecraft.world.getEntityById(data.id)) return;
        const ClassRef = this.mobClassMap[data.class];
        if (ClassRef) {
            const entity = new ClassRef(this.minecraft, this.minecraft.world);
            entity.id = data.id;
            entity.setPosition(data.x, data.y, data.z);
            entity.isRemote = true;
            this.minecraft.world.addEntity(entity);
        }
    }

    handleMobUpdate(data) {
        if (this.isHosting || !this.minecraft.world) return;
        let entity = this.minecraft.world.getEntityById(data.id);
        
        // If entity doesn't exist on client but host sent update, spawn it
        if (!entity && data.class) {
            const ClassRef = this.mobClassMap[data.class];
            if (ClassRef) {
                entity = new ClassRef(this.minecraft, this.minecraft.world);
                entity.id = data.id;
                entity.setPosition(data.x, data.y, data.z);
                entity.isRemote = true;
                this.minecraft.world.addEntity(entity);
            }
        }

        if (entity) {
            entity.targetX = data.x; entity.targetY = data.y; entity.targetZ = data.z;
            entity.targetYaw = data.yaw; entity.targetPitch = data.pitch;
            
            // For smoother rotation
            entity.targetYawHead = data.yaw;
        }
    }

    handleMobRemove(data) {
        if (this.isHosting || !this.minecraft.world) return;
        this.minecraft.world.removeEntityById(data.id);
    }

    handleClientJoin(data) {
        const savedData = this.minecraft.world.playerData[data.username];
        if (savedData) {
            const conn = this.connections.get(data.clientId);
            if (conn) conn.send({ type: "client_load", targetUser: data.username, data: savedData });
        }
    }

    handleClientSave(data) {
        this.minecraft.world.playerData[data.username] = {
            inventory: data.inventory, armor: data.armor,
            pos: data.pos, gameMode: data.gameMode
        };
    }

    handleClientLoad(data) {
        if (!this.minecraft.player || data.targetUser !== this.minecraft.player.username) return;
        const p = this.minecraft.player;
        const d = data.data;
        if (d.pos) p.setPosition(d.pos.x, d.pos.y, d.pos.z);
        if (d.inventory) d.inventory.forEach((item, i) => { if(i < p.inventory.items.length) p.inventory.items[i] = item; });
        this.minecraft.addMessageToChat("§eRestored player data from host.");
    }

    getPlayerPermissions(clientId) {
        if (!this.permissions.has(clientId)) {
            this.permissions.set(clientId, { canBuild: true, canCommand: true, canFly: false });
        }
        return this.permissions.get(clientId);
    }

    setPermission(clientId, key, value) {
        if (!this.isHosting) return;
        const perms = this.getPlayerPermissions(clientId);
        perms[key] = value;
        const conn = this.connections.get(clientId);
        if (conn) conn.send({ type: "set_permissions", perms });
    }

    getPlayerGameMode(clientId) {
        return this.playerGameModes.get(clientId) || 0;
    }

    setPlayerGameMode(clientId, mode) {
        if (!this.isHosting) return;
        this.playerGameModes.set(clientId, mode);
        const conn = this.connections.get(clientId);
        if (conn) conn.send({ type: "set_gamemode", mode });
    }

    kick(clientId) {
        if (!this.isHosting) return;
        const conn = this.connections.get(clientId);
        if (conn) {
            conn.send({ type: "chat", message: "§cYou have been kicked from the game." });
            setTimeout(() => conn.close(), 100);
        }
    }

    ban(clientId) {
        if (!this.isHosting) return;
        this.banList.add(clientId);
        this.kick(clientId);
    }
}

