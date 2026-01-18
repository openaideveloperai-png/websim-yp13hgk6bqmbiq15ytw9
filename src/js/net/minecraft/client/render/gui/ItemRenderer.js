import * as THREE from "three";
import BlockRenderType from "../../../util/BlockRenderType.js";
import ModelPlayer from "../model/model/ModelPlayer.js";
import Tessellator from "../Tessellator.js";

export default class ItemRenderer {

    constructor(minecraft, window) {
        this.minecraft = minecraft;
        this.window = window;

        this.items = {};
    }

    initialize() {
        // Create item camera using direct screen-coordinate mapping (0..width, 0..-height)
        this.camera = new THREE.OrthographicCamera(0, this.window.width, 0, -this.window.height, -100, 300);
        this.camera.near = -100;
        this.camera.far = 300;
        this.camera.rotation.order = 'ZYX';
        this.camera.up = new THREE.Vector3(0, 1, 0);

        // Create scene
        this.scene = new THREE.Scene();
        // matrixAutoUpdate must be true so the held item mesh follows mouse correctly in first pass
        this.scene.matrixAutoUpdate = true;

        // Create web renderer
        this.webRenderer = new THREE.WebGLRenderer({
            canvas: this.window.canvasItems,
            antialias: false,
            alpha: true
        });

        // Settings
        this.webRenderer.setSize(this.window.width, this.window.height);
        this.webRenderer.autoClear = false;
        this.webRenderer.sortObjects = false;
        this.webRenderer.setClearColor(0x000000, 0);
        this.webRenderer.clear();
    }

    render(partialTicks) {
        this.webRenderer.clear();

        // Update camera projection to match window size
        this.camera.left = 0;
        this.camera.right = this.window.width;
        this.camera.top = 0;
        this.camera.bottom = -this.window.height;
        this.camera.updateProjectionMatrix();

        // Ensure all world matrices are current before render
        this.scene.updateMatrixWorld(true);

        // Render scene
        this.webRenderer.render(this.scene, this.camera);
    }

    renderItemInGui(renderId, block, x, y, size = 10, brightness = 1.0, z = 0) {
        // Handle render type switching if an item becomes a block or vice-versa
        if (this.items[renderId] && this.items[renderId].typeId !== block.getId()) {
            this.scene.remove(this.items[renderId].group);
            delete this.items[renderId];
        }

        let meta = this.items[renderId];
        if (typeof meta === "undefined") {
            meta = {};

            // To make the items darker
            let paused = this.minecraft.isPaused();

            // Render item
            let group = new THREE.Group();
            // Align the group position exactly with the provided GUI coordinates.
            // Centering within slots is handled by the caller or geometry calculation.
            group.position.set(x, -y, z);
            
            // Slight brightness boost for Quartz item specifically
            if (block.getId() === 415) brightness *= 1.2;

            // Render item using the block renderer's GUI rendering method
            this.minecraft.worldRenderer.blockRenderer.renderGuiBlock(group, block, x, y, size, paused ? 0.5 * brightness : brightness);
            
            this.scene.add(group);

            // Create meta
            meta.group = group;
            meta.typeId = block.getId();
            meta.x = x;
            meta.y = y;
            meta.z = z;
            meta.dirty = false;
            this.items[renderId] = meta;
        } else {
            // Check if rendered item has changed
            if (meta.dirty || meta.typeId !== block.getId()) {
                // Rebuild item
                this.scene.remove(meta.group);
                delete this.items[renderId];
                this.renderItemInGui(renderId, block, x, y, size, brightness, z);
            } else if (meta.x !== x || meta.y !== y || meta.z !== z) {
                // Only update position if it changed
                meta.group.position.set(x, -y, z);
                meta.x = x;
                meta.y = y;
                meta.z = z;
            }
        }
    }

    renderPlayerInGui(player, x, y, size, bodyYaw, headYaw, headPitch) {
        const renderId = "gui_player_preview";
        let meta = this.items[renderId];

        if (!meta) {
            meta = {
                group: new THREE.Group(),
                playerModel: new ModelPlayer(64, 32),
                armorModels: {
                    iron: new ModelPlayer(64, 32, 1.0),
                    gold: new ModelPlayer(64, 32, 1.0),
                    diamond: new ModelPlayer(64, 32, 1.0)
                },
                armorModels2: {
                    iron: new ModelPlayer(64, 32, 0.5),
                    gold: new ModelPlayer(64, 32, 0.5),
                    diamond: new ModelPlayer(64, 32, 0.5)
                },
                tessellator: new Tessellator(),
                dirty: true
            };
            this.scene.add(meta.group);
            this.items[renderId] = meta;
        }

        // Determine skin to use
        let skinKey = this.minecraft.settings.skin || 'char.png';
        let skinTexture = this.minecraft.getThreeTexture(skinKey);
        
        // Update model resolution if necessary
        if (skinTexture && skinTexture.image) {
            const h = skinTexture.image.height;
            const w = skinTexture.image.width;
            if (meta.playerModel.head.textureHeight !== h) {
                meta.playerModel = new ModelPlayer(w, h);
            }
        }

        // Rebuild model in the GUI group
        meta.group.clear();
        meta.group.position.set(x, -y, 50);
        
        const tess = meta.tessellator;
        tess.bindTexture(skinTexture);
        tess.setColor(1, 1, 1, 1);
        
        meta.playerModel.rebuild(tess, meta.group);
        
        // Render Offhand Item in Preview
        const offhandId = player.inventory.offhand.id;
        if (offhandId !== 0) {
            let offhandGroup = new THREE.Group();
            meta.group.add(offhandGroup);
            let block = Block.getById(offhandId);
            if (block) {
                this.minecraft.worldRenderer.blockRenderer.renderGuiBlock(offhandGroup, block, 0, 0, 1.0, 1.0, true);
                offhandGroup.scale.set(0.4, 0.4, 0.4);
                offhandGroup.position.set(5.5, -9.5, 0); // Position relative to model left arm
                offhandGroup.rotation.set(0, Math.PI, 0);
            }
        }

        // Armor Rendering logic
        if (player.inventory) {
            const armorMaterials = [
                { name: "iron", idStart: 306, tex1: "../../iron_layer_1.png", tex2: "../../iron_layer_2.png" },
                { name: "diamond", idStart: 310, tex1: "../../diamond_layer_1.png", tex2: "../../diamond_layer_2.png" },
                { name: "gold", idStart: 314, tex1: "../../goldarmor.png", tex2: "../../goldarmor2.png" }
            ];

            const helmId = player.inventory.getArmor(0).id;
            const chestId = player.inventory.getArmor(1).id;
            const legsId = player.inventory.getArmor(2).id;
            const bootsId = player.inventory.getArmor(3).id;

            for (const mat of armorMaterials) {
                const offset = mat.idStart;
                const hasHelm = helmId === offset;
                const hasChest = chestId === offset + 1;
                const hasLegs = legsId === offset + 2;
                const hasBoots = bootsId === offset + 3;

                if (hasHelm || hasChest || hasBoots) {
                    let tex = this.minecraft.getThreeTexture(mat.tex1);
                    if (tex) {
                        let model = meta.armorModels[mat.name];
                        tess.bindTexture(tex);
                        tess.material.polygonOffset = true;
                        tess.material.polygonOffsetFactor = -1.0;
                        model.head.bone.visible = hasHelm;
                        model.body.bone.visible = hasChest;
                        model.rightArm.bone.visible = hasChest;
                        model.leftArm.bone.visible = hasChest;
                        model.rightLeg.bone.visible = hasBoots;
                        model.leftLeg.bone.visible = hasBoots;
                        model.rebuild(tess, meta.group);
                    }
                }
                if (hasLegs) {
                    let tex = this.minecraft.getThreeTexture(mat.tex2);
                    if (tex) {
                        let model = meta.armorModels2[mat.name];
                        tess.bindTexture(tex);
                        tess.material.polygonOffset = true;
                        tess.material.polygonOffsetFactor = -1.0;
                        model.head.bone.visible = false;
                        model.body.bone.visible = hasLegs;
                        model.rightArm.bone.visible = false;
                        model.leftArm.bone.visible = false;
                        model.rightLeg.bone.visible = hasLegs;
                        model.leftLeg.bone.visible = hasLegs;
                        model.rebuild(tess, meta.group);
                    }
                }
            }
            tess.material.polygonOffset = false;
        }

        // Transform the group
        meta.group.scale.set(-size, -size, size);
        meta.group.rotation.y = bodyYaw;

        // Apply GUI brightness
        meta.group.traverse(child => {
            if (child.isMesh && child.material) {
                child.material.color.setScalar(1.0);
                child.material.depthTest = true;
                child.material.depthWrite = true;
            }
        });
        
        // Sync animation state
        const sp = player.getSwingProgress(this.minecraft.timer.partialTicks);
        const sn = player.sneaking;
        
        [meta.playerModel, ...Object.values(meta.armorModels), ...Object.values(meta.armorModels2)].forEach(m => {
            m.swingProgress = sp;
            m.isSneaking = sn;
            m.render(meta.group, 0, 0, 0, headYaw, headPitch, 0);
        });
    }

    rebuildAllItems() {
        for (let i in this.items) {
            this.items[i].dirty = true;
        }
        this.itemInHand = null;
    }

    reset() {
        // Aggressively clear the entire scene
        while (this.scene.children.length > 0) {
            this.scene.remove(this.scene.children[0]);
        }
        this.items = {};
        if (this.webRenderer) {
            this.webRenderer.clear();
        }
    }
}