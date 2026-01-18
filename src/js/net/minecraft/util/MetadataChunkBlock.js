import Block from "../client/world/block/Block.js";
import EnumSkyBlock from "./EnumSkyBlock.js";
import World from "../client/world/World.js";

export default class MetadataChunkBlock {

    constructor(type, x1, y1, z1, x2, y2, z2) {
        this.type = type;
        this.x1 = x1;
        this.y1 = y1;
        this.z1 = z1;
        this.x2 = x2;
        this.y2 = y2;
        this.z2 = z2;
    }

    updateBlockLightning(world) {
        let lastChunkX = -999999, lastChunkZ = -999999;
        let lastChunk = null;

        for (let x = this.x1; x <= this.x2; x++) {
            for (let z = this.z1; z <= this.z2; z++) {
                let chunkX = x >> 4, chunkZ = z >> 4;
                if (chunkX !== lastChunkX || chunkZ !== lastChunkZ) {
                    lastChunk = world.getChunkAt(chunkX, chunkZ);
                    lastChunkX = chunkX, lastChunkZ = chunkZ;
                }
                if (!lastChunk || !lastChunk.loaded) continue;

                for (let y = this.y1; y <= this.y2; y++) {
                    if (y < 0 || y >= World.TOTAL_HEIGHT) continue;

                    let section = lastChunk.getSection(y >> 4);
                    let relX = x & 15, relY = y & 15, relZ = z & 15;
                    let savedLightValue = section.getLightAt(this.type, relX, relY, relZ);
                    
                    let typeId = section.getBlockAt(relX, relY, relZ);
                    let block = Block.getById(typeId);
                    let opacity = typeId === 0 ? 1 : Math.round(block.getOpacity() * 15);
                    if (opacity === 0) opacity = 1;

                    let level = 0;
                    if (this.type === EnumSkyBlock.SKY) {
                        if (lastChunk.isAboveGround(relX, y, relZ)) level = 15;
                    } else {
                        level = typeId === 0 ? 0 : block.getLightValue(world, x, y, z);
                    }

                    let newLevel = 0;
                    if (opacity < 15 || level > 0) {
                        let x1 = world.getSavedLightValue(this.type, x - 1, y, z);
                        let x2 = world.getSavedLightValue(this.type, x + 1, y, z);
                        let y1 = world.getSavedLightValue(this.type, x, y - 1, z);
                        let y2 = world.getSavedLightValue(this.type, x, y + 1, z);
                        let z1 = world.getSavedLightValue(this.type, x, y, z - 1);
                        let z2 = world.getSavedLightValue(this.type, x, y, z + 1);

                        newLevel = Math.max(x1, x2, y1, y2, z1, z2) - opacity;
                        if (newLevel < 0) newLevel = 0;
                        if (level > newLevel) newLevel = level;
                    }

                    if (savedLightValue !== newLevel) {
                        section.setLightAt(this.type, relX, relY, relZ, newLevel);
                        let dec = Math.max(0, newLevel - 1);
                        world.neighborLightPropagationChanged(this.type, x - 1, y, z, dec);
                        world.neighborLightPropagationChanged(this.type, x + 1, y, z, dec);
                        world.neighborLightPropagationChanged(this.type, x, y - 1, z, dec);
                        world.neighborLightPropagationChanged(this.type, x, y + 1, z, dec);
                        world.neighborLightPropagationChanged(this.type, x, y, z - 1, dec);
                        world.neighborLightPropagationChanged(this.type, x, y, z + 1, dec);
                    }
                }
            }
        }
    }

    isOutsideOf(x1, y1, z1, x2, y2, z2) {
        if (x1 >= this.x1 && y1 >= this.y1 && z1 >= this.z1 && x2 <= this.x2 && y2 <= this.y2 && z2 <= this.z2) {
            return true;
        }

        let radius = 1;
        if (x1 >= this.x1 - radius
            && y1 >= this.y1 - radius
            && z1 >= this.z1 - radius
            && x2 <= this.x2 + radius
            && y2 <= this.y2 + radius
            && z2 <= this.z2 + radius) {

            let distanceX = this.x2 - this.x1;
            let distanceY = this.y2 - this.y1;
            let distanceZ = this.z2 - this.z1;

            if (x1 > this.x1) {
                x1 = this.x1;
            }
            if (y1 > this.y1) {
                y1 = this.y1;
            }
            if (z1 > this.z1) {
                z1 = this.z1;
            }
            if (x2 < this.x2) {
                x2 = this.x2;
            }
            if (y2 < this.y2) {
                y2 = this.y2;
            }
            if (z2 < this.z2) {
                z2 = this.z2;
            }

            let newDistanceX = x2 - x1;
            let newDistanceY = y2 - y1;
            let newDistanceZ = z2 - z1;

            let size = distanceX * distanceY * distanceZ;
            let newSize = newDistanceX * newDistanceY * newDistanceZ;

            if (newSize - size <= 2) {
                this.x1 = x1;
                this.y1 = y1;
                this.z1 = z1;
                this.x2 = x2;
                this.y2 = y2;
                this.z2 = z2;
                return true;
            }
        }
        return false;
    }

}