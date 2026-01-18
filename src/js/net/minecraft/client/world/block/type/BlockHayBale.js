import BlockLog from "./BlockLog.js";
import EnumBlockFace from "../../../../util/EnumBlockFace.js";

export default class BlockHayBale extends BlockLog {

    constructor(id) {
        super(id, 0); // textureSlotId ignored
        this.textureName = "../../farming.png";
    }

    getTextureForFace(face) {
        if (face === EnumBlockFace.TOP || face === EnumBlockFace.BOTTOM) {
            return { type: 'custom', name: '../../farming.png', index: 3, cols: 20 };
        }
        return { type: 'custom', name: '../../farming.png', index: 2, cols: 20 };
    }
}

