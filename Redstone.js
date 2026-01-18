import Block from "./src/js/net/minecraft/client/world/block/Block.js";
import BlockRenderType from "./src/js/net/minecraft/util/BlockRenderType.js";
import BoundingBox from "./src/js/net/minecraft/util/BoundingBox.js";
import BlockItem from "./src/js/net/minecraft/client/world/block/type/BlockItem.js";
import { BlockRegistry } from "./src/js/net/minecraft/client/world/block/BlockRegistry.js";
import BlockMineral from "./src/js/net/minecraft/client/world/block/type/BlockMineral.js";

export class BlockRedstoneDust extends Block {
    constructor(id) {
        super(id, 0);
        this.textureName = "redstone_dust_dot.png"; 
        this.boundingBox = new BoundingBox(0.0, 0.0, 0.0, 1.0, 0.0625, 1.0);
        this.sound = Block.sounds.sand; 
    }

    getRenderType() {
        return BlockRenderType.REDSTONE_DUST;
    }

    isSolid() {
        return false;
    }

    getOpacity() {
        return 0;
    }

    getCollisionBoundingBox(world, x, y, z) {
        return null;
    }

    canPlaceBlockAt(world, x, y, z) {
        let below = world.getBlockAt(x, y - 1, z);
        let block = Block.getById(below);
        return block && block.isSolid();
    }

    onBlockAdded(world, x, y, z) {
        // Schedule first update
        world.scheduleBlockUpdate(x, y, z, 1);
    }

    onNeighborBlockChange(world, x, y, z, neighborId) {
        if (!this.canPlaceBlockAt(world, x, y, z)) {
            world.setBlockAt(x, y, z, 0);
            return;
        }
        // Schedule update on neighbor change
        world.scheduleBlockUpdate(x, y, z, 1);
    }

    updateTick(world, x, y, z) {
        // Perform state check
        this.updateState(world, x, y, z);
        
        // Per user request "check all redstone every tick", re-schedule immediately
        // to continuously monitor power state changes even if neighbors don't update properly.
        // This is expensive but ensures responsiveness for new power sources.
        world.scheduleBlockUpdate(x, y, z, 1);
    }

    updateState(world, x, y, z) {
        let maxPower = 0;

        const offsets = [
            {x: 1, y: 0, z: 0}, {x: -1, y: 0, z: 0},
            {x: 0, y: 0, z: 1}, {x: 0, y: 0, z: -1}
        ];

        for (let off of offsets) {
            let bx = x + off.x, by = y + off.y, bz = z + off.z;
            let id = world.getBlockAt(bx, by, bz);
            
            // Redstone Block (Source) - ID 152
            if (id === 152) {
                maxPower = 15;
            } 
            // Lever (Source) - ID 69
            else if (id === 69 && (world.getBlockDataAt(bx, by, bz) & 8) !== 0) {
                maxPower = 15;
            }
            // Button (Source) - ID 77
            else if (id === 77 && (world.getBlockDataAt(bx, by, bz) & 8) !== 0) {
                maxPower = 15;
            }
            // Pressure Plate (Source) - ID 72
            else if (id === 72 && (world.getBlockDataAt(bx, by, bz) & 1) !== 0) {
                maxPower = 15;
            }
            // Connected Redstone Wire
            else if (id === this.id) {
                let otherPower = world.getBlockDataAt(bx, by, bz);
                if (otherPower - 1 > maxPower) {
                    maxPower = otherPower - 1;
                }
            }
        }

        let currentPower = world.getBlockDataAt(x, y, z);
        if (currentPower !== maxPower) {
            world.setBlockDataAt(x, y, z, maxPower);
            
            // Re-render
            if (world.minecraft && world.minecraft.worldRenderer) {
                world.minecraft.worldRenderer.flushRebuild = true;
            }

            // Notify neighbors
            for (let off of offsets) {
                let nx = x + off.x, ny = y + off.y, nz = z + off.z;
                let nid = world.getBlockAt(nx, ny, nz);
                
                // If neighbor is dust, schedule it immediately
                if (nid === this.id) {
                    world.scheduleBlockUpdate(nx, ny, nz, 1);
                }
                // Also update lamps
                let block = Block.getById(nid);
                if (block && typeof block.onNeighborBlockChange === 'function') {
                    block.onNeighborBlockChange(world, nx, ny, nz, this.id);
                }
            }
        }
    }
}

export class BlockRedstoneBlock extends BlockMineral {
    constructor(id, textureIndex = 5) {
        super(id, "../../orestuff.png", textureIndex);
    }
    
    onBlockAdded(world, x, y, z) {
        this.notifyRedstoneNeighbors(world, x, y, z);
    }
    
    onBlockPlaced(world, x, y, z, face) {
        this.notifyRedstoneNeighbors(world, x, y, z);
    }
    
    onNeighborBlockChange(world, x, y, z, neighborId) {
        if (neighborId !== this.id) {
            this.notifyRedstoneNeighbors(world, x, y, z);
        }
    }
    
    notifyRedstoneNeighbors(world, x, y, z) {
        // Trigger updates in all 6 directions to wake up dust/lamps
        const offsets = [
            {x:1,y:0,z:0}, {x:-1,y:0,z:0},
            {x:0,y:1,z:0}, {x:0,y:-1,z:0},
            {x:0,y:0,z:1}, {x:0,y:0,z:-1}
        ];
        
        for (let o of offsets) {
            let nx = x + o.x, ny = y + o.y, nz = z + o.z;
            let id = world.getBlockAt(nx, ny, nz);
            let block = Block.getById(id);
            if (block) {
                // If dust, force update
                if (id === 55) { // Redstone Dust ID
                    world.scheduleBlockUpdate(nx, ny, nz, 1);
                }
                // Notify generic neighbor change
                if (typeof block.onNeighborBlockChange === 'function') {
                    block.onNeighborBlockChange(world, nx, ny, nz, this.id);
                }
            }
        }
    }
}

export class BlockRedstoneLamp extends Block {
    constructor(id, active) {
        super(id, 0);
        this.active = active;
        this.textureName = active ? "../../redstone_lamp_on.png" : "../../redstone_lamp.png";
        this.sound = Block.sounds.glass;
    }

    getRenderType() {
        return BlockRenderType.MINERAL;
    }
    
    getLightValue(world, x, y, z) {
        return this.active ? 15 : 0;
    }

    onBlockAdded(world, x, y, z) {
        this.checkPower(world, x, y, z);
    }

    onNeighborBlockChange(world, x, y, z, neighborId) {
        this.checkPower(world, x, y, z);
    }
    
    updateTick(world, x, y, z) {
        this.checkPower(world, x, y, z);
    }
    
    onRedstoneUpdate(world, x, y, z) {
        this.checkPower(world, x, y, z);
    }

    checkPower(world, x, y, z) {
        if (!world) return;
        
        let powered = false;
        
        const offsets = [
            {x: 1, y: 0, z: 0}, {x: -1, y: 0, z: 0},
            {x: 0, y: 0, z: 1}, {x: 0, y: 0, z: -1},
            {x: 0, y: 1, z: 0}, {x: 0, y: -1, z: 0}
        ];

        for (let off of offsets) {
            let bx = x + off.x, by = y + off.y, bz = z + off.z;
            let id = world.getBlockAt(bx, by, bz);
            
            // Redstone Block
            if (id === 152) {
                powered = true;
                break;
            }
            // Lever
            if (id === 69 && (world.getBlockDataAt(bx, by, bz) & 8) !== 0) {
                powered = true;
                break;
            }
            // Button
            if (id === 77 && (world.getBlockDataAt(bx, by, bz) & 8) !== 0) {
                powered = true;
                break;
            }
            // Pressure Plate
            if (id === 72 && (world.getBlockDataAt(bx, by, bz) & 1) !== 0) {
                powered = true;
                break;
            }
            // Powered Redstone Dust
            if (id === 55) {
                let power = world.getBlockDataAt(bx, by, bz);
                if (power > 0) {
                    powered = true;
                    break;
                }
            }
        }

        if (powered && !this.active) {
            world.setBlockAt(x, y, z, 124); // Lamp On
        } else if (!powered && this.active) {
            world.setBlockAt(x, y, z, 123); // Lamp Off
        }
    }
}

export class BlockRedstoneItem extends BlockItem {
    constructor(id) {
        super(id, "../../redstone_dust_dot.png");
    }

    onItemUse(world, x, y, z, face, player) {
        let tx = x + face.x;
        let ty = y + face.y;
        let tz = z + face.z;

        if (face.y === 1) {
             if (world.getBlockAt(tx, ty, tz) === 0) {
                 let dust = BlockRegistry.REDSTONE_DUST;
                 if (dust.canPlaceBlockAt(world, tx, ty, tz)) {
                     world.setBlockAt(tx, ty, tz, dust.getId());
                     world.minecraft.soundManager.playSound("step.sand", tx+0.5, ty+0.5, tz+0.5, 1.0, 1.0);
                     if (player.gameMode !== 1) player.inventory.consumeItem(this.id);
                     player.swingArm();
                     
                     if (world.minecraft.multiplayer && world.minecraft.multiplayer.connected) {
                         world.minecraft.multiplayer.onBlockChanged(tx, ty, tz, dust.getId());
                     }
                     return true;
                 }
             }
        }
        return false;
    }
}

