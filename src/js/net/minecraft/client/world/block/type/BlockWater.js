import Block from "../Block.js";
import EnumBlockFace from "../../../../util/EnumBlockFace.js";
import BlockRenderType from "../../../../util/BlockRenderType.js";
import BoundingBox from "../../../../util/BoundingBox.js";

export default class BlockWater extends Block {

    constructor(id, textureSlotId) {
        super(id, textureSlotId);
        this.textureName = "../../water_flow (4).png";
    }

    getRenderType() {
        return BlockRenderType.LIQUID;
    }

    getOpacity() {
        // Reduced opacity to allow more light to penetrate underwater
        return 0.1;
    }

    getTransparency() {
        // High transparency for visibility of items/entities through water
        return 0.7;
    }

    isTranslucent() {
        return true;
    }

    isSolid() {
        // Water is not solid for culling because it is translucent
        return false;
    }

    isLiquid() {
        return true;
    }

    canInteract() {
        return false;
    }

    shouldRenderFace(world, x, y, z, face) {
        let typeId = world.getBlockAtFace(x, y, z, face);
        
        // Special case: Render water top face even if Ice (79) or Packed Ice (174) is above it
        if ((typeId === 79 || typeId === 174)) {
            return true;
        }

        // Don't render face if neighbor is same liquid (standard culling)
        if (typeId === this.id) {
            return false;
        }

        // Don't render face if neighbor is a solid opaque block (prevents Z-fighting/clipping into ground)
        if (typeId !== 0) {
            let block = Block.getById(typeId);
            if (block && block.isSolid() && !block.isTranslucent()) {
                return false;
            }
        }

        return true;
    }

    getBoundingBox(world, x, y, z) {
        return new BoundingBox(0, 0, 0, 1, 1, 1);
    }

    onBlockAdded(world, x, y, z) {
        world.scheduleBlockUpdate(x, y, z, 18);
    }

    onNeighborBlockChange(world, x, y, z, neighborId) {
        world.scheduleBlockUpdate(x, y, z, 18);
    }

    updateTick(world, x, y, z) {
        let meta = world.getBlockDataAt(x, y, z);
        
        // Source block (0) does not decay on its own
        if (meta === 0) {
            this.flow(world, x, y, z, meta);
            return;
        }

        // Check if this block is still supported
        let supported = false;
        let newMeta = meta;

        // 1. Check support from above (Waterfall)
        let upId = world.getBlockAt(x, y + 1, z);
        if (upId === this.id) {
            supported = true;
            // Water from above forces this block to be falling type with decay
            let upMeta = world.getBlockDataAt(x, y + 1, z);
            let effectiveUp = (upMeta === 0 || upMeta === 8) ? 0 : upMeta;
            newMeta = effectiveUp + 1;
        } else {
            // 2. Check support from sides
            let minNeighborMeta = 100;
            const neighbors = [
                {x: x + 1, z: z}, {x: x - 1, z: z},
                {x: x, z: z + 1}, {x: x, z: z - 1}
            ];

            for (let n of neighbors) {
                let nid = world.getBlockAt(n.x, y, n.z);
                if (nid === this.id) {
                    let nmeta = world.getBlockDataAt(n.x, y, n.z);
                    // Falling water (8) or Source (0) count as distance 0
                    let effective = (nmeta === 0 || nmeta === 8) ? 0 : nmeta;
                    if (effective < minNeighborMeta) {
                        minNeighborMeta = effective;
                    }
                }
            }

            // If we found a neighbor that can support flow (meta 0-5 support 1-6)
            if (minNeighborMeta < 6) {
                supported = true;
                newMeta = minNeighborMeta + 1;
            }
        }

        // Decay if not supported or exhausted
        if (newMeta >= 7) {
            supported = false;
        }

        // Decay if not supported
        if (!supported) {
            world.setBlockAt(x, y, z, 0);
            // setBlockAt triggers notifyBlockChange which wakes neighbors to decay them too
            return;
        }

        // Update metadata if changed (e.g. flow path changed distance, or falling became static)
        if (newMeta !== meta) {
            world.setBlockDataAt(x, y, z, newMeta);
            meta = newMeta;
            world.scheduleBlockUpdate(x, y, z, 5);
        }

        // Flow to neighbors
        this.flow(world, x, y, z, meta);
    }

    flow(world, x, y, z, meta) {
        // Calculate flow strength for neighbors
        // Source (0) and Falling (8) start flow at 1
        let flowMeta = (meta === 0 || meta === 8) ? 1 : meta + 1;

        // Max flow distance is 6 (removed 1 state)
        if (flowMeta >= 7) return;

        // Try flow down first
        let downId = world.getBlockAt(x, y - 1, z);
        if (this.canFlowInto(world, x, y - 1, z)) {
            // Prevent weak flow from going down (last 2 states: 5 and 6)
            if (meta < 5) {
                if (downId !== this.id) {
                    world.setBlockAt(x, y - 1, z, this.id);
                    world.setBlockDataAt(x, y - 1, z, flowMeta); // Falling water loses state
                    world.scheduleBlockUpdate(x, y - 1, z, 5);
                } else {
                    // Ensure existing water below becomes falling if not source
                    let downMeta = world.getBlockDataAt(x, y - 1, z);
                    if (downMeta !== 0 && downMeta > flowMeta) {
                        world.setBlockDataAt(x, y - 1, z, flowMeta);
                        world.scheduleBlockUpdate(x, y - 1, z, 5);
                    }
                }
                // If flowing down, don't spread sides immediately (Minecraft physics optimization)
                return;
            }
        }

        // Flow sides
        this.tryFlow(world, x + 1, y, z, flowMeta);
        this.tryFlow(world, x - 1, y, z, flowMeta);
        this.tryFlow(world, x, y, z + 1, flowMeta);
        this.tryFlow(world, x, y, z - 1, flowMeta);
    }

    canFlowInto(world, x, y, z) {
        let id = world.getBlockAt(x, y, z);
        if (id === 0) return true;
        // Always allow flow into other liquids so that mixing logic (Water + Lava) can trigger
        if (id === 9 || id === 10 || id === this.id) return true;

        let block = Block.getById(id);
        if (!block) return true;

        // Block flow if the target block has a physical collision box (covers slabs, stairs, farmland, fences, etc.)
        if (block.getCollisionBoundingBox(world, x, y, z) !== null) {
            return false;
        }

        // Also block if it is explicitly marked as solid or has any opacity (like Glass)
        if (block.isSolid() || block.getOpacity() > 0) {
            return false;
        }

        // Otherwise (0 opacity, no collision, not solid), it can be washed away (replaceable).
        // e.g. Grass, flowers, fire, air.
        return true;
    }

    tryFlow(world, x, y, z, newMeta) {
        if (this.canFlowInto(world, x, y, z)) {
            let id = world.getBlockAt(x, y, z);

            // Check for mixing (Water/Lava interaction)
            if (this.checkForMixing(world, x, y, z, id)) return;

            if (id === this.id) {
                let currentMeta = world.getBlockDataAt(x, y, z);
                // Don't degrade existing water sources or falling water
                if (currentMeta === 0 || currentMeta === 8) return; 
                // Don't replace with weaker or equal flow
                if (currentMeta <= newMeta) return;
            }
            world.setBlockAt(x, y, z, this.id);
            world.setBlockDataAt(x, y, z, newMeta);
            world.scheduleBlockUpdate(x, y, z, 5);
        }
    }

    checkForMixing(world, x, y, z, targetId) {
        // Water (9) flowing into Lava (10)
        if (this.id === 9 && targetId === 10) {
            let meta = world.getBlockDataAt(x, y, z);
            // Flowing water touches Source Lava -> Obsidian
            if (meta === 0 || meta === 8) {
                world.setBlockAt(x, y, z, 49); // Obsidian
            } 
            // Flowing water touches Flowing Lava -> Stone
            else {
                world.setBlockAt(x, y, z, 1); // Stone
            }
            world.minecraft.soundManager.playSound("random.fizz", x + 0.5, y + 0.5, z + 0.5, 0.5, 2.6);
            return true;
        }
        // Lava (10) flowing into Water (9)
        if (this.id === 10 && targetId === 9) {
            let meta = world.getBlockDataAt(x, y, z);
            // Flowing Lava touches Source Water -> Cobblestone
            if (meta === 0 || meta === 8) {
                world.setBlockAt(x, y, z, 4); // Cobblestone
            } 
            // Flowing Lava touches Flowing Water -> Stone
            else {
                world.setBlockAt(x, y, z, 1); // Stone
            }
            world.minecraft.soundManager.playSound("random.fizz", x + 0.5, y + 0.5, z + 0.5, 0.5, 2.6);
            return true;
        }
        return false;
    }
}