import GuiScreen from "../GuiScreen.js";
import GuiButton from "../widgets/GuiButton.js";
import MathHelper from "../../../util/MathHelper.js";
import Block from "../../world/block/Block.js";

export default class GuiAchievements extends GuiScreen {

    constructor(previousScreen) {
        super();
        this.previousScreen = previousScreen;
        
        this.selectedTab = 0;
        this.panX = 0;
        this.panY = 0;
        this.isPanning = false;
        this.lastMouseX = 0;
        this.lastMouseY = 0;

        // Unified tree structure for all achievements
        this.items = [
            { id: 'takinginventory', x: 0, y: 0, parent: null },
            { id: 'gettingwood', x: 1, y: 0, parent: 'takinginventory' },
            { id: 'benchmaking', x: 2, y: 0, parent: 'gettingwood' },
            { id: 'timetomine', x: 3, y: 0, parent: 'benchmaking' },
            { id: 'gettinganupgrade', x: 4, y: 0, parent: 'timetomine' },
            { id: 'acquirehardware', x: 5, y: 0, parent: 'gettinganupgrade' },
            { id: 'ironman', x: 5, y: 1, parent: 'acquirehardware' },
            { id: 'diamonds', x: 6, y: 0, parent: 'acquirehardware' },
            { id: 'timetostrike', x: 4, y: 1, parent: 'timetomine' },
            { id: 'monsterhunter', x: 5, y: 2, parent: 'timetostrike' },
            { id: 'hottopic', x: 5, y: -1, parent: 'gettinganupgrade' },
            { id: 'dispsensewiththis', x: 5, y: -2, parent: 'hottopic' },
            { id: 'thehaggler', x: 7, y: 0, parent: 'diamonds' },
            
            { id: 'cowtipper', x: 1, y: 2, parent: 'gettingwood' },
            { id: 'porkchop', x: 2, y: 2, parent: 'cowtipper' },
            { id: 'yummyfish', x: 2, y: 1, parent: 'cowtipper' },
            { id: 'whenpigsfly', x: 3, y: 2, parent: 'porkchop' },
            { id: 'timetofarm', x: 1, y: 3, parent: 'cowtipper' },
            { id: 'bakebread', x: 2, y: 3, parent: 'timetofarm' },
            
            { id: 'intothenether', x: 6, y: -1, parent: 'diamonds' }
        ];
        
        // Settings for node grid
        this.nodeSize = 24;
        this.nodePadding = 12;
        this.gridSpacing = 50;
    }

    init() {
        super.init();

        const centerX = this.width / 2;
        const centerY = this.height / 2;

        this.winW = 256;
        this.winH = 202;
        this.winX = centerX - this.winW / 2;
        this.winY = centerY - this.winH / 2;

        // Footer Done button - matching bottom right position from image
        this.buttonList.push(new GuiButton("Done", this.winX + this.winW - 80, this.winY + this.winH - 24, 72, 20, () => {
            this.minecraft.displayScreen(this.previousScreen);
        }));
        
        // Initial center pan
        if (this.panX === 0 && this.panY === 0) {
            this.panX = -100;
            this.panY = 0;
        }
    }

    drawScreen(stack, mouseX, mouseY, partialTicks) {
        this.drawDefaultBackground(stack);
        
        // Main Frame with beveled edges look
        this.drawRect(stack, this.winX - 3, this.winY - 3, this.winX + this.winW + 3, this.winY + this.winH + 3, "#101010");
        this.drawRect(stack, this.winX - 2, this.winY - 2, this.winX + this.winW + 2, this.winY + this.winH + 2, "#C6C6C6");
        
        // Window Title
        this.drawStringNoShadow(stack, "Achievements", this.winX + 9, this.winY + 7, 0x404040);
        
        // Content Area dimensions
        const innerX = this.winX + 9;
        const innerY = this.winY + 20;
        const innerW = this.winW - 18;
        const innerH = this.winH - 50;
        
        // Inner Border
        this.drawRect(stack, innerX - 1, innerY - 1, innerX + innerW + 1, innerY + innerH + 1, "#373737");
        
        stack.save();
        stack.beginPath();
        stack.rect(innerX, innerY, innerW, innerH);
        stack.clip();
        
        // Rich Stone Background with Ore flecks logic
        this.drawAchievementBackground(stack, innerX, innerY, innerW, innerH);

        // Draw Nodes and Lines
        this.drawAdvancementTree(stack, innerX + innerW / 2 + this.panX, innerY + innerH / 2 + this.panY, mouseX, mouseY);

        stack.restore();

        // Tooltip (only if mouse inside content area)
        if (mouseX >= innerX && mouseX < innerX + innerW && mouseY >= innerY && mouseY < innerY + innerH) {
            this.drawAdvancementTooltip(stack, innerX, innerY, innerW, innerH, innerX + innerW / 2 + this.panX, innerY + innerH / 2 + this.panY, mouseX, mouseY);
        }

        super.drawScreen(stack, mouseX, mouseY, partialTicks);
    }

    drawAchievementBackground(stack, x, y, w, h) {
        const stoneTex = this.getTexture("../../smooth_stone.png");
        const oreTex = this.getTexture("../../redstone_ore.png");
        const coalTex = this.getTexture("../../blocks.png"); // using atlas for coal flecks
        
        // Base Stone
        if (stoneTex) {
            stack.save();
            const pattern = stack.createPattern(stoneTex, 'repeat');
            stack.fillStyle = pattern;
            stack.translate(this.panX, this.panY);
            stack.globalAlpha = 0.5;
            stack.fillRect(x - this.panX, y - this.panY, w, h);
            stack.restore();
        } else {
            this.drawRect(stack, x, y, x + w, y + h, "#333333");
        }

        // Draw some "ore flecks" manually for flavor like the image
        stack.save();
        stack.beginPath();
        stack.rect(x, y, w, h);
        stack.clip();
        stack.translate(this.panX, this.panY);
        stack.globalAlpha = 0.3;
        
        // Deterministic flecks based on world coordinates
        const spacing = 64;
        const startX = Math.floor((-this.panX + x) / spacing) * spacing;
        const startY = Math.floor((-this.panY + y) / spacing) * spacing;
        
        for (let fx = startX; fx < -this.panX + x + w + spacing; fx += spacing) {
            for (let fy = startY; fy < -this.panY + y + h + spacing; fy += spacing) {
                // simple hash for "random" but static ore type
                let hash = Math.abs((fx * 31 + fy * 17) % 10);
                let oreIcon = null;
                if (hash === 1 && oreTex) { // Redstone
                    this.drawSprite(stack, oreTex, 0, 0, 16, 16, fx, fy, 16, 16);
                } else if (hash === 3 && coalTex) { // Coal (atlas index 2 is dirt, let's use stone/ore index)
                    this.drawSprite(stack, coalTex, 16 * 2, 0, 16, 16, fx, fy, 16, 16);
                }
            }
        }
        stack.restore();
    }



    drawAdvancementTree(stack, originX, originY, mouseX, mouseY) {
        const achievements = this.minecraft.achievementManager.achievements;
        const unlocked = this.minecraft.achievementManager.unlocked;

        // 1. Draw connecting lines
        stack.lineWidth = 2;
        for (let item of this.items) {
            if (item.parent) {
                let parent = this.items.find(i => i.id === item.parent);
                if (parent) {
                    let x1 = originX + parent.x * this.gridSpacing;
                    let y1 = originY + parent.y * this.gridSpacing;
                    let x2 = originX + item.x * this.gridSpacing;
                    let y2 = originY + item.y * this.gridSpacing;
                    
                    let isUnlocked = unlocked[item.id] && unlocked[item.parent];
                    // Using green for unlocked connections to match image
                    stack.strokeStyle = isUnlocked ? "#00FF00" : "#000000";
                    
                    stack.beginPath();
                    stack.moveTo(x1, y1);
                    stack.lineTo(x2, y1);
                    stack.lineTo(x2, y2);
                    stack.stroke();
                }
            }
        }

        // 2. Draw Nodes
        for (let item of this.items) {
            let x = Math.floor(originX + item.x * this.gridSpacing);
            let y = Math.floor(originY + item.y * this.gridSpacing);
            let isUnlocked = unlocked[item.id];
            let ach = achievements[item.id];
            
            const s = this.nodeSize;
            
            // Image nodes have rounded appearance and specific white background for unlocked ones
            if (isUnlocked) {
                // Unlocked: White rounded box
                this.drawRect(stack, x - s/2 - 1, y - s/2 - 1, x + s/2 + 1, y + s/2 + 1, "#000000"); // Border
                this.drawRect(stack, x - s/2, y - s/2, x + s/2, y + s/2, "#FFFFFF"); // Fill
            } else {
                // Locked: Dark beveled box
                this.drawRect(stack, x - s/2 - 1, y - s/2 - 1, x + s/2 + 1, y + s/2 + 1, "#000000"); // Border
                this.drawRect(stack, x - s/2, y - s/2, x + s/2, y + s/2, "#404040"); // Fill
                this.drawRect(stack, x - s/2 + 1, y - s/2 + 1, x + s/2 - 1, y + s/2 - 1, "#202020"); // Inner bevel
            }

            // Icon
            let iconTex = this.getTexture("../../" + ach.icon) || this.getTexture(ach.icon);
            if (iconTex) {
                this.drawSprite(stack, iconTex, 0, 0, iconTex.width, iconTex.height, x - 8, y - 8, 16, 16, isUnlocked ? 1.0 : 0.4);
            }
        }
    }

    drawAdvancementTooltip(stack, clipX, clipY, clipW, clipH, originX, originY, mouseX, mouseY) {
        const achievements = this.minecraft.achievementManager.achievements;
        const unlocked = this.minecraft.achievementManager.unlocked;

        for (let item of this.items) {
            let x = originX + item.x * this.gridSpacing;
            let y = originY + item.y * this.gridSpacing;
            const s = this.nodeSize / 2;

            if (mouseX >= x - s && mouseX < x + s && mouseY >= y - s && mouseY < y + s) {
                // Hovering! Ensure inside content area
                if (x < clipX || x > clipX + clipW || y < clipY || y > clipY + clipH) continue;

                let ach = achievements[item.id];
                let name = ach.name;
                let desc = ach.desc;
                let isUnlocked = unlocked[item.id];

                let nameW = this.getStringWidth(stack, name);
                let descW = this.getStringWidth(stack, desc);
                let tw = Math.max(nameW, descW) + 20;
                let th = 32;

                let tx = mouseX + 12;
                let ty = mouseY - 12;

                // Simple tooltip
                this.drawRect(stack, tx - 2, ty - 2, tx + tw + 2, ty + th + 2, "#000000", 0.9);
                this.drawRect(stack, tx, ty, tx + tw, ty + th, isUnlocked ? "#8B652A" : "#202020");
                
                let iconTex = this.getTexture("../../" + ach.icon) || this.getTexture(ach.icon);
                if (iconTex) {
                    this.drawSprite(stack, iconTex, 0, 0, iconTex.width, iconTex.height, tx + 4, ty + 4, 16, 16);
                }

                this.drawString(stack, name, tx + 24, ty + 4, isUnlocked ? 0xFFFF55 : 0xAAAAAA);
                this.drawString(stack, desc, tx + 4, ty + 20, isUnlocked ? 0x55FF55 : 0x808080);
                return;
            }
        }
    }

    mouseClicked(mouseX, mouseY, mouseButton) {
        // Safety check for initialized dimensions
        if (this.winX === undefined) return;

        // Content Panning area
        const innerX = this.winX + 9;
        const innerY = this.winY + 20;
        const innerW = this.winW - 18;
        const innerH = this.winH - 50;
        
        if (mouseX >= innerX && mouseX < innerX + innerW && mouseY >= innerY && mouseY < innerY + innerH) {
            this.isPanning = true;
            this.lastMouseX = mouseX;
            this.lastMouseY = mouseY;
        }

        super.mouseClicked(mouseX, mouseY, mouseButton);
    }

    mouseDragged(mouseX, mouseY, mouseButton) {
        if (this.isPanning) {
            this.panX += (mouseX - this.lastMouseX);
            this.panY += (mouseY - this.lastMouseY);
            this.lastMouseX = mouseX;
            this.lastMouseY = mouseY;
        }
        super.mouseDragged(mouseX, mouseY, mouseButton);
    }

    mouseReleased(mouseX, mouseY, mouseButton) {
        this.isPanning = false;
        super.mouseReleased(mouseX, mouseY, mouseButton);
    }

    handleMouseScroll(delta) {
        // Simple zoom? No, just pan vertically?
        this.panY -= delta * 15;
    }

    keyTyped(key, character) {
        if (key === "KeyL" || key === "Escape") { // MC uses L for advancements
            // If no previous screen, default back to game/menu logic in Minecraft.js
            this.minecraft.displayScreen(this.previousScreen || null);
            return true;
        }
        return super.keyTyped(key, character);
    }
}


