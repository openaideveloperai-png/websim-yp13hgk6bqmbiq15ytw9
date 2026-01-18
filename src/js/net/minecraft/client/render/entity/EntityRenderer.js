import Tessellator from "../Tessellator.js";
import MathHelper from "../../../util/MathHelper.js";
import * as THREE from "three";

export default class EntityRenderer {

    constructor(model) {
        this.model = model;
        this.tessellator = new Tessellator();
        this.group = new THREE.Object3D();
    }

    rebuild(entity) {
        // Create meta for group
        let meta = {};
        this.fillMeta(entity, meta);
        this.group.buildMeta = meta;

        // Clear meshes
        this.group.clear();

        // Render Nametag if applicable
        if (entity.customName) {
            this.renderNameTag(entity, entity.customName);
        }

        // Apply brightness and rebuild
        let light = (this.group.buildMeta && this.group.buildMeta.brightness !== undefined) ? this.group.buildMeta.brightness : entity.getEntityBrightness();
        let globalBrightness = this.minecraft ? this.minecraft.settings.brightness : 0.5;
        if (!this.minecraft && entity.minecraft) globalBrightness = entity.minecraft.settings.brightness;
        
        let brightness = Math.pow(light, 1.5 - globalBrightness);
        brightness = 0.1 + 0.9 * brightness;
        
        this.tessellator.setColor(brightness, brightness, brightness);
        if (this.model) {
            this.model.rebuild(this.tessellator, this.group);
        }
        
        // Ensure the group is in the scene if it was somehow detached
        if (this.worldRenderer && this.worldRenderer.scene && !this.group.parent) {
            this.worldRenderer.scene.add(this.group);
        }
    }

    fillMeta(entity, meta) {
        meta.brightness = entity.getEntityBrightness();
        meta.customName = entity.customName;
    }

    renderNameTag(entity, text) {
        // Remove existing nametag if present
        let existingTag = this.group.getObjectByName("nametag");
        if (existingTag) {
            this.group.remove(existingTag);
        }

        if (!text || text.length === 0) return;

        let canvas = document.createElement('canvas');
        let ctx = canvas.getContext('2d');
        
        // Use a generic sans-serif for better readability
        let fontSize = 64; 
        ctx.font = "bold " + fontSize + "px sans-serif"; 
        
        let padding = 16;
        let textWidth = ctx.measureText(text).width;
        let canvasWidth = textWidth + padding * 2;
        let canvasHeight = fontSize + padding * 2;
        
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        
        // Re-apply font setting after resize
        ctx.font = "bold " + fontSize + "px sans-serif"; 
        
        ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        // Offset Y slightly to center text visually in box
        ctx.fillText(text, canvasWidth / 2, canvasHeight / 2 + 4);

        let texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;

        let spriteMaterial = new THREE.SpriteMaterial({ 
            map: texture,
            depthTest: false, // Always visible on top
            depthWrite: false
        });

        let sprite = new THREE.Sprite(spriteMaterial);
        sprite.name = "nametag";
        
        // The group is scaled by -(7/120) which is approx -0.05833.
        // This negative scale flips Y (making 3D models upside down if not corrected by rotation).
        // It also mirrors the sprite.
        // To fix mirroring, we flip the texture wrap or just scale X negatively.
        
        let modelScale = 7.0 / 120.0;
        let scaleFactor = (1.8 + (entity.attributeScale || 0) * 0.5) / 1.8;
        let finalModelScale = modelScale * scaleFactor;

        // Inverse scale to get back to world unit size 1.0
        let invScale = 1.0 / finalModelScale;
        
        // Desired world size for nametag
        let tagScale = 0.25; 
        let ratio = canvasWidth / canvasHeight;
        
        // Apply inverse scale * tag size. 
        // Note: Group Y axis is inverted relative to world up due to negative scale.
        // Positive Y in group moves DOWN in world.
        // We want to move UP in world, so we need NEGATIVE Y position in group.
        
        sprite.scale.set(tagScale * ratio * invScale, tagScale * invScale, 1);
        
        // Target world offset from feet: Height + 0.6
        // WorldY = GroupY + (GroupScaleY * LocalY)
        // GroupY (feet pos visual adjust) = 1.4 * scaleFactor
        // GroupScaleY = -finalModelScale
        // Target = 1.4*SF + (-finalModelScale * LocalY) = Height + 0.6
        // LocalY = (1.4*SF - (Height + 0.6)) / finalModelScale
        
        let targetHeight = entity.height + 0.6;
        let groupYOffset = 1.4 * scaleFactor;
        
        let localY = (groupYOffset - targetHeight) / finalModelScale;
        
        sprite.position.set(0, localY, 0);
        
        this.group.add(sprite);
    }

    isRebuildRequired(entity) {
        if (typeof this.group.buildMeta === "undefined") {
            return true;
        }

        // Compare meta of group
        let currentMeta = {};
        this.fillMeta(entity, currentMeta);
        let previousMeta = this.group.buildMeta;
        return JSON.stringify(currentMeta) !== JSON.stringify(previousMeta);
    }

    render(entity, partialTicks) {
        this.prepareModel(entity);

        let rotationBody = this.interpolateRotation(entity.prevRenderYawOffset, entity.renderYawOffset, partialTicks);
        let rotationHead = this.interpolateRotation(entity.prevRotationYawHead, entity.rotationYawHead, partialTicks);

        let limbSwingStrength = entity.prevLimbSwingStrength + (entity.limbSwingStrength - entity.prevLimbSwingStrength) * partialTicks;
        let limbSwing = entity.limbSwingProgress - entity.limbSwingStrength * (1.0 - partialTicks);

        let yaw = rotationHead - rotationBody;
        // Normalize yaw to prevent snapping when crossing the 180/-180 boundary
        while (yaw < -180) yaw += 360;
        while (yaw >= 180) yaw -= 360;

        let pitch = entity.prevRotationPitch + (entity.rotationPitch - entity.prevRotationPitch) * partialTicks;

        // Interpolate entity position
        let interpolatedX = entity.prevX + (entity.x - entity.prevX) * partialTicks;
        let interpolatedY = entity.prevY + (entity.y - entity.prevY) * partialTicks;
        let interpolatedZ = entity.prevZ + (entity.z - entity.prevZ) * partialTicks;

        // Translate using interpolated position
        if (!isNaN(interpolatedX) && !isNaN(interpolatedY) && !isNaN(interpolatedZ)) {
            this.group.position.setX(interpolatedX);
            // Y handled by scaleFactor logic above
            this.group.position.setZ(interpolatedZ);
        }

        // Actual size of the entity (Accounting for attribute scale)
        // Base scale for player/mobs is approx 1.8 blocks high
        let scale = 7.0 / 120.0;
        let scaleFactor = (1.8 + (entity.attributeScale || 0) * 0.5) / 1.8;
        
        // Final scale applied to the three.js group
        this.group.scale.set(-scale * scaleFactor, -scale * scaleFactor, scale * scaleFactor);

        // Update Y position to account for scaling so feet stay grounded
        this.group.position.setY(interpolatedY + 1.4 * scaleFactor);

        // Rotate entity model
        this.group.rotation.y = MathHelper.toRadians(-rotationBody + 180);

        // Render entity model
        let timeAlive = entity.ticksExisted + partialTicks;
        let stack = entity.renderer.group;
        this.model.render(stack, limbSwing, limbSwingStrength, timeAlive, yaw, pitch, partialTicks);
    }

    interpolateRotation(prevValue, value, partialTicks) {
        let factor;
        for (factor = value - prevValue; factor < -180.0; factor += 360.0) {
        }
        while (factor >= 180.0) {
            factor -= 360.0;
        }
        return prevValue + partialTicks * factor;
    }

    prepareModel(entity) {
        if (this.isRebuildRequired(entity)) {
            this.rebuild(entity);
        }
    }

}