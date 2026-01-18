import Timer from "../util/Timer.js";
import GameSettings from "./GameSettings.js";
import GameWindow from "./GameWindow.js";
import WorldRenderer from "./render/WorldRenderer.js";
import ScreenRenderer from "./render/gui/ScreenRenderer.js";
import IngameOverlay from "./gui/IngameOverlay.js";
import PlayerEntity from "./entity/PlayerEntity.js";
import SoundManager from "./sound/SoundManager.js";
import Block from "./world/block/Block.js";
import BoundingBox from "../util/BoundingBox.js";
import EnumBlockFace from "../util/EnumBlockFace.js";
import {BlockRegistry} from "./world/block/BlockRegistry.js";
import FontRenderer from "./render/gui/FontRenderer.js";
import GrassColorizer from "./render/GrassColorizer.js";
import GuiMainMenu from "./gui/screens/GuiMainMenu.js";
import GuiNotice from "./gui/screens/GuiNotice.js";
import GuiIngameMenu from "./gui/screens/GuiIngameMenu.js";
import GuiLoadingScreen from "./gui/screens/GuiLoadingScreen.js";
import GuiCreateWorld from "./gui/screens/GuiCreateWorld.js";
import * as THREE from "three";
import GuiInventory from "./gui/screens/GuiInventory.js";
import GuiCraftingTable from "./gui/screens/GuiCraftingTable.js";
import { getBlockBreakTime, canHarvestBlock } from "./world/block/BlockBreakTimes.js";
import ItemRenderer from "./render/gui/ItemRenderer.js";
import DroppedItem from "./entity/DroppedItem.js";
import Multiplayer from "../../../../../Multiplayer.js";
import CommandHandler from "./command/CommandHandler.js";
import GuiChat from "./gui/screens/GuiChat.js";
import EntityArrow from "./entity/EntityArrow.js";
import EntitySnowball from "./entity/EntitySnowball.js";
import EntityEnderPearl from "./entity/EntityEnderPearl.js";
import EntityFishHook from "./entity/EntityFishHook.js";
import AchievementManager from "./gui/achievement/AchievementManager.js";
import ParticleManager from "../../../../../BlockParticles.js";
import { NetherWorld } from "../../../../../Nether.js";
import { EndWorld } from "../../../../../End.js";
import BlockRenderType from "../util/BlockRenderType.js";

export default class Minecraft {

    static VERSION = "Beta 0.9.8"
    static URL_WEBSIM = "https://websim.ai";

    /**
     * Create Minecraft instance and render it on a canvas
     */
    constructor(canvasWrapperId, resources) {
        this.resources = resources;
        // Keep a copy of original image resources so disabling low mode can restore them immediately
        this.originalResources = {};
        for (const k in resources) { this.originalResources[k] = resources[k]; }
        
        // Texture Cache to prevent creating duplicate Three.js textures
        this._threeTextureCache = new Map();

        this.currentScreen = null;
        this.loadingScreen = null;
        this.world = null;
        this.player = null;

        this.fps = 0;

        // Tick timer (usar 60 TPS para animações e gameplay conforme solicitado)
        this.timer = new Timer(20);

        this.settings = new GameSettings();
        this.settings.load();

        // Bow pull state
        this.bowPullDuration = 0;

        // Title state
        this.titleState = {
            mainTitle: "",
            subTitle: "",
            actionBar: "",
            mainColor: 0xFFFFFF,
            subColor: 0xFFFFFF,
            actionColor: 0xFFFFFF,
            startTime: 0,
            endTime: 0,
            fadeIn: 500,
            stay: 3000,
            fadeOut: 500
        };
        this.snowballThrowTimer = 0;
        this.enderPearlThrowTimer = 0;

        // Dev tools transform state for items (pickaxe)
        // Updated defaults to be lower on screen
        this.devTools = {
            mode: "item", // "item", "block", "eating"
            item: { x: 2.33, y: 0.02, z: 4.49, rotationX: 0.75, rotationY: 4.06, rotationZ: 5.44, scale: 20.10 },
            block: { x: 0.20, y: -4.17, z: 1.92, rotationX: -0.03, rotationY: 0.86, rotationZ: 0.00, scale: 10.0 },
            eating: { x: 0.00, y: -0.17, z: -0.48, rotationX: 0.06, rotationY: 3.14, rotationZ: 0.17, scale: 2.50 }
        };

        // Load saved dev tools if available
        try {
            const savedDev = localStorage.getItem('mc_dev_tools');
            if (savedDev) {
                const parsed = JSON.parse(savedDev);
                // Merge into existing to handle schema changes gracefully
                for (let mode in parsed) {
                    if (this.devTools[mode]) Object.assign(this.devTools[mode], parsed[mode]);
                }
            }
        } catch (e) {}

        // Apply saved skin if it exists in resources
        if (this.settings.skin && this.resources[this.settings.skin]) {
            this.resources['char.png'] = this.resources[this.settings.skin];
        }

        // Storage for commands/UI
        this.storage = {};

        // Render distance stabilization
        this.originalViewDistance = -1;
        this.stabilityTimer = 0;

        // Breaking block state
        this.isLeftMouseDown = false;
        this.isRightMouseDown = false;
        this.currentBreakingBlockPos = null;
        this.breakingProgress = 0;
        // Hit effect cooldown (ticks). While >0 we wait before next hit sound.
        this.breakHitCooldown = 0;

        // Autosave timer
        this.autosaveTimer = 0;

        // Crash detection
        this.lowFpsTimer = 0;

        // Controller state
        this.usingControllerCursor = false;
        this.controllerActive = false;
        this.controllerMineHoldTimer = 0;
        this.controllerPlaceHoldTimer = 0;
        this.creativeBreakCooldown = 0;

        // Persistent HUD elements (id -> layout)
        this.hudElements = new Map();

        // Modded structures for world generation
        this.moddedStructures = [];
        
        // Store worlds for dimension switching
        this.overworld = null;
        this.netherWorld = null;

        // Create window and world renderer
        this.window = new GameWindow(this, canvasWrapperId);

        // Create renderers
        this.worldRenderer = new WorldRenderer(this, this.window);
        this.screenRenderer = new ScreenRenderer(this, this.window);
        this.itemRenderer = new ItemRenderer(this, this.window);

        // Create current screen and overlay
        this.ingameOverlay = new IngameOverlay(this, this.window);

        this.frames = 0;
        this.lastTime = Date.now();

        // Create all blocks
        BlockRegistry.create();

        // Create font renderer
        this.fontRenderer = new FontRenderer(this);

        // Grass colorizer
        this.grassColorizer = new GrassColorizer(this);

        // Update window size
        this.itemRenderer.initialize();
        this.window.updateWindowSize();

        // Create sound manager
        this.soundManager = new SoundManager();

        // Initialize Multiplayer
        this.multiplayer = new Multiplayer(this);

        // Initialize Command Handler
        this.commandHandler = new CommandHandler(this);

        // Load Mods
        this.loadActiveMods();

        // Initialize Achievement Manager
        this.achievementManager = new AchievementManager(this);

        // Initialize Particle Manager
        this.particleManager = new ParticleManager(this);
        this.worldRenderer.scene.add(this.particleManager.group);

        this.displayScreen(new GuiNotice(new GuiMainMenu()));

        // Initialize
        this.init();
    }

    init() {
        // Start render loop
        this.running = true;
        this.requestNextFrame();

        // Hide splash background
        const bg = document.getElementById('background');
        if (bg) bg.style.display = 'none';
    }

    loadWorld(world) {
        if (world === null) {
            this.worldRenderer.reset();

            this.world.chunks.clear();
            this.world = null;
            this.player = null;
            this.loadingScreen = null;
            this.displayScreen(new GuiMainMenu());
        } else {
            // Display loading screen
            this.loadingScreen = new GuiLoadingScreen();
            this.loadingScreen.setTitle("Generating terrain...");
            this.displayScreen(this.loadingScreen);

            // Create world
            this.world = world;
            this.worldRenderer.scene.add(this.world.group);

            // Handle render distance stabilization: force 2 initially to ensure smooth loading
            if (this.originalViewDistance === -1) {
                this.originalViewDistance = this.settings.viewDistance;
                // Only force to 2 if the user's setting is actually higher
                if (this.originalViewDistance > 2) {
                    this.settings.viewDistance = 2;
                    this.stabilityTimer = 0;
                } else {
                    this.originalViewDistance = -1;
                }
            }

            // Create player
            this.player = new PlayerEntity(this, this.world);
            // Set username for rendering
            if (typeof window !== "undefined" && window.websim && window.websim.user) {
                this.player.username = window.websim.user.username;
            } else {
                this.player.username = "Player";
            }
            this.world.addEntity(this.player);

            // Load world data first to set correct generator/worldType/spawn coords
            let hasSavedPlayer = false;
            if (this.world.savedData) {
                this.world.loadWorldData(this.world.savedData);
                if (this.world.savedData.pl) hasSavedPlayer = true;
            }

            // Load spawn chunks and respawn player
            if (!hasSavedPlayer) {
                this.world.findSpawn();
                this.world.loadSpawnChunks();
                this.player.respawn(); // Respawn to loaded or found spawn
            } else {
                this.world.loadSpawnChunks();
            }

            // Save Overworld reference
            if (this.world.dimension === 0) {
                this.overworld = this.world;
            } else {
                // Loaded directly into another dimension?
                if (this.world.dimension === -1) this.netherWorld = this.world;
            }

            // If world requested a bonus chest, place it near spawn (within 8 blocks)
            try {
                // Skip standard bonus chest logic if Skyblock (handled by WorldGenerator)
                if (this.world && this.world._bonusChest && this.world._gameType !== 'skyblock') {
                    const sp = this.world.getSpawn();
                    let sx = Math.floor(sp.x);
                    let sz = Math.floor(sp.z);
                    // search random positions within radius 8; prefer top-most safe spot
                    let placed = false;
                    for (let attempt = 0; attempt < 64 && !placed; attempt++) {
                        const rx = sx + Math.floor((Math.random() * 17) - 8);
                        const rz = sz + Math.floor((Math.random() * 17) - 8);
                        const ryTop = this.world.getHighestBlockAt(rx, rz) + 1;
                        // ensure space above is free
                        if (this.world.getBlockAt(rx, ryTop, rz) === 0 && this.world.getBlockAt(rx, ryTop + 1, rz) === 0) {
                            // place chest at rx,ryTop,rz
                            const chestId = BlockRegistry.CHEST.getId();
                            this.world.setBlockAt(rx, ryTop, rz, chestId);
                            // Build small 1-block pedestal/4 torches around it
                            const TORCH_ID = BlockRegistry.TORCH.getId();
                            const dirs = [[1,0],[ -1,0],[0,1],[0,-1]];
                            for (const d of dirs) {
                                const bx = rx + d[0];
                                const bz = rz + d[1];
                                const by = ryTop;
                                if (this.world.getBlockAt(bx, by, bz) === 0) {
                                    this.world.setBlockAt(bx, by, bz, TORCH_ID);
                                }
                            }

                            // Prepare chest contents (array of 27 slots)
                            const items = new Array(27).fill(null).map(() => ({id:0,count:0}));
                            // 2-5 sticks
                            const sticks = 2 + Math.floor(Math.random() * 4);
                            items[0] = {id: 280, count: sticks};
                            // 2-4 logs
                            const logs = 2 + Math.floor(Math.random() * 3);
                            items[1] = {id: 17, count: logs};
                            // 2-7 planks
                            const planks = 2 + Math.floor(Math.random() * 6);
                            items[2] = {id: 5, count: planks};
                            // 75% chance wooden pickaxe or axe (random pickaxe/axe)
                            if (Math.random() < 0.75) {
                                const tool = Math.random() < 0.5 ? 270 : 271;
                                items[3] = {id: tool, count: 1};
                            }
                            // 20% chance for a stone pickaxe or axe (additional)
                            if (Math.random() < 0.20) {
                                const tool = Math.random() < 0.5 ? 274 : 275;
                                // put in next available slot if occupied
                                let idx = 4;
                                while (idx < 27 && items[idx].id !== 0) idx++;
                                if (idx < 27) items[idx] = {id: tool, count: 1};
                            }

                            // 70% chance for a sapling
                            if (Math.random() < 0.70) {
                                let idx = 0;
                                while (idx < 27 && items[idx].id !== 0) idx++;
                                if (idx < 27) items[idx] = {id: 400, count: 1}; // Oak Sapling
                            }

                            // Save tile entity
                            this.world.setTileEntity(rx, ryTop, rz, { items: items });

                            // Ensure visual rebuild
                            if (this.worldRenderer) this.worldRenderer.flushRebuild = true;

                            placed = true;
                        }
                    }
                }
            } catch (e) {
                console.warn("Failed to place bonus chest:", e);
            }
        }

        // Give Starting Map if enabled
        if (this.world && this.world._startingMap) {
            if (this.player && this.player.inventory) {
                // Add Empty Map (ID 358) or Filled Map? 
                // Using 358 (BlockRegistry.MAP) which initializes itself on first update/render
                this.player.inventory.addItem(358, 1);
            }
        }
    }

    switchDimension(targetDimId = null) {
        if (!this.player) return;
        
        // Display loading screen
        this.loadingScreen = new GuiLoadingScreen();
        this.loadingScreen.setTitle("Entering Dimension...");
        this.displayScreen(this.loadingScreen);
        
        // Delay to allow render
        setTimeout(() => {
            let targetWorld;
            
            // Determine target
            let nextDim = targetDimId;
            if (nextDim === null) {
                // Default toggle between Overworld and Nether
                nextDim = this.world.dimension === 0 ? -1 : 0;
            }

            if (nextDim === -1) { // Nether
                if (!this.netherWorld) this.netherWorld = new NetherWorld(this, this.world.seed);
                targetWorld = this.netherWorld;
                if (this.world.dimension === 0) {
                    this.player.x /= 8;
                    this.player.z /= 8;
                }
                this.player.y = 64; 
            } else if (nextDim === 1) { // End
                if (!this.endWorld) this.endWorld = new EndWorld(this, this.world.seed);
                targetWorld = this.endWorld;
                this.player.x = 0;
                this.player.z = 0;
                this.player.y = 66;
            } else { // Overworld
                targetWorld = this.overworld;
                if (this.world.dimension === -1) {
                    this.player.x *= 8;
                    this.player.z *= 8;
                } else if (this.world.dimension === 1) {
                    // Returning from end
                    this.player.x = this.spawn.x;
                    this.player.z = this.spawn.z;
                }
            }
            
            // Switch world instance
            this.worldRenderer.reset(); // Clear old meshes
            this.world = targetWorld;
            this.worldRenderer.scene.add(this.world.group);
            
            // Transfer player
            this.player.world = targetWorld;
            // Re-add to new world list
            this.world.entities = [];
            this.world.addEntity(this.player);
            
            // --- Determine safe Y position after switching world object ---
            let newX = Math.floor(this.player.x);
            let newZ = Math.floor(this.player.z);
            let preferredY = this.world.dimension === -1 ? 64 : this.world.generator.seaLevel + 10;
            
            // Find safe spawn Y, implicitly loading surrounding chunks if necessary
            let spawnY = this.world.findSafeSpawnY(newX, newZ, preferredY);
            this.player.y = spawnY;
            
            // Ensure not stuck in wall (if previous logic failed)
            let currentBlockId = this.world.getBlockAt(newX, Math.floor(this.player.y), newZ);
            let block = Block.getById(currentBlockId);

            if (currentBlockId !== 0 && block && block.isSolid()) {
                // Last resort: Teleport up 5 blocks if stuck
                this.player.y += 5;
            }
            
            // Create a return portal at the arrival location
            if (this.world.dimension === -1) { // Entering Nether
                this.world.buildPortal(Math.floor(this.player.x), Math.floor(this.player.y), Math.floor(this.player.z));
            }

            // Refresh renderer references
            this.worldRenderer.blockRenderer.worldRenderer = this.worldRenderer; // Refresh ref just in case
            this.worldRenderer.rebuildAll();
            
            // Clear portal timer so we don't immediately switch back
            this.player.timeInPortal = 0;
            this.player.inPortal = false;
            
            this.displayScreen(null); // Close loading
            
            // Trigger achievement?
            if (targetWorld.dimension === -1) {
                // "We Need to Go Deeper"
                this.achievementManager.grant('intothenether');
            }
        }, 100);
    }

    hasInGameFocus() {
        // Allow controller focus even if mouse isn't locked (essential for gamepad play)
        return (this.window.mouseLocked || this.controllerActive) && this.currentScreen === null;
    }

    isInGame() {
        return this.world !== null && this.worldRenderer !== null && this.player !== null;
    }

    requestNextFrame() {
        requestAnimationFrame(() => {
            if (this.running) {
                this.requestNextFrame();
                
                const now = performance.now();
                if (!this._lastFrameTime) this._lastFrameTime = now;
                const elapsed = now - this._lastFrameTime;
                const fpsCap = this.settings.fpsCap;
                const interval = 1000 / fpsCap;

                if (fpsCap >= 121 || elapsed >= interval) {
                    this._lastFrameTime = now - (elapsed % interval);
                    this.onLoop();
                }
            } else {
                this.window.close();
            }
        });
    }

    onLoop() {
        // 1. Poll input as early as possible (Structure: Input -> Sim -> Render)
        this.inputLatencyStart = performance.now();
        this.pollInput();

        // 2. Update the timer
        this.timer.advanceTime();

        // 3. Call the tick to reach updates 20 per seconds (Simulation)
        for (let i = 0; i < this.timer.ticks; i++) {
            this.onTick();
        }

        // 4. Render the game
        this.onRender(this.timer.partialTicks);

        // Increase rendered frame
        this.frames++;

        // Loop if a second passed
        while (Date.now() >= this.lastTime + 1000) {
            this.fps = this.frames;
            this.lastTime += 1000;
            this.frames = 0;


        }
    }

    pollInput() {
        // Process controller
        this.pollControllerTick();
        this.pollControllerRender();

        // Process mouse movement immediately
        if (this.isInGame() && !this.isPaused() && this.hasInGameFocus()) {
            this.player.turn(this.window.mouseMotionX, this.window.mouseMotionY);
            this.window.mouseMotionX = 0;
            this.window.mouseMotionY = 0;
        }
    }

    onRender(partialTicks) {
        // Mark render start for latency measurement
        this.renderTimestamp = performance.now();

        if (this.isInGame()) {
            // Update lights
            this.world.updateLights();

            // Render the game
            // Revert: Stop rendering updates while paused to fully freeze the view.
            // Using 0 partial ticks freezes interpolation.
            this.worldRenderer.render(this.isPaused() ? 0 : partialTicks);
        }

        this.screenRenderer.render(partialTicks);
    }

    displaySavingScreen(title) {
        this.loadingScreen = new GuiLoadingScreen();
        this.loadingScreen.isSaving = true; // Add a flag to prevent progress bar
        this.loadingScreen.setTitle(title);
        this.displayScreen(this.loadingScreen);
    }

    displayScreen(screen) {
        if (typeof screen === "undefined") {
            console.error("Tried to display an undefined screen");
            return;
        }

        // Clear GUI item meshes when switching screens (fixes persistent displays)
        if (this.itemRenderer) {
            this.itemRenderer.reset();
        }

        // Close previous screen
        if (!(this.currentScreen === null)) {
            this.currentScreen.onClose();
        }

        // If trying to close all screens (null) but no world is loaded, default to Main Menu
        if (screen === null && this.world === null) {
            screen = new GuiMainMenu();
        }

        // Switch screen
        this.currentScreen = screen;

        // Update window size
        this.window.updateWindowSize();

        // Initialize new screen
        if (screen === null) {
            this.window.requestFocus();
            // Prevent mouse clicks from the GUI close event persisting into the game
            this.isLeftMouseDown = false;
            this.isRightMouseDown = false;
        } else {
            this.window.exitFocus();
            screen.setup(this, this.window.width, this.window.height);
        }

        // Show/hide virtual keyboard for create world screen on mobile
        if (this.window && this.window.isMobile) {
            if (screen instanceof GuiCreateWorld) {
                // Prefill with existing seed text if available
                let prefill = "";
                if (screen.fieldSeed && typeof screen.fieldSeed.getText === 'function') {
                    prefill = screen.fieldSeed.getText();
                }
                this.window.showVirtualKeyboard(prefill);
            } else {
                this.window.hideVirtualKeyboard();
            }
        }
    }

    pollControllerTick() {
        if (!this.player) return;
        const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = gamepads[0];
        if (!gp || !gp.buttons || !gp.axes) {
            this.prevButtons = null;
            this.controllerActive = false;
            return;
        }

        const s = this.settings;
        const b = s.controllerBinds;
        if (!b) return;
        const deadzone = s.controllerDeadzone || 0.15;

        // Maintain previous button state for edge detection (pressed/released)
        const wasDown = (idx) => this.prevButtons && this.prevButtons[idx];
        const isDown = (idx) => idx !== undefined && idx >= 0 && idx < gp.buttons.length && (gp.buttons[idx].pressed || gp.buttons[idx].value > 0.5);
        const isPressed = (idx) => isDown(idx) && !wasDown(idx);
        const isReleased = (idx) => !isDown(idx) && wasDown(idx);

        // If any button is pressed while in game, request focus automatically
        if (this.currentScreen === null) {
            for (let i = 0; i < gp.buttons.length; i++) {
                if (gp.buttons[i].pressed && !this.window.mouseLocked) {
                    this.window.requestFocus();
                    break;
                }
            }
        }

        if (this.hasInGameFocus()) {
            // Movement (Sampled every frame, applied instantly to intention state)
            let moveX = gp.axes[0];
            let moveY = gp.axes[1];
            if (Math.abs(moveX) < deadzone) moveX = 0;
            if (Math.abs(moveY) < deadzone) moveY = 0;

            this.player.moveStrafing = -moveX;
            this.player.moveForward = -moveY;
            this.controllerActive = (moveX !== 0 || moveY !== 0 || isDown(b.mine) || isDown(b.place));
            
            if (isDown(b.jump)) this.player.jumping = true;
            if (isDown(b.sneak)) this.player.sneaking = true;
            if (isDown(b.sprint)) this.player.sprinting = true;

            // Handle Mining (Edge-triggered then repeated)
            const mineBtnDown = isDown(b.mine);
            this._controllerMineDown = mineBtnDown;
            if (mineBtnDown) {
                if (isPressed(b.mine)) {
                    this.onMouseClicked(0);
                    this._controllerMiningActive = true;
                }
                this.controllerMineHoldTimer++;
            } else {
                this.controllerMineHoldTimer = 0;
                this._controllerMiningActive = false;
            }

            // Handle Placing (Repeat every 4 frames while held)
            const placeBtnDown = isDown(b.place);
            this._controllerPlaceDown = placeBtnDown;
            if (placeBtnDown) {
                if (this.controllerPlaceHoldTimer === 0 || this.controllerPlaceHoldTimer % 4 === 0) {
                    this.onMouseClicked(2);
                }
                this.controllerPlaceHoldTimer++;
            } else {
                this.controllerPlaceHoldTimer = 0;
            }

            // Discrete Actions (Edge Detection)
            if (isPressed(b.inventory)) this.displayScreen(new GuiInventory(this.player));
            if (isPressed(2)) this.onMouseClicked(2); // Square
            if (isPressed(b.drop)) this.player.dropCurrentItem();
            if (isPressed(b.perspective)) { s.thirdPersonView = (s.thirdPersonView + 1) % 3; s.save(); }
            if (isPressed(b.next_item)) this.player.inventory.shiftSelectedSlot(1);
            if (isPressed(b.prev_item)) this.player.inventory.shiftSelectedSlot(-1);
            if (isPressed(b.menu)) this.displayScreen(new GuiIngameMenu());
            if (isPressed(8)) this.displayScreen(new GuiIngameMenu()); // Back
            if (isPressed(b.chat)) this.displayScreen(new GuiChat());

        } else if (this.currentScreen !== null) {
            // Menu Navigation (Edge Triggered)
            const menuIdx = b.menu !== undefined ? b.menu : 9;
            const sneakIdx = b.sneak !== undefined ? b.sneak : 1;

            if (isPressed(menuIdx) || isPressed(sneakIdx)) {
                if (!(this.currentScreen instanceof GuiMainMenu)) this.displayScreen(null);
            }

            if (isPressed(b.jump)) { // Cross = Select
                this.currentScreen.mouseClicked(this.window.mouseX, this.window.mouseY, 0);
                // click sound handled by GuiButton or manually here
            }

            if (isPressed(2)) { // Square = Alternate
                this.currentScreen.mouseClicked(this.window.mouseX, this.window.mouseY, 2);
                this.soundManager.playSound("random.click", 0, 0, 0, 1.0, 1.0);
            }
        }

        // Snapshot current button states for next frame
        this.prevButtons = gp.buttons.map(b => b.pressed || b.value > 0.5);
    }

    pollControllerRender() {
        if (!this.player) return;
        const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = gamepads[0];
        if (!gp || !gp.buttons || !gp.axes) return;

        const s = this.settings;
        const b = s.controllerBinds;
        const deadzone = s.controllerDeadzone || 0.15;

        // High-freq look and cursor (Render)
        if (this.hasInGameFocus()) {
            let lookX = gp.axes[2];
            let lookY = gp.axes[3];
            if (Math.abs(lookX) < deadzone) lookX = 0;
            if (Math.abs(lookY) < deadzone) lookY = 0;

            if (lookX !== 0 || lookY !== 0) {
                const sensitivity = (s.sensitivity / 100) * 4.0;
                this.player.turn(lookX * 10 * sensitivity, (s.controllerInvertY ? lookY : -lookY) * 10 * sensitivity);
            }
        } else if (this.currentScreen !== null) {
            let moveX = gp.axes[0];
            let moveY = gp.axes[1];
            if (Math.abs(moveX) < deadzone) moveX = 0;
            if (Math.abs(moveY) < deadzone) moveY = 0;

            if (moveX !== 0 || moveY !== 0) {
                const cursorSpeed = s.controllerCursorSpeed || 6.0; 
                this.window.mouseX = Math.max(0, Math.min(this.window.width, this.window.mouseX + moveX * cursorSpeed));
                this.window.mouseY = Math.max(0, Math.min(this.window.height, this.window.mouseY + moveY * cursorSpeed));
                this.usingControllerCursor = true;
            }

            // Right stick Y axis for scrolling in menus
            let scrollY = gp.axes[3];
            if (Math.abs(scrollY) > deadzone) {
                // Negative because up on stick is negative, but scroll up is positive delta usually
                this.onMouseScroll(scrollY * 0.5); 
            }
        }
    }

    onTick() {

        // Update achievements (timer logic)
        this.achievementManager.update();

        // Update Map if held
        if (this.player && this.player.inventory) {
            let item = this.player.inventory.getItemInSelectedSlot();
            if (item === 358) { // Map ID
                let map = Block.getById(358);
                if (map && typeof map.update === 'function') {
                    map.update(this.world, this.player);
                }
            }
        }

        // Autosave every 2 minutes (2400 ticks at 20tps)
        if (this.isInGame() && this.world) {
            this.autosaveTimer++;
            if (this.autosaveTimer >= 2400) {
                this.autosaveTimer = 0;
                // Silent autosave
                this.world.saveWorldData().then(() => {
                    // console.log("Autosave complete");
                });
            }
        }

        if (this.isInGame() && !this.isPaused()) {
            // Creative break cooldown
            if (this.creativeBreakCooldown > 0) {
                this.creativeBreakCooldown--;
            }

            // Handle snowball and pearl throw delay
            if (this.snowballThrowTimer > 0) {
                this.snowballThrowTimer--;
            }
            if (this.enderPearlThrowTimer > 0) {
                this.enderPearlThrowTimer--;
            }
            // Tick world
            this.world.onTick();

            // Tick multiplayer
            if (this.multiplayer) {
                this.multiplayer.onTick();
            }

            // Tick renderer
            this.worldRenderer.onTick();

            // Tick particles
            if (this.particleManager) {
                this.particleManager.tick();
            }

            // Tick overlay (Chat fading)
            if (this.ingameOverlay) {
                this.ingameOverlay.onTick();
            }

            // Handle Render Distance stabilization logic
            // Wait for FPS to stay above 30 for 5 continuous seconds (100 ticks at 20 TPS)
            if (this.originalViewDistance !== -1 && !this.loadingScreen) {
                if (this.fps >= 30) {
                    this.stabilityTimer++;
                    if (this.stabilityTimer >= 100) {
                        this.settings.viewDistance = this.originalViewDistance;
                        this.originalViewDistance = -1;
                        this.addMessageToChat("§ePerformance stabilized. Increasing render distance to " + this.settings.viewDistance);
                        // Trigger world re-evaluation
                        if (this.worldRenderer) this.worldRenderer.flushRebuild = true;
                    }
                } else {
                    // Reset timer if FPS drops below threshold during the 5 second window
                    this.stabilityTimer = 0;
                }
            }

            // Update bow pull duration
            let itemStackId = this.player.inventory.getItemInSelectedSlot();

            // Check if right mouse is down (aiming)
            const isPlacing = this.isRightMouseDown || this._controllerPlaceDown;

            // Handle Item In Use (Eating)
            const foodIds = [260, 297, 319, 320, 322, 349, 350, 354, 355, 363, 364, 365, 366, 367, 403, 404, 405, 406];
            let block = Block.getById(itemStackId);
            if (this.hasInGameFocus() && isPlacing && (foodIds.includes(itemStackId) || (block && block.isFood))) {
                // Only allow eating if hungry or it's a golden apple
                if (itemStackId === 322 || this.player.foodLevel < 20 || (block && block.isFood)) {
                    if (this.player.itemInUse !== itemStackId) {
                        this.player.itemInUse = itemStackId;
                        this.player.itemInUseTimer = 0;
                    }
                    this.player.itemInUseTimer++;

                    // Play eating sound and spawn particles
                    if (this.player.itemInUseTimer % 4 === 0) {
                        this.soundManager.playSound("random.eat", this.player.x, this.player.y, this.player.z, 0.5, 1.0);
                        this.particleManager.spawnEatingParticles(this.player, block);
                    }

                    // Finish eating
                    if (this.player.itemInUseTimer >= 30) {
                        if (block && block.isFood) {
                             this.player.healHunger(block.hungerValue || 4);
                        } else {
                             this.player.eat(itemStackId);
                        }
                        if (this.player.gameMode !== 1) {
                            this.player.inventory.consumeItem(itemStackId);
                        }
                        this.player.itemInUse = null;
                        this.player.itemInUseTimer = 0;
                    }
                } else {
                    this.player.itemInUse = null;
                    this.player.itemInUseTimer = 0;
                }
            } else {
                this.player.itemInUse = null;
                this.player.itemInUseTimer = 0;
            }

            if (this.hasInGameFocus() && isPlacing && itemStackId === BlockRegistry.BOW.getId()) {
                this.bowPullDuration++;
            } else {
                // Not aiming or switched item, reset charge
                this.bowPullDuration = 0;
            }

            // Handle block breaking
            this.handleBlockBreaking();

            // Tick sound pool updates
            if (this.soundManager) {
                // Ensure custom processing sound is ready if used
            }

            // Decrease hit cooldown each tick so hit sounds repeat at a steady rate
            if (this.breakHitCooldown > 0) {
                this.breakHitCooldown--;
            }

            // Tick the player
            this.player.onUpdate();

            // Health regeneration logic removed from here, moved to PlayerEntity.onLivingUpdate
        }

        // Tick the screen
        if (this.currentScreen !== null) {
            this.currentScreen.updateScreen();
        }

        // Update loading progress
        if (this.loadingScreen !== null && this.isInGame()) {
            let cameraChunkX = Math.floor(this.player.x) >> 4;
            let cameraChunkZ = Math.floor(this.player.z) >> 4;

            let renderDistance = this.settings.viewDistance;
            let requiredChunks = Math.pow(renderDistance * 2 - 1, 2);
            let loadedChunks = this.world.chunks.size;

            // Chunks are now loaded via World.onTick boundary checks

            // Update progress
            let progress = 1 / requiredChunks * loadedChunks;
            this.loadingScreen.setProgress(progress);

            // Finish loading
            if (progress >= 0.99) {
                this.loadingScreen = null;
                this.displayScreen(null);
            }
        }
    }

    handleBlockBreaking() {
        if (!this.hasInGameFocus() || (this.player && this.player.gameMode === 3)) {
            this.resetBreaking();
            return;
        }

        const isMining = this.isLeftMouseDown || this._controllerMineDown;
        if (!isMining) {
            this.resetBreaking();
            return;
        }
    
        let hitResult = this.player.rayTrace(5, this.timer.partialTicks);
    
        if (hitResult === null) {
            this.resetBreaking();
            return;
        }
    
        let pos = {x: hitResult.x, y: hitResult.y, z: hitResult.z};

        // Instant break in Creative
        if (this.player.gameMode === 1) {
            // Swing arm every tick while mining button is held
            if (this.player) this.player.swingArm();

            if (this.creativeBreakCooldown > 0) return; // Wait for cooldown

            this.breakBlock(pos.x, pos.y, pos.z);
            // Limit breaking speed to 5 blocks per second (4 tick delay) for controller/held consistency
            this.creativeBreakCooldown = 4; 
            this.resetBreaking();
            return;
        }
    
        if (this.currentBreakingBlockPos === null || 
            pos.x !== this.currentBreakingBlockPos.x || 
            pos.y !== this.currentBreakingBlockPos.y || 
            pos.z !== this.currentBreakingBlockPos.z) {
            this.resetBreaking();
            this.currentBreakingBlockPos = pos;
        }
    
        if (this.currentBreakingBlockPos !== null) {
            let typeId = this.world.getBlockAt(pos.x, pos.y, pos.z);
            if (typeId === 0) {
                this.resetBreaking();
                return;
            }

            // Check for onBreak trigger BEFORE standard breaking
            let heldStack = this.player.inventory.getStackInSlot(this.player.inventory.selectedSlotIndex);

            // Check multiplayer build permissions
            if (this.multiplayer.connected && !this.multiplayer.isHosting) {
                if (this.multiplayer._localPermissions && !this.multiplayer._localPermissions.canBuild) {
                    this.resetBreaking();
                    return;
                }
            }

            if (heldStack && heldStack.tag && heldStack.tag.onBreak) {
                this.executeTaggedCommand(heldStack, heldStack.tag.onBreak);
                this.player.swingArm();
                this.resetBreaking();
                this.isLeftMouseDown = false; 
                return;
            }
    
            // Get tool ID from inventory
            let toolId = this.player.inventory.getItemInSelectedSlot();
            let breakTime = getBlockBreakTime(typeId, toolId);
            
            if (breakTime === Infinity) {
                // Unbreakable
                this.resetBreaking();
                return;
            }
    
            if (breakTime <= 0.0) {
                this.breakBlock(pos.x, pos.y, pos.z);
                this.resetBreaking();
                return;
            }
    
            // Increment progress
            let increment = 1.0 / (breakTime * this.timer.ticksPerSecond);
            if (this.player.activeEffects.has("haste")) {
                increment *= (1.0 + 0.2 * (this.player.activeEffects.get("haste").amplifier + 1));
            }
            this.breakingProgress += increment;

            // Constant hit effect: swing the player's arm each tick while breaking
            if (this.player) this.player.swingArm();
            
            // Play a repeating "hit" sound at a steady interval while breaking (constant hit effect)
            // Use a small cooldown so the sound doesn't play every single tick.
            if (this.breakHitCooldown <= 0) {
                let block = Block.getById(typeId);
                if (block) {
                    let sound = block.getSound();
                    if (sound) {
                        let soundName = sound.getBreakSound();
                        this.soundManager.playSound(soundName, pos.x + 0.5, pos.y + 0.5, pos.z + 0.5, 0.64, 1.0);
                    }
                    
                    // Trigger a visible hit effect: swing the player's arm each time a hit sound plays
                    if (this.player) this.player.swingArm();
                    
                    // Spawn hit particles
                    if (hitResult && hitResult.face) {
                        this.particleManager.spawnBlockHitParticles(this.world, pos.x, pos.y, pos.z, hitResult.face);
                    }

                    // Set cooldown to roughly 0.2 seconds worth of ticks (so hits feel rhythmic)
                    this.breakHitCooldown = Math.max(1, Math.floor(this.timer.ticksPerSecond * 0.2));
                }
            }
    
            if (this.breakingProgress >= 1.0) {
                this.breakBlock(pos.x, pos.y, pos.z);
                this.resetBreaking();
            }
        }
    }
    
    breakBlock(x, y, z, forceDrop = false) {
        let typeId = this.world.getBlockAt(x, y, z);
        if (typeId === 0) return;

        // Item onBreak Trigger
        let heldStack = this.player.inventory.getStackInSlot(this.player.inventory.selectedSlotIndex);
        if (heldStack && heldStack.tag && heldStack.tag.onBreak) {
            this.commandHandler.handleMessage(heldStack.tag.onBreak, true); // Silent on block break
        }

        let block = Block.getById(typeId);
        if (!block) {
            // Force removal of invalid block to prevent stuck ghost blocks
            this.world.setBlockAt(x, y, z, 0);
            this.worldRenderer.flushRebuild = true;
            return;
        }
        
        // Handle Glass breaking sound
        const isGlass = typeId === 20 || (typeId >= 237 && typeId <= 250);
        
        // Spawn particles
        this.particleManager.spawnBlockBreakParticles(this.world, x, y, z, block);

        let sound = block.getSound();
        if (sound) {
            let soundName = sound.getBreakSound();

            // Special case for crops: use crop.break instead of step.grass
            if (typeId === 59 || typeId === 141 || typeId === 142) {
                soundName = "crop.break";
            }

            // Glass break override
            if (isGlass) {
                soundName = "block.glass.break";
            }

            this.soundManager.playSound(
                soundName,
                x + 0.5,
                y + 0.5,
                z + 0.5,
                0.8,
                1.0
            );
        }

        // Capture tile entity contents BEFORE removing the block so we can drop them.
        let tileEntityData = this.world.getTileEntity(x, y, z);

        this.world.setBlockAt(x, y, z, 0);
        this.worldRenderer.flushRebuild = true;
        
        // Sync with multiplayer
        if (this.multiplayer && this.multiplayer.connected) {
            this.multiplayer.onBlockChanged(x, y, z, 0);
        }
        


        // Apply Durability Loss to Held Tool (if Survival)
        if (this.player.gameMode !== 1) {
            let slotIndex = this.player.inventory.selectedSlotIndex;
            let itemStack = this.player.inventory.items[slotIndex];
            
            if (itemStack && itemStack.id !== 0) {
                let toolBlock = Block.getById(itemStack.id);
                if (toolBlock && toolBlock.maxDamage > 0) {
                    itemStack.damage = (itemStack.damage || 0) + 1;
                    if (itemStack.damage >= toolBlock.maxDamage) {
                        // Break tool
                        this.player.inventory.setStackInSlot(slotIndex, 0, 0);
                        // Trigger specific tool break sound
                        this.soundManager.playSound("random.break_tool", this.player.x, this.player.y, this.player.z, 1.0, 1.0);
                    }
                }
            }
        }

        // Spawn dropped item entity (In multiplayer, only host spawns items to prevent duplicates)
        const shouldDrop = forceDrop || (this.player.gameMode !== 1 && (!this.multiplayer.connected || this.multiplayer.isHosting));
        
        if (shouldDrop) { 
            let dropY = y + 0.5;
            if (this.world._gameType === 'oneblock' && this.world.oneBlock && 
                x === this.world.oneBlock.pos.x && y === this.world.oneBlock.pos.y && z === this.world.oneBlock.pos.z) {
                dropY = y + 1.3;
            }

            let toolId = this.player.inventory.getItemInSelectedSlot();
            
            if (canHarvestBlock(typeId, toolId)) {
                if (typeId === 181) {
                    let meta = this.world.getBlockDataAt(x, y, z);
                    let ids = BlockRegistry.MIXED_SLAB.constructor.getSlabIdsFromMeta(meta);
                    [ids.bottom, ids.top].forEach(id => {
                        if (id !== 0) {
                            let item = new DroppedItem(this.world, x + 0.5, dropY, z + 0.5, id, 1);
                            this.world.droppedItems.push(item);
                        }
                    });
                    return;
                }

                let dropId = typeId;
                let dropCount = 1;

                if (typeId === 1) dropId = 4;
                if (typeId === 2) dropId = 3;
                if (typeId === 16) dropId = 263;
                if (typeId === 129) dropId = 388;
                if (typeId === 153) dropId = 415; // Quartz Ore -> Quartz Item
                
                if (typeId === 89) { 
                    dropId = BlockRegistry.GLOWSTONE_DUST.getId();
                    dropCount = 2 + Math.floor(Math.random() * 2);
                }

                if (typeId === 73) {
                    dropId = 331;
                    dropCount = 3 + Math.floor(Math.random() * 2);
                }
                
                if (typeId === 142) {
                    dropId = 405;
                    dropCount = 1 + Math.floor(Math.random() * 3);
                }
                if (typeId === 141) {
                    dropId = 403;
                    dropCount = 1 + Math.floor(Math.random() * 3);
                }
                if (typeId === 59 || typeId === 141 || typeId === 142 || typeId === 420) { // Wheat, Carrot, Potato, Beetroot
                    if (typeId === 420) {
                        let meta = this.world.getBlockDataAt(x, y, z);
                        if (meta >= 3) {
                            let rCount = 1 + Math.floor(Math.random() * 2);
                            this.world.droppedItems.push(new DroppedItem(this.world, x + 0.5, dropY, z + 0.5, 422, rCount)); // Beetroot
                            this.world.droppedItems.push(new DroppedItem(this.world, x + 0.5, dropY, z + 0.5, 421, 2)); // Seeds
                        } else {
                            this.world.droppedItems.push(new DroppedItem(this.world, x + 0.5, dropY, z + 0.5, 421, 1));
                        }
                        dropId = 0;
                    } else if (typeId === 59) {
                        let meta = this.world.getBlockDataAt(x, y, z);
                        if (meta >= 7) {
                            let wheatCount = 2 + Math.floor(Math.random() * 2);
                            this.world.droppedItems.push(new DroppedItem(this.world, x + 0.5, dropY, z + 0.5, 296, wheatCount));
                            this.world.droppedItems.push(new DroppedItem(this.world, x + 0.5, dropY, z + 0.5, 402, 2));
                        } else {
                            this.world.droppedItems.push(new DroppedItem(this.world, x + 0.5, dropY, z + 0.5, 402, 1));
                        }
                        dropId = 0;
                    }
                }

                if (typeId === 13) {
                    if (Math.random() < 0.10) dropId = 318;
                    else dropId = 13;
                }

                if (typeId === 82) {
                    dropId = 337;
                    dropCount = 4;
                }

                const SHEARS_ID = BlockRegistry.SHEARS.getId();
                if (typeId === 18) {
                    if (toolId === SHEARS_ID) {
                        dropId = 18;
                    } else {
                        dropId = 0;
                        if (Math.random() < 0.05) this.world.droppedItems.push(new DroppedItem(this.world, x+0.5, dropY, z+0.5, BlockRegistry.OAK_SAPLING.getId(), 1));
                        if (Math.random() < 0.02) this.world.droppedItems.push(new DroppedItem(this.world, x+0.5, dropY, z+0.5, 280, 1));
                        if (Math.random() < 0.005) this.world.droppedItems.push(new DroppedItem(this.world, x+0.5, dropY, z+0.5, BlockRegistry.APPLE.getId(), 1));
                    }
                }
                
                const FLOWER_IDS = new Set([37, 38, 39]);
                if (!FLOWER_IDS.has(typeId) && (typeId === 31 || typeId === 32 || typeId === 204)) {
                    if (toolId === SHEARS_ID) dropId = typeId;
                    else dropId = 0;
                }

                try {
                    if (tileEntityData && Array.isArray(tileEntityData.items)) {
                        for (let i = 0; i < tileEntityData.items.length; i++) {
                            const it = tileEntityData.items[i];
                            if (it && it.id && it.count) {
                                this.world.droppedItems.push(new DroppedItem(this.world, x + 0.5 + (Math.random()-0.5)*0.6, dropY, z + 0.5 + (Math.random()-0.5)*0.6, it.id, it.count));
                            }
                        }
                        this.world.removeTileEntity(x, y, z);
                    }
                } catch (e) {
                    console.warn("Failed to drop tile entity items:", e);
                }

                if (dropId !== 0 && dropCount > 0) {
                    for (let i = 0; i < dropCount; i++) {
                        this.world.droppedItems.push(new DroppedItem(this.world, x + 0.5, dropY, z + 0.5, dropId, 1));
                    }
                }
            }
        }
    }

    resetBreaking() {
        this.currentBreakingBlockPos = null;
        this.breakingProgress = 0;
    }

    onKeyPressed(button) {
        for (let i = 1; i <= 9; i++) {
            if (button === 'Digit' + i) {
                this.player.inventory.selectedSlotIndex = i - 1;
            }
        }

        const settings = this.settings;

        if (button === settings.togglePerspective) {
            this.settings.thirdPersonView = (this.settings.thirdPersonView + 1) % 3;
            this.settings.save();
        }

        if (button === settings.inventory) {
            this.soundManager.playSound("random.click", 0, 0, 0, 1.0, 1.0);
            this.displayScreen(new GuiInventory(this.player));
        }

        if (button === "KeyL") {
            this.soundManager.playSound("random.click", 0, 0, 0, 1.0, 1.0);
            this.displayScreen(new GuiAchievements(null));
        }

        if (button === settings.drop) {
            this.player.dropCurrentItem();
        }

        if (button === "KeyF") {
            this.swapHands();
        }

        // Chat inputs
        if (button === settings.command) {
            this.soundManager.playSound("random.click", 0, 0, 0, 1.0, 1.0);
            this.displayScreen(new GuiChat());
        }

        if (button === settings.chat) {
            this.soundManager.playSound("random.click", 0, 0, 0, 1.0, 1.0);
            this.displayScreen(new GuiChat());
        }
    }

    onMouseClicked(button) {
        if (this.window.mouseLocked) {
            // Disable interaction in Spectator
            if (this.player && this.player.gameMode === 3) return;

            let heldStack = this.player.inventory.getStackInSlot(this.player.inventory.selectedSlotIndex);

            // --- ON HIT (Left Click) ---
            // Trigger onHit trigger regardless of whether we hit a block or entity
            if (button === 0) {
                if (heldStack && heldStack.tag && heldStack.tag.onHit) {
                    this.executeTaggedCommand(heldStack, heldStack.tag.onHit);
                }
            }

            // --- ON USE (Right Click) ---
            if (button === 2) {
                if (heldStack && heldStack.tag && (heldStack.tag.onUse || heldStack.tag.ui)) {
                    this.executeTaggedCommand(heldStack, heldStack.tag.onUse);
                    this.player.swingArm();
                    return;
                }
            }

            // Handle Throwable Anywhere
            if (button === 2) {
                let heldId = this.player.inventory.getItemInSelectedSlot();
                let block = Block.getById(heldId);
                if (block && block.isThrowable) {
                    block.throwItem(this.world, this.player);
                    return;
                }
            }

            // Handle Fishing Rod
            if (button === 2) {
                let heldId = this.player.inventory.getItemInSelectedSlot();
                if (heldId === 346) { // Fishing Rod
                    if (this.player.fishEntity) {
                        // Reel in
                        this.player.fishEntity.reelIn();
                        this.soundManager.playSound("random.bow", this.player.x, this.player.y, this.player.z, 0.5, 1.2);
                    } else {
                        // Cast
                        this.player.swingArm();
                        let hook = new EntityFishHook(this, this.world, this.player);
                        this.player.fishEntity = hook;
                        
                        let look = this.player.getLook(1.0);
                        let eyePos = this.player.getPositionEyes(1.0);
                        hook.setPosition(eyePos.x + look.x, eyePos.y + look.y, eyePos.z + look.z);
                        
                        let speed = 1.2;
                        hook.motionX = look.x * speed;
                        hook.motionY = look.y * speed + 0.3;
                        hook.motionZ = look.z * speed;
                        
                        this.world.addEntity(hook);
                        this.soundManager.playSound("random.bow", this.player.x, this.player.y, this.player.z, 0.5, 0.4);
                    }
                    return;
                }
            }

            // Check if holding a bucket to enable liquid raytracing
            let itemStack = this.player.inventory.getStackInSlot(this.player.inventory.selectedSlotIndex);
            let heldId = itemStack ? itemStack.id : 0;
            
            // Hardcoded bucket IDs for reliability
            const BUCKET_EMPTY = 361;
            const BUCKET_WATER = 362;
            const BUCKET_LAVA = 368;
            const WATER_BLOCK_ID = 9;
            const LAVA_BLOCK_ID = 10;
            
            // Enable liquid raytracing for buckets and boats
            let isBucket = heldId === BUCKET_EMPTY || heldId === BUCKET_WATER || heldId === BUCKET_LAVA || heldId === 333;

            let hitResult = this.player.rayTrace(5, this.timer.partialTicks, isBucket);

            // Destroy block
            if (button === 0) {
                this.player.swingArm();

                // ENTITY HIT detection: try to hit a nearby entity the player is facing
                // Simple approximate: find closest entity within 3 blocks and roughly in front of player
                const eye = this.player.getPositionEyes(this.timer.partialTicks);

                const look = this.player.getLook(this.timer.partialTicks);
                let best = null;
                let bestDist = Infinity;
                for (let ent of this.world.entities) {
                    if (ent === this.player) continue;
                    // distance to eye
                    let dx = ent.x - eye.x;
                    let dy = (ent.y + ent.getEyeHeight()) - eye.y;
                    let dz = ent.z - eye.z;
                    let dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
                    if (dist > 3.0) continue;
                    // facing check: dot product between look and vector to entity
                    let vx = dx / (dist || 1);
                    let vy = dy / (dist || 1);
                    let vz = dz / (dist || 1);
                    let dot = vx * look.x + vy * look.y + vz * look.z;
                    if (dot < 0.75) continue; // require fairly forward
                    if (dist < bestDist) {
                        bestDist = dist;
                        best = ent;
                    }
                }

                if (best) {
                    // Calculate damage based on held item
                    let damage = 1; // Base damage

                    if (this.player.activeEffects.has("strength")) {
                        damage += 3 * (this.player.activeEffects.get("strength").amplifier + 1);
                    }

                    const heldStack = this.player.inventory.getStackInSlot(this.player.inventory.selectedSlotIndex);
                    const heldItemId = heldStack.id;

                    // Item onHit Trigger
                    if (heldStack && heldStack.tag && heldStack.tag.onHit) {
                        this.commandHandler.handleMessage(heldStack.tag.onHit);
                    }

                    const damageTable = {
                        268: 4, // Wooden Sword
                        283: 4, // Golden Sword
                        272: 5, // Stone Sword
                        267: 6, // Iron Sword
                        276: 7, // Diamond Sword
                        271: 3, // Wooden Axe
                        275: 3, // Stone Axe
                        258: 5, // Iron Axe
                        286: 3, // Golden Axe
                        279: 6  // Diamond Axe
                    };
                    if (damageTable[heldItemId]) {
                        damage = damageTable[heldItemId];
                    }

                    // If entity supports takeHit, call it
                    try {
                        if (typeof best.takeHit === 'function') {
                            best.takeHit(this.player, damage);
                            
                            // Apply durability loss to weapon on hit
                            if (this.player.gameMode !== 1) {
                                let slotIndex = this.player.inventory.selectedSlotIndex;
                                let itemStack = this.player.inventory.items[slotIndex];
                                if (itemStack && itemStack.id !== 0) {
                                    let toolBlock = Block.getById(itemStack.id);
                                    if (toolBlock && toolBlock.maxDamage > 0) {
                                        itemStack.damage = (itemStack.damage || 0) + 1;
                                        if (itemStack.damage >= toolBlock.maxDamage) {
                                            this.player.inventory.setItemInSelectedSlot(0);
                                            this.soundManager.playSound("random.break", this.player.x, this.player.y, this.player.z, 1.0, 1.0);
                                        }
                                    }
                                }
                            }
                        } else if (typeof best.onAttacked === 'function') {
                            best.onAttacked(this.player, damage);
                        }
                    } catch (e) {
                        console.warn("Failed to apply hit to entity:", e);
                    }
                }
            }

            // Pick block (Middle Click)
            if (button === 1) {
                if (hitResult != null) {
                    let typeId = this.world.getBlockAt(hitResult.x, hitResult.y, hitResult.z);
                    if (typeId !== 0) {
                        this.player.inventory.setItemInSelectedSlot(typeId);
                    }
                }
            }

            // Place block / Interact (Right Click)
            if (button === 2) {
                // --- ENTITY INTERACTION ---
                // Check for entity interaction first (e.g. Villager trade)
                const eye = this.player.getPositionEyes(this.timer.partialTicks);
                const look = this.player.getLook(this.timer.partialTicks);
                const reach = 5.0; // 5 blocks reach
                let interacted = false;
                
                // Simple ray trace for entities
                let closestEntity = null;
                let closestDist = Infinity;
                
                for (let entity of this.world.entities) {
                    if (entity === this.player) continue;
                    
                    let border = entity.boundingBox.expand(0.1, 0.1, 0.1);
                    // Check if look vector intersects box roughly or just distance/angle check
                    // Using simple distance + angle check for now as strict ray-box intersection is expensive here without helper
                    
                    // Vector from eye to entity center
                    let ex = (entity.boundingBox.minX + entity.boundingBox.maxX) / 2.0;
                    let ey = (entity.boundingBox.minY + entity.boundingBox.maxY) / 2.0;
                    let ez = (entity.boundingBox.minZ + entity.boundingBox.maxZ) / 2.0;
                    
                    let dx = ex - eye.x;
                    let dy = ey - eye.y;
                    let dz = ez - eye.z;
                    let dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
                    
                    if (dist > reach) continue;
                    
                    // Check angle (dot product)
                    let dot = (dx * look.x + dy * look.y + dz * look.z) / dist;
                    if (dot < 0.9) continue; // Must look directly at it
                    
                    if (dist < closestDist) {
                        closestDist = dist;
                        closestEntity = entity;
                    }
                }
                
                if (closestEntity) {
                    // Name Tag Interaction
                    if (heldId === 414) {
                        const name = prompt("Enter a name for this " + closestEntity.constructor.name.replace("Entity", "") + ":", closestEntity.customName || "");
                        if (name !== null) {
                            closestEntity.customName = name;
                            if (this.player.gameMode !== 1) {
                                this.player.inventory.consumeItem(heldId);
                            }
                            this.player.swingArm();
                            this.soundManager.playSound("random.pop", closestEntity.x, closestEntity.y, closestEntity.z, 1.0, 1.2);
                            
                            // Rebuild to show nametag immediately
                            if (closestEntity.renderer) {
                                closestEntity.renderer.rebuild(closestEntity);
                            }
                        }
                        return;
                    }

                    if (typeof closestEntity.interact === 'function') {
                        this.player.swingArm();
                        if (closestEntity.interact(this.player)) {
                            return; // Interaction handled
                        }
                    }
                }
                // ---------------------------

                // Check for Food Eating
                const foodIds = [260, 297, 320, 322, 349, 350, 354, 355, 363, 364, 365, 366, 367, 403, 404, 405, 406];
                if (foodIds.includes(heldId)) {
                    // Allow right-click hold to start eating logic in onTick
                    if (heldId === 322 || this.player.foodLevel < 20) {
                        return;
                    }
                }

                if (hitResult != null) {
                    let typeId = this.world.getBlockAt(hitResult.x, hitResult.y, hitResult.z);
                    
                    // Check block interaction first (Button, Crafting Table, Door, etc)
                    let block = Block.getById(typeId);
                    if (block && block.onBlockActivated(this.world, hitResult.x, hitResult.y, hitResult.z, this.player)) {
                        this.player.swingArm();
                        return;
                    }

                    // --- OFFHAND BLOCK PLACEMENT LOGIC ---
                    const mainHandStack = this.player.inventory.getStackInSlot(this.player.inventory.selectedSlotIndex);
                    const offHandStack = this.player.inventory.getStackInSlot(45);
                    const offHandBlock = Block.getById(offHandStack.id);
                    const mainHandBlock = Block.getById(mainHandStack.id);
                    
                    const isSword = [268, 272, 267, 283, 276].includes(mainHandStack.id);
                    const isTool = [270, 274, 257, 285, 278, 269, 273, 256, 284, 277, 271, 275, 258, 286, 279, 290, 291, 292, 293, 294, 261, 346, 359, 259].includes(mainHandStack.id);
                    
                    const foodIds = [260, 297, 319, 320, 322, 349, 350, 354, 355, 363, 364, 365, 366, 367, 403, 404, 405, 406];
                    const isMainHandFood = foodIds.includes(mainHandStack.id) || (mainHandBlock && mainHandBlock.isFood);
                    const isHungry = this.player.foodLevel < 20 || mainHandStack.id === 322;

                    // If main hand is empty, a weapon, a tool, or food when not hungry, try offhand block placement
                    let tryOffhand = (mainHandStack.id === 0 || isSword || isTool || (isMainHandFood && !isHungry));
                    
                    if (tryOffhand && offHandStack.id !== 0 && offHandBlock) {
                        let placeX = hitResult.x + hitResult.face.x;
                        let placeY = hitResult.y + hitResult.face.y;
                        let placeZ = hitResult.z + hitResult.face.z;
                        let targetId = this.world.getBlockAt(placeX, placeY, placeZ);
                        let targetBlock = Block.getById(targetId);

                        let isReplaceable = targetId === 0 || (targetBlock && (!targetBlock.isSolid() || targetBlock.isLiquid()) && targetId !== 77);

                        if (isReplaceable && offHandBlock.canPlaceBlockAt(this.world, placeX, placeY, placeZ)) {
                            // Check collision
                            let blockBox = new BoundingBox(placeX, placeY, placeZ, placeX + 1, placeY + 1, placeZ + 1);
                            let collided = this.player.boundingBox.intersects(blockBox);
                            for (let entity of this.world.entities) {
                                if (entity !== this.player && entity.canBeCollidedWith && entity.boundingBox.intersects(blockBox)) {
                                    collided = true;
                                    break;
                                }
                            }

                            if (!collided) {
                                // Place offhand block
                                this.world.setBlockAt(placeX, placeY, placeZ, offHandStack.id, 0);
                                offHandBlock.onBlockPlaced(this.world, placeX, placeY, placeZ, hitResult.face);
                                
                                let sound = offHandBlock.getSound();
                                if (sound) {
                                    this.soundManager.playSound(sound.getStepSound(), placeX + 0.5, placeY + 0.5, placeZ + 0.5, 0.5, sound.getPitch() * 0.8);
                                }
                                
                                this.player.swingArm();
                                if (this.player.gameMode !== 1) {
                                    offHandStack.count--;
                                    if (offHandStack.count <= 0) this.player.inventory.offhand = {id: 0, count: 0, damage: 0, tag: {}};
                                }
                                this.worldRenderer.flushRebuild = true;
                                return;
                            }
                        }
                    }

                    // --- START: Bucket special handling ---
                    if (heldId === BUCKET_WATER) {
                        // Water Bucket: Place water adjacent to the hit face
                        let x = hitResult.x + hitResult.face.x;
                        let y = hitResult.y + hitResult.face.y;
                        let z = hitResult.z + hitResult.face.z;

                        let prevType = this.world.getBlockAt(x, y, z);
                        // Allow placing in empty space or replacing non-solids (like grass)
                        if (prevType === 0 || !Block.getById(prevType).isSolid()) {
                            this.world.setBlockAt(x, y, z, WATER_BLOCK_ID);
                            this.player.swingArm();
                            this.soundManager.playSound("bucket.empty", x + 0.5, y + 0.5, z + 0.5, 1.0, 1.0);

                            if (this.player.gameMode !== 1) {
                                // Replace bucket in hand with empty bucket
                                this.player.inventory.setStackInSlot(this.player.inventory.selectedSlotIndex, BUCKET_EMPTY, 1);
                            }
                            
                            this.worldRenderer.flushRebuild = true;
                            if (this.multiplayer && this.multiplayer.connected) {
                                this.multiplayer.onBlockChanged(x, y, z, WATER_BLOCK_ID);
                            }
                        }
                        return;
                    }

                    if (heldId === BUCKET_LAVA) {
                        // Lava Bucket: Place lava adjacent to the hit face
                        let x = hitResult.x + hitResult.face.x;
                        let y = hitResult.y + hitResult.face.y;
                        let z = hitResult.z + hitResult.face.z;

                        let prevType = this.world.getBlockAt(x, y, z);
                        // Allow placing in empty space or replacing non-solids (like grass)
                        if (prevType === 0 || !Block.getById(prevType).isSolid()) {
                            this.world.setBlockAt(x, y, z, LAVA_BLOCK_ID);
                            this.player.swingArm();
                            this.soundManager.playSound("bucket.empty", x + 0.5, y + 0.5, z + 0.5, 1.0, 1.0);

                            if (this.player.gameMode !== 1) {
                                // Replace bucket in hand with empty bucket
                                this.player.inventory.setStackInSlot(this.player.inventory.selectedSlotIndex, BUCKET_EMPTY, 1);
                            }
                            
                            this.worldRenderer.flushRebuild = true;
                            if (this.multiplayer && this.multiplayer.connected) {
                                this.multiplayer.onBlockChanged(x, y, z, LAVA_BLOCK_ID);
                            }
                        }
                        return;
                    }

                    if (heldId === BUCKET_EMPTY) {
                        // Empty Bucket: Pick up water
                        // If we hit a water block directly (due to isBucket=true in rayTrace)
                        if (typeId === WATER_BLOCK_ID) {
                            this.world.setBlockAt(hitResult.x, hitResult.y, hitResult.z, 0);
                            this.player.swingArm();
                            this.soundManager.playSound("bucket.fill_water", hitResult.x + 0.5, hitResult.y + 0.5, hitResult.z + 0.5, 1.0, 1.0);

                            if (this.player.gameMode !== 1) {
                                // Replace bucket in hand with water bucket
                                this.player.inventory.setStackInSlot(this.player.inventory.selectedSlotIndex, BUCKET_WATER, 1);
                            }

                            this.worldRenderer.flushRebuild = true;
                            if (this.multiplayer && this.multiplayer.connected) {
                                this.multiplayer.onBlockChanged(hitResult.x, hitResult.y, hitResult.z, 0);
                            }
                            return;
                        }
                    }
                    // --- END: Bucket special handling ---

                    // --- START: Flint and Steel Fire placement ---
                    if (heldId === 259) { // Flint and Steel
                        let x = hitResult.x + hitResult.face.x;
                        let y = hitResult.y + hitResult.face.y;
                        let z = hitResult.z + hitResult.face.z;
                        
                        // Check for Portal Creation
                        if (this.world.tryToCreatePortal(x, y, z)) {
                            this.player.swingArm();
                            
                            // Consume durability on portal trigger
                            if (this.player.gameMode !== 1) {
                                let slotIndex = this.player.inventory.selectedSlotIndex;
                                let itemStack = this.player.inventory.items[slotIndex];
                                let toolBlock = Block.getById(heldId);
                                if (itemStack && toolBlock && toolBlock.maxDamage > 0) {
                                    itemStack.damage = (itemStack.damage || 0) + 1;
                                    if (itemStack.damage >= toolBlock.maxDamage) {
                                        this.player.inventory.setStackInSlot(slotIndex, 0, 0);
                                        this.soundManager.playSound("random.break", this.player.x, this.player.y, this.player.z, 1.0, 1.0);
                                    }
                                }
                            }
                            return;
                        }

                        let targetBlock = this.world.getBlockAt(x, y, z);
                        if (targetBlock === 0) {
                            this.world.setBlockAt(x, y, z, 51); // Fire ID
                            this.player.swingArm();
                            // TODO: Add ignite sound
                            this.soundManager.playSound("fire.ignite", x+0.5, y+0.5, z+0.5, 1.0, 1.0);
                            this.worldRenderer.flushRebuild = true;
                            
                            if (this.multiplayer && this.multiplayer.connected) {
                                this.multiplayer.onBlockChanged(x, y, z, 51);
                            }

                            // Consume durability
                            if (this.player.gameMode !== 1) {
                                let slotIndex = this.player.inventory.selectedSlotIndex;
                                let itemStack = this.player.inventory.items[slotIndex];
                                let toolBlock = Block.getById(heldId);
                                if (itemStack && toolBlock && toolBlock.maxDamage > 0) {
                                    itemStack.damage = (itemStack.damage || 0) + 1;
                                    if (itemStack.damage >= toolBlock.maxDamage) {
                                        this.player.inventory.setStackInSlot(slotIndex, 0, 0);
                                        this.soundManager.playSound("random.break", this.player.x, this.player.y, this.player.z, 1.0, 1.0);
                                    }
                                }
                            }
                            return;
                        }
                    }
                    // --- END: Flint and Steel ---
                
                    // --- START: Generic Block Placement/Item Use ---
                    if (heldId !== 0) {
                        let heldBlock = Block.getById(heldId);

                        // 1. Try generic item use (e.g. Hoe/Armor/Seeds/Map use on a block)
                        if (typeof heldBlock.onItemUse === 'function' &&
                            heldBlock.onItemUse(this.world, hitResult.x, hitResult.y, hitResult.z, hitResult.face, this.player)) {
                            return;
                        }

                        // Food handling
                        if (heldBlock.isFood) {
                             // eating logic handled in onTick
                             return;
                        }

                        // 2. Try placing the block itself
                        let placeX = hitResult.x + hitResult.face.x;
                        let placeY = hitResult.y + hitResult.face.y;
                        let placeZ = hitResult.z + hitResult.face.z;
                        let targetId = this.world.getBlockAt(placeX, placeY, placeZ);
                        let targetBlock = Block.getById(targetId);

                        // Check if block is air or replaceable (e.g. tall grass 31, fire 51, snow layers 78, or water)
                        let isReplaceable = targetId === 0 ||
                                            (targetBlock && (!targetBlock.isSolid() || targetBlock.isLiquid()) && targetId !== 77); // Do not replace buttons 77
                        
                        let metadata = 0;

                        // --- Slab & Stairs Orientation Logic ---
                        if (heldBlock.getRenderType() === BlockRenderType.SLAB || heldBlock.getRenderType() === BlockRenderType.STAIRS) {
                            
                            // 1. Try to combine (for slabs only)
                            if (heldBlock.getRenderType() === BlockRenderType.SLAB) {
                                let hitBlock = Block.getById(typeId);
                                if (hitBlock.getRenderType() === BlockRenderType.SLAB && heldId === typeId) {
                                    if (typeof hitBlock.onBlockActivated === 'function') {
                                        if (hitBlock.onBlockActivated(this.world, hitResult.x, hitResult.y, hitResult.z, this.player)) {
                                            this.player.swingArm();
                                            return;
                                        }
                                    }
                                }
                            }
                            
                            // 2. Determine metadata for top half (Slab) or upside down (Stairs)
                            const relativeHitY = hitResult.vector.y - hitResult.y;

                            if (hitResult.face === EnumBlockFace.BOTTOM || 
                                (hitResult.face !== EnumBlockFace.TOP && relativeHitY > 0.5)) {
                                
                                metadata |= 8; // Top half / Upside down bit
                            }
                        }
                        
                        // 3. Place block if spot is replaceable
                        if (isReplaceable) {
                            // Check multiplayer build permissions
                            if (this.multiplayer.connected && !this.multiplayer.isHosting) {
                                if (this.multiplayer._localPermissions && !this.multiplayer._localPermissions.canBuild) {
                                    return;
                                }
                            }

                            if (heldBlock.canPlaceBlockAt(this.world, placeX, placeY, placeZ)) {
                                
                                // Prevent placing blocks inside the player (Collision Check)
                                const type = heldBlock.getRenderType();
                                // Check if block is solid or is a special type that has collision
                                const hasCollision = heldBlock.isSolid() || 
                                                    type === BlockRenderType.STAIRS || 
                                                    type === BlockRenderType.BED ||
                                                    type === BlockRenderType.SLAB ||
                                                    type === BlockRenderType.FENCE ||
                                                    type === BlockRenderType.FENCE_GATE ||
                                                    type === BlockRenderType.WALL ||
                                                    type === BlockRenderType.DOOR ||
                                                    type === BlockRenderType.PUMPKIN ||
                                                    type === BlockRenderType.CHEST ||
                                                    type === BlockRenderType.FURNACE ||
                                                    type === BlockRenderType.CRAFTING_TABLE;

                                if (hasCollision) {
                                    // Check against potential block bounding box
                                    let blockBox;
                                    
                                    if (heldBlock.getRenderType() === BlockRenderType.SLAB) {
                                        if (metadata === 8) { // Top slab
                                            blockBox = new BoundingBox(placeX, placeY + 0.5, placeZ, placeX + 1, placeY + 1, placeZ + 1);
                                        } else { // Bottom slab
                                            blockBox = new BoundingBox(placeX, placeY, placeZ, placeX + 1, placeY + 0.5, placeZ + 1);
                                        }
                                    } else {
                                        // Full block check
                                        blockBox = new BoundingBox(placeX, placeY, placeZ, placeX + 1, placeY + 1, placeZ + 1);
                                    }
                                    
                                    // Check intersection with player
                                    if (this.player.boundingBox.intersects(blockBox)) {
                                        return;
                                    }

                                    // Check intersection with other entities
                                    for (let entity of this.world.entities) {
                                         if (entity !== this.player && entity.canBeCollidedWith && entity.boundingBox.intersects(blockBox)) {
                                             return;
                                         }
                                    }
                                }

                                // Place block
                                this.world.setBlockAt(placeX, placeY, placeZ, heldId, metadata);

                                // Call onBlockPlaced for metadata (e.g., orientation, door top half)
                                // We pass the face used to find the placeX,Y,Z
                                heldBlock.onBlockPlaced(this.world, placeX, placeY, placeZ, hitResult.face);

                                // Play placing sound
                                let sound = heldBlock.getSound();
                                if (sound) {
                                    this.soundManager.playSound(sound.getStepSound(), placeX + 0.5, placeY + 0.5, placeZ + 0.5, 0.5, sound.getPitch() * 0.8);
                                }

                                this.player.swingArm();

                                // Consume item in survival
                                if (this.player.gameMode !== 1) {
                                    this.player.inventory.consumeItem(heldId);
                                }

                                this.worldRenderer.flushRebuild = true;
                                return;
                            }
                        }
                    }
                    // --- END: Generic Block Placement/Item Use ---
                }
            }

            this.worldRenderer.flushRebuild = true;
        }
    }

    onMouseReleased(button) {
        if (button === 2) { // Right click release
            // Fire arrow if holding bow
            let itemStackId = this.player.inventory.getItemInSelectedSlot();
            if (itemStackId === BlockRegistry.BOW.getId()) {
                if (this.bowPullDuration > 0) {
                    this.fireArrow(this.bowPullDuration);
                }
                this.bowPullDuration = 0;
            }
            
            // Throw snowball if holding snowball
            if (itemStackId === BlockRegistry.SNOWBALL.getId()) {
                if (this.snowballThrowTimer <= 0) {
                    this.fireSnowball();
                    this.snowballThrowTimer = 5; // 0.25 second cooldown
                }
            }

            // Throw ender pearl
            if (itemStackId === BlockRegistry.ENDER_PEARL.getId()) {
                if (this.enderPearlThrowTimer <= 0) {
                    this.fireEnderPearl();
                    this.enderPearlThrowTimer = 10;
                }
            }
        }
    }

    fireSnowball() {
        if (this.player.gameMode !== 1 && !this.player.inventory.consumeItem(BlockRegistry.SNOWBALL.getId())) {
             return;
        }

        this.player.swingArm();

        let snowball = new EntitySnowball(this, this.world);
        snowball.owner = this.player;

        let look = this.player.getLook(1.0);
        let eyePos = this.player.getPositionEyes(1.0);
        
        // Spawn slightly in front of eyes
        let spawnX = eyePos.x + look.x * 0.5;
        let spawnY = eyePos.y + look.y * 0.5;
        let spawnZ = eyePos.z + look.z * 0.5;
        
        snowball.setPosition(spawnX, spawnY, spawnZ);

        let speed = 1.2; 
        snowball.motionX = look.x * speed;
        snowball.motionY = look.y * speed + 0.1; // Add initial lift
        snowball.motionZ = look.z * speed;
        
        this.world.addEntity(snowball);
        this.soundManager.playSound("step.cloth", spawnX, spawnY, spawnZ, 0.6, 1.0);
    }

    fireEnderPearl() {
        if (this.player.gameMode !== 1 && !this.player.inventory.consumeItem(BlockRegistry.ENDER_PEARL.getId())) {
             return;
        }

        this.player.swingArm();

        let pearl = new EntityEnderPearl(this, this.world);
        pearl.owner = this.player;

        let look = this.player.getLook(1.0);
        let eyePos = this.player.getPositionEyes(1.0);
        
        let spawnX = eyePos.x + look.x * 0.5;
        let spawnY = eyePos.y + look.y * 0.5;
        let spawnZ = eyePos.z + look.z * 0.5;
        
        pearl.setPosition(spawnX, spawnY, spawnZ);

        let speed = 1.5; 
        pearl.motionX = look.x * speed;
        pearl.motionY = look.y * speed + 0.15; 
        pearl.motionZ = look.z * speed;
        
        this.world.addEntity(pearl);
        this.soundManager.playSound("random.bow", spawnX, spawnY, spawnZ, 0.5, 0.4);
    }

    fireArrow(chargeTicks) {
        let force = chargeTicks / 20.0;
        force = (force * force + force * 2.0) / 3.0;

        if (force < 0.1) return;
        if (force > 1.0) force = 1.0;

        // Consume arrow in survival
        if (this.player.gameMode !== 1) {
            if (!this.player.inventory.consumeItem(BlockRegistry.ARROW.getId())) return;
            
            let itemStack = this.player.inventory.items[this.player.inventory.selectedSlotIndex];
            if (itemStack && itemStack.id === BlockRegistry.BOW.getId()) {
                itemStack.damage = (itemStack.damage || 0) + 1;
                if (itemStack.damage >= 384) {
                    this.player.inventory.setItemInSelectedSlot(0);
                    this.soundManager.playSound("random.break", this.player.x, this.player.y, this.player.z, 1.0, 1.0);
                }
            }
        }

        this.player.swingArm();

        let arrow = new EntityArrow(this, this.world);
        arrow.owner = this.player;
        
        let look = this.player.getLook(1.0);
        let eyePos = this.player.getPositionEyes(1.0);
        
        let spawnX = eyePos.x + look.x * 0.5;
        let spawnY = eyePos.y + look.y * 0.5;
        let spawnZ = eyePos.z + look.z * 0.5;
        
        arrow.setPosition(spawnX, spawnY, spawnZ);

        let speed = force * 2.5; 
        arrow.motionX = look.x * speed;
        arrow.motionY = look.y * speed + 0.1; // Add initial lift
        arrow.motionZ = look.z * speed;
        
        this.world.addEntity(arrow);
        
        let pitchVal = 1.0 / (Math.random() * 0.4 + 1.2) + force * 0.5;
        this.soundManager.playSound("random.bow", spawnX, spawnY, spawnZ, 1.0, pitchVal);
    }

    onMouseScroll(delta) {
        if (this.currentScreen !== null) {
            this.currentScreen.handleMouseScroll(delta);
        } else if (this.isInGame()) {
            // Check for item scroll triggers (negative delta is scroll up)
            let heldStack = this.player.inventory.getStackInSlot(this.player.inventory.selectedSlotIndex);
            if (heldStack && heldStack.tag) {
                if (delta < 0 && heldStack.tag.onScrollUp) {
                    this.executeTaggedCommand(heldStack, heldStack.tag.onScrollUp);
                    return;
                }
                if (delta > 0 && heldStack.tag.onScrollDown) {
                    this.executeTaggedCommand(heldStack, heldStack.tag.onScrollDown);
                    return;
                }
            }
            this.player.inventory.shiftSelectedSlot(delta);
        }
    }

    executeTaggedCommand(stack, commandString) {
        // Check for UI tag first
        if (stack.tag && stack.tag.ui) {
            let layout = stack.tag.ui;
            if (typeof layout === 'string') {
                try { layout = JSON.parse(layout); } catch(e) {}
            }

            if (layout.persistent) {
                // Add to persistent HUD instead of opening screen
                this.hudElements.set(stack.tag.name || "item_hud", layout);
                this.addMessageToChat("§eHUD Overlay enabled.");
            } else {
                import("./gui/screens/GuiDynamic.js").then(module => {
                    this.displayScreen(new module.default(stack.tag.name || "Custom Item", layout));
                });
            }
            
            // If we only have a UI and no associated command string, exit here
            if (!commandString || !commandString.startsWith("/")) return;
        }

        if (!commandString) return;

        let finalCmd = commandString;

        // Add dynamic tags for what the player is looking at
        let hit = this.player.rayTrace(100, 1.0);
        let lx = 0, ly = 0, lz = 0;
        if (hit) {
            lx = Math.floor(hit.x);
            ly = Math.floor(hit.y);
            lz = Math.floor(hit.z);
        } else {
            // If nothing hit, use player coords or far away point?
            // Use current block look if possible
            lx = Math.floor(this.player.x);
            ly = Math.floor(this.player.y);
            lz = Math.floor(this.player.z);
        }

        const dynamicTags = {
            "look_x": lx,
            "look_y": ly,
            "look_z": lz
        };

        // Variable replacement from tags
        if (stack.tag) {
            for (let key in stack.tag) {
                let val = stack.tag[key];
                finalCmd = finalCmd.split(`{${key}}`).join(val);
            }
        }
        
        // Dynamic variable replacement
        for (let key in dynamicTags) {
            finalCmd = finalCmd.split(`{${key}}`).join(dynamicTags[key]);
        }

        // Storage variable resolution: {storage:path.to.key}
        if (finalCmd.includes("{storage:")) {
            const matches = finalCmd.match(/\{storage:([a-zA-Z0-9.]+)\}/g);
            if (matches) {
                for (let m of matches) {
                    const path = m.substring(9, m.length - 1);
                    const val = this.commandHandler.getStorageValue(path);
                    finalCmd = finalCmd.replace(m, val !== undefined ? JSON.stringify(val) : "undefined");
                }
            }
        }

        this.commandHandler.handleMessage(finalCmd, true); // Silent for tagged commands
    }

    addMessageToChat(message) {
        if (this.ingameOverlay && this.ingameOverlay.chatOverlay) {
            this.ingameOverlay.chatOverlay.addMessage(message);
        }
    }

    isPaused() {
        if (this.multiplayer && this.multiplayer.connected) return false;
        return this.currentScreen !== null && this.currentScreen.doesGuiPauseGame();
    }

    stop() {
        this.running = false;
        this.worldRenderer.reset();
        this.screenRenderer.reset();
    }

    swapHands() {
        if (!this.player) return;
        const inv = this.player.inventory;
        const mainIdx = inv.selectedSlotIndex;
        const main = inv.items[mainIdx];
        const off = inv.offhand;

        inv.items[mainIdx] = off;
        inv.offhand = main;

        this.soundManager.playSound("random.pop", this.player.x, this.player.y, this.player.z, 0.3, 1.2);
        if (this.itemRenderer) this.itemRenderer.reset();
    }

    getThreeTexture(id) {
        if (this._threeTextureCache.has(id)) {
            return this._threeTextureCache.get(id);
        }

        if (!(id in this.resources)) {
            console.error("Texture not found: " + id);
            return;
        }

        let image = this.resources[id];
        let canvas = document.createElement('canvas');
        let context = canvas.getContext("2d");
        canvas.width = image.width;
        canvas.height = image.height;
        context.imageSmoothingEnabled = false;
        context.drawImage(image, 0, 0, image.width, image.height);
        
        let tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        
        // Apply global filtering setting
        const filter = this.getTextureFilter();
        tex.magFilter = filter;
        tex.minFilter = filter;

        this._threeTextureCache.set(id, tex);
        return tex;
    }

    async loadActiveMods() {
        try {
            const module = await import("./world/storage/WorldStorage.js");
            const WorldStorage = module.default;
            const modList = await WorldStorage.getModList();
            
            for (let modInfo of modList) {
                const blob = await WorldStorage.getMod(modInfo.name);
                if (blob) {
                    await this.applyModFromBlob(blob);
                }
            }
        } catch (e) {
            console.error("Failed to load mods:", e);
        }
    }

    async applyModFromBlob(blob) {
        const JSZip = (await import("jszip")).default;
        const EntityMod = (await import("./entity/EntityMod.js")).default;
        const arrayBuffer = await blob.arrayBuffer();
        const zip = await JSZip.loadAsync(arrayBuffer);
        
        const modJsonFile = zip.file("mod.json");
        if (!modJsonFile) return;

        let modData;
        try {
            modData = JSON.parse(await modJsonFile.async("string"));
        } catch (e) {
            console.error("Failed to parse mod.json:", e);
            return;
        }
        
        // 1. Process Blocks
        for (let blockData of (modData.blocks || [])) {
            const texFile = zip.file(blockData.texture);
            if (texFile) {
                const texBlob = await texFile.async("blob");
                const img = await this.window._loadImageFromBlob(texBlob);
                const texKey = `mod_${modData.id}_${blockData.texture}`;
                this.resources[texKey] = img;

                const modBlock = BlockRegistry.registerModBlock(
                    blockData.id, 
                    blockData.name, 
                    texKey, 
                    blockData.hardness || 1.0, 
                    blockData.sound || "stone",
                    {
                        gravity: !!blockData.gravity,
                        light: blockData.light || 0,
                        damage: blockData.damage || 0,
                        foliage: !!blockData.foliage,
                        climbable: !!blockData.climbable,
                        container: !!blockData.container,
                        containerName: blockData.containerName,
                        textures: blockData.textures
                    }
                );

                // Handle multi-texture loading for mod blocks
                if (blockData.textures) {
                    for (let faceKey of ['top', 'bottom', 'side']) {
                        const path = blockData.textures[faceKey];
                        if (path && zip.file(path)) {
                            const blob = await zip.file(path).async("blob");
                            const img = await this.window._loadImageFromBlob(blob);
                            const tKey = `mod_${modData.id}_${path}`;
                            this.resources[tKey] = img;
                            modBlock.customTextures[faceKey] = tKey;
                        }
                    }
                }
                modBlock.hardness = blockData.hardness || 1.0;
                this.commandHandler.itemMap[blockData.name.toLowerCase().replace(/\s+/g, '_')] = blockData.id;
            }
        }

        // 2. Process Items
        for (let itemData of (modData.items || [])) {
            const texFile = zip.file(itemData.texture);
            if (texFile) {
                const texBlob = await texFile.async("blob");
                const img = await this.window._loadImageFromBlob(texBlob);
                const texKey = `mod_${modData.id}_item_${itemData.texture}`;
                this.resources[texKey] = img;

                BlockRegistry.registerModItem(
                    itemData.id,
                    itemData.name,
                    texKey,
                    {
                        damage: itemData.damage || 0,
                        durability: itemData.durability || 0,
                        throwable: !!itemData.throwable,
                        onThrow: itemData.onThrow || null,
                        stackSize: itemData.stackSize || 64
                    }
                );
                this.commandHandler.itemMap[itemData.name.toLowerCase().replace(/\s+/g, '_')] = itemData.id;
            }
        }

        // 3. Process Entities
        for (let entData of (modData.entities || [])) {
            const modelFile = zip.file(entData.model);
            if (modelFile) {
                const modelBlob = await modelFile.async("blob");
                // Create a temporary URL for the model
                const modelUrl = URL.createObjectURL(modelBlob);
                const modelKey = `mod_entity_${modData.id}_${entData.id}`;
                
                // Store the mod config in the class map so Summon command can find it
                if (!this.commandHandler.mobMap) this.commandHandler.mobMap = {};
                
                // We wrap the EntityMod with the specific data
                const CustomEntityClass = class extends EntityMod {
                    constructor(mc, world) {
                        super(mc, world, { ...entData, model: modelUrl });
                    }
                };
                Object.defineProperty(CustomEntityClass, "name", { value: "EntityMod_" + entData.id });
                
                this.commandHandler.mobMap[entData.id.toLowerCase()] = CustomEntityClass;
                this.worldRenderer.entityRenderManager.push(CustomEntityClass, (await import("./render/entity/GltfEntityRenderer.js")).default);
            }
        }

        // 4. Process Structures
        for (let structData of (modData.structures || [])) {
            // Validate structure data
            if (structData.name && structData.data && structData.data.blocks) {
                this.moddedStructures.push({
                    name: structData.name,
                    spawnChance: structData.spawnChance || 5,
                    biomes: structData.biomes || ["plains"],
                    data: structData.data
                });
            }
        }

        console.log(`Mod '${modData.name}' loaded.`);
    }

    getTextureFilter() {
        return this.settings.bilinearFiltering ? THREE.LinearFilter : THREE.NearestFilter;
    }

    /**
     * Recreate and rebind Three textures from the raw image resources so changes take effect immediately.
     * This updates common textures used across renderers and forces materials to use the new textures.
     */
    async refreshTextures(reloadFromDisk = false, applyPack = true) {
        try {
            // Clear internal texture cache so new textures are generated
            this._threeTextureCache.clear();

            // Handle Default Pack restoration explicitly
            if (!this.settings.activeResourcePack) {
                for (const k in this.originalResources) {
                    this.resources[k] = this.originalResources[k];
                }
            }

            // Check for custom resource pack
            if (this.settings.activeResourcePack && applyPack) {
                const module = await import("./world/storage/WorldStorage.js");
                const blob = await module.default.getResourcePack(this.settings.activeResourcePack);
                if (blob) {
                    await this.window._applyPackFromBlob(blob);
                    return; 
                }
            }

            // Restore original images immediately if we saved them at startup; otherwise reload from disk asynchronously
            if (reloadFromDisk) {
                const reloadList = [
                    'misc/grasscolor.png',
                    'gui/font.png',
                    'gui/gui.png',
                    'gui/background.png',
                    'gui/icons.png',
                    'terrain/sun.png',
                    'terrain/moon.png',
                    // 'char.png', // Removed to prevent resetting selected skin
                    'gui/title/minecraft.png',
                    'gui/title/background/panorama_0.png',
                    'gui/title/background/panorama_1.png',
                    'gui/title/background/panorama_2.png',
                    'gui/title/background/panorama_3.png',
                    'gui/title/background/panorama_4.png',
                    'gui/title/background/panorama_5.png',
                    '../../foliage.png',
                    '../../grasslandfoliage.png'
                ];
                for (const rel of reloadList) {
                    // If we have an original saved image for this resource use it immediately
                    if (this.originalResources && this.originalResources[rel]) {
                        this.resources[rel] = this.originalResources[rel];
                        continue;
                    }
                    try {
                        const img = new Image();
                        img.src = "src/resources/" + rel;
                        img.onload = (() => { this.resources[rel] = img; }).bind(this);
                        // keep existing resource immediately if load is slow; onload will replace when ready
                    } catch (e) {
                        // ignore errors and keep current resource
                    }
                }
            }
            
            // Recreate and rebind Three textures from the raw image resources so changes take effect immediately.
            if (this.worldRenderer) {
                // If the project includes blocks.png use it (it is a 14-sprite sheet as requested),
                // otherwise fall back to the original terrain/terrain.png file.
                const filter = this.getTextureFilter();

                if (this.resources['../../blocks.png']) {
                    this.worldRenderer.textureTerrain = this.getThreeTexture('../../blocks.png');
                } else if (this.resources['terrain/terrain.png']) {
                    this.worldRenderer.textureTerrain = this.getThreeTexture('terrain/terrain.png');
                }
                if (this.worldRenderer.textureTerrain) {
                    // Ensure sprite sheet vertical orientation is corrected (blocks.png is upside-down)
                    this.worldRenderer.textureTerrain.flipY = false;
                    this.worldRenderer.textureTerrain.magFilter = filter;
                    this.worldRenderer.textureTerrain.minFilter = filter;
                }
                if (this.resources['terrain/sun.png']) {
                    this.worldRenderer.textureSun = this.getThreeTexture('terrain/sun.png');
                    this.worldRenderer.textureSun.magFilter = filter;
                    this.worldRenderer.textureSun.minFilter = filter;
                }
                if (this.resources['terrain/moon.png']) {
                    this.worldRenderer.textureMoon = this.getThreeTexture('terrain/moon.png');
                    this.worldRenderer.textureMoon.magFilter = filter;
                    this.worldRenderer.textureMoon.minFilter = filter;
                }
                // Rebind block renderer tessellator texture
                if (this.worldRenderer.blockRenderer && this.worldRenderer.blockRenderer.tessellator) {
                    this.worldRenderer.blockRenderer.tessellator.bindTexture(this.worldRenderer.textureTerrain);
                }
                if (this.worldRenderer.sun && this.worldRenderer.sun.material) {
                    this.worldRenderer.sun.material.map = this.worldRenderer.textureSun;
                    this.worldRenderer.sun.material.alphaMap = this.worldRenderer.textureSun;
                    this.worldRenderer.sun.material.needsUpdate = true;
                }
                if (this.worldRenderer.moon && this.worldRenderer.moon.material) {
                    this.worldRenderer.moon.material.map = this.worldRenderer.textureMoon;
                    this.worldRenderer.moon.material.alphaMap = this.worldRenderer.textureMoon;
                    this.worldRenderer.moon.material.needsUpdate = true;
                }
                if (this.worldRenderer.realisticMoon && this.worldRenderer.realisticMoon.material) {
                    this.worldRenderer.realisticMoon.material.map = this.worldRenderer.textureMoon;
                    this.worldRenderer.realisticMoon.material.needsUpdate = true;
                }

                // Refresh all custom block tessellators
                if (this.worldRenderer.blockRenderer && this.worldRenderer.blockRenderer.textureTessellators) {
                    for (let [name, tess] of this.worldRenderer.blockRenderer.textureTessellators) {
                        let tex = this.getThreeTexture(name);
                        if (tex) {
                            tex.magFilter = filter;
                            tex.minFilter = filter;
                            tex.flipY = false;
                            tess.bindTexture(tex);
                        }
                    }
                }

                // Refresh portal texture
                if (this.resources['../../nether_portal.png']) {
                    this.worldRenderer.texturePortal = this.getThreeTexture('../../nether_portal.png');
                    if (this.worldRenderer.texturePortal) {
                        this.worldRenderer.texturePortal.magFilter = filter;
                        this.worldRenderer.texturePortal.minFilter = filter;
                        this.worldRenderer.texturePortal.wrapS = THREE.RepeatWrapping;
                        this.worldRenderer.texturePortal.wrapT = THREE.RepeatWrapping;
                        this.worldRenderer.texturePortal.repeat.set(1, 1/32);
                        
                        // Rebind to tessellator
                        if (this.worldRenderer.blockRenderer && this.worldRenderer.blockRenderer.portalTessellator) {
                            this.worldRenderer.blockRenderer.portalTessellator.bindTexture(this.worldRenderer.texturePortal);
                        }
                    }
                }

                // Refresh water texture
                if (this.resources['../../water_flow (4).png']) {
                    let waterTex = this.getThreeTexture('../../water_flow (4).png');
                    if (waterTex) {
                        waterTex.magFilter = filter;
                        waterTex.minFilter = filter;
                        waterTex.wrapS = THREE.RepeatWrapping;
                        waterTex.wrapT = THREE.RepeatWrapping;
                        waterTex.flipY = false;
                        waterTex.repeat.set(1, 1/32);
                    }
                }

                // Refresh clouds
                if (this.resources['../../clouds.png']) {
                    this.worldRenderer.textureClouds = this.getThreeTexture('../../clouds.png');
                    if (this.worldRenderer.textureClouds) {
                        this.worldRenderer.textureClouds.magFilter = filter;
                        this.worldRenderer.textureClouds.minFilter = filter;
                        this.worldRenderer.textureClouds.wrapS = THREE.RepeatWrapping;
                        this.worldRenderer.textureClouds.wrapT = THREE.RepeatWrapping;
                        this.worldRenderer.rebuildClouds();
                    }
                }

                // Refresh break animation texture
                if (this.resources['../../breakanimation.png']) {
                    this.worldRenderer.textureBreakAnimation = this.getThreeTexture('../../breakanimation.png');
                    if (this.worldRenderer.textureBreakAnimation) {
                        this.worldRenderer.textureBreakAnimation.magFilter = filter;
                        this.worldRenderer.textureBreakAnimation.minFilter = filter;
                        this.worldRenderer.textureBreakAnimation.wrapS = THREE.RepeatWrapping;
                        
                        // Re-apply repeat settings based on frame count
                        const frameCount = this.worldRenderer._breakAnimationFrameCount || 6;
                        this.worldRenderer.textureBreakAnimation.repeat.set(1 / frameCount, 1);
                        
                        // Update material
                        if (this.worldRenderer.breakAnimationMaterial) {
                            this.worldRenderer.breakAnimationMaterial.map = this.worldRenderer.textureBreakAnimation;
                            this.worldRenderer.breakAnimationMaterial.needsUpdate = true;
                        }
                    }
                }
            }
            // Update all entities and their renderer caches
            if (this.world && this.world.entities) {
                for (let entity of this.world.entities) {
                    if (entity && entity.renderer) {
                        // Reset specialized entity renderer caches (Boats, etc)
                        if (typeof entity.renderer.resetCache === 'function') {
                            entity.renderer.resetCache();
                        }

                        // Update character texture used by player/remote player renderers
                        if (this.resources['char.png'] && entity.renderer.textureCharacter !== undefined) {
                            entity.renderer.textureCharacter = this.getThreeTexture('char.png');
                            entity.renderer.textureCharacter.magFilter = filter;
                            entity.renderer.textureCharacter.minFilter = filter;
                        }

                        // Force full rebuild on next render frame
                        if (entity.renderer.group) {
                            delete entity.renderer.group.buildMeta;
                        }
                    }
                }
            }
            // Recreate GUI textures used by canvas2d rendering are read directly from this.resources (images),
            // so no extra step is required for 2D canvas; mark GUI renderer to reinitialize resolution to redraw
            if (this.window && this.screenRenderer) {
                this.screenRenderer.initialize();
                this.fontRenderer = new FontRenderer(this);
                this.grassColorizer = new GrassColorizer(this);
            }

            if (this.worldRenderer) {
                // Clear Gui tinted icon cache to pick up new textures
                if (this.ingameOverlay) {
                    this.ingameOverlay._tintedIconCache = {};
                }
                if (this.currentScreen) {
                    this.currentScreen._tintedIconCache = {};
                }

                // Force specialized tessellators to re-bind on next use
                if (this.worldRenderer.blockRenderer) {
                    const br = this.worldRenderer.blockRenderer;
                    [
                        br.foliageTessellator, br.oreTessellator, br.craftingTableTessellator,
                        br.doorTessellator, br.chestTessellator, br.furnaceTessellator,
                        br.fireTessellator, br.portalTessellator
                    ].forEach(t => {
                        if (t && t.material) {
                            t.material.map = null;
                            t.material.needsUpdate = true;
                        }
                    });
                    
                    // Rebind specific tessellators if their textures are available
                    if (this.resources['../../chest.png.png'] && br.chestTessellator) {
                        const tex = this.getThreeTexture('../../chest.png.png');
                        tex.magFilter = filter;
                        tex.minFilter = filter;
                        tex.flipY = false;
                        br.chestTessellator.bindTexture(tex);
                    }
                    if (this.resources['../../furnace.png.png'] && br.furnaceTessellator) {
                        const tex = this.getThreeTexture('../../furnace.png.png');
                        tex.magFilter = filter;
                        tex.minFilter = filter;
                        tex.flipY = false;
                        br.furnaceTessellator.bindTexture(tex);
                    }
                    if (this.resources['../../All doors.png'] && br.doorTessellator) {
                        const tex = this.getThreeTexture('../../All doors.png');
                        tex.magFilter = filter;
                        tex.minFilter = filter;
                        tex.flipY = false;
                        br.doorTessellator.bindTexture(tex);
                    }
                    if (this.resources['../../nether_portal.png'] && br.portalTessellator) {
                        const tex = this.getThreeTexture('../../nether_portal.png');
                        tex.magFilter = filter;
                        tex.minFilter = filter;
                        tex.wrapS = THREE.RepeatWrapping;
                        tex.wrapT = THREE.RepeatWrapping;
                        tex.flipY = false;
                        tex.repeat.set(1, 1/32);
                        br.portalTessellator.bindTexture(tex);
                        this.worldRenderer.texturePortal = tex;
                    }
                }

                this.worldRenderer.rebuildAll();
                this.worldRenderer.flushRebuild = true;
            }

            // Re-initialize current screen to pick up new textures
            if (this.currentScreen) {
                this.currentScreen.init();
                // Special handling for panorama update in MainMenu
                if (this.currentScreen.initPanoramaRenderer) {
                    this.currentScreen.initPanoramaRenderer();
                }
            }
        } catch (e) {
            console.warn("refreshTextures failed:", e);
        }
    }
}