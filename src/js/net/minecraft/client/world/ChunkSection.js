import EnumSkyBlock from "../../util/EnumSkyBlock.js";
import Block from "./block/Block.js";
import * as THREE from "../../../../../../libraries/three.module.js";
import BlockRenderType from "../../util/BlockRenderType.js";

export default class ChunkSection {

    static SIZE = 16;

    constructor(world, chunk, x, y, z) {
        this.world = world;
        this.chunk = chunk;

        this.x = x;
        this.y = y;
        this.z = z;

        this.boundingBox = new THREE.Box3();
        this.boundingBox.min.x = x * ChunkSection.SIZE;
        this.boundingBox.min.y = y * ChunkSection.SIZE;
        this.boundingBox.min.z = z * ChunkSection.SIZE;
        this.boundingBox.max.x = x * ChunkSection.SIZE + ChunkSection.SIZE;
        this.boundingBox.max.y = y * ChunkSection.SIZE + ChunkSection.SIZE;
        this.boundingBox.max.z = z * ChunkSection.SIZE + ChunkSection.SIZE;

        this.group = new THREE.Object3D();
        this.group.matrixAutoUpdate = false;
        this.isModified = true;

        this.blocks = new Uint16Array(4096);
        this.blocksData = new Uint8Array(4096);
        this.blockLight = new Uint8Array(4096);
        this.skyLight = new Uint8Array(4096);
        this.empty = true;
    }

    render() {

    }

    rebuild(renderer) {
        this.isModified = false;
        this.group.clear();

        let player = this.world.minecraft.player;
        let useLOD = false;
        let distSq = 0;
        if (player) {
            let cx = (this.x * ChunkSection.SIZE) + 8;
            let cy = (this.y * ChunkSection.SIZE) + 8;
            let cz = (this.z * ChunkSection.SIZE) + 8;
            distSq = (player.x - cx)**2 + (player.y - cy)**2 + (player.z - cz)**2;
            // 4 chunks = 64 blocks. 64^2 = 4096
            if (distSq >= 4096) {
                useLOD = true;
            }
        }

        // Reset liquid height cache for this rebuild pass to optimize vertex lookups
        renderer.blockRenderer.liquidRenderer.resetCache();

        let ambientOcclusion = this.world.minecraft.settings.ambientOcclusion && !useLOD;
        let tessellator = renderer.blockRenderer.tessellator;
        let foliageTessellator = renderer.blockRenderer.foliageTessellator;
        let oreTessellator = renderer.blockRenderer.oreTessellator;
        let craftingTableTessellator = renderer.blockRenderer.craftingTableTessellator;
        let doorTessellator = renderer.blockRenderer.doorTessellator;
        let furnaceTessellator = renderer.blockRenderer.furnaceTessellator;
        let chestTessellator = renderer.blockRenderer.chestTessellator;
        let fireTessellator = renderer.blockRenderer.fireTessellator;
        let portalTessellator = renderer.blockRenderer.portalTessellator;

        // Ensure terrain texture is bound
        tessellator.bindTexture(renderer.textureTerrain);

        // Include chest tessellator to isolate chest sprite sheet from other passes
        const tessellators = [tessellator, foliageTessellator, craftingTableTessellator, doorTessellator, furnaceTessellator, chestTessellator, fireTessellator, portalTessellator];
        
        // Add custom mineral tessellators
        for (let t of renderer.blockRenderer.textureTessellators.values()) {
            tessellators.push(t);
        }

        // Two render phases for solid and translucent
        for (let i = 0; i < 2; i++) {
            let isTranslucentRenderPhase = i === 1;

            // Start drawing chunk section
            tessellators.forEach(t => t.startDrawing());

            for (let x = 0; x < ChunkSection.SIZE; x++) {
                for (let y = 0; y < ChunkSection.SIZE; y++) {
                    for (let z = 0; z < ChunkSection.SIZE; z++) {
                        let typeId = this.getBlockAt(x, y, z);

                        if (typeId !== 0) {
                            let absoluteX = this.x * ChunkSection.SIZE + x;
                            let absoluteY = this.y * ChunkSection.SIZE + y;
                            let absoluteZ = this.z * ChunkSection.SIZE + z;

                            let block = Block.getById(typeId);
                            if (block.isTranslucent() !== isTranslucentRenderPhase) {
                                continue;
                            }

                            // Foliage optimization
                            if (block.getRenderType() === BlockRenderType.CROSS) {
                                // From 4 chunks away (64 blocks -> 4096 sq), do not render foliage
                                if (distSq >= 4096) continue;
                            }
                            
                            // Same optimization for fences
                            if (block.getRenderType() === BlockRenderType.FENCE) {
                                if (distSq >= 4096) continue;
                            }

                            renderer.blockRenderer.renderBlock(this.world, block, ambientOcclusion, absoluteX, absoluteY, absoluteZ, useLOD, distSq, this.group);
                        }
                    }
                }
            }

            // Configure transparency for this pass to optimize Z-culling
            // Solid pass (0) uses transparent: false to enable depth writing and blocking
            // Translucent pass (1) uses transparent: true
            tessellators.forEach(t => {
                t.setTransparent(isTranslucentRenderPhase);

                // When fast (optimized) leaves are enabled, disregard alpha testing for leaf blocks
                // in the solid pass. This causes transparent sections of the leaf texture to 
                // render as solid black, matching classic Minecraft "Fast" graphics.
                if (t.isLeafTessellator) {
                    if (this.world.minecraft.settings.optimizedLeaves) {
                        t.material.alphaTest = isTranslucentRenderPhase ? 0.1 : 0.0;
                    } else {
                        t.material.alphaTest = 0.1;
                    }
                }
            });

            // Draw chunk section
            tessellators.forEach(t => t.draw(this.group));
        }
    }

    getBlockAt(x, y, z) {
        if (this.empty) return 0;
        let index = y << 8 | z << 4 | x;
        return this.blocks[index];
    }

    getBlockDataAt(x, y, z) {
        if (this.empty) return 0;
        let index = y << 8 | z << 4 | x;
        return this.blocksData[index];
    }

    setBlockAt(x, y, z, typeId) {
        let index = y << 8 | z << 4 | x;
        this.blocks[index] = typeId;
        this.isModified = true;

        if (this.empty && typeId !== 0) {
            this.empty = false;
        }
    }

    setBlockDataAt(x, y, z, data) {
        let index = y << 8 | z << 4 | x;
        this.blocksData[index] = data;
        this.isModified = true;
    }

    setLightAt(sourceType, x, y, z, level) {
        let index = (y << 8) | (z << 4) | x;

        if (sourceType === EnumSkyBlock.SKY) {
            if (this.skyLight[index] === level) return;
            this.skyLight[index] = level;
        } else {
            if (this.blockLight[index] === level) return;
            this.blockLight[index] = level;
        }

        this.isModified = true;
    }

    getTotalLightAt(x, y, z) {
        let index = y << 8 | z << 4 | x;
        let skyLight = this.skyLight[index] - this.world.skylightSubtracted;
        let blockLight = this.blockLight[index];
        if (blockLight > skyLight) {
            skyLight = blockLight;
        }
        return skyLight;
    }

    getLightAt(sourceType, x, y, z) {
        let index = y << 8 | z << 4 | x;
        if (sourceType === EnumSkyBlock.SKY) {
            return this.skyLight[index];
        }
        if (sourceType === EnumSkyBlock.BLOCK) {
            return this.blockLight[index];
        }
        return 0;
    }

    isEmpty() {
        return this.empty;
    }
}