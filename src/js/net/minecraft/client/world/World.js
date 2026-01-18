import Chunk from "./Chunk.js";
import ChunkSection from "./ChunkSection.js";
import WorldGenerator from "./generator/WorldGenerator.js";
import MathHelper from "../../util/MathHelper.js";
import BoundingBox from "../../util/BoundingBox.js";
import EnumSkyBlock from "../../util/EnumSkyBlock.js";
import Block from "./block/Block.js";
import EnumBlockFace from "../../util/EnumBlockFace.js";
import Vector3 from "../../util/Vector3.js";
import Vector4 from "../../util/Vector4.js";
import MetadataChunkBlock from "../../util/MetadataChunkBlock.js";
import * as THREE from "three";
import Random from "../../util/Random.js";
import Primer from "./generator/Primer.js";
import EntityZombie from "../entity/monster/EntityZombie.js";
import EntityCreeper from "../entity/monster/EntityCreeper.js";
import EntitySnowZombie from "../entity/monster/EntitySnowZombie.js";
import EntityHusk from "../entity/monster/EntityHusk.js";
import EntityDrowned from "../entity/monster/EntityDrowned.js";
import EntitySkeleton from "../entity/monster/EntitySkeleton.js";
import EntitySnowGolem from "../entity/passive/EntitySnowGolem.js";
import EntitySheep from "../entity/passive/EntitySheep.js";
import EntitySpider from "../entity/monster/EntitySpider.js";
import EntitySlime from "../entity/monster/EntitySlime.js";
import EntityCow from "../entity/passive/EntityCow.js";
import EntityPig from "../entity/passive/EntityPig.js";
import EntityChicken from "../entity/passive/EntityChicken.js";
import { BlockRegistry } from "./block/BlockRegistry.js";
import PathFinder from "./PathFinder.js";
import BlockNether from "./block/type/BlockNether.js";
import BlockFire from "./block/type/BlockFire.js";
import BlockPortal from "./block/type/BlockPortal.js";

export default class World {

    static TOTAL_HEIGHT = ChunkSection.SIZE * 8 - 1;

    constructor(minecraft, seed, worldId = null, gameMode = 0) {
        this.minecraft = minecraft;
        this.dimension = 0; // 0 = Overworld, -1 = Nether, 1 = End

        this.entities = [];

        this.group = new THREE.Object3D();
        this.group.matrixAutoUpdate = false;

        this.chunks = new Map();
        this.lightUpdateQueue = [];
        this.scheduledUpdates = [];
        this.chunkLoadQueue = [];

        // Queue for background lighting checks to fix dark shadows
        this.lightCheckQueue = [];
        // Increased batch size for light checks to fix shadows faster, especially in Nether
        this.LIGHT_CHECK_BATCH_SIZE = 4096; 

        // Sequential Leaf Decay Queue
        this.leafDecayQueue = [];
        this.leafDecayTimer = 0;

        this.time = 0;
        this.spawn = new Vector3(0, 0, 0);

        this.droppedItems = [];
        
        this.name = "World";
        this.worldType = 0; // 0: Default, 1: Flat, 2: Small, 3: Large
        this.savedData = null;
        this.worldId = worldId;
        this.gameMode = gameMode; // 0: Survival, 1: Creative
        
        this.weather = "clear"; // "auto", "clear", "snow", "rain"

        this.setSeed(seed);

        // One Block State
        this.oneBlock = {
            phase: 0,
            mined: 0,
            pos: {x: 0, y: 64, z: 0}
        };
        
        // One Block Phases Configuration
        this.oneBlockPhases = [
            {
                name: "Plains", 
                threshold: 0, 
                blocks: [2, 3, 17, 18, 82, 5, 3], // Grass, Dirt, Log, Leaves, Clay, Planks, Dirt
                mobs: ["EntityCow", "EntityPig", "EntityChicken", "EntitySheep", "EntityVillager"], 
                items: [280, 260, 5, 296, 351] // Stick, Apple, Planks, Wheat, Bone Meal
            },
            {
                name: "Underground", 
                threshold: 50, 
                blocks: [1, 4, 13, 16, 15, 14, 73, 56, 3, 98], // Stone, Cobble, Gravel, Ores
                mobs: ["EntityZombie", "EntitySkeleton", "EntityCreeper"], 
                items: [263, 265, 266, 264, 318, 257] // Coal, Iron, Gold, Diamond, Flint, Iron Pickaxe
            },
            {
                name: "Winter", 
                threshold: 150, 
                blocks: [80, 79, 174, 60, 17, 18, 3], // Snow, Ice, Packed Ice, Snowy Grass, Log, Leaves
                mobs: ["EntitySnowZombie", "EntitySnowGolem"], 
                items: [80, 332, 79] 
            },
            {
                name: "Nether", 
                threshold: 250, 
                blocks: [87, 88, 153, 89, 152, 49], // Netherrack, SoulSand, Quartz, Glowstone, Redstone Block, Obsidian
                mobs: ["EntitySkeleton"], 
                items: [367, 266, 153, 259] // Rotten Flesh, Gold, Quartz, Flint&Steel
            },
            {
                name: "Infinite", 
                threshold: 500, 
                blocks: [1, 2, 3, 4, 17, 12, 87, 57, 133, 41, 42, 49], // Mix of everything + Valuables
                mobs: ["EntityZombie", "EntityCreeper", "EntitySkeleton"], 
                items: [264, 388, 322, 265, 368]
            }
        ];

        // Tile Entities map (key: "x,y,z", value: object)
        this.tileEntities = new Map();

        // Custom Superflat Layers
        // Default: Bedrock (1), Dirt (2), Grass (1)
        this.superflatLayers = [
            { id: 7, count: 1 },
            { id: 3, count: 2 },
            { id: 2, count: 1 }
        ];
        
        // Multiplayer persistent player data (username -> data object)
        this.playerData = {};

        this.gameRules = {
            doMobSpawning: true
        };

        this.pathFinder = new PathFinder(this);
    }

    setSeed(seed) {
        this.seed = seed;
        this.generator = new WorldGenerator(this, seed);
        this.random = new Random(seed);
    }

    getBiomeNoiseAt(x, z) {
        // Force plains biome in Superflat world type
        if (this.worldType === 1) return 0;

        // Use the centralized warped biome generator for consistency
        if (this.generator && typeof this.generator.getBiomeNoiseAt === 'function') {
            return this.generator.getBiomeNoiseAt(x, z);
        }
        
        return 0;
    }

    isSnowBiome(x, z) {
        return this.getBiomeNoiseAt(x, z) < -0.62;
    }

    isDesertBiome(x, z) {
        return this.getBiomeNoiseAt(x, z) > 0.68;
    }

    getSeed() {
        return this.seed;
    }

    scheduleBlockUpdate(x, y, z, delay) {
        this.scheduledUpdates.push({x: x, y: y, z: z, time: this.time + delay});
    }

    onTick() {
        // Continuous chunk loading
        if (this.minecraft.player) {
            let cameraChunkX = Math.floor(this.minecraft.player.x) >> 4;
            let cameraChunkZ = Math.floor(this.minecraft.player.z) >> 4;

            // Only trigger a full scan for new chunks when crossing a chunk boundary
            if (this._lastCameraChunkX !== cameraChunkX || this._lastCameraChunkZ !== cameraChunkZ) {
                let renderDistance = this.minecraft.settings.viewDistance;
                // Identify missing chunks and add them to a priority queue
                for (let x = -renderDistance; x <= renderDistance; x++) {
                    for (let z = -renderDistance; z <= renderDistance; z++) {
                        let cx = cameraChunkX + x;
                        let cz = cameraChunkZ + z;
                        if (!this.chunkExists(cx, cz)) {
                            // Check if already in queue to avoid duplicates
                            if (!this.chunkLoadQueue.some(t => t.x === cx && t.z === cz)) {
                                let distSq = x * x + z * z;
                                this.chunkLoadQueue.push({ x: cx, z: cz, d: distSq });
                            }
                        }
                    }
                }
                // Sort by distance: generate closest chunks first
                this.chunkLoadQueue.sort((a, b) => a.d - b.d);
                
                this._lastCameraChunkX = cameraChunkX;
                this._lastCameraChunkZ = cameraChunkZ;
            }
        }

        // Process chunk generation queue: limited per tick to prevent spikes
        const chunkBudgetMs = 12;
        const startChunk = performance.now();
        while (this.chunkLoadQueue.length > 0) {
            // Check time budget
            if (performance.now() - startChunk > chunkBudgetMs) break;

            let task = this.chunkLoadQueue.shift();
            if (!this.chunkExists(task.x, task.z)) {
                this.getChunkAt(task.x, task.z);
            }
        }

        // Garbage collect distant chunks periodically (every 5 seconds)
        if (this.time % 100 === 0 && this.minecraft.player) {
            this.garbageCollectChunks();
        }

        // Physics for gravity-enabled blocks
        if (this.time % 2 === 0) {
            const loadedChunks = Array.from(this.chunks.values()).filter(c => c.loaded);
            for (const chunk of loadedChunks) {
                // Periodically check random blocks in chunk for gravity
                for (let i = 0; i < 20; i++) {
                    const rx = this.random.nextInt(16), rz = this.random.nextInt(16), ry = this.random.nextInt(127);
                    const id = chunk.getBlockAt(rx, ry, rz);
                    if (id !== 0) {
                        const block = Block.getById(id);
                        if (block && block.hasGravity()) {
                            const wx = (chunk.x << 4) + rx, wz = (chunk.z << 4) + rz;
                            // Trigger gravity check via neighbor update mechanism or direct call
                            block.updateTick(this, wx, ry, wz);
                        }
                    }
                }
            }
        }

        // Despawn hostiles in Peaceful
        if (this.minecraft.settings.difficulty === 0) {
            for (let i = this.entities.length - 1; i >= 0; i--) {
                let e = this.entities[i];
                const n = e.constructor.name;
                if (n === "EntityZombie" || n === "EntityCreeper" || n === "EntitySkeleton" || n === "EntitySnowZombie" || n === "EntityHusk" || n === "EntityDrowned") {
                    this.removeEntityById(e.id);
                }
            }
        }

        // Update skylight subtracted (To make the night dark)
        let lightLevel = this.calculateSkylightSubtracted(1.0);
        if (lightLevel !== this.skylightSubtracted) {
            this.skylightSubtracted = lightLevel;

            // Rebuild all chunks
            this.minecraft.worldRenderer.rebuildAll();
        }

        // Process background lighting checks
        this.processLightChecks();

        // Update tile entities
        this.tileEntities.forEach((te, key) => {
            let coords = key.split(",");
            let x = parseInt(coords[0]);
            let y = parseInt(coords[1]);
            let z = parseInt(coords[2]);
            
            // Check if block exists and has update method
            let typeId = this.getBlockAt(x, y, z);
            if (typeId !== 0) {
                let block = Block.getById(typeId);
                if (block && typeof block.updateTileEntity === 'function') {
                    block.updateTileEntity(this, x, y, z, te);
                }
            } else {
                // Cleanup orphan TE
                this.removeTileEntity(x, y, z);
            }
        });

        // Process scheduled block updates
        if (this.scheduledUpdates.length > 0) {
            let remainingUpdates = [];
            // Process updates that are due
            for (let i = 0; i < this.scheduledUpdates.length; i++) {
                let update = this.scheduledUpdates[i];
                if (this.time >= update.time) {
                    let typeId = this.getBlockAt(update.x, update.y, update.z);
                    if (typeId !== 0) {
                        let block = Block.getById(typeId);
                        if (block) {
                            block.updateTick(this, update.x, update.y, update.z);
                        }
                    }
                } else {
                    remainingUpdates.push(update);
                }
            }
            this.scheduledUpdates = remainingUpdates;
        }

        // Update entities (remote players, etc.)
        for (let i = this.entities.length - 1; i >= 0; i--) {
            let entity = this.entities[i];

            // Check if entity is in a loaded chunk
            let chunkX = Math.floor(entity.x) >> 4;
            let chunkZ = Math.floor(entity.z) >> 4;
            let chunkKey = chunkX + "," + chunkZ;
            let chunk = this.chunks.get(chunkKey);

            let isLoaded = chunk && chunk.loaded;

            // Exceptions for players (local and remote)
            if (entity === this.minecraft.player || entity.constructor.name === "RemotePlayerEntity") {
                isLoaded = true;
            }

            if (!isLoaded) {
                this.removeEntityById(entity.id);
                continue;
            }

            // The local player is updated separately in Minecraft.js to handle input/camera order
            if (entity !== this.minecraft.player) {
                entity.onUpdate();
            }
        }

        // Tick dropped items
        for (let i = this.droppedItems.length - 1; i >= 0; i--) {
            const item = this.droppedItems[i];

            // Check chunk loading for items
            let chunkX = Math.floor(item.x) >> 4;
            let chunkZ = Math.floor(item.z) >> 4;
            let chunk = this.chunks.get(chunkX + "," + chunkZ);

            if (!chunk || !chunk.loaded) {
                this.group.remove(item.mesh);
                this.droppedItems.splice(i, 1);
                continue;
            }

            item.onTick();
            if (item.isDead) {
                this.group.remove(item.mesh);
                this.droppedItems.splice(i, 1);
            }
        }

        // Update world time
        this.time++;

        // Sequential Leaf Decay Processing (1 leaf per 2.5 seconds = 50 ticks)
        if (this.leafDecayQueue.length > 0) {
            this.leafDecayTimer++;
            if (this.leafDecayTimer >= 50) {
                this.leafDecayTimer = 0;
                
                // Process one leaf from the queue
                const leafPos = this.leafDecayQueue.shift();
                const typeId = this.getBlockAt(leafPos.x, leafPos.y, leafPos.z);
                
                // Identify if it's a leaf block (Oak: 18, Birch: 203, Spruce: 212)
                if (typeId === 18 || typeId === 203 || typeId === 212) {
                    const block = Block.getById(typeId);
                    if (block && typeof block.checkSupport === 'function') {
                        // Re-verify it's still unsupported before breaking
                        if (!block.checkSupport(this, leafPos.x, leafPos.y, leafPos.z)) {
                            block.destroy(this, leafPos.x, leafPos.y, leafPos.z);
                        } else {
                            // Support was restored, unmark decay bit
                            let meta = this.getBlockDataAt(leafPos.x, leafPos.y, leafPos.z);
                            this.setBlockDataAt(leafPos.x, leafPos.y, leafPos.z, meta & ~8);
                        }
                    }
                }
            }
        }



        // Natural Mob Spawning (Every 1 second = 20 ticks)
        // Respect difficulty settings for spawning frequency
        let spawnInterval = 20;
        const diff = this.minecraft.settings.difficulty;
        if (diff === 1) spawnInterval = 40; // Easy: spawn less often
        if (diff === 3) spawnInterval = 10; // Hard: spawn more often

        if (this.time % spawnInterval === 0) {
            const mp = this.minecraft.multiplayer;
            if (!mp || !mp.connected || mp.isHosting) {
                // Ensure we don't spawn if in the Nether and biome logic is missing
                if (this.dimension !== -1 || (this.generator && this.generator.biomeGenerator)) {
                    this.updateMobSpawning();
                }
            }
        }

        // Random display ticks for particles (Torches, etc)
        if (this.minecraft.player && this.time % 2 === 0) {
            this.randomDisplayTick();
        }
    }

    randomDisplayTick() {
        const p = this.minecraft.player;
        const range = 16;
        // Increased iterations to ensure torches processed frequently enough
        for (let i = 0; i < 1024; i++) {
            let x = Math.floor(p.x + (this.random.nextFloat() - this.random.nextFloat()) * range);
            let y = Math.floor(p.y + (this.random.nextFloat() - this.random.nextFloat()) * range);
            let z = Math.floor(p.z + (this.random.nextFloat() - this.random.nextFloat()) * range);

            let id = this.getBlockAt(x, y, z);
            if (id === BlockRegistry.TORCH.getId()) {
                // Increased probability for more frequent torch particles
                if (Math.random() > 0.12) continue;

                // Spawn flame and smoke particles on torch
                let data = this.getBlockDataAt(x, y, z) & 7;
                let px = x + 0.5;
                let py = y + 0.7;
                let pz = z + 0.5;

                if (data === 1) { px -= 0.27; py += 0.22; }
                else if (data === 2) { px += 0.27; py += 0.22; }
                else if (data === 3) { pz -= 0.27; py += 0.22; }
                else if (data === 4) { pz += 0.27; py += 0.22; }

                this.minecraft.particleManager.spawnFlameParticle(this, px, py, pz, 0, 0.01, 0, 0.5);
                // Smoke follows the same interval but with its own slight randomization
                if (Math.random() < 0.7) {
                    this.minecraft.particleManager.spawnTorchSmoke(this, px, py, pz);
                }
            } else if (id === BlockRegistry.LAVA.getId()) {
                // 8% chance per lava block to have a lava pop particle jump out
                if (Math.random() < 0.08 && this.getBlockAt(x, y + 1, z) === 0) {
                    this.minecraft.particleManager.spawnLavaPop(this, x + 0.5, y + 1.0, z + 0.5);
                }
            } else if (id === BlockRegistry.FURNACE.getId()) {
                let data = this.getBlockDataAt(x, y, z);
                if ((data & 4) !== 0) { // Is Lit
                    // Increased emission rate (from 0.15 to 0.45)
                    if (Math.random() > 0.45) continue;
                    
                    let dir = data & 3;
                    let px = x + 0.5, py = y + 0.5, pz = z + 0.5;
                    // Slightly further out (from 0.52 to 0.57) to be more visible
                    const offset = 0.57;
                    
                    // Meta: 0=South, 1=West, 2=North, 3=East
                    if (dir === 0) pz += offset;
                    else if (dir === 1) px -= offset;
                    else if (dir === 2) pz -= offset;
                    else if (dir === 3) px += offset;
                    
                    this.minecraft.particleManager.spawnFlameParticle(this, px, py - 0.2, pz, 0, 0, 0, 0.4);
                    // Add secondary smoke for furnace
                    if (Math.random() < 0.5) {
                        this.minecraft.particleManager.spawnCustomSmoke(this, px, py - 0.1, pz, 0x333333);
                    }
                }
            }
        }
    }

    updateMobSpawning() {
        if (this.gameRules.doMobSpawning === false) return;

        // Limit total entities to prevent lag
        if (this.entities.length > 70) return;

        const loadedChunks = Array.from(this.chunks.values()).filter(c => c.loaded);
        if (loadedChunks.length === 0) return;
        
        // Hostile Mob Cap: 1 per loaded chunk
        const maxHostiles = Math.min(25, loadedChunks.length * 1);
        let hostileCount = 0;
        for (const e of this.entities) {
            if (e instanceof EntityZombie || e instanceof EntityCreeper || e instanceof EntitySkeleton) {
                hostileCount++;
            }
        }

        // Reduced chunks per cycle to lower overall spawn volume
        const CHUNKS_PER_CYCLE = Math.min(loadedChunks.length, 4);
        
        for (let i = 0; i < CHUNKS_PER_CYCLE; i++) {
            // Pick a random loaded chunk
            const chunk = loadedChunks[this.random.nextInt(loadedChunks.length)];
            
            // Only 1 attempt within this chunk
            for (let attempt = 0; attempt < 1; attempt++) {
                // Pick random position in chunk
                const rx = this.random.nextInt(16);
                const rz = this.random.nextInt(16);
                const wx = (chunk.x << 4) + rx;
                const wz = (chunk.z << 4) + rz;
                
                // Find surface
                let y = 127;
                while (y > 0) {
                    let bId = this.getBlockAt(wx, y - 1, wz); 
                    if (bId !== 0 && bId !== BlockRegistry.LEAVE.getId() && bId !== BlockRegistry.LOG.getId()) break;
                    y--;
                }
                
                // Biome check - Only in dimensions where biomeGenerator exists
                let isDesert = false;
                let isSnow = false;
                if (this.generator && this.generator.biomeGenerator) {
                    const biomeVal = this.getBiomeNoiseAt(wx, wz);
                    isDesert = biomeVal > 0.68;
                    isSnow = biomeVal < -0.62;
                }

                // Drowned Check (Water)
                if (this.getBlockAt(wx, 63, wz) === BlockRegistry.WATER.getId()) {
                    if (this.random.nextFloat() < 0.01) {
                        const drowned = new EntityDrowned(this.minecraft, this);
                        drowned.setPosition(wx + 0.5, 63, wz + 0.5);
                        this.addEntity(drowned);
                    }
                    continue; 
                }

                const groundId = this.getBlockAt(wx, y - 1, wz);
                if (groundId === 0 || groundId === BlockRegistry.WATER.getId()) continue;

                const light = this.getTotalLightAt(wx, y, wz);
                const isDark = light <= 7;
                const isLight = light >= 9;

                // Prevent mob spawning within an 8-block radius of the player
                const p = this.minecraft.player;
                if (p) {
                    const dx = (wx + 0.5) - p.x;
                    const dy = y - p.y;
                    const dz = (wz + 0.5) - p.z;
                    if (dx * dx + dy * dy + dz * dz < 64) {
                        continue;
                    }
                }

                // Passive Mobs (Cows, Pigs, Chickens, Sheep)
                if (isLight && groundId === BlockRegistry.GRASS.getId()) {
                    // Increased passive mob spawn chance by 15% as requested (0.022 * 1.15 = 0.0253)
                    if (this.random.nextFloat() < 0.0253) { 
                        const r = this.random.nextInt(4);
                        let passiveType = EntityCow;
                        if (r === 1) passiveType = EntityPig;
                        if (r === 2) passiveType = EntityChicken;
                        if (r === 3) passiveType = EntitySheep;

                        // 10% chance to spawn in a pair of 2 with a baby mob alongside
                        if (this.random.nextFloat() < 0.10) {
                            for (let j = 0; j < 2; j++) {
                                const mob = new passiveType(this.minecraft, this);
                                mob.setPosition(wx + 0.5 + (j * 0.4), y, wz + 0.5 + (j * 0.4));
                                this.addEntity(mob);
                            }
                            const baby = new passiveType(this.minecraft, this);
                            baby.isChild = true;
                            baby.setPosition(wx + 0.5, y, wz + 0.5);
                            this.addEntity(baby);
                        } else {
                            const mob = new passiveType(this.minecraft, this);
                            mob.setPosition(wx + 0.5, y, wz + 0.5);
                            this.addEntity(mob);
                        }
                        continue;
                    }
                }

                // Hostile Mobs
                if (hostileCount >= maxHostiles || this.minecraft.settings.difficulty === 0) continue;

                let zombieChance = isDark ? 0.04 : 0.0;
                if (isDesert && !isDark) zombieChance = 0.01;

                if (this.random.nextFloat() < zombieChance) {
                    let zombieType = EntityZombie;
                    if (isSnow) zombieType = EntitySnowZombie;
                    if (isDesert) zombieType = EntityHusk;
                    const mob = new zombieType(this.minecraft, this);
                    mob.setPosition(wx + 0.5, y, wz + 0.5);
                    this.addEntity(mob);
                    hostileCount++;
                    continue;
                }

                if (isDark && this.random.nextFloat() < 0.02) { // Skeleton lowered from 0.08
                    const skel = new EntitySkeleton(this.minecraft, this);
                    skel.setPosition(wx + 0.5, y, wz + 0.5);
                    this.addEntity(skel);
                    hostileCount++;
                    continue;
                }

                if (isDark && this.random.nextFloat() < 0.03) { // Creeper lowered from 0.10
                    const creeper = new EntityCreeper(this.minecraft, this);
                    creeper.setPosition(wx + 0.5, y, wz + 0.5);
                    this.addEntity(creeper);
                    hostileCount++;
                    continue;
                }

                if (isDark && this.random.nextFloat() < 0.05) { // Spider spawn
                    const spider = new EntitySpider(this.minecraft, this);
                    spider.setPosition(wx + 0.5, y, wz + 0.5);
                    this.addEntity(spider);
                    hostileCount++;
                    continue;
                }

                if (isDark && this.random.nextFloat() < 0.01) { // Slime spawn 1%
                    const slime = new EntitySlime(this.minecraft, this, 4); // Start with size 4
                    slime.setPosition(wx + 0.5, y, wz + 0.5);
                    this.addEntity(slime);
                    hostileCount++;
                }
            }
        }
    }

    getChunkAt(x, z) {
        let index = x + "," + z;
        let chunk = this.chunks.get(index);
        if (typeof chunk === 'undefined') {
            // Generate new chunk
            chunk = this.generator.newChunk(this, x, z);

            // Register and mark as loaded
            chunk.loaded = true;
            this.chunks.set(index, chunk);

            // Queue the new chunk for a lighting consistency check
            this.queueChunkForLightCheck(chunk);

            // Mark neighbors for rebuild to ensure seamless water connections
            this.markNeighborsForRebuild(x, z);

            // Populate the chunk
            // Special handling for Skyblock: ensure the main island (0,0) is populated immediately
            // as it has no neighbor dependencies and needs to generate tree/chest.
            if (this._gameType === 'skyblock' && x === 0 && z === 0 && !chunk.isTerrainPopulated) {
                this.populate(x, z);
            } else if (!chunk.isTerrainPopulated && this.chunkExists(x + 1, z + 1) && this.chunkExists(x, z + 1) && this.chunkExists(x + 1, z)) {
                this.populate(x, z);
            }
            if (this.chunkExists(x - 1, z) && !this.getChunkAt(x - 1, z).isTerrainPopulated && this.chunkExists(x - 1, z + 1) && this.chunkExists(x, z + 1) && this.chunkExists(x - 1, z)) {
                this.populate(x - 1, z);
            }
            if (this.chunkExists(x, z - 1) && !this.getChunkAt(x, z - 1).isTerrainPopulated && this.chunkExists(x + 1, z - 1) && this.chunkExists(x, z - 1) && this.chunkExists(x + 1, z)) {
                this.populate(x, z - 1);
            }
            if (this.chunkExists(x - 1, z - 1) && !this.getChunkAt(x - 1, z - 1).isTerrainPopulated && this.chunkExists(x - 1, z - 1) && this.chunkExists(x, z - 1) && this.chunkExists(x + 1, z)) {
                this.populate(x - 1, z - 1);
            }

            // Register in three.js
            this.group.add(chunk.group);
        }
        return chunk;
    }

    populate(x, z) {
        let chunk = this.getChunkAt(x, z);
        if (!chunk.isTerrainPopulated) {
            chunk.isTerrainPopulated = true;

            // Populate chunk
            this.generator.populateChunk(chunk.x, chunk.z);
        }
    }

    markNeighborsForRebuild(x, z) {
        const dirs = [[1,0], [-1,0], [0,1], [0,-1]];
        for (let d of dirs) {
            let index = (x + d[0]) + "," + (z + d[1]);
            let chunk = this.chunks.get(index);
            if (chunk && chunk.loaded) {
                chunk.setModifiedAllSections();
            }
        }
    }

    getChunkAtBlock(x, y, z) {
        return this.getChunkAt(x >> 4, z >> 4).getSection(y >> 4);
    }

    // Queue a chunk to check every block for correct lighting
    queueChunkForLightCheck(chunk) {
        this.lightCheckQueue.push({
            chunk: chunk,
            index: 0,
            maxIndex: 16 * 16 * 128 // Total blocks in a chunk
        });
    }

    processLightChecks() {
        if (this.lightCheckQueue.length === 0) return;

        let checks = 0;
        
        while (checks < this.LIGHT_CHECK_BATCH_SIZE && this.lightCheckQueue.length > 0) {
            let item = this.lightCheckQueue[0];
            let chunk = item.chunk;
            
            if (!chunk.loaded) {
                this.lightCheckQueue.shift();
                continue;
            }

            // Process a batch of blocks in this chunk
            let limit = Math.min(item.maxIndex, item.index + (this.LIGHT_CHECK_BATCH_SIZE - checks));
            
            // Chunk base coordinates
            let cx = chunk.x << 4;
            let cz = chunk.z << 4;

            for (let i = item.index; i < limit; i++) {
                // Map linear index to x, y, z
                // Order: x, z, y allows checking columns
                // i = x * 2048 + z * 128 + y (where 2048 = 16*128)
                let x = (i >> 11) & 15;
                let z = (i >> 7) & 15;
                let y = i & 127;

                let wx = cx + x;
                let wz = cz + z;

                this.checkLightAt(wx, y, wz);
            }
            
            checks += (limit - item.index);
            item.index = limit;

            if (item.index >= item.maxIndex) {
                this.lightCheckQueue.shift();
            }
        }
    }

    checkLightAt(x, y, z) {
        this.verifyLight(EnumSkyBlock.SKY, x, y, z);
        this.verifyLight(EnumSkyBlock.BLOCK, x, y, z);
    }

    verifyLight(type, x, y, z) {
        let current = this.getSavedLightValue(type, x, y, z);
        let shouldUpdate = false;
        
        // Check sky light logic
        if (type === EnumSkyBlock.SKY) {
            if (this.isAboveGround(x, y, z)) {
                if (current < 15) shouldUpdate = true;
            }
        }
        
        if (!shouldUpdate) {
            // Simple neighbor check: if current is too low compared to neighbors
            let rawOpacity = this.getBlockOpacityAt(x, y, z);
            let opacity = rawOpacity === 0 ? 1 : rawOpacity;
            
            if (rawOpacity < 15) { // Only check translucent/air blocks
                let maxNeighbor = 0;
                // Inline neighbor checks
                let n;
                n = this.getSavedLightValue(type, x - 1, y, z); if (n > maxNeighbor) maxNeighbor = n;
                n = this.getSavedLightValue(type, x + 1, y, z); if (n > maxNeighbor) maxNeighbor = n;
                n = this.getSavedLightValue(type, x, y - 1, z); if (n > maxNeighbor) maxNeighbor = n;
                n = this.getSavedLightValue(type, x, y + 1, z); if (n > maxNeighbor) maxNeighbor = n;
                n = this.getSavedLightValue(type, x, y, z - 1); if (n > maxNeighbor) maxNeighbor = n;
                n = this.getSavedLightValue(type, x, y, z + 1); if (n > maxNeighbor) maxNeighbor = n;

                let expected = maxNeighbor - opacity;
                if (expected < 0) expected = 0;

                // If current light is incorrect (we mainly care if it's too dark)
                if (current < expected) {
                    shouldUpdate = true;
                }
            }
        }

        if (shouldUpdate) {
            this.updateLight(type, x, y, z, x, y, z);
        }
    }

    getBlockOpacityAt(x, y, z) {
        let typeId = this.getBlockAt(x, y, z);
        if (typeId === 0) return 0;
        let block = Block.getById(typeId);
        return block ? Math.round(block.getOpacity() * 15) : 0;
    }

    getCollisionBoxes(region) {
        let boundingBoxList = [];

        let minX = MathHelper.floor(region.minX);
        let maxX = MathHelper.floor(region.maxX + 1.0);
        let minY = MathHelper.floor(region.minY);
        let maxY = MathHelper.floor(region.maxY + 1.0);
        let minZ = MathHelper.floor(region.minZ);
        let maxZ = MathHelper.floor(region.maxZ + 1.0);

        for (let x = minX; x < maxX; x++) {
            for (let y = minY; y < maxY; y++) {
                for (let z = minZ; z < maxZ; z++) {
                    let typeId = this.getBlockAt(x, y, z);
                    if (typeId !== 0) {
                        let block = Block.getById(typeId);
                        if (block) {
                            let bb = block.getCollisionBoundingBox(this, x, y, z);
                            if (bb != null) {
                                if (Array.isArray(bb)) {
                                    for (let box of bb) {
                                        boundingBoxList.push(box.offset(x, y, z));
                                    }
                                } else {
                                    boundingBoxList.push(bb.offset(x, y, z));
                                }
                            }
                        }
                    }
                }
            }
        }
        return boundingBoxList;
    }

    updateLights() {
        let scope = this;

        // Process a batch of light updates per frame with a time budget
        // This ensures we process as many as possible without freezing the frame
        let startTime = performance.now();
        
        // Use a higher budget if currently on the loading screen to clear the queue faster
        let isloading = this.minecraft && this.minecraft.loadingScreen;
        // Increase time budget slightly to clear queue faster during chunk loading
        const MAX_TIME_MS = isloading ? 100 : (this.dimension === -1 ? 12 : 8); 

        let updatesProcessed = 0;
        const MAX_UPDATES_PER_FRAME = isloading ? 3000 : (this.minecraft.fps < 30 ? 100 : 300);

        while (scope.lightUpdateQueue.length > 0 && updatesProcessed < MAX_UPDATES_PER_FRAME) {
            // Check time budget every 20 updates to reduce overhead
            if (updatesProcessed % 20 === 0 && (performance.now() - startTime) > MAX_TIME_MS) {
                break;
            }

            let meta = scope.lightUpdateQueue.shift();
            if (meta) {
                meta.updateBlockLightning(scope);
            }
            updatesProcessed++;
        }

        // Emergency cleanup: if queue is massive, trim it to avoid infinite lag
        if (this.lightUpdateQueue.length > 50000) {
            this.lightUpdateQueue = this.lightUpdateQueue.slice(-10000);
        }

        return scope.lightUpdateQueue.length > 0;
    }

    updateLight(sourceType, x1, y1, z1, x2, y2, z2, notifyNeighbor = true) {
        let centerX = (x2 + x1) / 2;
        let centerZ = (z2 + z1) / 2;

        if (!this.blockExists(centerX, 64, centerZ)) {
            return;
        }

        let size = this.lightUpdateQueue.length;

        if (notifyNeighbor) {
            let max = 4;
            if (max > size) {
                max = size;
            }
            for (let i = 0; i < max; i++) {
                let meta = this.lightUpdateQueue[(this.lightUpdateQueue.length - i - 1)];
                if (meta.type === sourceType && meta.isOutsideOf(x1, y1, z1, x2, y2, z2)) {
                    return;
                }
            }
        }

        let centerChunk = this.getChunkAt(centerX >> 4, centerZ >> 4);
        if (!centerChunk.loaded) {
            return;
        }

        // Skip if section has no blocks
        let section1 = this.getChunkSectionAt(x1 >> 4, y1 >> 4, z1 >> 4);
        let section2 = this.getChunkSectionAt(x2 >> 4, y2 >> 4, z2 >> 4);
        if (section1 === section2 && section1.isEmpty()) {
            return;
        }

        // Add light update region to queue
        // Increased limit to prevent dropping updates during heavy load (e.g. generation)
        if (this.lightUpdateQueue.length < 100000) {
            this.lightUpdateQueue.push(new MetadataChunkBlock(sourceType, x1, y1, z1, x2, y2, z2));
        } else {
            // If queue is absolutely full, we simply stop adding but DO NOT clear the queue.
            // Clearing the queue causes dark shadow artifacts.
            // console.warn("Light update queue full!");
        }
    }

    blockExists(x, y, z) {
        if (y < 0 || y >= World.TOTAL_HEIGHT) {
            return false;
        } else {
            return this.chunkExists(x >> 4, z >> 4);
        }
    }

    chunkExists(chunkX, chunkZ) {
        let index = chunkX + "," + chunkZ;
        let chunk = this.chunks.get(index);
        return typeof chunk !== 'undefined';
    }

    neighborLightPropagationChanged(sourceType, x, y, z, level) {
        if (y < 0 || y > 127) return;
        
        let current = this.getSavedLightValue(sourceType, x, y, z);
        if (current >= level) return; // Optimization: early exit if already bright enough

        if (sourceType === EnumSkyBlock.SKY) {
            if (this.isAboveGround(x, y, z)) {
                level = 15;
            }
        } else if (sourceType === EnumSkyBlock.BLOCK) {
            let typeId = this.getBlockAt(x, y, z);
            if (typeId !== 0) {
                let block = Block.getById(typeId);
                let blockLight = block.getLightValue();
                if (blockLight > level) level = blockLight;
            }
        }

        if (current !== level) {
            this.updateLight(sourceType, x, y, z, x, y, z);
        }
    }

    /**
     * Get the first non-solid block
     */
    getHeightAt(x, z) {
        if (!this.chunkExists(x >> 4, z >> 4)) {
            return 0;
        }
        return this.getChunkAt(x >> 4, z >> 4).getHeightAt(x & 15, z & 15);
    }

    /**
     * Get the highest solid block
     */
    getHighestBlockAt(x, z) {
        if (!this.chunkExists(x >> 4, z >> 4)) {
            return 0;
        }
        return this.getChunkAt(x >> 4, z >> 4).getHighestBlockAt(x & 15, z & 15);
    }

    /**
     * Is the highest solid block or above
     */
    isHighestBlock(x, y, z) {
        let chunk = this.getChunkAt(x >> 4, z >> 4)
        return chunk.isHighestBlock(x & 15, y, z & 15);
    }

    /**
     * Is above the highest solid block
     */
    isAboveGround(x, y, z) {
        let chunk = this.getChunkAt(x >> 4, z >> 4)
        return chunk.isAboveGround(x & 15, y, z & 15);
    }

    getTotalLightAt(x, y, z) {
        if (this.minecraft.player && this.minecraft.player.activeEffects.has("night_vision")) {
            return 15;
        }

        if (y < 0 || y > 127) return 15;
        
        const cx = x >> 4;
        const cz = z >> 4;
        
        let chunk;
        if (this._lastAccessChunk && this._lastAccessChunk.x === cx && this._lastAccessChunk.z === cz) {
            chunk = this._lastAccessChunk;
        } else {
            chunk = this.chunks.get(cx + "," + cz);
            if (chunk) this._lastAccessChunk = chunk;
        }

        if (chunk) {
            return chunk.getSection(y >> 4).getTotalLightAt(x & 15, y & 15, z & 15);
        }
        return 15;
    }

    getSavedLightValue(sourceType, x, y, z) {
        if (y < 0 || y > 127) return sourceType === EnumSkyBlock.SKY ? 15 : 0;
        
        const cx = x >> 4;
        const cz = z >> 4;
        
        let chunk;
        if (this._lastAccessChunk && this._lastAccessChunk.x === cx && this._lastAccessChunk.z === cz) {
            chunk = this._lastAccessChunk;
        } else {
            chunk = this.chunks.get(cx + "," + cz);
            if (chunk) this._lastAccessChunk = chunk;
        }

        if (chunk) {
            return chunk.getSection(y >> 4).getLightAt(sourceType, x & 15, y & 15, z & 15);
        }
        return sourceType === EnumSkyBlock.SKY ? 15 : 0;
    }

    setLightAt(sourceType, x, y, z, lightLevel) {
        if (!this.chunkExists(x >> 4, z >> 4)) {
            return;
        }

        let section = this.getChunkSectionAt(x >> 4, y >> 4, z >> 4)
        section.setLightAt(sourceType, x & 15, y & 15, z & 15, lightLevel);

        // Rebuild chunk
        this.onBlockChanged(x, y, z);
    }

    isSolidBlockAt(x, y, z) {
        let typeId = this.getBlockAt(x, y, z);
        return typeId !== 0 && Block.getById(typeId).isSolid();
    }

    isTranslucentBlockAt(x, y, z) {
        let typeId = this.getBlockAt(x, y, z);
        return typeId === 0 || Block.getById(typeId).isTranslucent();
    }

    tryToCreatePortal(x, y, z) {
        // Attempt X-axis (East-West) portal
        if (this.createPortal(x, y, z, 1, 0)) return true;
        // Attempt Z-axis (North-South) portal
        if (this.createPortal(x, y, z, 0, 1)) return true;
        return false;
    }

    createPortal(x, y, z, dirX, dirZ) {
        // Check for Obsidian frame
        // Width: 2 to 21 blocks
        // Height: 3 to 21 blocks
        // x,y,z is the potential bottom-left or bottom-right air block inside the portal? 
        // We need to find the bottom-most, 'left'-most position of the potential portal AIR.
        
        let width = 0;
        let height = 0;
        const OBSIDIAN = 49;
        const PORTAL = 90;

        // 1. Find bottom of the portal air space
        let bottomY = y;
        while (this.getBlockAt(x, bottomY - 1, z) === 0 && bottomY > 0) {
            bottomY--;
        }
        // Must be sitting on obsidian
        if (this.getBlockAt(x, bottomY - 1, z) !== OBSIDIAN) return false;

        // 2. Find left edge (move negative dir)
        let minX = x;
        let minZ = z;
        while (this.getBlockAt(minX - dirX, bottomY, minZ - dirZ) === 0) {
            minX -= dirX;
            minZ -= dirZ;
            // Limit search to prevent lag or huge portals
            if (Math.abs(minX - x) > 21 || Math.abs(minZ - z) > 21) return false;
        }
        // Left wall must be obsidian
        if (this.getBlockAt(minX - dirX, bottomY, minZ - dirZ) !== OBSIDIAN) return false;

        // 3. Scan width to the right
        let maxX = minX;
        let maxZ = minZ;
        while (this.getBlockAt(maxX, bottomY, maxZ) === 0) {
            // Check if ground below is obsidian
            if (this.getBlockAt(maxX, bottomY - 1, maxZ) !== OBSIDIAN) return false;
            
            maxX += dirX;
            maxZ += dirZ;
            width++;
            if (width > 21) return false;
        }
        // Right wall must be obsidian
        if (this.getBlockAt(maxX, bottomY, maxZ) !== OBSIDIAN) return false;

        if (width < 2) return false;

        // 4. Scan height and verify frame
        // For each column in width
        for (let w = 0; w < width; w++) {
            let cx = minX + w * dirX;
            let cz = minZ + w * dirZ;
            
            // Scan up
            let h = 0;
            while (this.getBlockAt(cx, bottomY + h, cz) === 0) {
                h++;
                if (h > 21) return false;
            }
            
            // Top block must be obsidian
            if (this.getBlockAt(cx, bottomY + h, cz) !== OBSIDIAN) return false;
            
            // Height consistency check
            if (height === 0) height = h;
            else if (height !== h) return false; // Not rectangular
        }

        if (height < 3) return false;

        // 5. Verify side walls (Obsidian columns)
        for (let h = 0; h < height; h++) {
            // Left column (minX - dirX)
            if (this.getBlockAt(minX - dirX, bottomY + h, minZ - dirZ) !== OBSIDIAN) return false;
            // Right column (maxX)
            if (this.getBlockAt(maxX, bottomY + h, maxZ) !== OBSIDIAN) return false;
        }

        // 6. Valid! Fill with portal blocks
        for (let w = 0; w < width; w++) {
            for (let h = 0; h < height; h++) {
                let cx = minX + w * dirX;
                let cz = minZ + w * dirZ;
                let cy = bottomY + h;
                
                this.setBlockAt(cx, cy, cz, PORTAL);
                // Optionally set metadata to indicate axis? (Not strictly needed for rendering simple blocks but useful for collision logic)
                // Meta 1 for X-axis (N/S facing), 2 for Z-axis (E/W facing)
                this.setBlockDataAt(cx, cy, cz, dirX === 1 ? 1 : 2);
            }
        }
        
        // Play sound
        this.minecraft.soundManager.playSound("fire.ignite", x+0.5, y+0.5, z+0.5, 1.0, 1.0);
        // Force rebuild
        if (this.minecraft.worldRenderer) this.minecraft.worldRenderer.flushRebuild = true;

        // Sync with multiplayer
        if (this.minecraft.multiplayer && this.minecraft.multiplayer.connected) {
            // We need to sync all portal blocks.
            // Simplified: just update the one clicked + maybe others?
            // Actually tryToCreatePortal is run locally on click.
            // We should broadcast all changes. 
            // setBlockAt handles individual block broadcasts.
        }

        return true;
    }

    setBlockAt(x, y, z, type, data = 0, silent = false) {
        // Validate bounds to prevent crashes
        if (y < 0 || y >= World.TOTAL_HEIGHT) return;

        let chunk = this.getChunkAt(x >> 4, z >> 4);
        let prevId = chunk.getBlockAt(x & 15, y, z & 15);
        
        // Optimization: pass data directly to setBlockAt to ensure correct meta is 
        // present before onBlockAdded is called (fixes infinite tall grass growth).
        chunk.setBlockAt(x & 15, y, z & 15, type, data);

        // Handle One Block Regeneration if the block was removed (to Air) by any source (Explosion, Command, etc)
        if (type === 0 && this._gameType === 'oneblock' && !this._isRegeneratingOneBlock) {
            const ob = this.oneBlock;
            if (ob && x === ob.pos.x && y === ob.pos.y && z === ob.pos.z) {
                this._isRegeneratingOneBlock = true;
                this.regenerateOneBlock();
                this._isRegeneratingOneBlock = false;
            }
        }

        // If block changed, remove tile entity
        if (prevId !== type) {
            this.removeTileEntity(x, y, z);
        }

        // Sync with multiplayer (ID and Meta) only for local changes
        if (this.minecraft.multiplayer && this.minecraft.multiplayer.connected && !this.minecraft.multiplayer.isProcessingRemoteUpdate) {
            this.minecraft.multiplayer.onBlockChanged(x, y, z, type, data);
        }

        if (silent) return;

        // Rebuild chunk
        this.onBlockChanged(x, y, z);

        // Notify neighbors
        this.notifyNeighborsOfStateChange(x, y, z, type);
    }

    getTileEntity(x, y, z) {
        return this.tileEntities.get(x + "," + y + "," + z);
    }

    setTileEntity(x, y, z, data) {
        this.tileEntities.set(x + "," + y + "," + z, data);
        // Mark chunk as modified when tile entity data changes
        this.onBlockChanged(x, y, z);
        
        // Mark the containing chunk as dirty for persistence
        const chunk = this.getChunkAt(x >> 4, z >> 4);
        if (chunk) chunk.markDirty();
    }

    removeTileEntity(x, y, z) {
        this.tileEntities.delete(x + "," + y + "," + z);
    }

    notifyNeighborsOfStateChange(x, y, z, neighborId) {
        this.notifyBlockChange(x - 1, y, z, neighborId);
        this.notifyBlockChange(x + 1, y, z, neighborId);
        this.notifyBlockChange(x, y - 1, z, neighborId);
        this.notifyBlockChange(x, y + 1, z, neighborId);
        this.notifyBlockChange(x, y, z - 1, neighborId);
        this.notifyBlockChange(x, y, z + 1, neighborId);
    }

    notifyBlockChange(x, y, z, neighborId) {
        let typeId = this.getBlockAt(x, y, z);
        if (typeId !== 0) {
            let block = Block.getById(typeId);
            if (block) {
                block.onNeighborBlockChange(this, x, y, z, neighborId);
            }
        }
    }

    setBlockDataAt(x, y, z, data) {
        this.getChunkAt(x >> 4, z >> 4).setBlockDataAt(x & 15, y, z & 15, data);
        
        // Trigger visual update
        this.onBlockChanged(x, y, z);
        
        // Sync with multiplayer (ID + New Meta)
        if (this.minecraft.multiplayer && this.minecraft.multiplayer.connected) {
            let id = this.getBlockAt(x, y, z);
            this.minecraft.multiplayer.onBlockChanged(x, y, z, id, data);
        }
    }

    getBlockAt(x, y, z) {
        if (y < 0 || y > 127) return 0;
        
        const cx = x >> 4;
        const cz = z >> 4;
        
        if (this._lastAccessChunk && this._lastAccessChunk.x === cx && this._lastAccessChunk.z === cz) {
            return this._lastAccessChunk.getSection(y >> 4).getBlockAt(x & 15, y & 15, z & 15);
        }

        const chunk = this.chunks.get(cx + "," + cz);
        if (chunk) {
            this._lastAccessChunk = chunk;
            return chunk.getSection(y >> 4).getBlockAt(x & 15, y & 15, z & 15);
        }
        return 0;
    }

    getBlockDataAt(x, y, z) {
        if (y < 0 || y > 127) return 0;
        
        const cx = x >> 4;
        const cz = z >> 4;
        
        if (this._lastAccessChunk && this._lastAccessChunk.x === cx && this._lastAccessChunk.z === cz) {
            return this._lastAccessChunk.getSection(y >> 4).getBlockDataAt(x & 15, y & 15, z & 15);
        }

        const chunk = this.chunks.get(cx + "," + cz);
        if (chunk) {
            this._lastAccessChunk = chunk;
            return chunk.getSection(y >> 4).getBlockDataAt(x & 15, y & 15, z & 15);
        }
        return 0;
    }

    getBlockAtFace(x, y, z, face) {
        const tx = x + face.x;
        const ty = y + face.y;
        const tz = z + face.z;
        
        if (ty < 0 || ty > 127) return 0;
        
        const cx = tx >> 4;
        const cz = tz >> 4;
        
        let chunk;
        if (this._lastAccessChunk && this._lastAccessChunk.x === cx && this._lastAccessChunk.z === cz) {
            chunk = this._lastAccessChunk;
        } else {
            chunk = this.chunks.get(cx + "," + cz);
            if (chunk) this._lastAccessChunk = chunk;
        }

        if (chunk) {
            return chunk.getSection(ty >> 4).getBlockAt(tx & 15, ty & 15, tz & 15);
        }
        return 0;
    }

    getChunkSectionAt(chunkX, layerY, chunkZ) {
        return this.getChunkAt(chunkX, chunkZ).getSection(layerY);
    }

    onBlockChanged(x, y, z) {
        this.setModified(x - 1, y - 1, z - 1, x + 1, y + 1, z + 1);
    }

    setModified(minX, minY, minZ, maxX, maxY, maxZ) {
        // To chunk coordinates
        minX = minX >> 4;
        maxX = maxX >> 4;
        minY = minY >> 4;
        maxY = maxY >> 4;
        minZ = minZ >> 4;
        maxZ = maxZ >> 4;

        // Minimum and maximum y
        minY = Math.max(0, minY);
        maxY = Math.min(15, maxY);

        for (let x = minX; x <= maxX; x++) {
            for (let y = minY; y <= maxY; y++) {
                for (let z = minZ; z <= maxZ; z++) {
                    if (this.chunkExists(x, z)) {
                        this.getChunkSectionAt(x, y, z).isModified = true;
                    }
                }
            }
        }
    }

    rayTraceBlocks(from, to, stopOnLiquid = false) {
        let toX = MathHelper.floor(to.x);
        let toY = MathHelper.floor(to.y);
        let toZ = MathHelper.floor(to.z);

        let x = MathHelper.floor(from.x);
        let y = MathHelper.floor(from.y);
        let z = MathHelper.floor(from.z);

        let blockId = this.getBlockAt(x, y, z);
        let block = Block.getById(blockId);

        if (block != null && (block.canInteract() || (stopOnLiquid && block.isLiquid()))) {
            let hit = block.collisionRayTrace(this, x, y, z, from, to);
            if (hit != null) {
                return hit;
            }
        }

        let lastHit = null;

        let counter = 200;
        while (counter-- >= 0) {
            if (x === toX && y === toY && z === toZ) {
                return lastHit;
            }

            let hitX = true;
            let hitY = true;
            let hitZ = true;

            let nearestX1 = 999.0;
            let nearestY1 = 999.0;
            let nearestZ1 = 999.0;

            if (toX > x) {
                nearestX1 = x + 1.0;
            } else if (toX < x) {
                nearestX1 = x;
            } else {
                hitX = false;
            }

            if (toY > y) {
                nearestY1 = y + 1.0;
            } else if (toY < y) {
                nearestY1 = y;
            } else {
                hitY = false;
            }

            if (toZ > z) {
                nearestZ1 = z + 1.0;
            } else if (toZ < z) {
                nearestZ1 = z;
            } else {
                hitZ = false;
            }

            let nearestX = 999.0;
            let nearestY = 999.0;
            let nearestZ = 999.0;

            let diffX = to.x - from.x;
            let diffY = to.y - from.y;
            let diffZ = to.z - from.z;

            if (hitX) {
                nearestX = (nearestX1 - from.x) / diffX;
            }
            if (hitY) {
                nearestY = (nearestY1 - from.y) / diffY;
            }
            if (hitZ) {
                nearestZ = (nearestZ1 - from.z) / diffZ;
            }

            if (nearestX === -0.0) {
                nearestX = -1.0E-4;
            }
            if (nearestY === -0.0) {
                nearestY = -1.0E-4;
            }
            if (nearestZ === -0.0) {
                nearestZ = -1.0E-4;
            }

            let face;
            if (nearestX < nearestY && nearestX < nearestZ) {
                face = toX > x ? EnumBlockFace.WEST : EnumBlockFace.EAST;
                from = new Vector3(nearestX1, from.y + diffY * nearestX, from.z + diffZ * nearestX);
            } else if (nearestY < nearestZ) {
                face = toY > y ? EnumBlockFace.BOTTOM : EnumBlockFace.TOP;
                from = new Vector3(from.x + diffX * nearestY, nearestY1, from.z + diffZ * nearestY);
            } else {
                face = toZ > z ? EnumBlockFace.NORTH : EnumBlockFace.SOUTH;
                from = new Vector3(from.x + diffX * nearestZ, from.y + diffY * nearestZ, nearestZ1);
            }

            x = MathHelper.floor(from.x) - (face === EnumBlockFace.EAST ? 1 : 0);
            y = MathHelper.floor(from.y) - (face === EnumBlockFace.TOP ? 1 : 0);
            z = MathHelper.floor(from.z) - (face === EnumBlockFace.SOUTH ? 1 : 0);

            let blockId = this.getBlockAt(x, y, z);
            let block = Block.getById(blockId);

            if (block != null && (block.canInteract() || (stopOnLiquid && block.isLiquid()))) {
                let hit = block.collisionRayTrace(this, x, y, z, from, to);
                if (hit != null) {
                    return hit;
                }
            }
        }

        return lastHit;
    }

    getCelestialAngle(partialTicks) {
        return MathHelper.calculateCelestialAngle(this.time, partialTicks);
    }

    getTemperature(x, y, z) {
        return 0.75; // TODO implement biomes
    }

    getHumidity(x, y, z) {
        return 0.85; // TODO implement biomes
    }

    getSkyColor(x, z, partialTicks) {
        let angle = this.getCelestialAngle(partialTicks);
        let brightness = Math.cos(angle * 3.141593 * 2.0) * 2.0 + 0.5;

        if (brightness < 0.0) {
            brightness = 0.0;
        }
        if (brightness > 1.0) {
            brightness = 1.0;
        }

        let temperature = this.getTemperature(x, z);
        let rgb = this.getSkyColorByTemp(temperature);

        let red = (rgb >> 16 & 0xff) / 255;
        let green = (rgb >> 8 & 0xff) / 255;
        let blue = (rgb & 0xff) / 255;

        red *= brightness;
        green *= brightness;
        blue *= brightness;

        return new Vector3(red, green, blue);
    }

    getFogColor(partialTicks) {
        let angle = this.getCelestialAngle(partialTicks);
        let rotation = Math.cos(angle * Math.PI * 2.0) * 2.0 + 0.5;
        rotation = MathHelper.clamp(rotation, 0.0, 1.0);

        let x = 0.7529412;
        let y = 0.84705883;
        let z = 1.0;

        x = x * (rotation * 0.94 + 0.06);
        y = y * (rotation * 0.94 + 0.06);
        z = z * (rotation * 0.91 + 0.09);

        return new Vector3(x, y, z);
    }

    getSunriseSunsetColor(partialTicks) {
        let angle = this.getCelestialAngle(partialTicks);
        let rotation = Math.cos(angle * Math.PI * 2.0);

        let min = 0;
        let max = 0.4;

        // Check if rotation is inside of sunrise or sunset
        if (rotation >= -max && rotation <= max) {
            let factor = ((rotation - min) / max) * 0.5 + 0.5;
            let strength = Math.pow(1.0 - (1.0 - Math.sin(factor * Math.PI)) * 0.99, 2);

            // Calculate colors for sunrise and sunset
            return new Vector4(
                factor * 0.3 + 0.7,
                factor * factor * 0.7 + 0.2,
                0.2,
                strength
            );
        } else {
            return null;
        }
    }

    getStarBrightness(partialTicks) {
        let angle = this.getCelestialAngle(partialTicks);
        let rotation = 1.0 - (Math.cos(angle * Math.PI * 2.0) * 2.0 + 0.75);
        rotation = MathHelper.clamp(rotation, 0.0, 1.0);
        return rotation * rotation * 0.5;
    }

    getLightBrightnessForEntity(entity) {
        let level = this.getTotalLightAt(Math.floor(entity.x), Math.floor(entity.y), Math.floor(entity.z));
        return Math.max(level / 15, 0.1);
    }

    getLightBrightness(x, y, z) {
        let level = this.getTotalLightAt(x, y, z);
        // Nether dimension has a higher minimum ambient brightness
        const minBrightness = this.dimension === -1 ? 0.35 : 0.1;
        return Math.max(level / 15, minBrightness);
    }

    getSkyColorByTemp(temperature) {
        temperature /= 3;
        if (temperature < -1) {
            temperature = -1;
        }
        if (temperature > 1.0) {
            temperature = 1.0;
        }
        return MathHelper.hsbToRgb(0.6222222 - temperature * 0.05, 0.5 + temperature * 0.1, 1.0);
    }

    calculateSkylightSubtracted(partialTicks) {
        let angle = this.getCelestialAngle(partialTicks);
        let level = 1.0 - (Math.cos(angle * 3.141593 * 2.0) * 2.0 + 0.5);
        if (level < 0.0) {
            level = 0.0;
        }
        if (level > 1.0) {
            level = 1.0;
        }
        return Math.floor(level * 11);
    }

    addEntity(entity) {
        this.entities.push(entity);
        this.group.add(entity.renderer.group);

        // Multiplayer hook
        if (this.minecraft && this.minecraft.multiplayer && this.minecraft.multiplayer.isHosting) {
            // Only broadcast non-player entities (mobs, items, arrows)
            // Players are handled by presence
            if (entity.constructor.name !== "PlayerEntity" && entity.constructor.name !== "RemotePlayerEntity") {
                this.minecraft.multiplayer.broadcastMobSpawn(entity);
            }
        }
    }

    removeEntityById(id) {
        const index = this.entities.findIndex(e => e.id === id);
        if (index !== -1) {
            const entity = this.entities[index];

            // Spawn smoke particles on mob death (at the end of their death animation)
            if (entity.health <= 0 && entity.deathTime >= 20 && entity.constructor.name !== "PlayerEntity") {
                if (this.minecraft.particleManager) {
                    this.minecraft.particleManager.spawnDeathSmoke(this, entity.x, entity.y, entity.z);
                }
            }

            this.entities.splice(index, 1);
            if (entity.renderer && entity.renderer.group) {
                this.group.remove(entity.renderer.group);
            }

            // Multiplayer hook
            if (this.minecraft && this.minecraft.multiplayer && this.minecraft.multiplayer.isHosting) {
                if (entity.constructor.name !== "PlayerEntity" && entity.constructor.name !== "RemotePlayerEntity") {
                    this.minecraft.multiplayer.broadcastMobRemove(id);
                }
            }
        }
    }

    getEntityById(id) {
        for (let entity of this.entities) {
            if (entity.id === id) {
                return entity;
            }
        }
        return null;
    }

    getSpawn() {
        return this.spawn;
    }

    setSpawn(x, z) {
        let y = this.getHeightAt(x, z);
        this.spawn = new Vector3(x, y + 8, z);
    }

    findSpawn() {
        if (this.worldType === 1) { // Flat
            this.spawn.x = 0;
            this.spawn.z = 0;
            this.spawn.y = this.superflatLayers.reduce((sum, layer) => sum + layer.count, 0);
            return;
        }

        if (this._gameType === 'oneblock') {
            this.spawn.x = 0;
            this.spawn.z = 0;
            this.spawn.y = 66; // Above the block (64)
            return;
        }

        if (this._gameType === 'skyblock') {
            // Bedrock is at y=61, x=7, z=7. 3 blocks above bedrock is y=64.
            this.spawn.x = 7;
            this.spawn.z = 7;
            this.spawn.y = 64; 
            return;
        }

        // Initialize at sea level to start search
        if (this.spawn.y <= 0) {
            this.spawn.y = 64;
        }

        // Ensure the initial chunk is loaded so we can find a surface
        this.getChunkAt(this.spawn.x >> 4, this.spawn.z >> 4);

        // Infinite loop protection for void worlds
        let attempts = 0;
        // Search for a column that is not entirely water (sea level or higher ground)
        while (this.getHighestBlockAt(this.spawn.x, this.spawn.z) < this.generator.seaLevel && attempts < 1000) {
            this.spawn.x += this.random.nextInt(16) - this.random.nextInt(16);
            this.spawn.z += this.random.nextInt(16) - this.random.nextInt(16);
            
            // Force chunk generation for the new point
            this.getChunkAt(this.spawn.x >> 4, this.spawn.z >> 4);
            attempts++;
        }

        // Move spawn to the top-most solid block for this column so player doesn't spawn inside blocks.
        // Use the robust findSafeSpawnY helper which handles both Nether pockets and Overworld surfaces.
        this.spawn.y = this.findSafeSpawnY(Math.floor(this.spawn.x), Math.floor(this.spawn.z), 64);
    }

    getBlockAboveSeaLevel(x, z) {
        let y = this.generator.seaLevel;
        while (this.getBlockAt(x, y + 1, z) !== 0) {
            y++;
        }
        return this.getBlockAt(x, y, z);
    }

    loadSpawnChunks() {
        // Load world data FIRST so generator and world type are correct before any chunks generate
        if (this.savedData) {
            this.loadWorldData(this.savedData);
        }

        // Usar a configuração de chunkLoad (1..100) para carregar região de spawn
        let loadRadius = Math.max(1, Math.min(100, this.minecraft.settings.chunkLoad));
        for (let x = -loadRadius; x <= loadRadius; x++) {
            for (let z = -loadRadius; z <= loadRadius; z++) {
                this.getChunkAt(x + (this.spawn.x >> 4), z + (this.spawn.z >> 4));
            }
        }

        // Place spawn at the topmost solid block for this column (so spawn is not buried)
        let preferredY = this.getHighestBlockAt(this.spawn.x, this.spawn.z) + 1;

        if (this.dimension === -1) {
            // Nether: check safety after loading chunks.
            preferredY = this.findSafeSpawnY(Math.floor(this.spawn.x), Math.floor(this.spawn.z), 64);
        }

        // Only update spawn Y if we found a valid preferred Y, otherwise keep generated default
        if (preferredY > 0) {
             this.spawn.y = preferredY;
        }
    }

    loadWorldData(data) {
        try {
            if (data.gm !== undefined) {
                this.gameMode = data.gm;
            }

            if (data.wt !== undefined) {
                this.worldType = data.wt;
                if (data.sfl) this.superflatLayers = data.sfl;
                // Re-initialize generator to respect the loaded world type (e.g. Flat)
                this.generator = new WorldGenerator(this, this.seed);
            } else if (data.f !== undefined) {
                this.worldType = data.f ? 1 : 0;
                this.generator = new WorldGenerator(this, this.seed);
            }

            if (data.gt !== undefined) {
                this._gameType = data.gt;
            }
            
            if (data.ob) {
                this.oneBlock = data.ob;
            }

            if (data.bonusChest !== undefined) {
                this._bonusChest = data.bonusChest;
            }

            // Load tile entities
            if (data.te) {
                this.tileEntities = new Map();
                for (const key in data.te) {
                    this.tileEntities.set(key, data.te[key]);
                }
            }
            
            if (data.sp) {
                this.spawn.x = data.sp[0];
                this.spawn.y = data.sp[1];
                this.spawn.z = data.sp[2];
            }
            
            if (data.t !== undefined) {
                this.time = data.t;
            }
            
            if (data.c) {
                for (const chunkKey in data.c) {
                    const chunkData = data.c[chunkKey];
                    const [chunkX, chunkZ] = chunkKey.split(',').map(Number);
                    
                    const chunk = this.getChunkAt(chunkX, chunkZ);

                    // Handle new compressed format
                    if (chunkData.p && chunkData.d) {
                        const palette = chunkData.p;
                        const diffBlocks = chunkData.d;

                        for (const blockEntry of diffBlocks) {
                            // Format: [paletteIndex, x, y, z, data] or [paletteIndex, x, y, z, data, count]
                            const paletteIdx = blockEntry[0];
                            const x = blockEntry[1];
                            const y = blockEntry[2];
                            const z = blockEntry[3];
                            const blockData = blockEntry[4];
                            const count = blockEntry[5] || 1;

                            const typeId = palette[paletteIdx];

                            // Apply block (RLE support if count > 1)
                            for (let c = 0; c < count; c++) {
                                chunk.setBlockAt(x, y + c, z, typeId, blockData);
                            }
                        }
                    } else if (Array.isArray(chunkData)) {
                        // Old format fallback
                        for (let i = 0; i < chunkData.length; i++) {
                            const [x, y, z, typeId, blockData] = chunkData[i];
                            chunk.setBlockAt(x & 15, y, z & 15, typeId, blockData || 0);
                        }
                    }

                    // Mark as not dirty after load so it doesn't immediately save
                    chunk.isDirty = false;
                }
            }
            
            if (data.pl && this.minecraft.player) {
                if (data.pl.p) {
                    this.minecraft.player.setPosition(data.pl.p[0], data.pl.p[1], data.pl.p[2]);
                }
                
                // If an exact position was saved, prefer that (preserves sub-block precision)
                if (data.pl.posExact) {
                    const p = data.pl.posExact;
                    this.minecraft.player.x = p[0];
                    this.minecraft.player.y = p[1];
                    this.minecraft.player.z = p[2];
                }

                if (data.pl.r) {
                    this.minecraft.player.rotationYaw = data.pl.r[0];
                    this.minecraft.player.rotationPitch = data.pl.r[1];
                }
                
                if (data.pl.inv) {
                    for (let i = 0; i < data.pl.inv.length && i < this.minecraft.player.inventory.items.length; i++) {
                        this.minecraft.player.inventory.items[i] = {
                            id: data.pl.inv[i][0],
                            count: data.pl.inv[i][1],
                            damage: data.pl.inv[i][2] || 0,
                            tag: data.pl.inv[i][3] || {}
                        };
                    }
                    if (data.pl.sel !== undefined) {
                        this.minecraft.player.inventory.selectedSlotIndex = data.pl.sel;
                    }
                }
                
                // Load remote player data
                if (data.pd) {
                    this.playerData = data.pd;
                }
            }
        } catch (e) {
            console.error("Failed to load world data:", e);
        }
    }

    saveWorldData() {
        return new Promise((resolve) => {
            try {
                // Start with the existing saved chunks to prevent data loss of unloaded chunks
                const finalChunks = (this.savedData && this.savedData.c) ? {...this.savedData.c} : {};
                
                // Identify chunks that need saving (modified/dirty)
                const chunksToProcess = Array.from(this.chunks.values()).filter(c => c.loaded && c.isDirty);
                let i = 0;
                const BATCH_SIZE = 5;

                const processChunk = () => {
                    if (i >= chunksToProcess.length) {
                        finalizeSave();
                        return;
                    }

                    const batchEnd = Math.min(i + BATCH_SIZE, chunksToProcess.length);
                    for (let batchIdx = i; batchIdx < batchEnd; batchIdx++) {
                        const chunk = chunksToProcess[batchIdx];

                        // Compress the chunk data
                        const chunkData = this.compressChunk(chunk);

                        // Update final chunk map
                        if (chunkData) {
                            finalChunks[chunk.x + "," + chunk.z] = chunkData;
                        }
                    }
                    
                    i = batchEnd;
                    
                    if (this.minecraft.loadingScreen && this.minecraft.loadingScreen.isSaving) {
                        const progress = i / chunksToProcess.length;
                        this.minecraft.loadingScreen.setProgress(progress);
                    }
                    
                    setTimeout(processChunk, 0);
                };

                const finalizeSave = () => {
                    const playerData = this.minecraft.player ? {
                        p: [this.minecraft.player.x, this.minecraft.player.y, this.minecraft.player.z],
                        posExact: [parseFloat(this.minecraft.player.x.toFixed(6)), parseFloat(this.minecraft.player.y.toFixed(6)), parseFloat(this.minecraft.player.z.toFixed(6))],
                        r: [this.minecraft.player.rotationYaw, this.minecraft.player.rotationPitch],
                        inv: this.minecraft.player.inventory.items.map(item => [item.id, item.count, item.damage, item.tag]), 
                        sel: this.minecraft.player.inventory.selectedSlotIndex
                    } : null;

                    const worldData = {
                        n: this.name,
                        s: this.seed.toString(),
                        wt: this.worldType,
                        sfl: this.superflatLayers,
                        gm: this.gameMode,
                        gt: this._gameType, // Save game type
                        ob: this.oneBlock, // Save One Block state
                        sp: [this.spawn.x, this.spawn.y, this.spawn.z],
                        t: this.time,
                        c: finalChunks,
                        te: Object.fromEntries(this.tileEntities), // Persist command block/chest data
                        pl: playerData,
                        pd: this.playerData, // Save remote player data
                        lp: Date.now(),
                        bonusChest: this._bonusChest
                    };

                    // Update local cache of saved data
                    this.savedData = worldData;

                    // Mark chunks as clean
                    chunksToProcess.forEach(c => c.isDirty = false);

                    if (!this.worldId) {
                        console.error("Cannot save world without a worldId!");
                        resolve({ success: false, error: "Missing worldId", data: worldData });
                        return;
                    }
                    const worldId = this.worldId;

                    import("./storage/WorldStorage.js").then(module => {
                        const WorldStorage = module.default;
                        WorldStorage.saveWorld(worldId, worldData).then(() => {
                            resolve({ success: true });
                        }).catch(err => {
                            console.error("Storage error during save:", err);
                            resolve({ success: false, error: err, data: worldData });
                        });
                    });
                };

                // Start processing
                setTimeout(processChunk, 0);

            } catch (e) {
                console.error("Failed to prepare save:", e);
                resolve({ success: false, error: e });
            }
        });
    }

    regenerateOneBlock() {
        if (this._gameType !== 'oneblock') return;

        const pos = this.oneBlock.pos;
        this.oneBlock.mined++;

        // Update Phase
        let currentPhaseIdx = this.oneBlock.phase;
        const phases = this.oneBlockPhases;
        
        // Check if we reached next phase
        if (currentPhaseIdx < phases.length - 1) {
            if (this.oneBlock.mined >= phases[currentPhaseIdx + 1].threshold) {
                this.oneBlock.phase++;
                currentPhaseIdx++;
                this.minecraft.addMessageToChat("§a[One Block] Advanced to " + phases[currentPhaseIdx].name + " Phase!");
                this.minecraft.soundManager.playSound("random.levelup", pos.x, pos.y, pos.z, 1.0, 1.0);
            }
        }

        const phase = phases[currentPhaseIdx];
        
        // Determine next block
        let nextBlockId = 3; // Default Dirt
        if (phase.blocks && phase.blocks.length > 0) {
            nextBlockId = phase.blocks[this.random.nextInt(phase.blocks.length)];
        }

        // 5% Chance for Chest
        const isChest = this.random.nextFloat() < 0.05;
        if (isChest && phase.items && phase.items.length > 0) {
            nextBlockId = BlockRegistry.CHEST.getId();
        }

        // 3% Chance for Mob (if not chest)
        const isMob = !isChest && this.random.nextFloat() < 0.03;

        // Place Block
        // Delay slightly to visualize break? No, instant replacement is key to the mode.
        // Use setBlockAt directly but ensure we clear any tile entity first if needed.
        this.setBlockAt(pos.x, pos.y, pos.z, nextBlockId);

        // Particles for spawn effect?
        this.minecraft.particleManager.spawnBlockBreakParticles(this, pos.x, pos.y + 1, pos.z, Block.getById(nextBlockId));

        // Fill Chest
        if (isChest) {
            const items = new Array(27).fill(null).map(() => ({ id: 0, count: 0, damage: 0, tag: {} }));
            // Mix of blocks and items for a richer chest contents similar to village loot
            const lootPool = [...phase.blocks, ...phase.items];
            const count = 6 + this.random.nextInt(10); 
            
            for (let i = 0; i < count; i++) {
                const itemId = lootPool[this.random.nextInt(lootPool.length)];
                if (itemId === 0) continue;
                
                const block = Block.getById(itemId);
                const isStackable = block ? block.maxStackSize > 1 : true;
                const amount = isStackable ? (1 + this.random.nextInt(15)) : 1;
                
                // Find random slot
                let slot = this.random.nextInt(27);
                let attempts = 0;
                while (items[slot].id !== 0 && attempts < 27) {
                    slot = (slot + 1) % 27;
                    attempts++;
                }
                items[slot] = { id: itemId, count: amount, damage: 0, tag: {} };
            }
            const teData = { items: items };
            this.setTileEntity(pos.x, pos.y, pos.z, teData);

            // Sync tile entity to multiplayer clients if hosting
            if (this.minecraft.multiplayer && this.minecraft.multiplayer.isHosting) {
                this.minecraft.multiplayer.broadcast({
                    type: "tile_entity_sync",
                    x: pos.x, y: pos.y, z: pos.z,
                    data: teData
                });
            }
        }

        // Spawn Mob
        if (isMob && phase.mobs && phase.mobs.length > 0) {
            const mobName = phase.mobs[this.random.nextInt(phase.mobs.length)];
            // Map string to class in Multiplayer.js map? Or simpler map here.
            // We need to import classes or use a registry. 
            // We can use the Multiplayer.js map if we import it, or just hardcode a simple lookup or use existing imports.
            // World.js imports EntityZombie etc.
            
            let MobClass = null;
            switch(mobName) {
                case "EntityCow": MobClass = EntityCow; break;
                case "EntityPig": MobClass = EntityPig; break;
                case "EntityChicken": MobClass = EntityChicken; break;
                case "EntitySheep": MobClass = EntitySheep; break;
                case "EntityZombie": MobClass = EntityZombie; break;
                case "EntitySkeleton": MobClass = EntitySkeleton; break;
                case "EntityCreeper": MobClass = EntityCreeper; break;
                case "EntitySnowZombie": MobClass = EntitySnowZombie; break;
                case "EntitySnowGolem": MobClass = EntitySnowGolem; break;
                case "EntityHusk": MobClass = EntityHusk; break;
            }

            if (MobClass) {
                const entity = new MobClass(this.minecraft, this);
                entity.setPosition(pos.x + 0.5, pos.y + 1.1, pos.z + 0.5);
                this.addEntity(entity);
            }
        }
    }

    compressChunk(chunk) {
        // Build palette of unique blocks
        const palette = [];
        const paletteMap = new Map();
        const blocks = [];

        for (let x = 0; x < 16; x++) {
            for (let y = 0; y < 128; y++) {
                for (let z = 0; z < 16; z++) {
                    const typeId = chunk.getBlockAt(x, y, z);
                    const data = chunk.getBlockDataAt(x, y, z);

                    // Add to palette if not present
                    if (!paletteMap.has(typeId)) {
                        paletteMap.set(typeId, palette.length);
                        palette.push(typeId);
                    }
                    
                    // Store as: paletteIndex, x, y, z, data
                    blocks.push([paletteMap.get(typeId), x, y, z, data]);
                }
            }
        }

        if (blocks.length === 0) return null;

        // Simple RLE compression on blocks runs
        const compressed = [];
        let prev = null;
        let count = 0;

        for (const block of blocks) {
            // To compress effectively, we only care about consecutive identical blocks in the sequence
            // But coordinates x,y,z change every time, so standard "prev === key" won't work with coords in the key.
            // Optimization: We don't need to save x,y,z if we save ALL blocks in order (0..32767).
            // loadWorldData needs to know we are saving a full dense array now, or we stick to the sparse format 
            // but just save everything.
            // Saving everything in sparse format [p,x,y,z,d] is wasteful.
            // Let's switch to a dense RLE format: [paletteIndex, data, count]
            // The loader needs to handle this.
            // Wait, loadWorldData expects `[paletteIndex, x, y, z, data, count]`.
            // If we want to keep compatibility with the existing loader logic without changing it too much:
            // The loader iterates `diffBlocks` and does `chunk.setBlockAt(x, y + c, z, typeId, blockData)`.
            // It assumes `y` increments if `count > 1`.
            // Our loop is x, then y, then z.
            // Let's optimize the loop order to be vertical (y inner) so RLE works with the loader's expectation!
            
            // Re-loop: x, z, y to match loader's RLE capability (y+c)
        }
        
        // Reset
        const rleBlocks = [];
        
        for (let x = 0; x < 16; x++) {
            for (let z = 0; z < 16; z++) {
                let currentRun = null;
                
                for (let y = 0; y < 128; y++) {
                    const typeId = chunk.getBlockAt(x, y, z);
                    const data = chunk.getBlockDataAt(x, y, z);

                    if (!paletteMap.has(typeId)) {
                        paletteMap.set(typeId, palette.length);
                        palette.push(typeId);
                    }
                    const pIdx = paletteMap.get(typeId);
                    
                    if (currentRun && currentRun.pIdx === pIdx && currentRun.data === data) {
                        currentRun.count++;
                    } else {
                        if (currentRun) {
                            // Push previous run
                            rleBlocks.push([currentRun.pIdx, currentRun.x, currentRun.y, currentRun.z, currentRun.data, currentRun.count]);
                        }
                        // Start new run
                        currentRun = { pIdx, x, y, z, data, count: 1 };
                    }
                }
                // Push last run of the column
                if (currentRun) {
                    rleBlocks.push([currentRun.pIdx, currentRun.x, currentRun.y, currentRun.z, currentRun.data, currentRun.count]);
                }
            }
        }

        return {p: palette, d: rleBlocks};
    }
    
    // Helper to find safe spawn Y in dimensions where surface finding is complex (Nether)
    garbageCollectChunks() {
        const player = this.minecraft.player;
        const viewDistance = this.minecraft.settings.viewDistance + 2; // Buffer to prevent thrashing
        const playerChunkX = Math.floor(player.x) >> 4;
        const playerChunkZ = Math.floor(player.z) >> 4;

        for (const [index, chunk] of this.chunks) {
            const dx = Math.abs(chunk.x - playerChunkX);
            const dz = Math.abs(chunk.z - playerChunkZ);

            if (dx > viewDistance || dz > viewDistance) {
                // Remove from scene
                this.group.remove(chunk.group);
                // Unload resources
                chunk.unload();
                // Remove from map
                this.chunks.delete(index);
            }
        }
        
        // Clear access cache if it's pointing to a removed chunk
        this._lastAccessChunk = null;
    }

    findSafeSpawnY(x, z, preferredY) {
        const chunkX = x >> 4;
        const chunkZ = z >> 4;
        
        // Ensure the central chunk is loaded synchronously
        this.getChunkAt(chunkX, chunkZ);

        const isSolid = (i) => {
            const b = Block.getById(i);
            return i !== 0 && b && b.isSolid() && !b.isLiquid();
        };
        
        // Start search high. 125 is safe max (leave room for bedrock top)
        let foundSafeY = -1;
        
        // Search from Y=125 down to 10. Prioritize finding an air pocket.
        for (let y = 125; y >= 10; y--) {
            const id = this.getBlockAt(x, y, z);
            const id1 = this.getBlockAt(x, y + 1, z);
            
            // Criteria: 2 blocks of air (y and y+1)
            if (id === 0 && id1 === 0) {
                 // Check if the block below (y-1) is solid ground or liquid (lava sea level)
                 const belowId = this.getBlockAt(x, y - 1, z);

                 if (this.dimension === -1) { // Nether
                      // Prefer spawning above solid ground (Netherrack)
                      if (isSolid(belowId)) {
                           foundSafeY = y;
                           break; 
                      }
                      // Check for lava sea level (ID 10) below if above floor
                      if (y >= 32 && (belowId === 10 || belowId === 11)) {
                          foundSafeY = y;
                          break;
                      }
                 } else { // Overworld
                     // Must be standing on something solid or below sea level
                     if (isSolid(belowId) || y <= this.generator.seaLevel) {
                         foundSafeY = y;
                         break;
                     }
                 }
            }
        }
        
        // Fallback: If no ideal spot was found, prioritize the area around 64 or whatever preferredY suggests,
        // making sure there is air above. If nothing is safe, return 64.
        if (foundSafeY === -1) {
            for (let y = 125; y >= 10; y--) {
                 if (this.getBlockAt(x, y, z) === 0 && this.getBlockAt(x, y+1, z) === 0) {
                     foundSafeY = y;
                     break;
                 }
            }
        }

        // Return the safe air position, or fallback to preferredY (64) if entirely submerged/stuck
        return foundSafeY > 0 ? foundSafeY : preferredY;
    }

    buildPortal(x, y, z) {
        const OBSIDIAN = 49;
        const PORTAL = 90;
        
        // Frame: 4x5 obsidian
        for (let i = -1; i <= 2; i++) {
            for (let j = -1; j <= 3; j++) {
                let isFrame = (i === -1 || i === 2 || j === -1 || j === 3);
                let blockId = isFrame ? OBSIDIAN : PORTAL;
                this.setBlockAt(x + i, y + j, z, blockId);
                if (!isFrame) {
                    this.setBlockDataAt(x + i, y + j, z, 2); // Z-axis portal
                }
            }
        }
        
        // Platform if floating (Nether spawn)
        for (let i = -2; i <= 3; i++) {
            for (let k = -2; k <= 2; k++) {
                if (this.getBlockAt(x + i, y - 2, z + k) === 0) {
                    this.setBlockAt(x + i, y - 2, z + k, OBSIDIAN);
                }
            }
        }
        
        // Clear space
        for (let i = -1; i <= 2; i++) {
            for (let j = 0; j <= 2; j++) {
                for (let k = -1; k <= 1; k++) {
                    if (k === 0) continue; // Don't clear portal itself
                    this.setBlockAt(x + i, y + j, z + k, 0);
                }
            }
        }
    }
}