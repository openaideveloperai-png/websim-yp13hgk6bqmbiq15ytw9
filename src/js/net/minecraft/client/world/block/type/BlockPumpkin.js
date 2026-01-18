import Block from "../Block.js";
import BlockRenderType from "../../../../util/BlockRenderType.js";
import MathHelper from "../../../../util/MathHelper.js";
import { BlockRegistry } from "../BlockRegistry.js";
import EntitySnowGolem from "../../../entity/passive/EntitySnowGolem.js";

export default class BlockPumpkin extends Block {

    constructor(id, isLit) {
        super(id, 0);
        this.textureName = "../../pumpkin.png.png";
        this.isLit = isLit;
        this.sound = Block.sounds.wood;
    }

    getRenderType() {
        return BlockRenderType.PUMPKIN;
    }

    isSolid() {
        return true;
    }

    getLightValue(world, x, y, z) {
        return this.isLit ? 15 : 0;
    }

    onBlockPlaced(world, x, y, z, face) {
        let player = world.minecraft.player;
        let yaw = player.rotationYaw;
        // 0=South, 1=West, 2=North, 3=East
        let direction = Math.floor((yaw * 4.0 / 360.0) + 0.5) & 3;
        // Invert to face player
        world.setBlockDataAt(x, y, z, (direction + 2) & 3);

        // Check for Snow Golem Spawn
        this.checkSnowGolem(world, x, y, z);
    }
    
    onBlockAdded(world, x, y, z) {
        this.checkSnowGolem(world, x, y, z);
    }

    checkSnowGolem(world, x, y, z) {
        // Pattern: Pumpkin over Snow over Snow
        let b1 = world.getBlockAt(x, y - 1, z);
        let b2 = world.getBlockAt(x, y - 2, z);
        
        if (b1 === BlockRegistry.SNOW_BLOCK.getId() && b2 === BlockRegistry.SNOW_BLOCK.getId()) {
            // Remove blocks
            world.setBlockAt(x, y, z, 0);
            world.setBlockAt(x, y - 1, z, 0);
            world.setBlockAt(x, y - 2, z, 0);
            
            // Spawn Golem
            let golem = new EntitySnowGolem(world.minecraft, world);
            golem.setPosition(x + 0.5, y - 2, z + 0.5);
            world.addEntity(golem);
            
            // Particles/Sound could be added here
        }
    }
}


