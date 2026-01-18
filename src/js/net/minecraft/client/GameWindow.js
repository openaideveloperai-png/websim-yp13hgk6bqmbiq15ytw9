import GuiIngameMenu from "./gui/screens/GuiIngameMenu.js";
import GuiMainMenu from "./gui/screens/GuiMainMenu.js";
import Keyboard from "../util/Keyboard.js";
import Minecraft from "./Minecraft.js";
// JSZip from esm.sh for ZIP reading
// add GuiChat import for mobile chat button
import GuiChat from "./gui/screens/GuiChat.js";
import GuiOptions from "./gui/screens/GuiOptions.js";
import MathHelper from "../util/MathHelper.js";
import JSZip from "jszip";

// ADD IMPORT: GLTFLoader for GLB loading
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
// ADD: import Three.js namespace so THREE is available in this module
import * as THREE from "three";

export default class GameWindow {

    constructor(minecraft, canvasWrapperId) {
        this.minecraft = minecraft;
        this.canvasWrapperId = canvasWrapperId;

        // sequence detection for texture import (press 'S' then 'C')
        this.mouseMotionX = 0;
        this.mouseMotionY = 0;
        this.mouseX = window.innerWidth / 4; // Initial position for controller cursor
        this.mouseY = window.innerHeight / 4;
        this.mouseLocked = false;
        this.actualMouseLocked = false;

        this.isMobile = this.detectTouchDevice();

        // Get canvas wrapper
        this.wrapper = document.getElementById(this.canvasWrapperId);

        // Create world renderer
        this.canvas = document.createElement('canvas');
        this.wrapper.appendChild(this.canvas);

        // Create screen renderer
        this.canvas2d = document.createElement('canvas');

        // Create canvas for item counts
        this.canvasCounts = document.createElement('canvas');

        // Create canvas for 3D items in GUI
        this.canvasItems = document.createElement('canvas');

        // Append canvases and set z-index for layering
        this.canvas2d.style.position = 'absolute';
        this.canvas2d.style.left = '0';
        this.canvas2d.style.top = '0';
        this.canvas2d.style.zIndex = '10'; // GUI layer (BG, Bars, Crosshair)
        this.wrapper.appendChild(this.canvas2d);

        this.canvasCounts.style.position = 'absolute';
        this.canvasCounts.style.left = '0';
        this.canvasCounts.style.top = '0';
        this.canvasCounts.style.zIndex = '12'; // Item counts layer (Text)
        this.wrapper.appendChild(this.canvasCounts);

        this.canvasItems.style.position = 'absolute';
        this.canvasItems.style.left = '0';
        this.canvasItems.style.top = '0';
        this.canvasItems.style.zIndex = '11'; // 3D GUI items layer (Blocks)
        this.wrapper.appendChild(this.canvasItems);

        let mouseDownInterval = null;

        // Request focus
        document.onclick = () => {
            if (this.minecraft.currentScreen === null) {
                this.requestFocus();
            }
        }

        window.addEventListener('resize', _ => this.updateWindowSize(), false);

        // Focus listener
        document.addEventListener('pointerlockchange', _ => this.onFocusChanged(), false);

        // Mouse motion
        document.addEventListener('mousemove', event => {
            this.onMouseMove(event);
            
            // Hide controller cursor if mouse moves
            if (this.minecraft) this.minecraft.usingControllerCursor = false;

            // Handle mouse move on screen
            if (!(minecraft.currentScreen === null)) {
                minecraft.currentScreen.mouseDragged(event.clientX / this.scaleFactor, event.clientY / this.scaleFactor, event.button);
            }
        }, false);

        // Mouse release
        document.addEventListener('mouseup', event => {
            // Handle mouse release on screen
            if (!(minecraft.currentScreen === null)) {
                minecraft.currentScreen.mouseReleased(event.clientX / this.scaleFactor, event.clientY / this.scaleFactor, event.button);
            } else if (this.minecraft.isInGame() && this.minecraft.hasInGameFocus()) {
                // Handle in-game release
                this.minecraft.onMouseReleased(event.button);
            }

            if (event.button === 0) {
                minecraft.isLeftMouseDown = false;
            }
            if (event.button === 2) {
                minecraft.isRightMouseDown = false;
            }

            if (mouseDownInterval) {
                clearInterval(mouseDownInterval);
                mouseDownInterval = null;
            }
        }, false);

        // Losing focus event
        this.canvas.addEventListener("mouseout", () => {
            if (minecraft.currentScreen === null) {
                minecraft.displayScreen(new GuiIngameMenu());
            }

            if (mouseDownInterval) {
                clearInterval(mouseDownInterval);
                mouseDownInterval = null;
            }
        });

        // Mouse buttons
        document.addEventListener('mousedown', event => {
            // Create sound engine (It has to be created after user interaction)
            if (!minecraft.soundManager.isCreated()) {
                minecraft.soundManager.create(minecraft.worldRenderer);
            }

            if (event.button === 0) {
                minecraft.isLeftMouseDown = true;
            }
            if (event.button === 2) {
                minecraft.isRightMouseDown = true;
            }

            // Handle in-game mouse click
            if (!this.isMobile && minecraft.hasInGameFocus()) {
                minecraft.onMouseClicked(event.button);

                // Start interval to repeat the mouse event for non-left-clicks
                if (event.button !== 0) {
                    if (mouseDownInterval) clearInterval(mouseDownInterval);
                    mouseDownInterval = setInterval(() => minecraft.onMouseClicked(event.button), 250);
                }
            }

            // Handle mouse click on screen
            if (!(minecraft.currentScreen === null)) {
                minecraft.currentScreen.mouseClicked(event.clientX / this.scaleFactor, event.clientY / this.scaleFactor, event.button);
            }
        }, false);

        // Mouse scroll
        document.addEventListener('wheel', (event) => {
            let delta = Math.sign(event.deltaY);
            minecraft.onMouseScroll(delta);
        }, false);

        // Prevent default context menu (right-click menu)
        document.addEventListener('contextmenu', event => event.preventDefault());

        // Keyboard interaction with screen
        window.addEventListener('keydown', (event) => {
            if (event.code === "F11") {
                return; // Toggle fullscreen
            }

            // Prevent key
            event.preventDefault();

            // If Escape suppression is active (e.g. right after texture import), ignore Escape
            if (event.code === 'Escape' && this.minecraft && this.minecraft._suppressEscUntil && Date.now() < this.minecraft._suppressEscUntil) {
                return;
            }

            // Detect sequence S -> C while in-game AND not in a menu (prevents opening file picker while typing in chat)
            if (this.minecraft && this.minecraft.isInGame() && this.minecraft.currentScreen === null) {
                if (event.code === "KeyS") {
                    // start sequence
                    this._textureSeq = ['KeyS'];
                    clearTimeout(this._textureSeqTimeout);
                    this._textureSeqTimeout = setTimeout(() => { this._textureSeq = []; }, 2000);
                } else if (event.code === "KeyC" && this._textureSeq.length === 1 && this._textureSeq[0] === 'KeyS') {
                    // sequence matched: open ZIP picker
                    this._textureSeq = [];
                    clearTimeout(this._textureSeqTimeout);
                    this._openTextureZipPicker();
                }
            }

            if (!(minecraft.currentScreen === null)) {
                // Handle key type on screen
                minecraft.currentScreen.keyTyped(event.code, event.key);
            } else if (event.code === 'Escape') {
                minecraft.displayScreen(new GuiIngameMenu());
            } else {
                minecraft.onKeyPressed(event.code);
            }
        });

        // Keyboard interaction with screen
        window.addEventListener('keyup', (event) => {
            // Prevent key
            event.preventDefault();

            if (!(minecraft.currentScreen === null)) {
                // Handle key release on screen
                minecraft.currentScreen.keyReleased(event.code);
            }
        });

        // Touch interaction
        this.touchMoveIdentifier = null;
        this.touchStartTime = 0;
        this.isWorldTouch = false;

        window.addEventListener('touchstart', (event) => {
            // Create sound engine
            if (!minecraft.soundManager.isCreated()) {
                minecraft.soundManager.create(minecraft.worldRenderer);
            }

            for (let i = 0; i < event.changedTouches.length; i++) {
                let touch = event.changedTouches[i];
                let x = touch.clientX;
                let y = touch.clientY;
                
                // 1. UI Check: If touching a button, skip world interaction
                const btn = touch.target.closest('.mc-mobile-btn');
                if (btn) continue;

                // 2. Hotbar Check
                const tx = x / this.scaleFactor;
                const ty = y / this.scaleFactor;
                const hX = this.width / 2 - 91;
                const hY = this.height - 22;
                if (tx >= hX && tx <= hX + 182 && ty >= hY && ty <= this.height) {
                    let slot = Math.floor((tx - hX) / 20);
                    minecraft.player.inventory.selectedSlotIndex = MathHelper.clamp(slot, 0, 8);
                    minecraft.soundManager.playSound("random.click", 0, 0, 0, 0.4, 1.2);
                    continue;
                }

                // 3. Right side world touch for rotation + interaction
                if (this.touchMoveIdentifier === null) {
                    this.touchMoveIdentifier = touch.identifier;
                    this.prevTouchX = x;
                    this.prevTouchY = y;
                    this.touchStartTime = Date.now();
                    this.isWorldTouch = true;
                }
            }
        }, {passive: false});

        window.addEventListener('touchmove', (event) => {
            for (let i = 0; i < event.changedTouches.length; i++) {
                let touch = event.changedTouches[i];
                if (touch.identifier === this.touchMoveIdentifier) {
                    let x = touch.clientX;
                    let y = touch.clientY;

                    this.mouseMotionX += (x - this.prevTouchX) * 2;
                    this.mouseMotionY -= (y - this.prevTouchY) * 2;

                    this.prevTouchX = x;
                    this.prevTouchY = y;

                    // If they moved significantly, it's not a tap
                    const dx = Math.abs(x - this.prevTouchX);
                    const dy = Math.abs(y - this.prevTouchY);
                    if (dx > 10 || dy > 10) {
                        // Keep world touch active for rotation, but tap detection should be wary
                    }
                }
            }
        }, {passive: false});

        window.addEventListener('touchend', (event) => {
            for (let i = 0; i < event.changedTouches.length; i++) {
                let touch = event.changedTouches[i];
                if (touch.identifier === this.touchMoveIdentifier) {
                    const duration = Date.now() - this.touchStartTime;
                    
                    // Tap -> Place
                    if (duration < 350 && this.isWorldTouch && minecraft.currentScreen === null) {
                        minecraft.onMouseClicked(2);
                    }
                    
                    this.touchMoveIdentifier = null;
                    this.touchStartTime = 0;
                    this.isWorldTouch = false;
                    minecraft.isLeftMouseDown = false;
                }
            }
        });

        // Mining interval for hold detection
        if (this.isMobile) {
            setInterval(() => {
                if (this.isWorldTouch && this.touchStartTime > 0 && (Date.now() - this.touchStartTime) > 350) {
                    if (minecraft.currentScreen === null) {
                        minecraft.isLeftMouseDown = true;
                    }
                }
            }, 50);
        }

        // Create keyboard
        Keyboard.create();

        // Create mobile controls UI and map to inputs
        this.mobileOverlay = document.getElementById('mobile-overlay');

        if (this.isMobile) {
            this.mobileOverlay.classList.add('visible');

            const s = this.minecraft.settings;
            const pressKey = (key) => Keyboard.setState(key, true);
            const releaseKey = (key) => Keyboard.setState(key, false);

            // Bind D-pad
            ['up', 'down', 'left', 'right', 'sneak'].forEach(id => {
                const el = document.getElementById('btn-' + id);
                if (!el) return;
                let key = el.dataset.key;
                if (key === "KeyW") key = s.forward;
                if (key === "KeyS") key = s.back;
                if (key === "KeyA") key = s.left;
                if (key === "KeyD") key = s.right;
                if (key === "ShiftLeft") key = s.crouching;

                el.addEventListener('touchstart', (e) => { pressKey(key); e.preventDefault(); }, {passive:false});
                el.addEventListener('touchend', (e) => { releaseKey(key); e.preventDefault(); }, {passive:false});
                el.addEventListener('touchcancel', (e) => { releaseKey(key); e.preventDefault(); }, {passive:false});
            });

            // Bind Actions
            const btnJump = document.getElementById('btn-jump');
            const btnSprint = document.getElementById('btn-sprint');
            const btnPlace = document.getElementById('btn-place');

            btnJump.addEventListener('touchstart', (e) => { pressKey(s.jump); e.preventDefault(); }, {passive:false});
            btnJump.addEventListener('touchend', (e) => { releaseKey(s.jump); e.preventDefault(); }, {passive:false});
            
            btnSprint.addEventListener('touchstart', (e) => { pressKey(s.sprinting); e.preventDefault(); }, {passive:false});
            btnSprint.addEventListener('touchend', (e) => { releaseKey(s.sprinting); e.preventDefault(); }, {passive:false});

            btnPlace.addEventListener('touchstart', (e) => {
                if (this.minecraft) {
                    this.minecraft.isRightMouseDown = true;
                    this.minecraft.onMouseClicked(2);
                }
                e.preventDefault();
            }, {passive:false});
            btnPlace.addEventListener('touchend', (e) => {
                if (this.minecraft) this.minecraft.isRightMouseDown = false;
                e.preventDefault();
            }, {passive:false});

            // Top Bar
            document.getElementById('btn-inventory').addEventListener('touchstart', (e) => {
                this.minecraft.onKeyPressed(s.inventory);
                e.preventDefault();
            }, {passive:false});

            document.getElementById('btn-chat').addEventListener('touchstart', (e) => {
                if (this.minecraft.isInGame()) this.minecraft.displayScreen(new GuiChat());
                e.preventDefault();
            }, {passive:false});

            document.getElementById('btn-pause').addEventListener('touchstart', (e) => {
                if (this.minecraft.currentScreen === null) {
                    this.minecraft.displayScreen(new GuiIngameMenu());
                } else {
                    this.minecraft.displayScreen(null);
                }
                e.preventDefault();
            }, {passive:false});
        }

        // Create hidden input to trigger on-screen keyboard and sync with GuiTextField
        this._hiddenInput = document.createElement('input');
        this._hiddenInput.type = 'text';
        this._hiddenInput.autocapitalize = 'none';
        this._hiddenInput.autocomplete = 'off';
        this._hiddenInput.spellcheck = false;
        this._hiddenInput.style.position = 'absolute';
        this._hiddenInput.style.opacity = '0';
        this._hiddenInput.style.left = '-9999px';
        this._hiddenInput.style.top = '-9999px';
        document.body.appendChild(this._hiddenInput);

        // Sync input changes to current screen's GuiTextField (if present)
        this._hiddenInput.addEventListener('input', (e) => {
            if (this.minecraft && this.minecraft.currentScreen && this.minecraft.currentScreen.fieldSeed) {
                this.minecraft.currentScreen.fieldSeed.text = e.target.value;
            }
        });

        // Hide keyboard on blur
        this._hiddenInput.addEventListener('blur', () => {
            // ensure canvas regains focus
            if (!this.isMobile) window.focus();
        });

        // Steve preview UI removed
    }

    /**
     * Open file picker for ZIP, load images inside and replace matching textures.
     * Supports both direct files and individual "cut" sprites to be stitched back into atlases.
     */
    _openTextureZipPicker() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.zip,application/zip';
        input.style.display = 'none';
        document.body.appendChild(input);
        
        input.addEventListener('change', async (e) => {
            const file = input.files && input.files[0];
            if (!file) {
                document.body.removeChild(input);
                return;
            }

            try {
                // Save to IndexedDB
                const module = await import("./world/storage/WorldStorage.js");
                await module.default.saveResourcePack(file.name, file);
                
                // Activate it
                this.minecraft.settings.activeResourcePack = file.name;
                this.minecraft.settings.save();

                // Refresh everything
                await this.minecraft.refreshTextures(true);
                
                if (this.minecraft.currentScreen && this.minecraft.currentScreen.constructor.name === "GuiResourcePacks") {
                    this.minecraft.currentScreen.init();
                }

            } catch (err) {
                console.error("Failed to import textures from zip:", err);
                this.minecraft.addMessageToChat("§cFailed to apply resource pack.");
            } finally {
                document.body.removeChild(input);
            }
        });
        input.click();
    }

    async _applyPackFromBlob(blob) {
            try {
                const arrayBuffer = await blob.arrayBuffer();
                const zip = await JSZip.loadAsync(arrayBuffer);
                const resources = this.minecraft.resources;
                
                // Track sprites to be stitched back into sheets
                // resKey -> [ {idx: 0, img: ...}, ... ]
                const sheetStitches = new Map();

                // Map of spriteName.png -> { resKey, idx } for auto-stitching
                const nameToSpriteMap = new Map();
                const sheetLayouts = {
                    "../../blocks.png": { 
                        cols: 14, rows: 1, 
                        names: ["dirt", "grass_side", "grass_top", "stone", "cobblestone", "mossy_cobblestone", "oak_log_side", "oak_log_top", "oak_planks", "sand", "glass", "torch", "water_still", "bedrock"]
                    },
                    "../../stonesheet.png": { 
                        cols: 8, rows: 1, 
                        names: ["smooth_stone", "chiseled_stone_bricks", "stone_bricks", "mossy_stone_bricks", "cracked_stone_bricks", "stone_variant", "cobblestone_variant", "mossy_cobblestone_variant"]
                    },
                    "../../ore.png": { 
                        cols: 4, rows: 1, 
                        names: ["diamond_ore", "iron_ore", "coal_ore", "gold_ore"]
                    },
                    "../../nether.png": { 
                        cols: 5, rows: 1, 
                        names: ["netherrack", "soul_sand", "obsidian", "glowstone", "quartz_ore"]
                    },
                    "../../farming.png": { 
                        cols: 20, rows: 1, 
                        names: ["wheat_item", "seeds_item", "hay_bale_side", "hay_bale_top", "wheat_stage_0", "wheat_stage_1", "wheat_stage_2", "wheat_stage_3", "wheat_stage_4", "wheat_stage_5", "wheat_stage_6", "wheat_stage_7", "carrots_stage_0", "carrots_stage_1", "carrots_stage_2", "carrots_stage_3", "potatoes_stage_0", "potatoes_stage_1", "potatoes_stage_2", "potatoes_stage_3"]
                    },
                    "../../food.png": { 
                        cols: 18, rows: 1, 
                        names: ["apple", "golden_apple", "carrot", "golden_carrot", "potato", "baked_potato", "bread", "beef", "cooked_beef", "raw_chicken", "cooked_chicken", "raw_porkchop", "cooked_porkchop", "rotten_flesh", "salmon", "cooked_salmon", "raw_fish", "cooked_fish"]
                    },
                    "../../items (1).png": { 
                        cols: 37, rows: 1, 
                        names: ["ender_pearl", "book", "paper", "sugar", "snowball", "oak_boat", "spruce_boat", "birch_boat", "dark_oak_boat", "acacia_boat", "saddle", "minecart", "lava_bucket", "bucket", "water_bucket", "coal", "diamond", "brick", "gold_ingot", "iron_ingot", "stick", "feather", "gunpowder", "leather", "clay_ball", "bone_meal", "bone", "glowstone_dust", "flint", "string", "arrow", "name_tag", "rail", "rail_corner", "powered_rail_on", "powered_rail", "ladder"]
                    },
                    "../../tools (1).png": { 
                        cols: 43, rows: 1, 
                        names: ["wooden_sword", "wooden_shovel", "wooden_pickaxe", "wooden_hoe", "wooden_axe", "stone_sword", "stone_shovel", "stone_pickaxe", "stone_hoe", "stone_axe", "iron_sword", "iron_shovel", "iron_pickaxe", "iron_hoe", "iron_axe", "golden_sword", "golden_shovel", "golden_pickaxe", "golden_hoe", "golden_axe", "diamond_sword", "diamond_shovel", "diamond_pickaxe", "diamond_hoe", "diamond_axe", "iron_boots", "iron_chestplate", "iron_helmet", "gold_helmet", "gold_leggings", "diamond_leggings", "gold_chestplate", "gold_boots", "diamond_chestplate", "diamond_helmet", "iron_leggings", "diamond_boots", "bow_idle", "shears", "flint_and_steel", "map_icon", "fishing_rod", "fishing_rod_cast"]
                    },
                    "../../chest.png.png": { 
                        cols: 3, rows: 1, 
                        names: ["chest_front", "chest_side", "chest_top"]
                    },
                    "../../furnace.png.png": { 
                        cols: 4, rows: 1, 
                        names: ["furnace_front_lit", "furnace_front", "furnace_side", "furnace_top"]
                    },
                    "../../pumpkin.png.png": { 
                        cols: 4, rows: 1, 
                        names: ["pumpkin_top", "pumpkin_side", "pumpkin_front", "jack_o_lantern"]
                    },
                    "../../bed.png": { 
                        cols: 4, rows: 2, 
                        names: ["bed_top_head", "bed_top_foot", "bed_side_head", "bed_side_foot", "bed_bottom_head", "bed_bottom_foot", "bed_end_head", "bed_end_foot"]
                    },
                    "../../magma3sheet.png": { 
                        cols: 3, rows: 1, 
                        names: ["magma_0", "magma_1", "magma_2"]
                    },
                    "../../grasslandfoliage.png": { 
                        cols: 5, rows: 1, 
                        names: ["rose", "dandelion", "paeonia", "short_grass", "fern"]
                    },
                    "../../deadandsugar.png.png": { 
                        cols: 2, rows: 1, 
                        names: ["dead_bush", "sugar_cane"]
                    },
                    "../../breakanimation.png": { 
                        cols: 6, rows: 1, 
                        names: ["destroy_stage_0", "destroy_stage_1", "destroy_stage_2", "destroy_stage_3", "destroy_stage_4", "destroy_stage_5"]
                    },
                    "../../trapdoorsheet.png": { 
                        cols: 6, rows: 1, 
                        names: ["trapdoor_birch", "trapdoor_dark_oak", "trapdoor_oak", "trapdoor_spruce", "trapdoor_acacia", "trapdoor_iron"]
                    },
                    "../../All doors.png": { 
                        cols: 8, rows: 1, 
                        names: ["door_oak_top", "door_oak_bottom", "door_birch_top", "door_birch_bottom", "door_spruce_top", "door_spruce_bottom", "door_iron_top", "door_iron_bottom"]
                    },
                    "../../coloredglass.png": { 
                        cols: 14, rows: 1, 
                        names: ["glass_lime", "glass_green", "glass_pink", "glass_orange", "glass_cyan", "glass_white", "glass_light_blue", "glass_magenta", "glass_yellow", "glass_gray", "glass_black", "glass_blue", "glass_brown", "glass_light_gray"]
                    },
                    "../../desert (1).png": { 
                        cols: 10, rows: 1, 
                        names: ["sand", "sugar_cane", "sandstone_side", "sandstone_top", "cut_sandstone", "chiseled_sandstone", "sandstone_bottom", "unused_desert", "glass_clear", "dead_bush"]
                    },
                    "../../All doors.png": { 
                        cols: 17, rows: 1, 
                        names: [null, null, null, null, null, "door_oak_top", "door_oak_bottom", "door_birch_top", "door_birch_bottom", "door_iron_top", "door_iron_bottom", "door_spruce_top", "door_spruce_bottom", "door_dark_oak_top", "door_dark_oak_bottom", "door_acacia_top", "door_acacia_bottom"]
                    }
                };

                for (const [resKey, layout] of Object.entries(sheetLayouts)) {
                    if (layout.names) {
                        layout.names.forEach((name, idx) => {
                            nameToSpriteMap.set(name + ".png", { resKey, idx });
                        });
                    }
                }

                const fileNames = Object.keys(zip.files);
                for (const entryName of fileNames) {
                    const entry = zip.files[entryName];
                    if (entry.dir) continue;
                    if (!entryName.match(/\.(png|jpg|jpeg|gif)$/i)) continue;

                    const fileName = entryName.split('/').pop();
                    let handled = false;

                    // Check if it's a "cut" sprite from our system by its descriptive name
                    if (nameToSpriteMap.has(fileName)) {
                        const { resKey, idx } = nameToSpriteMap.get(fileName);
                        const blob = await entry.async('blob');
                        const img = await this._loadImageFromBlob(blob);
                        
                        if (!sheetStitches.has(resKey)) sheetStitches.set(resKey, []);
                        sheetStitches.get(resKey).push({ idx, img });
                        handled = true;
                    }

                    if (handled) continue;

                    // Standard direct file replacement
                    let candidates = [entryName, entryName.replace(/^\.?\//, ''), entryName.split('/').slice(-2).join('/'), fileName];
                    let matchedKey = null;
                    
                    if (fileName.toLowerCase().endsWith("terrain.png") && "../../blocks.png" in resources) matchedKey = "../../blocks.png";
                    
                    if (!matchedKey) {
                        for (const c of candidates) {
                            if (c in resources) { matchedKey = c; break; }
                            const withPrefix = c.replace(/^src\/resources\//, '');
                            if (withPrefix in resources) { matchedKey = withPrefix; break; }
                            const withUp = "../../" + c;
                            if (withUp in resources) { matchedKey = withUp; break; }
                        }
                    }

                    if (matchedKey) {
                        const blob = await entry.async('blob');
                        resources[matchedKey] = await this._loadImageFromBlob(blob);
                    }
                }

                // Process Stitches
                // Re-using the sheetLayouts definition from earlier in this scope

                for (const [resKey, sprites] of sheetStitches.entries()) {
                    const original = resources[resKey];
                    if (!original) continue;

                    const layout = sheetLayouts[resKey];
                    const canvas = document.createElement('canvas');
                    canvas.width = original.width;
                    canvas.height = original.height;
                    const ctx = canvas.getContext('2d');
                    ctx.imageSmoothingEnabled = false;
                    
                    // Draw original first to keep unedited parts
                    ctx.drawImage(original, 0, 0);

                    const sw = Math.floor(canvas.width / layout.cols);
                    const sh = Math.floor(canvas.height / layout.rows);

                    for (const sprite of sprites) {
                        const sx = (sprite.idx % layout.cols) * sw;
                        const sy = Math.floor(sprite.idx / layout.cols) * sh;
                        ctx.clearRect(sx, sy, sw, sh);
                        ctx.drawImage(sprite.img, 0, 0, sprite.img.width, sprite.img.height, sx, sy, sw, sh);
                    }

                    const newSheet = new Image();
                    newSheet.src = canvas.toDataURL();
                    await new Promise(r => newSheet.onload = r);
                    resources[resKey] = newSheet;
                }

                // Global Refresh - skip pack application to avoid infinite loop
                if (this.minecraft && typeof this.minecraft.refreshTextures === 'function') {
                    this.minecraft.refreshTextures(false, false);
                }
                if (this.minecraft.itemRenderer) {
                    this.minecraft.itemRenderer.rebuildAllItems();
                    this.minecraft.itemRenderer.reset(); // Clear cached groups/meshes
                }
                if (this.minecraft.worldRenderer) {
                    this.minecraft.worldRenderer.rebuildAll();
                    this.minecraft.worldRenderer.flushRebuild = true;
                }
                
                if (this.minecraft) this.minecraft._suppressEscUntil = Date.now() + 2000;
                // this.minecraft.addMessageToChat("§aResource pack applied!");

            } catch (err) {
                console.error("Failed to apply pack blob:", err);
            }
    }

    _loadImageFromBlob(blob) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
            img.onerror = () => { URL.revokeObjectURL(url); reject(); };
            img.src = url;
        });
    }

    requestFocus() {
        if (this.isMobile) {
            document.body.requestFullscreen();
        } else {
            window.focus();
            this.canvas.requestPointerLock();
            document.body.style.cursor = 'none';
        }

        this.mouseLocked = true;
    }

    exitFocus() {
        if (this.isMobile) {
            return;
        }

        document.exitPointerLock();
        document.body.style.cursor = 'default';
    }

    updateWindowSize() {
        this.updateScaleFactor();

        let wrapperWidth = this.width * this.scaleFactor;
        let wrapperHeight = this.height * this.scaleFactor;

        let worldRenderer = this.minecraft.worldRenderer;
        let itemRenderer = this.minecraft.itemRenderer;
        let screenRenderer = this.minecraft.screenRenderer;

        // Safety check to prevent crashes during early initialization resize events
        if (worldRenderer && worldRenderer.camera && worldRenderer.webRenderer) {
            // Update world renderer size and camera
            worldRenderer.camera.aspect = this.width / this.height;
            worldRenderer.camera.updateProjectionMatrix();
            worldRenderer.webRenderer.setSize(wrapperWidth, wrapperHeight);
            
            const baseRatio = (window.devicePixelRatio || 1);
            const scale = this.minecraft.settings.resolutionScale || 1.0;
            worldRenderer.webRenderer.setPixelRatio(this.minecraft.settings.lowQualityTextures ? (0.5 * scale) : (baseRatio * scale));
        }

        if (itemRenderer && itemRenderer.camera && itemRenderer.webRenderer) {
            // Update item renderer size and camera
            itemRenderer.camera.aspect = this.width / this.height;
            itemRenderer.camera.updateProjectionMatrix();
            itemRenderer.webRenderer.setSize(wrapperWidth, wrapperHeight);
            
            const baseRatio = (window.devicePixelRatio || 1);
            const scale = this.minecraft.settings.resolutionScale || 1.0;
            itemRenderer.webRenderer.setPixelRatio(this.minecraft.settings.lowQualityTextures ? (0.5 * scale) : (baseRatio * scale));
        }

        // Update canvas 2d size
        if (this.canvas2d) {
            this.canvas2d.style.width = wrapperWidth + "px";
            this.canvas2d.style.height = wrapperHeight + "px";
        }

        // Update canvas for counts
        if (this.canvasCounts) {
            this.canvasCounts.style.width = wrapperWidth + "px";
            this.canvasCounts.style.height = wrapperHeight + "px";
        }

        // Update canvas for 3D items in GUI
        if (this.canvasItems) {
            this.canvasItems.style.width = wrapperWidth + "px";
            this.canvasItems.style.height = wrapperHeight + "px";
        }

        // Reinitialize gui
        if (screenRenderer) {
            screenRenderer.initialize();
        }

        // Reinitialize current screen
        if (this.minecraft.currentScreen !== null) {
            this.minecraft.currentScreen.setup(this.minecraft, this.width, this.height);
        }
    }

    updateScaleFactor() {
        let wrapperWidth = this.wrapper.offsetWidth;
        let wrapperHeight = this.wrapper.offsetHeight;

        let scale;
        for (scale = 1; wrapperWidth / (scale + 1) >= 320 && wrapperHeight / (scale + 1) >= 240; scale++) {
            // Empty
        }

        this.scaleFactor = scale;
        this.width = wrapperWidth / scale;
        this.height = wrapperHeight / scale;
    }

    onFocusChanged() {
        this.actualMouseLocked = document.pointerLockElement === this.canvas;
    }

    onMouseMove(event) {
        // Only update if mouse is not locked (i.e. in menu or first entry)
        if (document.pointerLockElement !== this.canvas) {
            this.mouseX = event.clientX / this.scaleFactor;
            this.mouseY = event.clientY / this.scaleFactor;
            this.mouseLocked = false;

            if (this.minecraft.currentScreen === null) {
                this.requestFocus();
            }
        }

        if (this.actualMouseLocked || this.mouseLocked) {
            // Accumulate movement instead of overwriting so high-polling mice work correctly
            this.mouseMotionX += event.movementX;
            this.mouseMotionY -= event.movementY;
        }
    }

    detectTouchDevice() {
        let hasTouch = false;
        try {
            hasTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        } catch (e) {
            // ignore errors
        }

        if (hasTouch) {
            // Further check for mobile user agent to exclude touch screen desktops
            return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        }

        return false;
    }

    close() {
        this.openUrl(Minecraft.URL_WEBSIM);
    }

    openUrl(url, newTab) {
        if (newTab) {
            window.open(url, '_blank').focus();
        } else {
            window.location = url;
        }
    }

    async getClipboardText() {
        try {
            return await navigator.clipboard.readText();
        } catch (e) {
            // Permission denied or unsupported - return empty string to avoid unhandled rejection
            return "";
        }
    }

    // Show the mobile OS keyboard by focusing the hidden input and optionally prefill
    showVirtualKeyboard(prefill = "") {
        if (!this._hiddenInput) return;
        this._hiddenInput.value = prefill;
        // Slight delay to ensure focus triggers keyboard on many devices
        setTimeout(() => {
            this._hiddenInput.focus();
            // Move selection to end
            try { this._hiddenInput.setSelectionRange(this._hiddenInput.value.length, this._hiddenInput.value.length); } catch (e) {}
        }, 50);
    }

    // Hide virtual keyboard and blur the hidden input
    hideVirtualKeyboard() {
        if (!this._hiddenInput) return;
        this._hiddenInput.blur();
    }

}