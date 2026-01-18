import Gui from "./Gui.js";
import Block from "../world/block/Block.js";
import EnumBlockFace from "../../util/EnumBlockFace.js";
import ChatOverlay from "./ChatOverlay.js";

export default class IngameOverlay extends Gui {

    constructor(minecraft, window) {
        super();
        this.minecraft = minecraft;
        this.window = window;

        this.textureCrosshair = minecraft.resources["gui/icons.png"];
        this.textureHotbar = minecraft.resources["gui/gui.png"];

        this.chatOverlay = new ChatOverlay(minecraft);
    }

    render(stack, mouseX, mouseY, partialTicks) {
        // Render crosshair
        if (this.minecraft.hasInGameFocus() && !this.window.isMobile) {
            this.renderCrosshair(stack, this.window.width / 2, this.window.height / 2)
        }

        // Render bars
        if (this.minecraft.player.gameMode !== 1) {
            // Lowered hearts/food slightly (from -39 to -34)
            this.renderHearts(stack, this.window.width / 2 - 91, this.window.height - 34);
            this.renderFood(stack, this.window.width / 2 + 10, this.window.height - 34);
            this.renderArmor(stack, this.window.width / 2 - 91, this.window.height - 44);
        }

        // Render hotbar
        this.renderHotbar(stack, this.window.width / 2 - 91, this.window.height - 22, partialTicks);

        // Render chat
        this.chatOverlay.render(stack, mouseX, mouseY, partialTicks);

        let world = this.minecraft.world;
        let player = this.minecraft.player;
        
        // One Block HUD
        if (world && world._gameType === 'oneblock') {
            const phases = world.oneBlockPhases;
            const currentPhaseIdx = world.oneBlock.phase;
            const phaseName = phases[currentPhaseIdx] ? phases[currentPhaseIdx].name : "Unknown";
            const mined = world.oneBlock.mined;
            
            let text = "One Block Phase: " + phaseName;
            let text2 = "Blocks Mined: " + mined;
            
            let w = this.window.width;
            let tw = this.getStringWidth(stack, text);
            
            // Draw top bar background
            this.drawRect(stack, w/2 - 80, 2, w/2 + 80, 24, "rgba(0,0,0,0.5)");
            
            this.drawCenteredString(stack, text, w/2, 6, 0xFFFF55); // Yellow
            this.drawCenteredString(stack, text2, w/2, 14, 0xAAAAAA); // Gray
        }

        // Portal Overlay
        if (player && player.timeInPortal > 0) {
            this.renderPortalOverlay(stack, this.window.width, this.window.height, partialTicks);
        }

        let x = Math.floor(player.x);
        let y = Math.floor(player.y);
        let z = Math.floor(player.z);

        let fps = Math.floor(this.minecraft.fps);
        let inputLag = (this.minecraft.renderTimestamp - this.minecraft.inputLatencyStart).toFixed(2);
        let lightUpdates = world.lightUpdateQueue.length;
        let chunkUpdates = this.minecraft.worldRenderer.chunkSectionUpdateQueue.length;
        let lightLevel = world.getTotalLightAt(x, y, z);

        // Debug
        const s = this.minecraft.settings;
        let debugY = 1;

        if (s.showFPS) {
            this.drawString(stack, fps + " fps (Input Lag: " + inputLag + "ms)", 1, debugY);
            debugY += 9;
        }
        
        if (s.showLightUpdates) {
            this.drawString(stack, lightUpdates + " light updates," + " " + chunkUpdates + " chunk updates", 1, debugY);
            debugY += 9;
        }

        if (s.showCoordinates) {
            this.drawString(stack, x + ", " + y + ", " + z + " (" + (x >> 4) + ", " + (y >> 4) + ", " + (z >> 4) + ")", 1, debugY);
            debugY += 9;
        }

        // Render Title
        this.renderTitle(stack, partialTicks);

        // Render Persistent HUDs
        this.renderHUDs(stack);

        // Render Achievement Toast
        this.renderAchievement(stack, partialTicks);
    }

    renderHUDs(stack) {
        if (!this.minecraft.hudElements || this.minecraft.hudElements.size === 0) return;

        const width = this.window.width;
        const height = this.window.height;

        for (let [id, layout] of this.minecraft.hudElements) {
            if (!layout.elements) continue;

            for (let el of layout.elements) {
                if (el.type === "text") {
                    // Resolve dynamic text using CommandHandler logic (roughly)
                    let text = el.text;
                    if (text && text.includes("{storage:")) {
                        const matches = text.match(/\{storage:([a-zA-Z0-9.]+)\}/g);
                        if (matches) {
                            for (let m of matches) {
                                const path = m.substring(9, m.length - 1);
                                const val = this.minecraft.commandHandler.getStorageValue(path);
                                text = text.replace(m, val !== undefined ? (typeof val === 'object' ? JSON.stringify(val) : val) : "?");
                            }
                        }
                    }

                    const x = el.x !== undefined ? width / 2 + el.x : width / 2;
                    const y = el.y !== undefined ? height / 2 + el.y : 40;
                    const color = el.color !== undefined ? (typeof el.color === 'string' ? parseInt(el.color.replace('#', '0x')) : el.color) : 0xFFFFFF;
                    
                    this.drawCenteredString(stack, text, x, y, color);
                }
            }
        }
    }

    renderTitle(stack, partialTicks) {
        if (!this.minecraft.titleState) return;
        const state = this.minecraft.titleState;
        const now = Date.now();
        
        if (now > state.endTime) return;

        const width = this.window.width;
        const height = this.window.height;

        // Calculate fade
        let alpha = 1.0;
        const timeLeft = state.endTime - now;
        const timeActive = now - state.startTime;

        if (timeActive < state.fadeIn) alpha = timeActive / state.fadeIn;
        else if (timeLeft < state.fadeOut) alpha = timeLeft / state.fadeOut;

        stack.save();
        stack.globalAlpha = alpha;

        if (state.mainTitle) {
            stack.save();
            stack.translate(width / 2, height / 2 - 20, 0);
            stack.scale(3, 3, 3);
            this.drawCenteredString(stack, state.mainTitle, 0, 0, state.mainColor);
            stack.restore();
        }

        if (state.subTitle) {
            stack.save();
            stack.translate(width / 2, height / 2 + 20, 0);
            stack.scale(1.5, 1.5, 1.5);
            this.drawCenteredString(stack, state.subTitle, 0, 0, state.subColor);
            stack.restore();
        }
        
        if (state.actionBar) {
            this.drawCenteredString(stack, state.actionBar, width / 2, height - 60, state.actionColor);
        }

        stack.restore();
    }

    onTick() {
        if (this.chatOverlay) {
            this.chatOverlay.onTick();
        }
    }
    
    renderPortalOverlay(stack, width, height, partialTicks) {
        let texture = this.getTexture("../../nether_portal.png");
        if (!texture) return;
        
        let player = this.minecraft.player;
        let time = player.prevTimeInPortal + (player.timeInPortal - player.prevTimeInPortal) * partialTicks;
        
        if (time > 0) {
            let alpha = time / 100.0; // Ramp up
            if (alpha > 1.0) alpha = 1.0;
            
            // Animate frame
            let frameCount = 32;
            let frame = Math.floor(Date.now() / 50) % frameCount;
            
            let spriteH = texture.naturalHeight / frameCount;
            let sy = frame * spriteH;
            
            // Color: Purple
            let color = 0x2d043e; // Dark purple base
            
            // Draw full screen rect with alpha
            // To draw animated sprite tiled/stretched:
            stack.save();
            stack.globalAlpha = alpha * 0.8; // Max 80% opacity
            
            // Draw stretched portal texture
            this.drawSprite(stack, texture, 0, sy, texture.naturalWidth, spriteH, 0, 0, width, height);
            
            stack.restore();
        }
    }

    renderHearts(stack, x, y) {
        let player = this.minecraft.player;
        let health = player.health;
        let maxHealth = player.maxHealth || 20.0;
        
        let texFull = this.getTexture("../../heartfull.png");
        let texHalf = this.getTexture("../../hearthalffull.png");
        let texEmpty = this.getTexture("../../heartempty.png");

        let totalHearts = Math.ceil(maxHealth / 2);

        for (let i = 0; i < totalHearts; i++) {
            let row = Math.floor(i / 10);
            let col = i % 10;
            let heartX = x + col * 8;
            let heartY = y - row * 9; // Stack rows upward

            let yOffset = 0;
            if (health <= 4 && (this.minecraft.frames % 10 < 5)) {
                yOffset = (Math.random() * 2 - 1);
            }

            if (texEmpty) {
                let w = texEmpty.naturalWidth || texEmpty.width;
                let h = texEmpty.naturalHeight || texEmpty.height;
                this.drawSprite(stack, texEmpty, 0, 0, w, h, heartX, heartY + yOffset, 9, 9);
            }
            
            let fullThreshold = (i + 1) * 2;
            let halfThreshold = (i * 2) + 1;
            
            let texture = null;
            if (health >= fullThreshold) {
                texture = texFull;
            } else if (health >= halfThreshold) {
                texture = texHalf;
            }
            
            if (texture) {
                let w = texture.naturalWidth || texture.width;
                let h = texture.naturalHeight || texture.height;
                this.drawSprite(stack, texture, 0, 0, w, h, heartX, heartY + yOffset, 9, 9);
            }
        }
    }

    renderArmor(stack, x, y) {
        let player = this.minecraft.player;
        if (!player || !player.inventory) return;

        // Calculate total armor points
        let armorPoints = 0;
        const pointMap = {
            // Iron
            306: 2, 307: 6, 308: 5, 309: 2,
            // Diamond
            310: 3, 311: 8, 312: 6, 313: 3,
            // Gold
            314: 2, 315: 5, 316: 3, 317: 1
        };

        for (let i = 0; i < 4; i++) {
            let item = player.inventory.getArmor(i);
            if (item && item.id !== 0) {
                armorPoints += pointMap[item.id] || 0;
            }
        }

        if (armorPoints <= 0) return;

        let texFull = this.getTexture("../../armorfull.png");
        let texHalf = this.getTexture("../../armorhalf.png");
        let texEmpty = this.getTexture("../../armorempty.png");

        // Draw 10 armor icons (each icon = 2 points, max 20)
        for (let i = 0; i < 10; i++) {
            let iconX = x + i * 8;

            // Always draw empty as background
            if (texEmpty) {
                this.drawSprite(stack, texEmpty, 0, 0, texEmpty.naturalWidth || 9, texEmpty.naturalHeight || 9, iconX, y, 9, 9);
            }

            let fullThreshold = (i + 1) * 2;
            let halfThreshold = (i * 2) + 1;

            let texture = null;
            if (armorPoints >= fullThreshold) texture = texFull;
            else if (armorPoints >= halfThreshold) texture = texHalf;

            if (texture) {
                this.drawSprite(stack, texture, 0, 0, texture.naturalWidth || 9, texture.naturalHeight || 9, iconX, y, 9, 9);
            }
        }
    }

    renderFood(stack, x, y) {
        let player = this.minecraft.player;
        let food = player.foodLevel;
        
        let texFull = this.getTexture("../../foodfull.png");
        let texHalf = this.getTexture("../../foodhalffull.png");
        let texEmpty = this.getTexture("../../foodempty.png");

        // Draw 10 food icons
        for (let i = 0; i < 10; i++) {
            let foodX = x + i * 8;

            // Always draw empty food as background
            if (texEmpty) {
                let w = texEmpty.naturalWidth || texEmpty.width;
                let h = texEmpty.naturalHeight || texEmpty.height;
                this.drawSprite(stack, texEmpty, 0, 0, w, h, foodX, y, 9, 9);
            }
            
            // "Lose from left to right" means the leftmost icons (i=0) represent the highest food values.
            // i=0 (leftmost) -> Represents food level 19-20
            // i=9 (rightmost) -> Represents food level 1-2
            
            let fullThreshold = (10 - i) * 2;     // i=0 -> 20, i=9 -> 2
            let halfThreshold = (10 - i) * 2 - 1; // i=0 -> 19, i=9 -> 1
            
            let texture = null;
            
            if (food >= fullThreshold) {
                texture = texFull;
            } else if (food >= halfThreshold) {
                texture = texHalf;
            }
            
            if (texture) {
                let w = texture.naturalWidth || texture.width;
                let h = texture.naturalHeight || texture.height;
                this.drawSprite(stack, texture, 0, 0, w, h, foodX, y, 9, 9);
            }
        }
    }

    renderCounts(stack, mouseX, mouseY, partialTicks) {
        if (!this.minecraft.isInGame()) return;

        let player = this.minecraft.player;
        if (!player || !player.inventory) return;

        let x = this.window.width / 2 - 91;
        let y = this.window.height - 22;

        for (let i = 0; i < 9; i++) {
            let itemStack = player.inventory.getStackInSlot(i);
            if (itemStack && itemStack.id !== 0) {
                let block = Block.getById(itemStack.id);
                let slotX = x + i * 20 + 1; // Aligned to slot interior

                // Render Item Count
                if (itemStack.count > 1 && (!block.maxStackSize || block.maxStackSize > 1)) {
                    this.drawRightString(stack, "" + itemStack.count, slotX + 17, y + 13, 0xFFFFFF);
                }

                // Render Durability Bar (on counts layer so it's on top of 3D icons)
                if (block.maxDamage > 0 && itemStack.damage > 0) {
                    this.drawDurabilityBar(stack, slotX, y + 3, itemStack.damage, block.maxDamage);
                }
            }
        }
    }

    renderCrosshair(stack, x, y) {
        let size = 15;
        let texture = this.getTexture("gui/icons.png");
        if (texture) {
            this.drawSprite(stack, texture, 0, 0, 15, 15, x - size / 2, y - size / 2, size, size, 0.6);
        }
    }

    renderHotbar(stack, x, y, partialTicks) {
        let texture = this.getTexture("gui/gui.png");
        if (texture) {
            // Render background
            this.drawSprite(stack, texture, 0, 0, 182, 22, x, y, 182, 22);
            this.drawSprite(
                stack,
                texture,
                0, 22,
                24, 24,
                x + this.minecraft.player.inventory.selectedSlotIndex * 20 - 1, y - 1,
                24, 24
            );
        }

        // Render items
        for (let i = 0; i < 9; i++) {
            let itemStack = this.minecraft.player.inventory.getStackInSlot(i);
            if (itemStack && itemStack.id !== 0) {
                let block = Block.getById(itemStack.id);
                
                // Center in hotbar slot (Standard hotbar slots are 20px wide in this GUI)
                this.minecraft.itemRenderer.renderItemInGui("hotbar" + i, block, x + i * 20 + 11, y + 11, 10, 1.0);
            } else {
                // If slot is empty, make sure to remove it from the renderer
                if (this.minecraft.itemRenderer.items["hotbar" + i]) {
                    this.minecraft.itemRenderer.scene.remove(this.minecraft.itemRenderer.items["hotbar" + i].group);
                    delete this.minecraft.itemRenderer.items["hotbar" + i];
                }
            }
        }
    }

    renderAchievement(stack, partialTicks) {
        const mgr = this.minecraft.achievementManager;
        if (!mgr || !mgr.currentToast) return;

        const toast = mgr.currentToast;
        
        const w = 160;
        const h = 32;
        let x = this.window.width;
        const y = 0; 

        let t = mgr.toastTimer + partialTicks; 
        
        // Animation: slide in (0-20), stay, slide out (130-150)
        if (t < 20) {
            let p = t / 20;
            if (p < 0.8) {
                let subP = p / 0.8;
                subP = 1 - Math.pow(1 - subP, 3); 
                x = this.window.width - (w * subP + 10 * subP); 
            } else {
                let subP = (p - 0.8) / 0.2; 
                x = (this.window.width - w - 10) + (10 * subP);
            }
        } else if (t > 130) {
            let p = (t - 130) / 20;
            p = p * p; 
            x = (this.window.width - w) + (w * p);
        } else {
            x = this.window.width - w;
        }

        x = Math.floor(x);

        // Draw Toast Background
        this.drawRect(stack, x, y, x + w, y + h, "#202020");
        this.drawRect(stack, x + 2, y + 2, x + w - 2, y + h - 2, "#101010"); 

        // Draw Icon
        let texture = this.getTexture("../../" + toast.icon);
        if (!texture) texture = this.getTexture(toast.icon);
        
        if (texture) {
            this.drawSprite(stack, texture, 0, 0, texture.naturalWidth || 16, texture.naturalHeight || 16, x + 4, y + 4, 24, 24);
        }

        // Draw Text
        this.drawString(stack, "Achievement Get!", x + 34, y + 6, 0xFFFF00);
        this.drawString(stack, toast.name, x + 34, y + 16, 0xFFFFFF);
    }

}