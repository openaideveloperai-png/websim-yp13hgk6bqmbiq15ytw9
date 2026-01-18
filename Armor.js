import BlockItem from "./src/js/net/minecraft/client/world/block/type/BlockItem.js";

export class BlockArmor extends BlockItem {
    constructor(id, armorType, texture, textureIndex = 0) {
        super(id, texture, textureIndex);
        this.armorType = armorType; // 0=Helmet, 1=Chestplate, 2=Leggings, 3=Boots
        this.setMaxStackSize(1);
    }

    onItemUse(world, x, y, z, face, player) {
        // Equip Armor
        let current = player.inventory.getArmor(this.armorType);
        player.inventory.setArmor(this.armorType, {id: this.id, count: 1});
        
        // Swap logic
        if (current.id !== 0) {
            player.inventory.setItemInSelectedSlot(current.id);
        } else {
            player.inventory.setItemInSelectedSlot(0);
        }
        
        // Armor equip sounds
        let soundKey = "armor.equip_iron";
        if (this.id >= 314 && this.id <= 317) soundKey = "armor.equip_gold";
        if (this.id >= 310 && this.id <= 313) soundKey = "armor.equip_diamond";

        world.minecraft.soundManager.playSound(soundKey, player.x, player.y, player.z, 1.0, 1.0);
        return true;
    }
}

     