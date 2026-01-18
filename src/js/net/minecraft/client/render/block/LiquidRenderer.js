import EnumBlockFace from "../../../util/EnumBlockFace.js";
import Block from "../../world/block/Block.js";
import * as THREE from "three";

export default class LiquidRenderer {

    constructor(blockRenderer) {
        this.blockRenderer = blockRenderer;
        this.heightCache = new Map();
    }

    resetCache() {
        this.heightCache.clear();
    }

    renderLiquid(world, block, x, y, z, useLOD) {
        let tessellator = this.blockRenderer.tessellator;
        let texture = null; // Store texture ref for UV calc
        // Determine which tessellator to use based on block texture
        if (block.textureName && this.blockRenderer.textureTessellators.has(block.textureName)) {
            let customTess = this.blockRenderer.getTessellator(block.textureName);
            tessellator = customTess;
            
            // Always bind the block's specific texture (like water.png)
            if (!tessellator.material.map || tessellator.material.map.name !== block.textureName) {
                let tex = this.blockRenderer.worldRenderer.minecraft.getThreeTexture(block.textureName);
                if (tex) {
                    tex.name = block.textureName;
                    tex.magFilter = THREE.NearestFilter;
                    tex.minFilter = THREE.NearestFilter;
                    tex.wrapS = THREE.RepeatWrapping;
                    tex.wrapT = THREE.RepeatWrapping;
                    tex.flipY = false;
                    if (block.textureName.includes("water_flow")) {
                        tex.repeat.set(1, 1 / 32);
                    }
                    tessellator.bindTexture(tex);
                }
            }

            if (tessellator.material.map) {
                texture = tessellator.material.map.image;
            }
        }

        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        
        // Apply a tiny inset to avoid Z-fighting with adjacent blocks and fix seam visibility
        const EPSILON = 0.001;
        let minX = x - EPSILON;
        let minY = y;
        let minZ = z - EPSILON;
        let maxX = x + 1 + EPSILON;
        let maxY = y + 1;
        let maxZ = z + 1 + EPSILON;

        let minU = 0.0;
        let maxU = 1.0;
        let minV = 0.0;
        let maxV = 1.0;

        if (!block.textureName) {
            let textureIndex = block.getTextureForFace(EnumBlockFace.TOP);
            minU = (textureIndex % 14) / 14.0;
            maxU = minU + 1.0 / 14.0;
        }

        // Determine base color and opacity
        let red = 1.0, green = 1.0, blue = 1.0, alpha = 1.0;
        if (block.getId() === 9) { // Water
             // Water: Match vibrant blue tint and opacity from the reference image
             // Lightened tint to ensure texture is visible
             red = 0.2; green = 0.4; blue = 1.0;
             alpha = 0.85;
        }

        // Apply lighting brightness to liquid
        let brightness = 1.0;
        if (world) {
            brightness = world.getLightBrightness(x, y, z);
            if (brightness < 0.2) brightness = 0.2;
        }
        
        tessellator.setColor(red * brightness, green * brightness, blue * brightness, alpha);

        // Calculate corner heights
        let ySW, yNW, yNE, ySE;

        if (world) {
            ySW = this.getLiquidHeightAtVertex(world, x, y, z + 1);
            yNW = this.getLiquidHeightAtVertex(world, x, y, z);
            yNE = this.getLiquidHeightAtVertex(world, x + 1, y, z);
            ySE = this.getLiquidHeightAtVertex(world, x + 1, y, z + 1);
        } else {
             ySW = yNW = yNE = ySE = 0.875;
        }

        // Top Face
        // Render if shouldRenderFace returns true (handles self-culling and occlusion)
        if (world === null || block.shouldRenderFace(world, x, y, z, EnumBlockFace.TOP)) {
            // If realistic water is enabled, we skip rendering the top face of water blocks in the world
            // to prevent the standard blocky water texture from overlaying or Z-fighting with the shader plane.
            if (!(world !== null && block.getId() === 9 && this.blockRenderer.worldRenderer.minecraft.settings.realisticWater)) {
                tessellator.addVertexWithUV(minX, minY + ySW, maxZ, minU, maxV);
                tessellator.addVertexWithUV(minX, minY + yNW, minZ, minU, minV);
                tessellator.addVertexWithUV(maxX, minY + yNE, minZ, maxU, minV);
                tessellator.addVertexWithUV(maxX, minY + ySE, maxZ, maxU, maxV);
            }
        }

        // Render sides
        // North (z-1)
        if (world === null || block.shouldRenderFace(world, x, y, z, EnumBlockFace.NORTH)) {
            tessellator.addVertexWithUV(minX, minY + yNW, minZ, minU, minV);
            tessellator.addVertexWithUV(minX, minY, minZ, minU, maxV);
            tessellator.addVertexWithUV(maxX, minY, minZ, maxU, maxV);
            tessellator.addVertexWithUV(maxX, minY + yNE, minZ, maxU, minV);
        }
        // South (z+1)
        if (world === null || block.shouldRenderFace(world, x, y, z, EnumBlockFace.SOUTH)) {
            tessellator.addVertexWithUV(minX, minY + ySW, maxZ, maxU, minV);
            tessellator.addVertexWithUV(maxX, minY + ySE, maxZ, minU, minV);
            tessellator.addVertexWithUV(maxX, minY, maxZ, minU, maxV);
            tessellator.addVertexWithUV(minX, minY, maxZ, maxU, maxV);
        }
        // West (x-1)
        if (world === null || block.shouldRenderFace(world, x, y, z, EnumBlockFace.WEST)) {
            tessellator.addVertexWithUV(minX, minY, maxZ, minU, maxV);
            tessellator.addVertexWithUV(minX, minY, minZ, maxU, maxV);
            tessellator.addVertexWithUV(minX, minY + yNW, minZ, maxU, minV);
            tessellator.addVertexWithUV(minX, minY + ySW, maxZ, minU, minV);
        }
        // East (x+1)
        if (world === null || block.shouldRenderFace(world, x, y, z, EnumBlockFace.EAST)) {
            tessellator.addVertexWithUV(maxX, minY + yNE, minZ, minU, minV);
            tessellator.addVertexWithUV(maxX, minY, minZ, minU, maxV);
            tessellator.addVertexWithUV(maxX, minY, maxZ, maxU, maxV);
            tessellator.addVertexWithUV(maxX, minY + ySE, maxZ, maxU, minV);
        }
        // Bottom
        if (world === null || block.shouldRenderFace(world, x, y, z, EnumBlockFace.BOTTOM)) {
            tessellator.addVertexWithUV(maxX, minY, maxZ, maxU, maxV);
            tessellator.addVertexWithUV(maxX, minY, minZ, maxU, minV);
            tessellator.addVertexWithUV(minX, minY, minZ, minU, minV);
            tessellator.addVertexWithUV(minX, minY, maxZ, minU, maxV);
        }
    }

    getLiquidHeight(meta) {
        if (meta === 0 || meta === 8) return 0.875; 
        if (meta >= 7) return 0.125;
        return (8 - meta) / 9.0;
    }

    getLiquidHeightAtVertex(world, vx, vy, vz) {
        if (!world) return 0.875;

        const key = vx + "," + vy + "," + vz;
        if (this.heightCache.has(key)) {
            return this.heightCache.get(key);
        }
        
        let totalHeight = 0;
        let count = 0;

        for (let ox = -1; ox <= 0; ox++) {
            for (let oz = -1; oz <= 0; oz++) {
                let bx = vx + ox;
                let bz = vz + oz;

                let aboveId = world.getBlockAt(bx, vy + 1, bz);
                if (aboveId === 9 || aboveId === 10) {
                    this.heightCache.set(key, 1.0);
                    return 1.0;
                }

                let id = world.getBlockAt(bx, vy, bz);
                let block = Block.getById(id);

                if (id === 9 || id === 10) {
                    let meta = world.getBlockDataAt(bx, vy, bz);
                    totalHeight += this.getLiquidHeight(meta);
                    count++;
                } else if (block && block.isSolid()) {
                    totalHeight += 1.0;
                    count++;
                }
            }
        }

        let result = 0.0;
        if (count !== 0) {
             result = totalHeight / count;
        }

        this.heightCache.set(key, result);
        return result;
    }
}


