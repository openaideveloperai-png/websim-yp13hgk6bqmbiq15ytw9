import EnumBlockFace from "../../util/EnumBlockFace.js";
import BlockRenderType from "../../util/BlockRenderType.js";
import Tessellator from "./Tessellator.js";
import MathHelper from "../../util/MathHelper.js";
import Block from "../world/block/Block.js";
import * as THREE from "../../../../../../libraries/three.module.js";
import ToolRenderer from "./ToolRenderer.js";
import LiquidRenderer from "./block/LiquidRenderer.js";
import DoorRenderer from "./block/DoorRenderer.js";
import { BlockRegistry } from "../world/block/BlockRegistry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export default class BlockRenderer {

    constructor(worldRenderer) {
        this.worldRenderer = worldRenderer;
        this.tessellator = new Tessellator();
        this.tessellator.bindTexture(worldRenderer.textureTerrain);

        this.foliageTessellator = new Tessellator();
        this.foliageTessellator.material.side = THREE.DoubleSide;
        this.foliageTessellator.material.alphaTest = 0.1;

        this.craftingTableTessellator = new Tessellator();
        this.doorTessellator = new Tessellator();
        this.doorTessellator.material.side = THREE.DoubleSide; // Fix visibility from both sides
        this.doorTessellator.material.alphaTest = 0.1;

        // Chest tessellator for 3-frame chest spritesheet (front / sides / top)
        this.chestTessellator = new Tessellator();
        this.chestTessellator.material.side = THREE.DoubleSide;
        this.chestTessellator.material.alphaTest = 0.1;

        this.furnaceTessellator = new Tessellator();

        // Fire tessellator
        this.fireTessellator = new Tessellator();
        this.fireTessellator.material.side = THREE.DoubleSide;
        this.fireTessellator.material.alphaTest = 0.1;
        this.fireTessellator.material.transparent = true;

        // Portal tessellator
        this.portalTessellator = new Tessellator();
        this.portalTessellator.material.side = THREE.DoubleSide;
        this.portalTessellator.material.alphaTest = 0.1;
        this.portalTessellator.material.transparent = true;
        this.portalTessellator.material.depthWrite = false; // Translucent
        this.portalTessellator.material.opacity = 0.75;
        if (this.worldRenderer.texturePortal) {
            this.portalTessellator.bindTexture(this.worldRenderer.texturePortal);
        }

        // Tessellators for single-texture blocks (minerals)
        this.textureTessellators = new Map();
        [
            "../../tools (1).png",
            "../../items (1).png",
            "../../orestuff.png",
            // TNT Textures
            "../../tnt_top.png",
            "../../tnt_bottom.png",
            "../../tnt_side.png",
            "../../sandstone_top.png",
            "../../sandstone_bottom.png",
            "../../gravel.png", 
            "../../clay.png", 
            "../../bricks.png", 
            "../../smooth_stone.png", 
            "../../stone_bricks.png", 
            "../../bookshelf.png",
            "../../spawner.png",
            "../../structure_block (6).png",
            "../../commandblock.png",
            "../../dispenser_front.png",
            "../../lever.png",
            "../../stonesheet.png",
            "../../trapdoorsheet.png",
            "../../All doors.png",
            "../../endstuff.png",
            "../../paintingfront1by1.png", 
            "../../1x1painting2.webp",
            "../../1x1painting3.png",
            "../../paintingback.png", 
            "../../snowygrassblocktop.png", 
            "../../snowygrassblockside.png", 
            "../../snow.png", 
            "../../ice.png", 
            "../../packedice.png",
            "../../ladder.png", // Add ladder texture to pre-initialized tessellators
            "../../water_flow (4).png", // Water texture
            "../../lava (2).png", // Lava texture
            "../../nether.png", // Nether texture
            "../../fire_1.png", // Fire texture
            "../../farmland.png", // Farmland Texture
            "../../farmland_moist.png",
            "../../redstone_lamp.png",
            "../../redstone_lamp_on.png", // Added
            "../../magma3sheet.png",
            "../../quartz.png",
            "../../coloredglass.png",
            "../../food.png",
            "../../farming.png",
            "../../mycelium_top.png",
            "../../mycelium_side.png",
            "../../mushroom_stem.png",
            "../../brown_mushroom_block.png",
            "../../red_mushroom_block.png",
            "../../granite.png",
            "../../diorite.png",
            "../../andesite.png",
            "redstone_dot", // Separate tessellators for redstone components
            "redstone_line",
            // Foliage textures requiring DoubleSide
            "../../grasslandfoliage.png",
            "../../dead_bush.png",
            "../../sugar_cane.png",
            "../../deadandsugar.png.png",
            "../../oaksapling.png",
            "../../terracottahseet.png",
            // Wheat stages
            "../../wheat_stage0.png",
            "../../wheat_stage1.png",
            "../../wheat_stage2.png",
            "../../wheat_stage3.png",
            "../../wheat_stage4.png",
            "../../wheat_stage5.png",
            "../../wheat_stage6.png",
            "../../wheat_stage7.png",
            // Carrot stages
            "../../carrots_stage0.png",
            "../../carrots_stage1.png",
            "../../carrots_stage2.png",
            "../../carrots_stage3.png",
            // Potato stages
            "../../potatoes_stage0.png",
            "../../potatoes_stage1.png",
            "../../potatoes_stage2.png",
            "../../potatoes_stage3.png",
            // Sandstone
            "../../sandstoneside.png",
            "../../sandstone_top.png",
            "../../sandstone_bottom.png",
            "../../birch_log.png",
            "../../birch_log_top.png",
            "../../birch_planks.png",
            "../../birch_sapling.png",
            "../../bed.png",
            "../../red_mushroom.png",
            "../../brown_mushroom.png",
            "../../rail.png",
            "../../curvedrail.png",
            "../../hay_block_top.png",
            "../../hay_block_side.png",
            "../../oak_leaves.png",
            "../../birch_leaves.png",
            "../../sprucelog.png",
            "../../spruceplanks.png",
            "../../sprucesaplings.png",
            "../../spruceleave.png",
            "../../tall_grass_bottom.png",
            "../../tall_grass_top.png",
            "../../foliage.png",
            "../../white_tulip.png",
            "../../lily_of_the_valley.png",
            "../../wools.png",
            "../../treestuff.png",
            "../../sandstuff.png",
            "../../desert (1).png",
            "../../beetroot (1).png"
        ].forEach(name => {
            let t = new Tessellator();
            // Configure double side for foliage/transparent textures and Lava
            if (name.includes("farming") || name.includes("foliage") || name.includes("sapling") || name.includes("deadandsugar") || name.includes("lava") || name.includes("water") || name.includes("wheat") || name.includes("carrots") || name.includes("potatoes") || name.includes("redstone") || name.includes("tnt_") || name.includes("bed") || name.includes("leaves") || name.includes("doors") || name.includes("magma") || name.includes("glass") || name.includes("coloredglass") || name.includes("grass") || name.includes("spawner")) {
                t.material.side = THREE.DoubleSide;
                t.material.alphaTest = 0.1;
            }
            if (name.includes("leave") || name.includes("leaves")) {
                t.isLeafTessellator = true;
            }
            this.textureTessellators.set(name, t);
        });

        this.toolRenderer = new ToolRenderer(worldRenderer);
        this.liquidRenderer = new LiquidRenderer(this);
        this.doorRenderer = new DoorRenderer(this);

        this.bedModel = null;
        this.loader = new GLTFLoader();
        this.loader.load('/bed (2).gltf', (gltf) => {
            this.bedModel = gltf.scene;
            this.bedModel.traverse(child => {
                if (child.isMesh) {
                    // Fix texture encoding and filtering to match Minecraft style (pixelated, linear color)
                    if (child.material.map) {
                        child.material.map.encoding = THREE.LinearEncoding;
                        child.material.map.magFilter = THREE.NearestFilter;
                        child.material.map.minFilter = THREE.NearestFilter;
                    }

                    child.material = new THREE.MeshBasicMaterial({
                        map: child.material.map,
                        color: 0xffffff,
                        side: THREE.DoubleSide,
                        alphaTest: 0.5,
                        vertexColors: false
                    });
                }
            });
        });
    }

    transformAndAdd(sourceTess, targetTess, tx, ty, tz, rx, ry, rz) {
        // Simple manual rotation matrix application
        // We only really need rotation around Y for ladders usually, but support basic Euler
        
        // Precompute rotation trig
        const cosX = Math.cos(rx), sinX = Math.sin(rx);
        const cosY = Math.cos(ry), sinY = Math.sin(ry);
        const cosZ = Math.cos(rz), sinZ = Math.sin(rz);

        // Iterate vertices (x, y, z)
        for (let i = 0; i < sourceTess.addedVertices; i++) {
            let x = sourceTess.vertices[i * 3];
            let y = sourceTess.vertices[i * 3 + 1];
            let z = sourceTess.vertices[i * 3 + 2];

            // Rotate Y
            let x1 = x * cosY - z * sinY;
            let z1 = x * sinY + z * cosY;
            let y1 = y;

            // Rotate X
            let y2 = y1 * cosX - z1 * sinX;
            let z2 = y1 * sinX + z1 * cosX;
            let x2 = x1;

            // Rotate Z
            let x3 = x2 * cosZ - y2 * sinZ;
            let y3 = x2 * sinZ + y2 * cosZ;
            let z3 = z2;

            // Translate
            let xFinal = x3 + tx;
            let yFinal = y3 + ty;
            let zFinal = z3 + tz;

            // Add to target
            targetTess.addVertexWithUV(
                xFinal, yFinal, zFinal,
                sourceTess.uv[i * 2], 
                sourceTess.uv[i * 2 + 1]
            );
            
            // Copy color (ToolRenderer usually sets one color, but we should copy per vertex if present)
            // Tessellator stores colors linearly r,g,b,a
            let ci = i * 4;
            targetTess.setColor(
                sourceTess.colors[ci], 
                sourceTess.colors[ci + 1], 
                sourceTess.colors[ci + 2], 
                sourceTess.colors[ci + 3]
            );
        }
    }

    renderBlock(world, block, ambientOcclusion, x, y, z, useLOD = false, distSq = 0, group = null, brightness = 1.0, force3D = false) {
        if (block.isFoliage) {
            this.renderCross(world, block, x, y, z, distSq);
            return;
        }
        if (block.isClimbable) {
            this.renderLadder(world, block, ambientOcclusion, x, y, z);
            return;
        }

        switch (block.getRenderType()) {
            case BlockRenderType.END_PORTAL_FRAME:
                this.renderEndPortalFrame(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.BLOCK:
                this.renderSolidBlock(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.CHEST:
                this.renderChest(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.TORCH:
                this.renderTorch(world, block, x, y, z, useLOD);
                break;
            case BlockRenderType.CROSS:
                // Special handling for crops using the farming spritesheet
                if (block.getId() === 59) { // Wheat ID
                    let meta = world ? world.getBlockDataAt(x, y, z) : 7;
                    this.renderCrop(world, block, x, y, z, distSq, "../../farming.png", 4 + meta, 20);
                } else if (block.getId() === 141) { // Carrots ID
                    let meta = world ? world.getBlockDataAt(x, y, z) : 3;
                    this.renderCrop(world, block, x, y, z, distSq, "../../farming.png", 12 + meta, 20);
                } else if (block.getId() === 142) { // Potatoes ID
                    let meta = world ? world.getBlockDataAt(x, y, z) : 3;
                    this.renderCrop(world, block, x, y, z, distSq, "../../farming.png", 16 + meta, 20);
                } else if (block.getId() === 420) { // Beetroots ID
                    let meta = world ? world.getBlockDataAt(x, y, z) : 3;
                    this.renderCrop(world, block, x, y, z, distSq, "../../beetroot (1).png", 3 + meta, 7);
                } else {
                    this.renderCross(world, block, x, y, z, distSq);
                }
                break;
            case BlockRenderType.ORE:
            case BlockRenderType.MINERAL:
            case BlockRenderType.STRUCTURE_BLOCK:
                this.renderMineralBlock(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.CRAFTING_TABLE:
                this.renderCraftingTable(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.COMMAND_BLOCK:
                this.renderCommandBlock(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.DISPENSER:
                this.renderDispenser(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.LEVER:
                this.renderLever(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.SPAWNER:
                this.renderSpawner(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.PLANT:
                this.renderPlant(world, block, x, y, z);
                break;
            case BlockRenderType.PAINTING:
                this.renderPainting(world, block, x, y, z);
                break;
            case BlockRenderType.LIQUID:
                this.liquidRenderer.renderLiquid(world, block, x, y, z, useLOD);
                break;
            case BlockRenderType.DOOR:
                this.doorRenderer.renderDoor(world, block, x, y, z);
                break;
            case BlockRenderType.FURNACE:
                this.renderFurnace(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.PUMPKIN:
                this.renderPumpkin(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.LADDER:
                this.renderLadder(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.FENCE:
                this.renderFence(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.FENCE_GATE:
                this.renderFenceGate(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.WALL:
                this.renderWall(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.ITEM:
                if (group !== null && !force3D) {
                    this.renderFlatItem(block, x, y, z, group, brightness);
                } else {
                    this.renderExtrudedItem(world, block, x, y, z);
                }
                break;
            case BlockRenderType.MAP:
                this.renderMap(world, block, x, y, z);
                break;
            case BlockRenderType.SLAB:
                this.renderSlab(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.STAIRS:
                this.renderStairs(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.SNOWY_GRASS:
                this.renderSnowyGrass(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.NETHER:
                this.renderNether(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.FIRE:
                this.renderFire(world, block, x, y, z);
                break;
            case BlockRenderType.NETHER_PORTAL:
                this.renderPortal(world, block, x, y, z);
                break;
            case BlockRenderType.FARMLAND:
                this.renderFarmland(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.REDSTONE_DUST:
                this.renderRedstoneDust(world, block, x, y, z);
                break;

            case BlockRenderType.BED:
                this.renderBed(world, block, ambientOcclusion, x, y, z, group);
                break;
            case BlockRenderType.RAIL:
                this.renderRail(world, block, x, y, z);
                break;
            case BlockRenderType.DOUBLE_SLAB:
                this.renderDoubleSlab(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.DOUBLE_PLANT:
                this.renderDoublePlant(world, block, x, y, z, distSq);
                break;
            case BlockRenderType.SNOW_LAYER:
                this.renderSnowLayer(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.VERTICAL_SLAB:
                this.renderVerticalSlab(world, block, ambientOcclusion, x, y, z);
                break;
            case BlockRenderType.TRAPDOOR:
                this.renderTrapdoor(world, block, ambientOcclusion, x, y, z);
                break;
        }
    }

    renderTrapdoor(world, block, ambientOcclusion, x, y, z) {
        let originalTessellator = this.tessellator;
        let isCustomTexture = false;

        if (block.textureName) {
            isCustomTexture = true;
            let tess = this.getTessellator(block.textureName);
            this.bindCustomTexture(tess, block.textureName);
            this.tessellator = tess;
        }

        let boundingBox = block.getBoundingBox(world, x, y, z);
        let partBox = new THREE.Box3(
            new THREE.Vector3(boundingBox.minX, boundingBox.minY, boundingBox.minZ),
            new THREE.Vector3(boundingBox.maxX, boundingBox.maxY, boundingBox.maxZ)
        );

        // UV mapping for 6-column sheet
        let spriteCols = 6;
        let spriteWidth = 1.0 / spriteCols;
        let uBase = (block.textureIndex || 0) * spriteWidth;

        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                
                let uRel1 = 0, uRel2 = 1, vRel1 = 0, vRel2 = 1;
                if (face === EnumBlockFace.NORTH || face === EnumBlockFace.SOUTH) {
                    uRel1 = partBox.min.x; uRel2 = partBox.max.x;
                    vRel1 = 1.0 - partBox.max.y; vRel2 = 1.0 - partBox.min.y;
                } else if (face === EnumBlockFace.WEST || face === EnumBlockFace.EAST) {
                    uRel1 = partBox.min.z; uRel2 = partBox.max.z;
                    vRel1 = 1.0 - partBox.max.y; vRel2 = 1.0 - partBox.min.y;
                } else { // TOP / BOTTOM
                    uRel1 = partBox.min.x; uRel2 = partBox.max.x;
                    vRel1 = partBox.min.z; vRel2 = partBox.max.z;
                }

                let minU = uBase + uRel1 * spriteWidth;
                let maxU = uBase + uRel2 * spriteWidth;
                let minV = vRel1;
                let maxV = vRel2;
                
                // Invert V
                let tempV = minV; minV = 1.0 - maxV; maxV = 1.0 - tempV;

                let color = 0xFFFFFF;
                let red = 1, green = 1, blue = 1;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(Math.floor(x + face.x), Math.floor(y + face.y), Math.floor(z + face.z));
                    if (level < 1) level = 1;
                    let b = 0.9 / 15.0 * level + 0.1;
                    let shade = b * face.getShading();
                    this.tessellator.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, x + partBox.min.x, y + partBox.min.y, z + partBox.min.z, x + partBox.max.x, y + partBox.max.y, z + partBox.max.z, minU, minV, maxU, maxV);
            }
        }

        if (isCustomTexture) {
            this.tessellator = originalTessellator;
        }
    }

    renderVerticalSlab(world, block, ambientOcclusion, x, y, z) {
        let originalTessellator = this.tessellator;
        let isCustomTexture = false;

        if (block.textureName) {
            isCustomTexture = true;
            let tess = this.getTessellator(block.textureName);
            this.bindCustomTexture(tess, block.textureName);
            this.tessellator = tess;
        }

        let boundingBox = block.getBoundingBox(world, x, y, z);
        // Box values are already relative (0..1), do not subtract world coordinates
        let partBox = new THREE.Box3(
            new THREE.Vector3(boundingBox.minX, boundingBox.minY, boundingBox.minZ),
            new THREE.Vector3(boundingBox.maxX, boundingBox.maxY, boundingBox.maxZ)
        );

        this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, partBox, isCustomTexture);

        if (isCustomTexture) {
            this.tessellator = originalTessellator;
        }
    }

    renderSnowLayer(world, block, ambientOcclusion, x, y, z) {
        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        let layers = (meta & 7) + 1;
        let height = layers / 8.0;

        let originalTessellator = this.tessellator;
        let tess = this.getTessellator("../../snow.png");
        this.bindCustomTexture(tess, "../../snow.png");
        this.tessellator = tess;

        let minX = x;
        let minY = y;
        let minZ = z;
        let maxX = x + 1.0;
        let maxY = y + height;
        let maxZ = z + 1.0;

        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let u1 = 0, u2 = 1, v1 = 0, v2 = 1;

                if (face === EnumBlockFace.NORTH || face === EnumBlockFace.SOUTH) {
                    v1 = 1.0 - height; // Top of the texture slice
                    v2 = 1.0; // Bottom of texture
                    if (face === EnumBlockFace.SOUTH) [u1, u2] = [u2, u1]; // Mirror fix if needed
                } else if (face === EnumBlockFace.WEST || face === EnumBlockFace.EAST) {
                    v1 = 1.0 - height;
                    v2 = 1.0;
                } else if (face === EnumBlockFace.TOP) {
                    // Full texture for top
                } else if (face === EnumBlockFace.BOTTOM) {
                    // Full texture for bottom
                }

                // Flip V for renderer
                let tempV = v1; v1 = 1.0 - v2; v2 = 1.0 - tempV;

                let color = 0xFFFFFF;
                let red = 1.0, green = 1.0, blue = 1.0;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(Math.floor(x + face.x), Math.floor(y + face.y), Math.floor(z + face.z));
                    if (level < 1) level = 1;
                    let b = 0.9 / 15.0 * level + 0.1;
                    let shade = b * face.getShading();
                    this.tessellator.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, u1, v1, u2, v2, red, green, blue);
            }
        }

        this.tessellator = originalTessellator;
    }

    renderDoublePlant(world, block, x, y, z, distSq) {
        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        let isTop = (meta & 8) !== 0;
        
        let oldIdx = block.textureIndex;
        block.textureIndex = isTop ? block.topIndex : block.bottomIndex;
        this.renderCross(world, block, x, y, z, distSq);
        block.textureIndex = oldIdx;
    }

    renderSandstoneSlab(world, block, ambientOcclusion, x, y, z) {
        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        let isTop = (meta & 8) !== 0;

        // Top
        let topTess = this.getTessellator("../../sandstone_top.png");
        this.bindCustomTexture(topTess, "../../sandstone_top.png");

        // Bottom
        let bottomTess = this.getTessellator("../../sandstone_bottom.png");
        this.bindCustomTexture(bottomTess, "../../sandstone_bottom.png");

        // Sides
        let sideTess = this.getTessellator("../../sandstoneside.png");
        this.bindCustomTexture(sideTess, "../../sandstoneside.png");

        let originalTessellator = this.tessellator;

        let partMinY = isTop ? 0.5 : 0.0;
        let partMaxY = isTop ? 1.0 : 0.5;

        let bb = new THREE.Box3(new THREE.Vector3(0, partMinY, 0), new THREE.Vector3(1, partMaxY, 1));
        
        let minX = x + bb.min.x;
        let minY = y + bb.min.y;
        let minZ = z + bb.min.z;
        let maxX = x + bb.max.x;
        let maxY = y + bb.max.y;
        let maxZ = z + bb.max.z;

        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                
                let currentTess;
                if (face === EnumBlockFace.TOP) currentTess = topTess;
                else if (face === EnumBlockFace.BOTTOM) currentTess = bottomTess;
                else currentTess = sideTess;
                
                this.tessellator = currentTess;

                // Calculate UVs based on bounding box relative position
                let u1 = 0, u2 = 1, v1 = 0, v2 = 1;

                if (face === EnumBlockFace.NORTH || face === EnumBlockFace.SOUTH) {
                    u1 = bb.min.x; u2 = bb.max.x;
                    v1 = 1.0 - bb.max.y; v2 = 1.0 - bb.min.y; 
                } else if (face === EnumBlockFace.WEST || face === EnumBlockFace.EAST) {
                    u1 = bb.min.z; u2 = bb.max.z;
                    v1 = 1.0 - bb.max.y; v2 = 1.0 - bb.min.y;
                } else {
                    u1 = bb.min.x; u2 = bb.max.x;
                    v1 = bb.min.z; v2 = bb.max.z;
                }

                let minU = u1, maxU = u2, minV = v1, maxV = v2;

                // Flip V for renderer
                let tempV = minV; minV = 1.0 - maxV; maxV = 1.0 - tempV;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0;
                let green = (color >> 8 & 255) / 255.0;
                let blue = (color & 255) / 255.0;

                if (!ambientOcclusion) {
                    let level = 15;
                    if (world) {
                        level = world.getTotalLightAt(Math.floor(x + face.x), Math.floor(y + face.y), Math.floor(z + face.z));
                    }
                    if (level < 1) level = 1;
                    let brightness = 0.9 / 15.0 * level + 0.1;
                    let shade = brightness * face.getShading();
                    this.tessellator.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }

        this.tessellator = originalTessellator;
    }

    renderSandstone(world, block, ambientOcclusion, x, y, z) {
        // Top
        let topTess = this.getTessellator("../../sandstone_top.png");
        this.bindCustomTexture(topTess, "../../sandstone_top.png");
        
        // Bottom
        let bottomTess = this.getTessellator("../../sandstone_bottom.png");
        this.bindCustomTexture(bottomTess, "../../sandstone_bottom.png");
        
        // Sides
        let sideTess = this.getTessellator("../../sandstoneside.png");
        this.bindCustomTexture(sideTess, "../../sandstoneside.png");
        
        let originalTessellator = this.tessellator;
        
        let boundingBox = block.getBoundingBox(world, x, y, z);
        let minX = x + boundingBox.minX;
        let minY = y + boundingBox.minY;
        let minZ = z + boundingBox.minZ;
        let maxX = x + boundingBox.maxX;
        let maxY = y + boundingBox.maxY;
        let maxZ = z + boundingBox.maxZ;

        // Render faces
        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                
                let currentTess;
                
                if (face === EnumBlockFace.TOP) {
                    currentTess = topTess;
                } else if (face === EnumBlockFace.BOTTOM) {
                    currentTess = bottomTess;
                } else {
                    currentTess = sideTess;
                }
                
                this.tessellator = currentTess;

                // Use full texture for each face (0-1 UVs)
                let minU = 0, maxU = 1, minV = 0, maxV = 1;
                
                // Flip V
                let tempV = minV; minV = 1.0 - maxV; maxV = 1.0 - tempV;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0;
                let green = (color >> 8 & 255) / 255.0;
                let blue = (color & 255) / 255.0;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(minX + face.x, minY + face.y, minZ + face.z);
                    if (level < 1) level = 1;
                    let brightness = 0.9 / 15.0 * level + 0.1;

                    // Apply global brightness setting
                    let globalBrightness = this.worldRenderer.minecraft.settings.brightness;
                    brightness = brightness + (1.0 - brightness) * globalBrightness;

                    let shade = brightness * face.getShading();
                    currentTess.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }
        
        this.tessellator = originalTessellator;
    }

    renderRedstoneDust(world, block, x, y, z) {
        // Redstone rendering logic
        // Textures
        let dotTex = this.worldRenderer.minecraft.getThreeTexture("../../redstone_dust_dot.png");
        let lineTex = this.worldRenderer.minecraft.getThreeTexture("../../redstone_dust_line0.png");
        
        // Ensure filtering
        if (dotTex) { dotTex.magFilter = THREE.NearestFilter; dotTex.minFilter = THREE.NearestFilter; }
        if (lineTex) { lineTex.magFilter = THREE.NearestFilter; lineTex.minFilter = THREE.NearestFilter; }

        let originalTessellator = this.tessellator;
        
        // Determine Connections
        let connectN = false, connectS = false, connectE = false, connectW = false;
        let isActive = false;
        
        if (world) {
            let meta = world.getBlockDataAt(x, y, z);
            isActive = meta > 0;

            // Import Redstone Dust Class to access static helper? Or just check ID.
            // ID 55 is redstone dust. ID 152 is Redstone Block.
            const check = (bx, by, bz) => {
                let id = world.getBlockAt(bx, by, bz);
                return id === 55 || id === 152; // Connect to other dust or source
            };
            
            connectN = check(x, y, z - 1);
            connectS = check(x, y, z + 1);
            connectW = check(x - 1, y, z);
            connectE = check(x + 1, y, z);
        }

        // Color Logic
        // Active: Bright Red. Inactive: Dark Red.
        let r, g, b;
        if (isActive) {
            r = 0.8; g = 0.0; b = 0.0;
        } else {
            r = 0.3; g = 0.0; b = 0.0; // Darker red
        }

        // Determine if we need vertical (N/S) or horizontal (E/W) lines
        // If we have connections, we draw lines
        // Logic:
        // If ONLY Vertical (N/S or both) and NO Horizontal -> Line only, no dot
        // If ONLY Horizontal (E/W or both) and NO Vertical -> Line only, no dot
        // Otherwise (Cross, T-junction, Single, None) -> Dot + Lines
        
        // Standard MC logic for 1.12-:
        // If N && S && !E && !W: Line Z
        // If !N && !S && E && W: Line X
        // Else: Dot
        
        let straightVert = (connectN && connectS && !connectE && !connectW);
        let straightHorz = (!connectN && !connectS && connectE && connectW);
        
        // Render Dot (Center)
        // Overlap dot only if turning or not straight line
        if (!straightVert && !straightHorz) {
            let dotTess = this.getTessellator("redstone_dot");
            if (dotTess.material.map !== dotTex) dotTess.bindTexture(dotTex);
            if (dotTess.material.side !== THREE.DoubleSide) {
                dotTess.material.side = THREE.DoubleSide;
                dotTess.material.alphaTest = 0.1;
                dotTess.material.transparent = true;
            }
            
            this.tessellator = dotTess;
            // Check if started
            if (this.tessellator.addedVertices === 0 && this.tessellator.vertices.length === 0) this.tessellator.startDrawing();
            
            this.tessellator.setColor(r, g, b);
            
            let minU = 0, maxU = 1;
            let minV = 0, maxV = 1;
            let yPos = y + 0.01; 
            
            // Dot Geometry
            this.tessellator.addVertexWithUV(x, yPos, z + 1, minU, maxV);
            this.tessellator.addVertexWithUV(x, yPos, z, minU, minV);
            this.tessellator.addVertexWithUV(x + 1, yPos, z, maxU, minV);
            this.tessellator.addVertexWithUV(x + 1, yPos, z + 1, maxU, maxV);
        }

        // Render Lines (Overlays)
        // Always draw lines towards connections
        // But if straight line, draw a full line segment across
        
        let lineTess = this.getTessellator("redstone_line");
        if (lineTess.material.map !== lineTex) lineTess.bindTexture(lineTex);
        if (lineTess.material.side !== THREE.DoubleSide) {
            lineTess.material.side = THREE.DoubleSide;
            lineTess.material.alphaTest = 0.1;
            lineTess.material.transparent = true;
        }
        
        this.tessellator = lineTess;
        if (this.tessellator.addedVertices === 0 && this.tessellator.vertices.length === 0) this.tessellator.startDrawing();
        
        this.tessellator.setColor(r, g, b);
        
        let minU = 0, maxU = 1;
        let minV = 0, maxV = 1;
        let yPos = y + 0.01;

        if (straightVert) {
            // Full Vertical Line (No dot)
            this.tessellator.addVertexWithUV(x, yPos, z + 1, minU, maxV);
            this.tessellator.addVertexWithUV(x, yPos, z, minU, minV);
            this.tessellator.addVertexWithUV(x + 1, yPos, z, maxU, minV);
            this.tessellator.addVertexWithUV(x + 1, yPos, z + 1, maxU, maxV);
        } else if (straightHorz) {
            // Full Horizontal Line (No dot) - Rotated 90
            this.tessellator.addVertexWithUV(x, yPos, z + 1, maxU, minV);
            this.tessellator.addVertexWithUV(x, yPos, z, minU, minV);
            this.tessellator.addVertexWithUV(x + 1, yPos, z, minU, maxV);
            this.tessellator.addVertexWithUV(x + 1, yPos, z + 1, maxU, maxV);
        } else {
            // Turning or Single: Draw segments from center to edge
            // Render Dot if 0 connections or > 1 connection (turning)
            // If 1 connection (dead end), typically no dot, just line to connection?
            // User requested: "only overlap it to turning redstone"
            // Turning = connections that are NOT straight lines (straightVert/straightHorz) and NOT single connections?
            // Actually, corners (N+E) need a dot to connect the two lines visually.
            // 3-way/4-way need dot.
            // Single connection (N only) usually renders as a line.
            // 0 connections (Dot) renders as dot.
            
            let connections = (connectN?1:0) + (connectS?1:0) + (connectE?1:0) + (connectW?1:0);
            
            // Render Dot
            if (connections === 0 || connections > 1) {
                // Switch to dot tessellator momentarily
                let dotTess = this.getTessellator("redstone_dot");
                if (dotTess.material.map !== dotTex) dotTess.bindTexture(dotTex);
                if (dotTess.material.side !== THREE.DoubleSide) {
                    dotTess.material.side = THREE.DoubleSide;
                    dotTess.material.alphaTest = 0.1;
                    dotTess.material.transparent = true;
                }
                
                // We are currently using lineTess as 'this.tessellator'
                // We need to use dotTess for the dot geometry
                
                // Ensure dotTess is drawing
                if (dotTess.addedVertices === 0) dotTess.startDrawing();
                dotTess.setColor(r, g, b);
                
                dotTess.addVertexWithUV(x, yPos, z + 1, minU, maxV);
                dotTess.addVertexWithUV(x, yPos, z, minU, minV);
                dotTess.addVertexWithUV(x + 1, yPos, z, maxU, minV);
                dotTess.addVertexWithUV(x + 1, yPos, z + 1, maxU, maxV);
            }

            // Draw Lines for connections (using lineTess which is currently this.tessellator)
            // Vertical Line
            if (connectN || connectS) {
                this.tessellator.addVertexWithUV(x, yPos, z + 1, minU, maxV);
                this.tessellator.addVertexWithUV(x, yPos, z, minU, minV);
                this.tessellator.addVertexWithUV(x + 1, yPos, z, maxU, minV);
                this.tessellator.addVertexWithUV(x + 1, yPos, z + 1, maxU, maxV);
            }
            
            // Horizontal Line
            if (connectE || connectW) {
                this.tessellator.addVertexWithUV(x, yPos, z + 1, maxU, minV);
                this.tessellator.addVertexWithUV(x, yPos, z, minU, minV);
                this.tessellator.addVertexWithUV(x + 1, yPos, z, minU, maxV);
                this.tessellator.addVertexWithUV(x + 1, yPos, z + 1, maxU, maxV);
            }
        }
        
        this.tessellator = originalTessellator;
    }

    renderMap(world, block, x, y, z) {
        // Maps render as a flat plane held in hand.
        // We use the dynamic texture from the block instance.
        
        let texture = block.getMapTexture(this.worldRenderer);
        
        // Use a generic tessellator or override one. 
        // We can reuse the main tessellator if we bind the new texture.
        
        // Save previous
        let originalTessellator = this.tessellator;
        
        // Just reuse one of the temporary tessellators to avoid state pollution, e.g. painting
        let tess = this.getTessellator("map_dynamic");
        tess.bindTexture(texture);
        tess.material.side = THREE.DoubleSide;
        
        this.tessellator = tess;
        this.tessellator.startDrawing();
        this.tessellator.setColor(1, 1, 1);

        // Render simple quad
        // In first person (ItemRenderer), x,y,z are relative.
        // Usually scale is applied externally.
        // Let's draw a 1x1 quad centered.
        
        // ItemRenderer passes (0,0,0) usually for in-hand.
        // renderBlockInFirstPerson positions it.
        
        let minX = x - 0.5;
        let maxX = x + 0.5;
        let minY = y - 0.5;
        let maxY = y + 0.5;
        let zPos = z;

        // Draw quad facing Z
        this.tessellator.addVertexWithUV(minX, maxY, zPos, 0, 0);
        this.tessellator.addVertexWithUV(minX, minY, zPos, 0, 1);
        this.tessellator.addVertexWithUV(maxX, minY, zPos, 1, 1);
        this.tessellator.addVertexWithUV(maxX, maxY, zPos, 1, 0);

        let mesh = this.tessellator.draw(this.worldRenderer.overlay); // Draw to overlay group if handled manually?
        // Wait, renderBlockInFirstPerson expects us to draw into the 'group' passed to it via tessellator.
        // But here renderBlock is called by renderBlockInFirstPerson?
        // No, renderBlockInFirstPerson calls renderMap indirectly via switch.
        
        // Actually renderBlockInFirstPerson calls renderMap?
        // No, renderBlockInFirstPerson has its own switch. We need to add MAP there too.
        
        this.tessellator = originalTessellator;
    }

    renderFarmland(world, block, ambientOcclusion, x, y, z) {
        let boundingBox = block.getBoundingBox(world, x, y, z);
        let originalTessellator = this.tessellator;

        // 1. Render Top Face with Custom Texture (farmland.png or farmland_moist.png)
        let isMoist = this.isFarmlandMoist(world, x, y, z);
        let textureName = isMoist ? "../../farmland_moist.png" : "../../farmland.png";
        
        let topTess = this.getTessellator(textureName);
        this.bindCustomTexture(topTess, textureName);
        this.tessellator = topTess;

        let minX = x + boundingBox.minX;
        let minY = y + boundingBox.minY;
        let minZ = z + boundingBox.minZ;
        let maxX = x + boundingBox.maxX;
        let maxY = y + boundingBox.maxY; // 0.9375
        let maxZ = z + boundingBox.maxZ;

        // Render Top Face only
        // Full UVs for the custom texture
        let minU = 0, maxU = 1, minV = 0, maxV = 1;
        // Flip V
        let tV = minV; minV = 1 - maxV; maxV = 1 - tV;

        if (world === null || block.shouldRenderFace(world, x, y, z, EnumBlockFace.TOP)) {
            let color = 0xFFFFFF;
            // No biome tint for farmland top (usually), usually moist/dry tint but texture handles it?
            // Vanilla tints stem connections but farmland itself is just the texture.
            let red = 1, green = 1, blue = 1;
            
            if (!ambientOcclusion && world) {
                let level = world.getTotalLightAt(x, y + 1, z);
                let b = 0.9 / 15.0 * level + 0.1;
                this.tessellator.setColor(b, b, b);
            } else if (!world) {
                this.tessellator.setColor(1, 1, 1);
            }
            
            this.addFace(world, EnumBlockFace.TOP, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
        }

        // 2. Render Sides/Bottom with Dirt Texture (Atlas)
        this.tessellator = originalTessellator; // Back to blocks.png

        // Dirt Texture Index: BlockRegistry.DIRT uses 0 (based on BlockDirt(3,0) and BlockGrass logic)
        let textureIndex = 0; // Dirt
        
        let values = [EnumBlockFace.BOTTOM, EnumBlockFace.NORTH, EnumBlockFace.SOUTH, EnumBlockFace.WEST, EnumBlockFace.EAST];
        
        for (let face of values) {
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let atlasU = (textureIndex % 14) / 14.0;
                let atlasV = Math.floor(textureIndex / 14) / 16.0; // Assuming 1 row? code says 1 row for terrain
                let u1 = atlasU, u2 = atlasU + 1/14.0;
                let v1 = 0, v2 = 1;

                // For sides, since height is < 1, we should clip UVs?
                // Standard MC renders partial side textures for slabs/farmland.
                // Height is 0.9375 (15/16).
                // Top of side is maxY.
                
                let uvV1 = v1; 
                let uvV2 = v2;
                
                if (face !== EnumBlockFace.BOTTOM) {
                    // Adjust V for height
                    // v2 corresponds to bottom (y=0), v1 to top (y=1) in flipped GL logic? 
                    // Actually addFace UV mapping:
                    // v1 is top of texture? In standard UV, 0 is top.
                    // BlockRenderer flips V: minV = 1-maxV.
                    // Let's calculate standard 0-1 UVs for the partial face.
                    
                    // The face goes from y to maxY.
                    // Texture should map from 1.0 (bottom) up to (1.0 - height) (top)? 
                    // Or 0 (top) down to height? 
                    // Usually dirt side is full dirt texture cropped.
                    // Top of block (0.9375) maps to 0.0625 on texture Y?
                    // Let's assume we map the bottom 15/16ths of the texture.
                    
                    // 0 is Top, 1 is Bottom in image space.
                    // We render from y=0 to y=0.9375.
                    // So we want texture from 1.0 (bottom) to 1.0 - 0.9375 (top of slice).
                    
                    // But here v1, v2 passed to addFace are flipped inside addFace if we pass raw 0,1?
                    // No, addFace takes final UVs?
                    // `renderSolidBlock` passes minV, maxV where minV is flipped.
                    
                    // Let's compute raw UVs relative to sprite.
                    // Full sprite: vTop=0, vBottom=1.
                    // We show bottom 15/16ths.
                    // So vTop for this face = 1 - 0.9375 = 0.0625.
                    // vBottom = 1.
                    
                    let h = maxY - minY; // 0.9375
                    uvV1 = (1.0 - h); // Top of the texture slice
                    uvV2 = 1.0; // Bottom of texture
                }

                // Flip for renderer
                let temp = uvV1; uvV1 = 1.0 - uvV2; uvV2 = 1.0 - temp;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(x + face.x, y + face.y, z + face.z);
                    if (level < 1) level = 1;
                    let b = 0.9 / 15.0 * level + 0.1;
                    let shade = b * face.getShading();
                    this.tessellator.setColor(shade, shade, shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, u1, uvV1, u2, uvV2);
            }
        }
    }

    isFarmlandMoist(world, x, y, z) {
        if (!world) return false;
        
        // Search 4 block radius for water (ID 9)
        // Water can be at same level or 1 block up
        for (let dx = -4; dx <= 4; dx++) {
            for (let dz = -4; dz <= 4; dz++) {
                let id = world.getBlockAt(x + dx, y, z + dz);
                if (id === 9) return true;
                
                id = world.getBlockAt(x + dx, y + 1, z + dz);
                if (id === 9) return true;
            }
        }
        return false;
    }

    renderSpawner(world, block, ambientOcclusion, x, y, z) {
        // Just render the cage blocks. Mob is rendered per-frame in WorldRenderer.
        this.renderSolidBlock(world, block, ambientOcclusion, x, y, z);
    }

    renderPortal(world, block, x, y, z) {
        if (!this.worldRenderer.texturePortal) return;

        // Ensure texture is bound (in case it was refreshed)
        if (this.portalTessellator.material.map !== this.worldRenderer.texturePortal) {
            this.portalTessellator.bindTexture(this.worldRenderer.texturePortal);
        }

        let originalTessellator = this.tessellator;
        this.tessellator = this.portalTessellator;
        
        // Full brightness for portal
        this.tessellator.setColor(1, 1, 1, 0.75); // Slightly transparent

        let minU = 0;
        let maxU = 1;
        let minV = 0;
        let maxV = 1;

        // Portal block usually rotates texture to look trippy
        // For now just render static faces, animation handled by offset in WorldRenderer

        // Render visible faces
        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                // Determine bounds
                // Default block bounds
                let minX = x, minY = y, minZ = z;
                let maxX = x + 1, maxY = y + 1, maxZ = z + 1;

                this.addFace(world, face, false, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV);
            }
        }

        this.tessellator = originalTessellator;
    }

    renderFire(world, block, x, y, z) {
        let texture = this.worldRenderer.minecraft.resources[block.textureName];
        if (!texture) return;

        // Bind texture to fireTessellator
        // Check if texture needs update (e.g. was null or different image)
        if (!this.fireTessellator.material.map || this.fireTessellator.material.map.image !== texture) {
            let threeTexture = new THREE.CanvasTexture(texture);
            threeTexture.magFilter = THREE.NearestFilter;
            threeTexture.minFilter = THREE.NearestFilter;
            threeTexture.flipY = false; // Fix texture being upside down
            threeTexture.wrapS = THREE.RepeatWrapping;
            threeTexture.wrapT = THREE.RepeatWrapping;
            
            // Dynamically determine frame count from aspect ratio
            // Assuming square frames (width x width)
            let frameCount = Math.round(texture.height / texture.width);
            if (frameCount < 1) frameCount = 1;
            threeTexture.repeat.set(1, 1/frameCount);
            
            // Store frame info for animator
            threeTexture.userData = { frameCount: frameCount };
            threeTexture.needsUpdate = true;
            
            // Store reference in WorldRenderer so we can update offset
            this.worldRenderer.fireTexture = threeTexture;
            
            this.fireTessellator.bindTexture(threeTexture);
        }

        let originalTessellator = this.tessellator;
        this.tessellator = this.fireTessellator;
        
        // Render bright
        this.tessellator.setColor(1, 1, 1);

        let minU = 0, maxU = 1;
        let minV = 0, maxV = 1;
        
        // Flip V logic (matches other render methods)
        let tempV = minV; minV = 1.0 - maxV; maxV = 1.0 - tempV;

        // Fire geometry
        let h = 1.4; 
        let x0 = x, x1 = x + 1;
        let z0 = z, z1 = z + 1;
        let y0 = y, y1 = y + h;

        // Diagonal 1 (Cross)
        this.tessellator.addVertexWithUV(x0, y1, z0, minU, minV);
        this.tessellator.addVertexWithUV(x0, y0, z0, minU, maxV);
        this.tessellator.addVertexWithUV(x1, y0, z1, maxU, maxV);
        this.tessellator.addVertexWithUV(x1, y1, z1, maxU, minV);
        
        // Diagonal 1 Back
        this.tessellator.addVertexWithUV(x1, y1, z1, maxU, minV);
        this.tessellator.addVertexWithUV(x1, y0, z1, maxU, maxV);
        this.tessellator.addVertexWithUV(x0, y0, z0, minU, maxV);
        this.tessellator.addVertexWithUV(x0, y1, z0, minU, minV);

        // Diagonal 2 (Cross)
        this.tessellator.addVertexWithUV(x0, y1, z1, minU, minV);
        this.tessellator.addVertexWithUV(x0, y0, z1, minU, maxV);
        this.tessellator.addVertexWithUV(x1, y0, z0, maxU, maxV);
        this.tessellator.addVertexWithUV(x1, y1, z0, maxU, minV);

        // Diagonal 2 Back
        this.tessellator.addVertexWithUV(x1, y1, z0, maxU, minV);
        this.tessellator.addVertexWithUV(x1, y0, z0, maxU, maxV);
        this.tessellator.addVertexWithUV(x0, y0, z1, minU, maxV);
        this.tessellator.addVertexWithUV(x0, y1, z1, minU, minV);
        
        // Side Faces (Slightly inset to avoid z-fighting with adjacent blocks)
        let o = 0.001; 
        let sx0 = x + o;
        let sx1 = x + 1 - o;
        let sz0 = z + o;
        let sz1 = z + 1 - o;

        // North Face
        this.tessellator.addVertexWithUV(sx0, y1, sz0, minU, minV);
        this.tessellator.addVertexWithUV(sx0, y0, sz0, minU, maxV);
        this.tessellator.addVertexWithUV(sx1, y0, sz0, maxU, maxV);
        this.tessellator.addVertexWithUV(sx1, y1, sz0, maxU, minV);
        
        // North Face (Inner)
        this.tessellator.addVertexWithUV(sx1, y1, sz0, maxU, minV);
        this.tessellator.addVertexWithUV(sx1, y0, sz0, maxU, maxV);
        this.tessellator.addVertexWithUV(sx0, y0, sz0, minU, maxV);
        this.tessellator.addVertexWithUV(sx0, y1, sz0, minU, minV);
        
        // South Face
        this.tessellator.addVertexWithUV(sx1, y1, sz1, minU, minV);
        this.tessellator.addVertexWithUV(sx1, y0, sz1, minU, maxV);
        this.tessellator.addVertexWithUV(sx0, y0, sz1, maxU, maxV);
        this.tessellator.addVertexWithUV(sx0, y1, sz1, maxU, minV);

        // South Face (Inner)
        this.tessellator.addVertexWithUV(sx0, y1, sz1, maxU, minV);
        this.tessellator.addVertexWithUV(sx0, y0, sz1, maxU, maxV);
        this.tessellator.addVertexWithUV(sx1, y0, sz1, minU, maxV);
        this.tessellator.addVertexWithUV(sx1, y1, sz1, minU, minV);
        
        // West Face
        this.tessellator.addVertexWithUV(sx0, y1, sz1, minU, minV);
        this.tessellator.addVertexWithUV(sx0, y0, sz1, minU, maxV);
        this.tessellator.addVertexWithUV(sx0, y0, sz0, maxU, maxV);
        this.tessellator.addVertexWithUV(sx0, y1, sz0, maxU, minV);

        // West Face (Inner)
        this.tessellator.addVertexWithUV(sx0, y1, sz0, maxU, minV);
        this.tessellator.addVertexWithUV(sx0, y0, sz0, maxU, maxV);
        this.tessellator.addVertexWithUV(sx0, y0, sz1, minU, maxV);
        this.tessellator.addVertexWithUV(sx0, y1, sz1, minU, minV);
        
        // East Face
        this.tessellator.addVertexWithUV(sx1, y1, sz0, minU, minV);
        this.tessellator.addVertexWithUV(sx1, y0, sz0, minU, maxV);
        this.tessellator.addVertexWithUV(sx1, y0, sz1, maxU, maxV);
        this.tessellator.addVertexWithUV(sx1, y1, sz1, maxU, minV);

        // East Face (Inner)
        this.tessellator.addVertexWithUV(sx1, y1, sz1, maxU, minV);
        this.tessellator.addVertexWithUV(sx1, y0, sz1, maxU, maxV);
        this.tessellator.addVertexWithUV(sx1, y0, sz0, minU, maxV);
        this.tessellator.addVertexWithUV(sx1, y1, sz0, minU, minV);

        this.tessellator = originalTessellator;
    }

    renderNether(world, block, ambientOcclusion, x, y, z) {
        let textureName = block.textureName; // "../../nether.png"
        let tess = this.getTessellator(textureName);
        
        if (!tess.material.map) {
             let tex = this.worldRenderer.minecraft.getThreeTexture(textureName);
             if (tex) {
                 tex.magFilter = THREE.NearestFilter;
                 tex.minFilter = THREE.NearestFilter;
                 tex.flipY = false;
                 tess.bindTexture(tex);
             }
        }

        let originalTessellator = this.tessellator;
        this.tessellator = tess;

        let boundingBox = block.getBoundingBox(world, x, y, z);
        let values = EnumBlockFace.values();

        let spriteCount = 5;
        let spriteWidth = 1 / spriteCount;
        
        // FIX: Inset UVs to prevent bleeding
        const eps = 0.0005;
        let minU = block.textureIndex * spriteWidth + eps;
        let maxU = block.textureIndex * spriteWidth + spriteWidth - eps;
        
        let minV = 0.0;
        let maxV = 1.0;
        
        // Flip V
        let tempV = minV; minV = 1.0 - maxV; maxV = 1.0 - tempV;

        for (let i = 0; i < values.length; i++) {
            let face = values[i];
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let minX = x + boundingBox.minX;
                let minY = y + boundingBox.minY;
                let minZ = z + boundingBox.minZ;
                let maxX = x + boundingBox.maxX;
                let maxY = y + boundingBox.maxY;
                let maxZ = z + boundingBox.maxZ;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0;
                let green = (color >> 8 & 255) / 255.0;
                let blue = (color & 255) / 255.0;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(x + face.x, y + face.y, z + face.z);
                    if (level < 1) level = 1;
                    let brightness = 0.9 / 15.0 * level + 0.1;

                    // Apply global brightness setting
                    let globalBrightness = this.worldRenderer.minecraft.settings.brightness;
                    brightness = brightness + (1.0 - brightness) * globalBrightness;

                    let shade = brightness * face.getShading();
                    this.tessellator.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }
        this.tessellator = originalTessellator;
    }

    renderSnowyGrass(world, block, ambientOcclusion, x, y, z) {
        // Top: snowygrassblocktop.png
        let topTess = this.getTessellator("../../snowygrassblocktop.png");
        this.bindCustomTexture(topTess, "../../snowygrassblocktop.png");
        
        // Side: snowygrassblockside.png
        let sideTess = this.getTessellator("../../snowygrassblockside.png");
        this.bindCustomTexture(sideTess, "../../snowygrassblockside.png");
        
        // Bottom: Dirt (Atlas index 2 -> Dirt is 2 in vanilla, but here: Grass=0? No.
        // Registry: Dirt id=3, tex=0? 
        // BlockRegistry.DIRT = new BlockDirt(3, 0); -> Texture 0 is Dirt.
        // BlockRegistry.GRASS = new BlockGrass(2, 0); -> Top=2 (grass top, tinted), Bottom=0 (dirt), Side=1? No, check BlockGrass.
        // BlockGrass: Top=2 (grass top, tinted), Bottom=0 (dirt), Side=1? No, check BlockGrass.
        // So dirt texture is index 2 (based on blocks.png layout)? No, usually dirt is 2.
        // blocks.png: 0=grass_top, 1=stone, 2=dirt, 3=grass_side... (Typical 1.12 layout differs)
        // Let's use BlockRegistry.DIRT.textureSlotId = 0? No, usually dirt is 2.
        // Let's check BlockGrass.getTextureForFace logic again in provided code.
        // BlockGrass: Top=2 (grass top, tinted), Bottom=0 (dirt), Side=1? No, check BlockGrass.
        // BlockGrass: Top=2 (grass top, tinted), Bottom=0 (dirt), Side=1 (grass side).
        // So dirt texture is index 2 (standard).
        
        // Let's use original tessellator for bottom (Atlas)
        let bottomTess = this.tessellator; // Bound to blocks.png

        let originalTessellator = this.tessellator;
        
        let boundingBox = block.getBoundingBox(world, x, y, z);
        let minX = x + boundingBox.minX;
        let minY = y + boundingBox.minY;
        let minZ = z + boundingBox.minZ;
        let maxX = x + boundingBox.maxX;
        let maxY = y + boundingBox.maxY;
        let maxZ = z + boundingBox.maxZ;

        // Render faces
        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                
                // Determine which tessellator and UVs
                let currentTess;
                let minU = 0, maxU = 1, minV = 0, maxV = 1;
                
                if (face === EnumBlockFace.TOP) {
                    currentTess = topTess;
                } else if (face === EnumBlockFace.BOTTOM) {
                    currentTess = bottomTess;
                    // Atlas UV for Dirt (Index 0)
                    // Explicitly use 0 which is mapped to Dirt in this pack
                    let texIdx = 0; 
                    minU = (texIdx % 14) / 14.0;
                    maxU = minU + 1.0 / 14.0;
                } else {
                    currentTess = sideTess;
                }
                
                this.tessellator = currentTess;
                
                // Flip V
                let tempV = minV; minV = 1.0 - maxV; maxV = 1.0 - tempV;

                let color = 0xFFFFFF; // Snowy grass is white/cold
                let red = 1.0, green = 1.0, blue = 1.0;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(minX + face.x, minY + face.y, minZ + face.z);
                    
                    // Visual minimum light level 1
                    if (level < 1) level = 1;

                    let brightness = 0.9 / 15.0 * level + 0.1;
                    let shade = brightness * face.getShading();
                    currentTess.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }
        
        this.tessellator = originalTessellator;
    }

    bindCustomTexture(tessellator, name) {
        let tex = this.worldRenderer.minecraft.getThreeTexture(name);
        if (tex && tessellator.material.map !== tex) {
            tex.magFilter = THREE.NearestFilter;
            tex.minFilter = THREE.NearestFilter;
            tex.flipY = false;
            tessellator.bindTexture(tex);
        }
    }

    renderSlab(world, block, ambientOcclusion, x, y, z) {
        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        let isTop = (meta & 8) !== 0;

        // Prepare tessellator
        let originalTessellator = this.tessellator;
        let isCustomTexture = false;

        if (block.textureName) {
            isCustomTexture = true;
            let tess = this.getTessellator(block.textureName);
            if (!tess.material.map) {
                let tex = this.worldRenderer.minecraft.getThreeTexture(block.textureName);
                if (tex) {
                    tex.magFilter = THREE.NearestFilter;
                    tex.minFilter = THREE.NearestFilter;
                    tex.flipY = false;
                    tess.bindTexture(tex);
                }
            }
            this.tessellator = tess;
        }

        // Visual fix: respect top vs bottom half
        let minY = isTop ? 0.5 : 0.0;
        let maxY = isTop ? 1.0 : 0.5;
        let boundingBox = new THREE.Box3(new THREE.Vector3(0, minY, 0), new THREE.Vector3(1, maxY, 1));
        this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, boundingBox, isCustomTexture);

        if (isCustomTexture) {
            this.tessellator = originalTessellator;
        }
    }

    renderDoubleSlab(world, block, ambientOcclusion, x, y, z) {
        if (!world) return;
        let meta = world.getBlockDataAt(x, y, z);
        const { bottom: bottomId, top: topId } = Block.getById(block.getId()).constructor.getSlabIdsFromMeta(meta);

        const bottomBlock = Block.getById(bottomId);
        const topBlock = Block.getById(topId);

        if (bottomBlock) {
            let originalTessellator = this.tessellator;
            let isCustom = !!bottomBlock.textureName;
            if (isCustom) {
                this.tessellator = this.getTessellator(bottomBlock.textureName);
                this.bindCustomTexture(this.tessellator, bottomBlock.textureName);
            }
            let bb = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0.5, 1));
            this.renderPartialBlock(world, bottomBlock, ambientOcclusion, x, y, z, bb, isCustom);
            this.tessellator = originalTessellator;
        }

        if (topBlock) {
            let originalTessellator = this.tessellator;
            let isCustom = !!topBlock.textureName;
            if (isCustom) {
                this.tessellator = this.getTessellator(topBlock.textureName);
                this.bindCustomTexture(this.tessellator, topBlock.textureName);
            }
            let bb = new THREE.Box3(new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(1, 1.0, 1));
            this.renderPartialBlock(world, topBlock, ambientOcclusion, x, y, z, bb, isCustom);
            this.tessellator = originalTessellator;
        }
    }

    renderStairs(world, block, ambientOcclusion, x, y, z) {
        let meta = world ? world.getBlockDataAt(x, y, z) : 3; // Default meta 3 (East) for inventory
        let isUpsideDown = (meta & 8) !== 0;
        let dir = meta & 3;

        // Prepare tessellator
        let originalTessellator = this.tessellator;
        let isCustomTexture = false;

        if (block.textureName) {
            isCustomTexture = true;
            let tess = this.getTessellator(block.textureName);
            if (!tess.material.map) {
                let tex = this.worldRenderer.minecraft.getThreeTexture(block.textureName);
                if (tex) {
                    tex.magFilter = THREE.NearestFilter;
                    tex.minFilter = THREE.NearestFilter;
                    tex.flipY = false;
                    tess.bindTexture(tex);
                }
            }
            this.tessellator = tess;
        }

        // Base: Main slab part
        let minY = isUpsideDown ? 0.5 : 0.0;
        let maxY = isUpsideDown ? 1.0 : 0.5;
        let baseBox = new THREE.Box3(new THREE.Vector3(0, minY, 0), new THREE.Vector3(1, maxY, 1));
        this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, baseBox, isCustomTexture);

        // Step: Quarter block part
        let stepMinY = isUpsideDown ? 0.0 : 0.5;
        let stepMaxY = isUpsideDown ? 0.5 : 1.0;

        let shape = "straight";
        if (world) {
            shape = this.getStairShape(world, x, y, z, dir, isUpsideDown, block.getId());
        }

        let quads = [];
        const addBox = (minX, minZ, maxX, maxZ) => {
            quads.push(new THREE.Box3(new THREE.Vector3(minX, stepMinY, minZ), new THREE.Vector3(maxX, stepMaxY, maxZ)));
        };

        // Standard Step Half
        // 0=South (Z 0.5-1.0), 1=West (X 0.0-0.5), 2=North (Z 0.0-0.5), 3=East (X 0.5-1.0)
        if (dir === 0) addBox(0.0, 0.5, 1.0, 1.0);
        else if (dir === 1) addBox(0.0, 0.0, 0.5, 1.0);
        else if (dir === 2) addBox(0.0, 0.0, 1.0, 0.5);
        else if (dir === 3) addBox(0.5, 0.0, 1.0, 1.0);

        // Modify for corners
        if (shape.startsWith("outer")) {
            quads = []; // Re-construct for outer corners (keep only 1 quadrant)
            if (dir === 0) { // S
                if (shape === "outer_right") addBox(0.0, 0.5, 0.5, 1.0);
                else if (shape === "outer_left") addBox(0.5, 0.5, 1.0, 1.0);
            } else if (dir === 1) { // W
                if (shape === "outer_right") addBox(0.0, 0.0, 0.5, 0.5);
                else if (shape === "outer_left") addBox(0.0, 0.5, 0.5, 1.0);
            } else if (dir === 2) { // N
                if (shape === "outer_right") addBox(0.5, 0.0, 1.0, 0.5);
                else if (shape === "outer_left") addBox(0.0, 0.0, 0.5, 0.5);
            } else if (dir === 3) { // E
                if (shape === "outer_right") addBox(0.5, 0.5, 1.0, 1.0);
                else if (shape === "outer_left") addBox(0.5, 0.0, 1.0, 0.5);
            }
        } else if (shape.startsWith("inner")) {
            // Add extra quadrant
            if (dir === 0) { // S
                if (shape === "inner_right") addBox(0.0, 0.0, 0.5, 0.5);
                else if (shape === "inner_left") addBox(0.5, 0.0, 1.0, 0.5);
            } else if (dir === 1) { // W
                if (shape === "inner_right") addBox(0.5, 0.0, 1.0, 0.5);
                else if (shape === "inner_left") addBox(0.5, 0.5, 1.0, 1.0);
            } else if (dir === 2) { // N
                if (shape === "inner_right") addBox(0.5, 0.5, 1.0, 1.0);
                else if (shape === "inner_left") addBox(0.0, 0.5, 0.5, 1.0);
            } else if (dir === 3) { // E
                if (shape === "inner_right") addBox(0.0, 0.5, 0.5, 1.0);
                else if (shape === "inner_left") addBox(0.0, 0.0, 0.5, 0.5);
            }
        }

        for (let b of quads) {
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b, isCustomTexture);
        }

        if (isCustomTexture) {
            this.tessellator = originalTessellator;
        }
    }

    getStairShape(world, x, y, z, dir, upsideDown, myId) {
        const isStair = (bx, by, bz) => world.getBlockAt(bx, by, bz) === myId;
        const getStairDir = (bx, by, bz) => {
            let meta = world.getBlockDataAt(bx, by, bz);
            if (((meta & 8) !== 0) !== upsideDown) return -1;
            return meta & 3;
        };

        let shape = "straight";

        // Check front neighbor for Outer Corner
        let fd = -1;
        if (dir === 0) fd = getStairDir(x, y, z + 1); // S
        else if (dir === 1) fd = getStairDir(x - 1, y, z); // W
        else if (dir === 2) fd = getStairDir(x, y, z - 1); // N
        else if (dir === 3) fd = getStairDir(x + 1, y, z); // E

        if (fd !== -1 && !isStair(x + (dir===3?1:dir===1?-1:0), y, z + (dir===0?1:dir===2?-1:0))) fd = -1;

        if (fd !== -1) {
            if (dir === 0) { if (fd === 1) shape = "outer_right"; else if (fd === 3) shape = "outer_left"; }
            else if (dir === 1) { if (fd === 2) shape = "outer_right"; else if (fd === 0) shape = "outer_left"; }
            else if (dir === 2) { if (fd === 3) shape = "outer_right"; else if (fd === 1) shape = "outer_left"; }
            else if (dir === 3) { if (fd === 0) shape = "outer_right"; else if (fd === 2) shape = "outer_left"; }
        }

        if (shape !== "straight") return shape;

        // Check back neighbor for Inner Corner
        let bd = -1;
        if (dir === 0) bd = getStairDir(x, y, z - 1); // N
        else if (dir === 1) bd = getStairDir(x + 1, y, z); // E
        else if (dir === 2) bd = getStairDir(x, y, z + 1); // S
        else if (dir === 3) bd = getStairDir(x - 1, y, z); // W

        if (bd !== -1 && !isStair(x + (dir===3?-1:dir===1?1:0), y, z + (dir===0?-1:dir===2?1:0))) bd = -1;

        if (bd !== -1) {
            if (dir === 0) { if (bd === 1) shape = "inner_right"; else if (bd === 3) shape = "inner_left"; }
            else if (dir === 1) { if (bd === 2) shape = "inner_right"; else if (bd === 0) shape = "inner_left"; }
            else if (dir === 2) { if (bd === 3) shape = "inner_right"; else if (bd === 1) shape = "inner_left"; }
            else if (dir === 3) { if (bd === 0) shape = "inner_right"; else if (bd === 2) shape = "inner_left"; }
        }

        return shape;
    }

    renderPartialBlock(world, block, ambientOcclusion, x, y, z, bb, isSingleTexture = false) {
        let minX = x + bb.min.x;
        let minY = y + bb.min.y;
        let minZ = z + bb.min.z;
        let maxX = x + bb.max.x;
        let maxY = y + bb.max.y;
        let maxZ = z + bb.max.z;

        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];

            // Calculate UVs based on bounding box relative position
            let u1 = 0, u2 = 1, v1 = 0, v2 = 1;
            
            // Map UVs to the partial face to avoid stretching
            if (face === EnumBlockFace.NORTH || face === EnumBlockFace.SOUTH) {
                u1 = bb.min.x; u2 = bb.max.x;
                v1 = 1.0 - bb.max.y; v2 = 1.0 - bb.min.y; // Invert Y for V
            } else if (face === EnumBlockFace.WEST || face === EnumBlockFace.EAST) {
                u1 = bb.min.z; u2 = bb.max.z;
                v1 = 1.0 - bb.max.y; v2 = 1.0 - bb.min.y;
            } else {
                // Top/Bottom
                u1 = bb.min.x; u2 = bb.max.x;
                v1 = bb.min.z; v2 = bb.max.z;
            }

            // Add texture offset
            let minU, maxU, minV, maxV;

            let textureInfo = block.getTextureForFace(face);
            if (typeof textureInfo === 'object' && textureInfo.type === 'custom') {
                // Custom spritesheet UV logic
                let cols = textureInfo.cols || 1;
                let rows = textureInfo.rows || 1;
                let index = textureInfo.index || 0;
                
                let uBase = (index % cols) / cols;
                let vBase = Math.floor(index / cols) / rows;
                let spriteW = 1.0 / cols;
                let spriteH = 1.0 / rows;
                
                minU = uBase + u1 * spriteW;
                maxU = uBase + u2 * spriteW;
                minV = vBase + v1 * spriteH;
                maxV = vBase + v2 * spriteH;
            } else if (isSingleTexture) {
                // Single texture (0-1)
                minU = u1;
                maxU = u2;
                minV = v1;
                maxV = v2;
            } else {
                // Atlas texture
                let textureIndex = textureInfo;
                let texU = (textureIndex % 14) / 14.0;
                // Texture atlas U width
                let atlasW = 1.0 / 14.0;
                
                minU = texU + u1 * atlasW;
                maxU = texU + u2 * atlasW;
                minV = v1;
                maxV = v2;
            }

            // Flip V for renderer
            let tempV = minV;
            minV = 1.0 - maxV;
            maxV = 1.0 - tempV;

            let color = block.getColor(world, x, y, z, face);
            let red = (color >> 16 & 255) / 255.0;
            let green = (color >> 8 & 255) / 255.0;
            let blue = (color & 255) / 255.0;

            if (!ambientOcclusion) {
                let level = 15;
                if (world) {
                    // Use face normal offset for lighting check
                    level = world.getTotalLightAt(Math.floor(x + face.x), Math.floor(y + face.y), Math.floor(z + face.z));
                }
                
                // Visual minimum light level 1
                if (level < 1) level = 1;

                let brightness = 0.9 / 15.0 * level + 0.1;

                // Apply global brightness setting
                let globalBrightness = this.worldRenderer.minecraft.settings.brightness;
                brightness = brightness + (1.0 - brightness) * globalBrightness;

                let shade = brightness * face.getShading();
                this.tessellator.setColor(red * shade, green * shade, blue * shade);
            }

            this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
        }
    }

    renderPainting(world, block, x, y, z) {
        // Textures
        let frontTex = this.worldRenderer.minecraft.getThreeTexture("../../paintingfront1by1.png");
        let backTex = this.worldRenderer.minecraft.getThreeTexture("../../paintingback.png");
        
        // Ensure filtering
        if (frontTex) {
            frontTex.magFilter = THREE.NearestFilter;
            frontTex.minFilter = THREE.NearestFilter;
            frontTex.flipY = false; // Standard UVs
        }
        
        if (backTex) {
            backTex.magFilter = THREE.NearestFilter;
            backTex.minFilter = THREE.NearestFilter;
            backTex.flipY = false;
        }

        // Get Tessellators from texture map or create/get generic ones
        // We use the textureTessellators map to get a tessellator for specific textures
        let frontTess = this.getTessellator("../../paintingfront1by1.png");
        let backTess = this.getTessellator("../../paintingback.png");

        // Bind textures if not already
        if (!frontTess.material.map && frontTex) frontTess.bindTexture(frontTex);
        if (!backTess.material.map && backTex) backTess.bindTexture(backTex);

        // Save original tessellator to restore later
        let originalTessellator = this.tessellator;

        // Determine orientation and variant
        let meta = world ? world.getBlockDataAt(x, y, z) : 2;
        let dir = meta & 7;
        let variant = (meta >> 3) & 3;

        // Select variant texture
        const variants = [
            "../../paintingfront1by1.png",
            "../../1x1painting2.webp",
            "../../1x1painting3.png"
        ];
        let variantPath = variants[variant] || variants[0];
        frontTess = this.getTessellator(variantPath);
        
        // Ensure variant texture is loaded and bound
        if (!frontTess.material.map) {
            let tex = this.worldRenderer.minecraft.getThreeTexture(variantPath);
            if (tex) {
                tex.magFilter = THREE.NearestFilter;
                tex.minFilter = THREE.NearestFilter;
                tex.flipY = false;
                frontTess.bindTexture(tex);
            }
        }

        let bb = block.getBoundingBox(world, x, y, z);
        
        let minX = x + bb.minX;
        let minY = y + bb.minY;
        let minZ = z + bb.minZ;
        let maxX = x + bb.maxX;
        let maxY = y + bb.maxY;
        let maxZ = z + bb.maxZ;

        // Determine visible face based on meta dir
        let frontFace = null;
        if (dir === 1) frontFace = EnumBlockFace.NORTH;
        else if (dir === 2) frontFace = EnumBlockFace.SOUTH;
        else if (dir === 3) frontFace = EnumBlockFace.WEST;
        else if (dir === 4) frontFace = EnumBlockFace.EAST;

        // Draw visible face with front texture
        this.tessellator = frontTess;
        this.tessellator.setColor(1, 1, 1);
        this.addFace(world, frontFace, false, minX, minY, minZ, maxX, maxY, maxZ, 0, 0, 1, 1);

        // Draw other faces with back texture
        this.tessellator = backTess;
        this.tessellator.setColor(1, 1, 1);
        
        // Iterate all faces, skip the front face
        let faces = EnumBlockFace.values();
        for (let f of faces) {
            if (f === frontFace) continue;
            
            // For side faces of the painting, we can just map a part of the back texture (wood)
            this.addFace(world, f, false, minX, minY, minZ, maxX, maxY, maxZ, 0, 0, 1, 1);
        }
        
        // Restore default tessellator
        this.tessellator = originalTessellator;
    }

    getTessellator(textureName) {
        if (!this.textureTessellators.has(textureName)) {
            this.textureTessellators.set(textureName, new Tessellator());
        }
        return this.textureTessellators.get(textureName);
    }

    renderMineralBlock(world, block, ambientOcclusion, x, y, z) {
        let tess = this.getTessellator(block.textureName);
        
        // Bind texture if not set
        if (!tess.material.map) {
             let tex = this.worldRenderer.minecraft.getThreeTexture(block.textureName);
             if (tex) {
                 tex.magFilter = THREE.NearestFilter;
                 tex.minFilter = THREE.NearestFilter;
                 tex.flipY = false;
                 tess.bindTexture(tex);
             }
        }

        let originalTessellator = this.tessellator;
        this.tessellator = tess;

        let boundingBox = block.getBoundingBox(world, x, y, z);

        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];

            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let minX = x + boundingBox.minX;
                let minY = y + boundingBox.minY;
                let minZ = z + boundingBox.minZ;
                let maxX = x + boundingBox.maxX;
                let maxY = y + boundingBox.maxY;
                let maxZ = z + boundingBox.maxZ;

                // Fix: Detect if texture is a strip or single square
                let spriteCount = 1;
                if (tess.material.map && tess.material.map.image) {
                    const img = tess.material.map.image;
                    if (img.width && img.height && img.width > img.height) {
                        // Assume strip if width > height (like ores)
                        // orestuff.png is 14 frames
                        spriteCount = Math.floor(img.width / img.height);
                    }
                }
                
                // Fallback for known strips if image check fails (e.g. not loaded yet)
                // FIX: Use exact check to avoid catching emerald_ore.png or redstone_ore.png via include()
                if (block.textureName && block.textureName.includes("orestuff.png")) spriteCount = 14;
                if (block.textureName && block.textureName.includes("endstuff.png")) spriteCount = 7;
                if (block.textureName && block.textureName.includes("nether.png")) spriteCount = 5;
                if (block.textureName && block.textureName.includes("quartz.png")) spriteCount = 8;
                if (block.textureName && block.textureName.includes("treestuff.png")) spriteCount = 30;
                if (block.textureName && block.textureName.includes("wools.png")) spriteCount = 15;
                // Animated blocks should map UV 0..1 in geometry so the material's offset/repeat can handle the animation frames.
                if (block.textureName && block.textureName.includes("magma")) spriteCount = 1;

                let spriteWidth = 1.0 / spriteCount;
                
                // FIX: Inset UVs to prevent bleeding
                const eps = 0.0005;
                let minU = (block.textureIndex || 0) * spriteWidth + eps;
                let maxU = (block.textureIndex || 0) * spriteWidth + spriteWidth - eps;
                
                let minV = 0;
                let maxV = 1;

                // Flip V
                let tempV = minV;
                minV = 1.0 - maxV;
                maxV = 1.0 - tempV;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0;
                let green = (color >> 8 & 255) / 255.0;
                let blue = (color & 255) / 255.0;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(minX + face.x, minY + face.y, minZ + face.z);
                    
                    // Visual minimum light level 1
                    if (level < 1) level = 1;

                    let brightness = 0.9 / 15.0 * level + 0.1;
                    let shade = brightness * face.getShading();
                    this.tessellator.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }

        this.tessellator = originalTessellator;
    }

    renderFurnace(world, block, ambientOcclusion, x, y, z) {
        let texture = this.worldRenderer.minecraft.resources[block.textureName];
        if (!texture) return;

        // Use furnace tessellator since it handles 4-slot sheets well and we bind texture anyway.
        if (!this.furnaceTessellator.material.map || this.furnaceTessellator.material.map.image !== texture) {
            let threeTexture = new THREE.CanvasTexture(texture);
            threeTexture.magFilter = THREE.NearestFilter;
            threeTexture.minFilter = THREE.NearestFilter;
            threeTexture.flipY = false; // Fix texture being upside down
            this.furnaceTessellator.bindTexture(threeTexture);
        }

        let originalTessellator = this.tessellator;
        this.tessellator = this.furnaceTessellator;

        let boundingBox = block.getBoundingBox(world, x, y, z);
        let meta = world ? world.getBlockDataAt(x, y, z) : 0; // Default to South for GUI visibility

        // Sheet: 0=Lit Front, 1=Unlit Front, 2=Side, 3=Top
        let spriteCount = 4;
        let spriteWidth = 1.0 / spriteCount;

        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];

            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let minX = x + boundingBox.minX;
                let minY = y + boundingBox.minY;
                let minZ = z + boundingBox.minZ;
                let maxX = x + boundingBox.maxX;
                let maxY = y + boundingBox.maxY;
                let maxZ = z + boundingBox.maxZ;

                let textureIndex = 2; // Side default (index 2)

                if (face === EnumBlockFace.TOP || face === EnumBlockFace.BOTTOM) {
                    textureIndex = 3; // Top
                } else {
                    // Check front
                    let isFront = false;
                    // Meta: 0=South, 1=West, 2=North, 3=East
                    let rotation = meta & 3;
                    
                    if (rotation === 0 && face === EnumBlockFace.SOUTH) isFront = true;
                    else if (rotation === 1 && face === EnumBlockFace.WEST) isFront = true;
                    else if (rotation === 2 && face === EnumBlockFace.NORTH) isFront = true;
                    else if (rotation === 3 && face === EnumBlockFace.EAST) isFront = true;

                    if (isFront) {
                        // 0 is Lit, 1 is Unlit. Lit state is bit 2 (val 4) of meta.
                        textureIndex = (meta & 4) !== 0 ? 0 : 1;
                    }
                }

                const eps = 0.0005;
                let minU = textureIndex * spriteWidth + eps;
                let maxU = (textureIndex + 1) * spriteWidth - eps;
                let minV = 0.0;
                let maxV = 1.0;

                // Flip V
                let tempV = minV;
                minV = 1.0 - maxV;
                maxV = 1.0 - tempV;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0;
                let green = (color >> 8 & 255) / 255.0;
                let blue = (color & 255) / 255.0;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(minX + face.x, minY + face.y, minZ + face.z);
                    
                    // Visual minimum light level 1
                    if (level < 1) level = 1;

                    let brightness = 0.9 / 15.0 * level + 0.1;
                    let shade = brightness * face.getShading();
                    this.tessellator.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }

        this.tessellator = originalTessellator;
    }

    renderPumpkin(world, block, ambientOcclusion, x, y, z) {
        let texture = this.worldRenderer.minecraft.resources[block.textureName];
        if (!texture) return;

        // Use furnace tessellator since it handles 4-slot sheets well and we bind texture anyway.
        if (!this.furnaceTessellator.material.map || this.furnaceTessellator.material.map.image !== texture) {
            let threeTexture = new THREE.CanvasTexture(texture);
            threeTexture.magFilter = THREE.NearestFilter;
            threeTexture.minFilter = THREE.NearestFilter;
            threeTexture.flipY = false;
            this.furnaceTessellator.bindTexture(threeTexture);
        }

        let originalTessellator = this.tessellator;
        this.tessellator = this.furnaceTessellator;

        let boundingBox = block.getBoundingBox(world, x, y, z);
        let meta = world ? world.getBlockDataAt(x, y, z) : 0; // Default to South for GUI visibility

        // Sheet: 0=Top, 1=Side, 2=Front(Unlit), 3=Front(Lit)
        // (Based on description: 1st=Top, 2nd=Side, 3rd=Front, 4th=Jack)
        let spriteCount = 4;
        let spriteWidth = 1.0 / spriteCount;

        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];

            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let minX = x + boundingBox.minX;
                let minY = y + boundingBox.minY;
                let minZ = z + boundingBox.minZ;
                let maxX = x + boundingBox.maxX;
                let maxY = y + boundingBox.maxY;
                let maxZ = z + boundingBox.maxZ;

                let textureIndex = 1; // Side default

                if (face === EnumBlockFace.TOP || face === EnumBlockFace.BOTTOM) {
                    textureIndex = 0; // Top
                } else {
                    // Check front
                    let isFront = false;
                    // Meta: 0=South, 1=West, 2=North, 3=East
                    let rotation = meta & 3;
                    
                    if (rotation === 0 && face === EnumBlockFace.SOUTH) isFront = true;
                    else if (rotation === 1 && face === EnumBlockFace.WEST) isFront = true;
                    else if (rotation === 2 && face === EnumBlockFace.NORTH) isFront = true;
                    else if (rotation === 3 && face === EnumBlockFace.EAST) isFront = true;

                    if (isFront) {
                        textureIndex = block.isLit ? 3 : 2;
                    }
                }

                const eps = 0.0005;
                let minU = textureIndex * spriteWidth + eps;
                let maxU = (textureIndex + 1) * spriteWidth - eps;
                let minV = 0.0;
                let maxV = 1.0;

                // Flip V
                let tempV = minV;
                minV = 1.0 - maxV;
                maxV = 1.0 - tempV;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0;
                let green = (color >> 8 & 255) / 255.0;
                let blue = (color & 255) / 255.0;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(minX + face.x, minY + face.y, minZ + face.z);
                    
                    // Visual minimum light level 1
                    if (level < 1) level = 1;

                    let brightness = 0.9 / 15.0 * level + 0.1;
                    let shade = brightness * face.getShading();
                    this.tessellator.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }

        this.tessellator = originalTessellator;
    }

    renderLadder(world, block, ambientOcclusion, x, y, z) {
        const texName = block.textureName || "../../items (1).png";
        let texture = this.worldRenderer.minecraft.getThreeTexture(texName);
        if (!texture) return;

        // Determine which tessellator to use (specific for ladder texture)
        let originalTessellator = this.tessellator;
        let ladderTess = this.getTessellator(texName);
        
        if (!ladderTess.material.map || ladderTess.material.map.image !== texture.image) {
            ladderTess.bindTexture(texture);
        }
        
        // Ensure double sided rendering for the flat ladder quad
        if (ladderTess.material.side !== THREE.DoubleSide) {
            ladderTess.material.side = THREE.DoubleSide;
            ladderTess.material.alphaTest = 0.1;
        }

        this.tessellator = ladderTess;

        let spriteCols = block.cols || 37;
        let spriteWidth = 1.0 / spriteCols;
        let uBase = (block.textureIndex !== undefined ? block.textureIndex : 36) * spriteWidth;

        // Inset UVs slightly to avoid bleeding from neighboring icons in the strip
        const eps = 0.0005;
        let minU = uBase + eps;
        let maxU = uBase + spriteWidth - eps;
        let minV = 0;
        let maxV = 1;
        
        // Flip V
        let tempV = minV; minV = 1.0 - maxV; maxV = 1.0 - tempV;

        let level = 15;
        if (world) {
            level = world.getTotalLightAt(x, y, z);
        }
        
        // Apply global brightness
        let light = level / 15.0;
        let globalBrightness = this.worldRenderer.minecraft.settings.brightness;
        let brightness = Math.pow(light, 1.5 - globalBrightness);
        brightness = 0.1 + 0.9 * brightness;

        let color = block.getColor(world, x, y, z, EnumBlockFace.NORTH);
        let r = (color >> 16 & 255) / 255.0;
        let g = (color >> 8 & 255) / 255.0;
        let b = (color & 255) / 255.0;
        
        this.tessellator.setColor(r * brightness, g * brightness, b * brightness);

        if (world === null) {
            // Inventory render: Flat quad centered
            // Render 0..1 in X/Y, Z=0.5
            this.tessellator.addVertexWithUV(x + 0, y + 1, z + 0.5, minU, minV); // TL
            this.tessellator.addVertexWithUV(x + 0, y + 0, z + 0.5, minU, maxV); // BL
            this.tessellator.addVertexWithUV(x + 1, y + 0, z + 0.5, maxU, maxV); // BR
            this.tessellator.addVertexWithUV(x + 1, y + 1, z + 0.5, maxU, minV); // TR
        } else {
            let meta = world.getBlockDataAt(x, y, z);
            let offset = 0.05; // Distance from wall

            // Standard Ladder Meta:
            // 2: Facing North (Attached to block at Z+1) -> Render at Z = 1.0 - offset
            // 3: Facing South (Attached to block at Z-1) -> Render at Z = 0.0 + offset
            // 4: Facing West  (Attached to block at X+1) -> Render at X = 1.0 - offset
            // 5: Facing East  (Attached to block at X-1) -> Render at X = 0.0 + offset

            if (meta === 2) { 
                let zPos = z + 1 - offset;
                this.tessellator.addVertexWithUV(x + 1, y + 1, zPos, minU, minV);
                this.tessellator.addVertexWithUV(x + 1, y + 0, zPos, minU, maxV);
                this.tessellator.addVertexWithUV(x + 0, y + 0, zPos, maxU, maxV);
                this.tessellator.addVertexWithUV(x + 0, y + 1, zPos, maxU, minV);
            } else if (meta === 3) {
                let zPos = z + offset;
                this.tessellator.addVertexWithUV(x + 0, y + 1, zPos, minU, minV);
                this.tessellator.addVertexWithUV(x + 0, y + 0, zPos, minU, maxV);
                this.tessellator.addVertexWithUV(x + 1, y + 0, zPos, maxU, maxV);
                this.tessellator.addVertexWithUV(x + 1, y + 1, zPos, maxU, minV);
            } else if (meta === 4) {
                let xPos = x + 1 - offset;
                this.tessellator.addVertexWithUV(xPos, y + 1, z + 0, minU, minV);
                this.tessellator.addVertexWithUV(xPos, y + 0, z + 0, minU, maxV);
                this.tessellator.addVertexWithUV(xPos, y + 0, z + 1, maxU, maxV);
                this.tessellator.addVertexWithUV(xPos, y + 1, z + 1, maxU, minV);
            } else if (meta === 5) {
                let xPos = x + offset;
                this.tessellator.addVertexWithUV(xPos, y + 1, z + 1, minU, minV);
                this.tessellator.addVertexWithUV(xPos, y + 0, z + 1, minU, maxV);
                this.tessellator.addVertexWithUV(xPos, y + 0, z + 0, maxU, maxV);
                this.tessellator.addVertexWithUV(xPos, y + 1, z + 0, maxU, minV);
            } else {
                // Fallback (e.g. meta 0)
                let zPos = z + 0.5;
                this.tessellator.addVertexWithUV(x + 1, y + 1, zPos, minU, minV);
                this.tessellator.addVertexWithUV(x + 1, y + 0, zPos, minU, maxV);
                this.tessellator.addVertexWithUV(x + 0, y + 0, zPos, maxU, maxV);
                this.tessellator.addVertexWithUV(x + 0, y + 1, zPos, maxU, minV);
            }
        }

        // Restore original tessellator
        this.tessellator = originalTessellator;
    }

    renderFence(world, block, ambientOcclusion, x, y, z) {
        // Prepare tessellator
        let originalTessellator = this.tessellator;
        let isCustomTexture = false;

        if (block.textureName) {
            isCustomTexture = true;
            let tess = this.getTessellator(block.textureName);
            this.bindCustomTexture(tess, block.textureName);
            this.tessellator = tess;
        }

        // Center Post: 0.375 to 0.625 (Width 0.25)
        let postBox = new THREE.Box3(
            new THREE.Vector3(0.375, 0.0, 0.375),
            new THREE.Vector3(0.625, 1.0, 0.625)
        );
        this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, postBox, isCustomTexture);

        if (!world) {
            // Inventory renderer: Draw side posts to look like reference icon
            let rail1 = new THREE.Box3(new THREE.Vector3(0.625, 0.75, 0.4375), new THREE.Vector3(1.0, 0.9375, 0.5625));
            let rail2 = new THREE.Box3(new THREE.Vector3(0.625, 0.375, 0.4375), new THREE.Vector3(1.0, 0.5625, 0.5625));
            let rail3 = new THREE.Box3(new THREE.Vector3(0.0, 0.75, 0.4375), new THREE.Vector3(0.375, 0.9375, 0.5625));
            let rail4 = new THREE.Box3(new THREE.Vector3(0.0, 0.375, 0.4375), new THREE.Vector3(0.375, 0.5625, 0.5625));
            
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, rail1, isCustomTexture);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, rail2, isCustomTexture);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, rail3, isCustomTexture);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, rail4, isCustomTexture);
            
            if (isCustomTexture) this.tessellator = originalTessellator;
            return;
        }

        // Check connections
        let connectN = block.canConnect(world, x, y, z - 1);
        let connectS = block.canConnect(world, x, y, z + 1);
        let connectW = block.canConnect(world, x - 1, y, z);
        let connectE = block.canConnect(world, x + 1, y, z);

        let y1Min = 0.75, y1Max = 0.9375;
        let y2Min = 0.375, y2Max = 0.5625;
        let widthMin = 0.4375, widthMax = 0.5625;

        if (connectN) {
            let r1 = new THREE.Box3(new THREE.Vector3(widthMin, y1Min, 0.0), new THREE.Vector3(widthMax, y1Max, 0.375));
            let r2 = new THREE.Box3(new THREE.Vector3(widthMin, y2Min, 0.0), new THREE.Vector3(widthMax, y2Max, 0.375));
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, r1, isCustomTexture);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, r2, isCustomTexture);
        }
        if (connectS) {
            let r1 = new THREE.Box3(new THREE.Vector3(widthMin, y1Min, 0.625), new THREE.Vector3(widthMax, y1Max, 1.0));
            let r2 = new THREE.Box3(new THREE.Vector3(widthMin, y2Min, 0.625), new THREE.Vector3(widthMax, y2Max, 1.0));
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, r1, isCustomTexture);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, r2, isCustomTexture);
        }
        if (connectW) {
            let r1 = new THREE.Box3(new THREE.Vector3(0.0, y1Min, widthMin), new THREE.Vector3(0.375, y1Max, widthMax));
            let r2 = new THREE.Box3(new THREE.Vector3(0.0, y2Min, widthMin), new THREE.Vector3(0.375, y2Max, widthMax));
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, r1, isCustomTexture);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, r2, isCustomTexture);
        }
        if (connectE) {
            let r1 = new THREE.Box3(new THREE.Vector3(0.625, y1Min, widthMin), new THREE.Vector3(1.0, y1Max, widthMax));
            let r2 = new THREE.Box3(new THREE.Vector3(0.625, y2Min, widthMin), new THREE.Vector3(1.0, y2Max, widthMax));
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, r1, isCustomTexture);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, r2, isCustomTexture);
        }

        if (isCustomTexture) this.tessellator = originalTessellator;
    }

    renderFenceGate(world, block, ambientOcclusion, x, y, z) {
        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        let dir = meta & 3;
        let open = (meta & 4) !== 0;

        // Texture 8 (Planks)
        let spriteWidth = 1.0 / 14.0; // 14 columns
        let textureIndex = 8;
        let minU = textureIndex * spriteWidth;
        let maxU = minU + spriteWidth;
        let minV = 0.0;
        let maxV = 1.0;
        
        // Flip V
        let tV = minV; minV = 1.0 - maxV; maxV = 1.0 - tV;

        // UVs for posts (full height, partial width)
        // 4 pixels = 0.25 width
        let uSize = (maxU - minU);
        let postU1 = minU + uSize * 0.375; // 6/16
        let postU2 = minU + uSize * 0.625; // 10/16

        // Posts are 4x4 pixels (0.25x0.25 blocks), height 1.0
        // Positioned at borders.
        // Along axis:
        // If gate runs along X (Dir 0/2): Posts at X=0 and X=0.75? No, X=0 and X=1-width.
        // Post size 0.25. So 0.0-0.25 and 0.75-1.0.
        // Z is centered (0.375 to 0.625).

        // Determine axis
        let alongX = (dir === 0 || dir === 2);
        
        // If open, the bar swings.
        
        // 2. Render Gate Plank
        if (open) {
            // Render wings for open gate (swung 90 degrees)
            
            // Dimensions for bars
            let y1Min = 0.75, y1Max = 0.9375;
            let y2Min = 0.375, y2Max = 0.5625;
            let wThick = 0.125; // Thickness
            let halfThick = wThick / 2;
            
            let boxes = [];
            
            // Assuming opening direction is positive (+Z or +X) for simplicity
            
            if (alongX) {
                // Closed was along X. Open wings extend along Z.
                // Left Wing hinges at 0. Right Wing hinges at 1.
                
                let zStart = 0.5; // Start at center line (where it was closed)
                let zEnd = 1.0;   // Swing out 0.5 units
                
                // Wing 1 (Left, X=0)
                boxes.push(new THREE.Box3(new THREE.Vector3(0.0, y1Min, zStart), new THREE.Vector3(0.125, y1Max, zEnd))); // Top
                boxes.push(new THREE.Box3(new THREE.Vector3(0.0, y2Min, zStart), new THREE.Vector3(0.125, y2Max, zEnd))); // Bottom
                // Vertical joiner at tip
                boxes.push(new THREE.Box3(new THREE.Vector3(0.0, y2Max, zEnd - 0.125), new THREE.Vector3(0.125, y1Min, zEnd)));

                // Wing 2 (Right, X=1)
                boxes.push(new THREE.Box3(new THREE.Vector3(0.875, y1Min, zStart), new THREE.Vector3(1.0, y1Max, zEnd))); // Top
                boxes.push(new THREE.Box3(new THREE.Vector3(0.875, y2Min, zStart), new THREE.Vector3(1.0, y2Max, zEnd))); // Bottom
                // Vertical joiner at tip
                boxes.push(new THREE.Box3(new THREE.Vector3(0.875, y2Max, zEnd - 0.125), new THREE.Vector3(1.0, y1Min, zEnd)));

            } else {
                // Along Z originally. Open wings extend along X.
                
                let xStart = 0.5;
                let xEnd = 1.0;
                
                // Wing 1 (Back, Z=0)
                boxes.push(new THREE.Box3(new THREE.Vector3(xStart, y1Min, 0.0), new THREE.Vector3(xEnd, y1Max, 0.125))); // Top
                boxes.push(new THREE.Box3(new THREE.Vector3(xStart, y2Min, 0.0), new THREE.Vector3(xEnd, y2Max, 0.125))); // Bottom
                // Vertical joiner at tip
                boxes.push(new THREE.Box3(new THREE.Vector3(xEnd - 0.125, y2Max, 0.0), new THREE.Vector3(xEnd, y1Min, 0.125)));

                // Wing 2 (Front, Z=1)
                boxes.push(new THREE.Box3(new THREE.Vector3(xStart, y1Min, 0.875), new THREE.Vector3(xEnd, y1Max, 1.0))); // Top
                boxes.push(new THREE.Box3(new THREE.Vector3(xStart, y2Min, 0.875), new THREE.Vector3(xEnd, y2Max, 1.0))); // Bottom
                // Vertical joiner at tip
                boxes.push(new THREE.Box3(new THREE.Vector3(xEnd - 0.125, y2Max, 0.875), new THREE.Vector3(xEnd, y1Min, 1.0)));
            }
            
            for (let b of boxes) {
                this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b);
            }
            
            return;
        }
        
        // Render Closed Gate Bar
        // Connects 0.0 to 1.0 (Full width).
        // Dimensions:
        // Top Bar: Y=0.75-0.9375
        // Bottom Bar: Y=0.375-0.5625
        // Thickness: 0.125 (0.4375 - 0.5625)
        
        let barY1_min = 0.75, barY1_max = 0.9375;
        let barY2_min = 0.375, barY2_max = 0.5625;
        let thickMin = 0.4375, thickMax = 0.5625;
        
        if (alongX) {
            // Along X: Z is thickness
            let b1 = new THREE.Box3(new THREE.Vector3(0.0, barY1_min, thickMin), new THREE.Vector3(1.0, barY1_max, thickMax));
            let b2 = new THREE.Box3(new THREE.Vector3(0.0, barY2_min, thickMin), new THREE.Vector3(1.0, barY2_max, thickMax));
            
            // Center vertical joiner
            let b3 = new THREE.Box3(new THREE.Vector3(0.4375, barY2_max, thickMin), new THREE.Vector3(0.5625, barY1_min, thickMax));
            
            // Side frames (to close the ends)
            let b4 = new THREE.Box3(new THREE.Vector3(0.0, barY2_min, thickMin), new THREE.Vector3(0.125, barY1_max, thickMax));
            let b5 = new THREE.Box3(new THREE.Vector3(0.875, barY2_min, thickMin), new THREE.Vector3(1.0, barY1_max, thickMax));

            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b1);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b2);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b3);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b4);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b5);
        } else {
            // Along Z: X is thickness
            let b1 = new THREE.Box3(new THREE.Vector3(thickMin, barY1_min, 0.0), new THREE.Vector3(thickMax, barY1_max, 1.0));
            let b2 = new THREE.Box3(new THREE.Vector3(thickMin, barY2_min, 0.0), new THREE.Vector3(thickMax, barY2_max, 1.0));
            
            let b3 = new THREE.Box3(new THREE.Vector3(thickMin, barY2_max, 0.4375), new THREE.Vector3(thickMax, barY1_min, 0.5625));

            // Side frames
            let b4 = new THREE.Box3(new THREE.Vector3(thickMin, barY2_min, 0.0), new THREE.Vector3(thickMax, barY1_max, 0.125));
            let b5 = new THREE.Box3(new THREE.Vector3(thickMin, barY2_min, 0.875), new THREE.Vector3(thickMax, barY1_max, 1.0));

            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b1);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b2);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b3);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b4);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, b5);
        }
    }

    renderLever(world, block, ambientOcclusion, x, y, z) {
        let originalTessellator = this.tessellator;
        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        let orientation = meta & 7;
        let active = (meta & 8) !== 0;
        let brightness = world ? world.getLightBrightness(x, y, z) : 1.0;

        // 1. Render Base (Cobblestone)
        let bW = 0.1875, bH = 0.1875, bL = 0.25;
        let bx1, bx2, by1, by2, bz1, bz2;
        
        // Default Floor NS
        bx1 = 0.5 - bW; bx2 = 0.5 + bW; by1 = 0; by2 = 0.2; bz1 = 0.5 - bL; bz2 = 0.5 + bL;

        if (orientation === 1) { bx1 = 0; bx2 = 0.2; by1 = 0.5 - bW; by2 = 0.5 + bW; bz1 = 0.5 - bL; bz2 = 0.5 + bL; }
        else if (orientation === 2) { bx1 = 0.8; bx2 = 1.0; by1 = 0.5 - bW; by2 = 0.5 + bW; bz1 = 0.5 - bL; bz2 = 0.5 + bL; }
        else if (orientation === 3) { bx1 = 0.5 - bL; bx2 = 0.5 + bL; by1 = 0.5 - bW; by2 = 0.5 + bW; bz1 = 0; bz2 = 0.2; }
        else if (orientation === 4) { bx1 = 0.5 - bL; bx2 = 0.5 + bL; by1 = 0.5 - bW; by2 = 0.5 + bW; bz1 = 0.8; bz2 = 1.0; }
        else if (orientation === 5) { bx1 = 0.5 - bL; bx2 = 0.5 + bL; by1 = 0; by2 = 0.2; bz1 = 0.5 - bW; bz2 = 0.5 + bW; }
        else if (orientation === 0 || orientation === 7) { by1 = 0.8; by2 = 1.0; }

        let baseBox = new THREE.Box3(new THREE.Vector3(bx1, by1, bz1), new THREE.Vector3(bx2, by2, bz2));
        this.tessellator = originalTessellator;
        this.tessellator.setColor(brightness, brightness, brightness);
        let cobbleBlock = { 
            getTextureForFace: () => 4, 
            getColor: () => 0xFFFFFF, 
            isTranslucent: () => false,
            shouldRenderFace: () => true 
        };
        this.renderPartialBlock(world, cobbleBlock, ambientOcclusion, x, y, z, baseBox, false);

        // 2. Render Handle (lever.png)
        let leverTess = this.getTessellator("../../lever.png");
        this.bindCustomTexture(leverTess, "../../lever.png");
        this.tessellator = leverTess;
        this.tessellator.setColor(brightness, brightness, brightness);

        // Sample a centered 2x10 pixel crop from the lever texture, matching torch UV logic
        let px = 1/16;
        let hMinU = 7 * px, hMaxU = 9 * px;
        let hMinV = 0 * px, hMaxV = 8.5 * px; // Reduced crop height to match 15% reduction
        let tmpV = hMinV; hMinV = 1.0 - hMaxV; hMaxV = 1.0 - tmpV;

        // Stick Pivot and endpoints
        let sw = 0.0725; // stick half-width (slightly wider)
        let sl = 0.53125;  // stick length (15% less tall: 0.625 * 0.85)
        let tilt = active ? 0.6 : -0.6; // Tilt angle

        // Apply Torch-like distortion
        let hx = x + 0.5, hy = y + (orientation === 0 || orientation === 7 ? 0.8 : 0.2), hz = z + 0.5;
        let dx = 0, dz = 0;

        // Determine tilt direction based on orientation
        // Meta 5/6 are floors. 1-4 are walls.
        if (orientation === 5 || orientation === 1 || orientation === 2) { 
             dx = Math.sin(tilt) * sl;
        } else { 
             dz = Math.sin(tilt) * sl;
        }
        
        // Fix inverted height for ceiling placement
        let actualSl = sl;
        if (orientation === 0 || orientation === 7) actualSl = -sl;

        let mX1 = hx - sw, mX2 = hx + sw;
        let mY1 = hy, mY2 = hy + actualSl * Math.cos(tilt);
        let mZ1 = hz - sw, mZ2 = hz + sw;

        this.addDistortFace(world, EnumBlockFace.NORTH, false, mX1 + dx, mY1, mZ1 + dz, mX2 + dx, mY2, mZ1 + dz, hMinU, hMinV, hMaxU, hMaxV, -dx, -dz);
        this.addDistortFace(world, EnumBlockFace.SOUTH, false, mX1 + dx, mY1, mZ2 + dz, mX2 + dx, mY2, mZ2 + dz, hMinU, hMinV, hMaxU, hMaxV, -dx, -dz);
        this.addDistortFace(world, EnumBlockFace.WEST, false, mX1 + dx, mY1, mZ1 + dz, mX1 + dx, mY2, mZ2 + dz, hMinU, hMinV, hMaxU, hMaxV, -dx, -dz);
        this.addDistortFace(world, EnumBlockFace.EAST, false, mX2 + dx, mY1, mZ1 + dz, mX2 + dx, mY2, mZ2 + dz, hMinU, hMinV, hMaxU, hMaxV, -dx, -dz);
        
        // Proper top face rendering (2x2 crop), matching torch top face logic
        // Use pixels 8-10 for the top tip (flipped)
        let sMinV = 1.0 - (10 * px), sMaxV = 1.0 - (8 * px);
        this.addFace(world, EnumBlockFace.TOP, false, mX1 + dx, mY2, mZ1 + dz, mX2 + dx, mY2, mZ2 + dz, hMinU, sMinV, hMaxU, sMaxV);

        this.tessellator = originalTessellator;
    }

    renderCommandBlock(world, block, ambientOcclusion, x, y, z) {
        let originalTessellator = this.tessellator;
        let tess = this.getTessellator(block.textureName);
        if (!tess.material.map) {
            let tex = this.worldRenderer.minecraft.getThreeTexture(block.textureName);
            if (tex) {
                tex.magFilter = THREE.NearestFilter;
                tex.minFilter = THREE.NearestFilter;
                tex.flipY = false;
                tess.bindTexture(tex);
            }
        }
        this.tessellator = tess;

        // Detect if texture is a multi-sprite sheet or single square
        let spriteCount = 1;
        if (tess.material.map && tess.material.map.image) {
            const img = tess.material.map.image;
            if (img.width > img.height) {
                spriteCount = Math.round(img.width / img.height);
            }
        }

        // If it's a single texture placeholder, use mineral rendering
        if (spriteCount < 3) {
            this.renderMineralBlock(world, block, ambientOcclusion, x, y, z);
            this.tessellator = originalTessellator;
            return;
        }

        let boundingBox = block.getBoundingBox(world, x, y, z);
        let meta = world ? world.getBlockDataAt(x, y, z) : 0; // Default to South for GUI visibility

        // 3-sprite sheet logic: 0=Front, 1=Back, 2=Side
        let spriteWidth = 1 / spriteCount;

        for (let face of EnumBlockFace.values()) {
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let textureIndex = 2; // Side default
                // 0=South, 1=West, 2=North, 3=East
                let dir = meta & 3;
                let isFront = (dir === 0 && face === EnumBlockFace.SOUTH) || (dir === 1 && face === EnumBlockFace.WEST) || (dir === 2 && face === EnumBlockFace.NORTH) || (dir === 3 && face === EnumBlockFace.EAST);
                let isBack = (dir === 0 && face === EnumBlockFace.NORTH) || (dir === 1 && face === EnumBlockFace.EAST) || (dir === 2 && face === EnumBlockFace.SOUTH) || (dir === 3 && face === EnumBlockFace.WEST);
                
                if (isFront) textureIndex = 0;
                else if (isBack || face === EnumBlockFace.TOP || face === EnumBlockFace.BOTTOM) textureIndex = 1;

                let minU = textureIndex * spriteWidth, maxU = minU + spriteWidth;
                let minV = 0.0, maxV = 1.0;
                let tempV = minV; minV = 1.0 - maxV; maxV = 1.0 - tempV;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0, green = (color >> 8 & 255) / 255.0, blue = (color & 255) / 255.0;

                if (!ambientOcclusion && world) {
                    let level = world.getTotalLightAt(x + face.x, y + face.y, z + face.z);
                    let brightness = 0.9 / 15.0 * Math.max(1, level) + 0.1;
                    this.tessellator.setColor(red * brightness, green * brightness, blue * brightness);
                } else if (!world) this.tessellator.setColor(1, 1, 1);

                this.addFace(world, face, ambientOcclusion, x + boundingBox.minX, y + boundingBox.minY, z + boundingBox.minZ, x + boundingBox.maxX, y + boundingBox.maxY, z + boundingBox.maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }
        this.tessellator = originalTessellator;
    }

    renderEndPortalFrame(world, block, ambientOcclusion, x, y, z) {
        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        let originalTessellator = this.tessellator;
        let tess = this.getTessellator(block.textureName);
        
        if (!tess.material.map) {
            let tex = this.worldRenderer.minecraft.getThreeTexture(block.textureName);
            if (tex) {
                tex.magFilter = THREE.NearestFilter;
                tex.minFilter = THREE.NearestFilter;
                tex.flipY = false;
                tess.bindTexture(tex);
            }
        }
        this.tessellator = tess;

        let boundingBox = block.getBoundingBox(world, x, y, z);
        let spriteCols = 7;
        let spriteWidth = 1.0 / spriteCols;

        for (let face of EnumBlockFace.values()) {
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let textureInfo = block.getTextureForFace(face, meta);
                let textureIndex = textureInfo.index;

                // Handle Eye of Ender Overlay for Top Face
                if (face === EnumBlockFace.TOP) {
                    // Always render index 3 (empty top) as base
                    textureIndex = 3;
                }

                const eps = 0.0005;
                let minU = textureIndex * spriteWidth + eps;
                let maxU = (textureIndex + 1) * spriteWidth - eps;
                let minV = 0.0, maxV = 1.0;
                
                let tempV = minV; minV = 1.0 - maxV; maxV = 1.0 - tempV;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0, green = (color >> 8 & 255) / 255.0, blue = (color & 255) / 255.0;

                if (!ambientOcclusion && world) {
                    let level = world.getTotalLightAt(x + face.x, y + face.y, z + face.z);
                    let b = 0.9 / 15.0 * Math.max(1, level) + 0.1;
                    this.tessellator.setColor(red * b * face.getShading(), green * b * face.getShading(), blue * b * face.getShading());
                } else if (!world) this.tessellator.setColor(1, 1, 1);

                this.addFace(world, face, ambientOcclusion, x, y, z, x + 1, y + boundingBox.maxY, z + 1, minU, minV, maxU, maxV, red, green, blue);

                // Overlay the Eye of Ender (Index 4) if present
                if (face === EnumBlockFace.TOP && (meta & 4) !== 0) {
                    let overlayIdx = 4;
                    let oMinU = overlayIdx * spriteWidth + eps;
                    let oMaxU = (overlayIdx + 1) * spriteWidth - eps;
                    
                    // Render slightly higher to avoid Z-fighting
                    this.addFace(world, face, ambientOcclusion, x, y, z, x + 1, y + boundingBox.maxY + 0.001, z + 1, oMinU, minV, oMaxU, maxV, red, green, blue);
                }
            }
        }
        this.tessellator = originalTessellator;
    }

    renderWall(world, block, ambientOcclusion, x, y, z) {
        // Center Post: 0.25 to 0.75 (Width 0.5)
        let postBox = new THREE.Box3(
            new THREE.Vector3(0.25, 0.0, 0.25),
            new THREE.Vector3(0.75, 1.0, 0.75)
        );
        this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, postBox);

        if (!world) {
            // Inventory: Draw simple side extensions to show shape
            let left = new THREE.Box3(
                new THREE.Vector3(0.0, 0.0, 0.3125),
                new THREE.Vector3(0.25, 0.8125, 0.6875)
            );
            let right = new THREE.Box3(
                new THREE.Vector3(0.75, 0.0, 0.3125),
                new THREE.Vector3(1.0, 0.8125, 0.6875)
            );
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, left);
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, right);
            return;
        }

        // Check connections
        let connectN = block.canConnect(world, x, y, z - 1);
        let connectS = block.canConnect(world, x, y, z + 1);
        let connectW = block.canConnect(world, x - 1, y, z);
        let connectE = block.canConnect(world, x + 1, y, z);

        let wallHeight = 0.8125;
        let minT = 0.3125;
        let maxT = 0.6875;

        if (connectN) {
            let box = new THREE.Box3(new THREE.Vector3(minT, 0.0, 0.0), new THREE.Vector3(maxT, wallHeight, 0.25));
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, box);
        }
        if (connectS) {
            let box = new THREE.Box3(new THREE.Vector3(minT, 0.0, 0.75), new THREE.Vector3(maxT, wallHeight, 1.0));
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, box);
        }
        if (connectW) {
            let box = new THREE.Box3(new THREE.Vector3(0.0, 0.0, minT), new THREE.Vector3(0.25, wallHeight, maxT));
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, box);
        }
        if (connectE) {
            let box = new THREE.Box3(new THREE.Vector3(0.75, 0.0, minT), new THREE.Vector3(1.0, wallHeight, maxT));
            this.renderPartialBlock(world, block, ambientOcclusion, x, y, z, box);
        }
    }

    renderExtrudedItem(world, block, x, y, z) {
        let textureName = block.textureName;
        let textureIndex = block.textureIndex !== undefined ? block.textureIndex : -1;
        let textureCols = 1;

        if (textureName === "../../tools (1).png") {
            textureCols = 43;
        } else if (textureName === "../../items (1).png") {
            textureCols = 37;
        } else if (textureName === "../../food.png") {
            textureCols = 18;
        } else if (textureName === "../../farming.png") {
            textureCols = 20;
        } else if (textureName && textureName.includes("beetroot")) {
            textureCols = 7;
        } else if (textureName && textureName.includes("dye.png")) {
            textureCols = 16;
        } else if (textureName && textureName.includes("endstuff.png")) {
            textureCols = 7;
        }

        // Handle fishing rod animation using spritesheet indices
        if (block.getId() === 346) {
            let player = this.worldRenderer.minecraft.player;
            if (player && player.fishEntity) {
                textureIndex = 42; // fishing_rod_cast
            } else {
                textureIndex = 41; // fishing_rod
            }
        }

        // Handle bow animation (Using spritesheet index 37 for now as sheet doesn't have pull frames)
        if (block.getId() === 261) {
            textureIndex = 37;
            if (this.worldRenderer.minecraft.bowPullDuration > 0) {
                let duration = this.worldRenderer.minecraft.bowPullDuration;
                // If pull frames exist elsewhere, we switch to them, otherwise stick to base bow
                if (duration >= 16) textureName = "../../bowpull3.png";
                else if (duration >= 8) textureName = "../../bowpull2.png";
                else textureName = "../../bowpull1.png";
                
                // If using the separate pull PNGs, reset index to -1 for full texture draw
                textureIndex = -1;
            }
        }

        let texture = this.worldRenderer.minecraft.resources[textureName];
        if (texture) {
            // Use texture directly if it's already a Texture, otherwise create one
            let threeTexture;
            if (texture.isTexture) {
                threeTexture = texture;
            } else {
                threeTexture = new THREE.Texture(texture);
                threeTexture.magFilter = THREE.NearestFilter;
                threeTexture.minFilter = THREE.NearestFilter;
                threeTexture.flipY = false;
                threeTexture.needsUpdate = true;
            }

            this.tessellator.bindTexture(threeTexture);

            // Reset color to white to avoid tinting from previous blocks (fixes shears color)
            this.tessellator.setColor(1, 1, 1, 1);

            // Use 1.0 scale for block space
            this.toolRenderer.renderTool(this.tessellator, texture, x, y, z, 1.0, 0.0, textureIndex, textureCols);
        }
    }

    renderDoor(world, block, x, y, z) {
        this.doorRenderer.renderDoor(world, block, x, y, z);
    }

    renderSolidBlock(world, block, ambientOcclusion, x, y, z) {
        let boundingBox = block.getBoundingBox(world, x, y, z);

        // Render all faces
        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];

            // Check if face is hidden by other block
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {

                // Render face
                this.renderFace(world, block, boundingBox, face, ambientOcclusion, x, y, z);
            }
        }
    }

    renderFace(world, block, boundingBox, face, ambientOcclusion, x, y, z) {
        // Vertex mappings
        let minX = x + boundingBox.minX;
        let minY = y + boundingBox.minY;
        let minZ = z + boundingBox.minZ;
        let maxX = x + boundingBox.maxX;
        let maxY = y + boundingBox.maxY;
        let maxZ = z + boundingBox.maxZ;

        // UV Mapping logic: Handle custom textures first, otherwise fall back to atlas
        let textureInfo = block.getTextureForFace(face);
        
        // Mod multi-texture override
        let modTex = null;
        if (face === EnumBlockFace.TOP) modTex = block.customTextures.top;
        else if (face === EnumBlockFace.BOTTOM) modTex = block.customTextures.bottom;
        else modTex = block.customTextures.side;

        if (modTex) {
             textureInfo = { type: 'custom', name: modTex, index: 0, cols: 1 };
        }

        let targetTessellator = this.tessellator;
        let minU = 0.0, maxU = 1.0, minV = 0.0, maxV = 1.0;
        
        // If textureInfo is an object, it specifies a custom texture name/type
        if (typeof textureInfo === 'object' && textureInfo.type === 'custom') {
            let textureName = textureInfo.name;
            let index = textureInfo.index !== undefined ? textureInfo.index : (block.textureIndex || 0);
            let cols = textureInfo.cols !== undefined ? textureInfo.cols : 1;
            
            targetTessellator = this.getTessellator(textureName);
            if (!targetTessellator.material.map) {
                 let tex = this.worldRenderer.minecraft.getThreeTexture(textureName);
                 if (tex) {
                     tex.magFilter = THREE.NearestFilter;
                     tex.minFilter = THREE.NearestFilter;
                     tex.flipY = false;
                     targetTessellator.bindTexture(tex);
                 }
            }
            
            const eps = 0.0005;
            minU = (index / cols) + eps;
            maxU = ((index + 1) / cols) - eps;
            minV = 0.0; 
            maxV = 1.0;

        } else {
            // Atlas Texture Fallback (textureInfo is assumed to be textureIndex here)
            let textureIndex = textureInfo;
            const eps = 0.0005; 
            let spriteW = 1.0 / 14.0;
            
            // Calculate base atlas coordinates
            let uBase = (textureIndex % 14) * spriteW;
            let vBase = 0.0; // Assuming 1 row
            
            // Calculate relative UVs from boundingBox to support partial block texture mapping ("cut uv")
            let uRel1 = 0, uRel2 = 1, vRel1 = 0, vRel2 = 1;
            if (face === EnumBlockFace.NORTH || face === EnumBlockFace.SOUTH) {
                uRel1 = boundingBox.minX; uRel2 = boundingBox.maxX;
                vRel1 = 1.0 - boundingBox.maxY; vRel2 = 1.0 - boundingBox.minY;
            } else if (face === EnumBlockFace.WEST || face === EnumBlockFace.EAST) {
                uRel1 = boundingBox.minZ; uRel2 = boundingBox.maxZ;
                vRel1 = 1.0 - boundingBox.maxY; vRel2 = 1.0 - boundingBox.minY;
            } else { // TOP / BOTTOM
                uRel1 = boundingBox.minX; uRel2 = boundingBox.maxX;
                vRel1 = boundingBox.minZ; vRel2 = boundingBox.maxZ;
            }

            minU = uBase + uRel1 * spriteW + eps;
            maxU = uBase + uRel2 * spriteW - eps;
            minV = vBase + vRel1;
            maxV = vBase + vRel2;
        }

        // Switch tessellator if needed
        let originalTessellator = this.tessellator;
        this.tessellator = targetTessellator;

        // Enable swaying for leaf blocks
        const prevWaving = this.tessellator.wavingWeight;
        if (this.tessellator.isLeafTessellator) {
            this.tessellator.wavingWeight = 0.4; // Subtle sway for the whole leaf block
        }

        // Flip V
        let tempV = minV;
        minV = 1.0 - maxV;
        maxV = 1.0 - tempV;

        // Get color multiplier
        let color = block.getColor(world, x, y, z, face);
        // Low mode: force simple solid colors per block type so they are not black
        if (this.worldRenderer && this.worldRenderer.minecraft && this.worldRenderer.minecraft.settings.lowQualityTextures) {
            switch (block.getId()) {
                case 1:
                    color = 0x888888;
                    break; // stone - gray
                case 2:
                    color = 0x2e8b57;
                    break; // grass - green
                case 3:
                    color = 0x8b4513;
                    break; // dirt - brown
                case 5:
                    color = 0xa0522d;
                    break; // wood/planks - brown
                case 12:
                    color = 0xe5d38e;
                    break; // sand - sand yellow
                case 17:
                    color = 0x5b3a1a;
                    break; // log - dark brown
                case 18:
                    color = 0x3fa34d;
                    break; // leaves - leaf green
                case 9:
                    color = 0x2f66ff;
                    break; // water - blue (translucent by block)
                case 50:
                    color = 0xffc800;
                    break; // torch - warm yellow
                default:
                    color = 0xffffff;
                    break; // fallback white
            }
        }
        let red = (color >> 16 & 255) / 255.0;
        let green = (color >> 8 & 255) / 255.0;
        let blue = (color & 255) / 255.0;

        // Classic lightning
        if (!ambientOcclusion) {
            let level = world === null ? 15 : world.getTotalLightAt(Math.floor(minX + face.x), Math.floor(minY + face.y), Math.floor(minZ + face.z));
            
            // Visual minimum light level 1
            if (level < 1) level = 1;

            if (this.worldRenderer.minecraft.player.activeEffects.has("night_vision")) {
                level = 15;
            }

            // Force full brightness for blocks that are themselves light sources
            if (block.getLightValue(world, x, y, z) > 0) {
                level = 15;
            }

            let light = level / 15.0;
            let globalBrightness = this.worldRenderer.minecraft.settings.brightness;
            let brightness = Math.pow(light, 1.5 - globalBrightness);
            brightness = 0.1 + 0.9 * brightness;

            let shade = brightness * face.getShading();
            this.tessellator.setColor(red * shade, green * shade, blue * shade);
        }

        // Set opacity of block (Using alpha channel in texture right now)
        // this.tessellator.setAlpha(1 - block.getTransparency());

        // Add face to tessellator
        this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);

        // Restore state
        this.tessellator.wavingWeight = prevWaving;
        this.tessellator = originalTessellator;
    }

    renderDispenser(world, block, ambientOcclusion, x, y, z) {
        let furnaceTex = this.worldRenderer.minecraft.resources["../../furnace.png.png"];
        let frontTex = this.worldRenderer.minecraft.resources["../../dispenser_front.png"];
        if (!furnaceTex || !frontTex) return;

        let frontTess = this.getTessellator("../../dispenser_front.png");
        this.bindCustomTexture(frontTess, "../../dispenser_front.png");
        
        let furnaceTess = this.furnaceTessellator;
        if (!furnaceTess.material.map || furnaceTess.material.map.image !== furnaceTex) {
            let tex = new THREE.CanvasTexture(furnaceTex);
            tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.flipY = false;
            furnaceTess.bindTexture(tex);
        }

        let originalTessellator = this.tessellator;
        let boundingBox = block.getBoundingBox(world, x, y, z);
        // Default to facing South (3) for GUI visibility, matching furnace front placement
        let meta = world ? world.getBlockDataAt(x, y, z) : 3; 

        // Furnace sheet: 2=Side, 3=Top/Bottom
        let spriteWidth = 1.0 / 4.0;

        for (let face of EnumBlockFace.values()) {
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let isFront = false;
                // 0:D, 1:U, 2:N, 3:S, 4:W, 5:E
                if (meta === 0 && face === EnumBlockFace.BOTTOM) isFront = true;
                else if (meta === 1 && face === EnumBlockFace.TOP) isFront = true;
                else if (meta === 2 && face === EnumBlockFace.NORTH) isFront = true;
                else if (meta === 3 && face === EnumBlockFace.SOUTH) isFront = true;
                else if (meta === 4 && face === EnumBlockFace.WEST) isFront = true;
                else if (meta === 5 && face === EnumBlockFace.EAST) isFront = true;

                let minU, maxU, minV = 0, maxV = 1;
                if (isFront) {
                    this.tessellator = frontTess;
                    minU = 0; maxU = 1;
                } else {
                    this.tessellator = furnaceTess;
                    let idx = (face === EnumBlockFace.TOP || face === EnumBlockFace.BOTTOM) ? 3 : 2;
                    minU = idx * spriteWidth; maxU = minU + spriteWidth;
                }

                let tV = minV; minV = 1.0 - maxV; maxV = 1.0 - tV;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0, green = (color >> 8 & 255) / 255.0, blue = (color & 255) / 255.0;

                if (!ambientOcclusion && world) {
                    let level = world.getTotalLightAt(x + face.x, y + face.y, z + face.z);
                    let b = 0.9 / 15.0 * Math.max(1, level) + 0.1;
                    this.tessellator.setColor(red * b * face.getShading(), green * b * face.getShading(), blue * b * face.getShading());
                } else if (!world) this.tessellator.setColor(1, 1, 1);

                this.addFace(world, face, ambientOcclusion, x + boundingBox.minX, y + boundingBox.minY, z + boundingBox.minZ, x + boundingBox.maxX, y + boundingBox.maxY, z + boundingBox.maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }
        this.tessellator = originalTessellator;
    }

    renderCraftingTable(world, block, ambientOcclusion, x, y, z) {
        let texture = this.worldRenderer.minecraft.resources[block.textureName];
        if (!texture) return;

        if (!this.craftingTableTessellator.material.map || this.craftingTableTessellator.material.map.image !== texture) {
            let threeTexture = new THREE.CanvasTexture(texture);
            threeTexture.magFilter = THREE.NearestFilter;
            threeTexture.minFilter = THREE.NearestFilter;
            threeTexture.flipY = false; // Fix texture being upside down
            this.craftingTableTessellator.bindTexture(threeTexture);
        }

        let originalTessellator = this.tessellator;
        this.tessellator = this.craftingTableTessellator;

        let boundingBox = block.getBoundingBox(world, x, y, z);
        let meta = world ? world.getBlockDataAt(x, y, z) : 2; // Default to facing North (2) for GUI

        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];

            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let minX = x + boundingBox.minX;
                let minY = y + boundingBox.minY;
                let minZ = z + boundingBox.minZ;
                let maxX = x + boundingBox.maxX;
                let maxY = y + boundingBox.maxY;
                let maxZ = z + boundingBox.maxZ;

                // Determine texture index
                let textureIndex = 2; // Default side
                if (face === EnumBlockFace.TOP || face === EnumBlockFace.BOTTOM) {
                    textureIndex = 0; // Top/Bottom
                } else {
                    // 0=South, 1=West, 2=North, 3=East
                    let dir = meta & 3;
                    let oppositeDir = (dir + 2) % 4;
                    
                    let faceDir = -1;
                    if (face === EnumBlockFace.SOUTH) faceDir = 0;
                    else if (face === EnumBlockFace.WEST) faceDir = 1;
                    else if (face === EnumBlockFace.NORTH) faceDir = 2;
                    else if (face === EnumBlockFace.EAST) faceDir = 3;

                    if (faceDir === dir || faceDir === oppositeDir) {
                        textureIndex = 1; // Front/Back
                    }
                }

                let spriteCount = 3;
                let spriteWidth = 1 / spriteCount;
                let minU = textureIndex * spriteWidth;
                let maxU = minU + spriteWidth;
                let minV = 0.0;
                let maxV = 1.0;

                // Don't flip V for this texture
                // let tempV = minV;
                // minV = 1.0 - maxV;
                // maxV = 1.0 - tempV;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0;
                let green = (color >> 8 & 255) / 255.0;
                let blue = (color & 255) / 255.0;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(x + face.x, y + face.y, z + face.z);
                    
                    // Visual minimum light level 1
                    if (level < 1) level = 1;

                    let brightness = 0.9 / 15.0 * level + 0.1;
                    let shade = brightness * face.getShading();
                    this.tessellator.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }

        this.tessellator = originalTessellator;
    }


    renderCross(world, block, x, y, z, distSq = 0, textureOverride = null) {
        let textureName = textureOverride;
        if (!textureName) {
            textureName = block.textureName;
            if (textureName && !textureName.startsWith("../../")) {
                textureName = "../../" + textureName;
            }
        }
        let texture = this.worldRenderer.minecraft.resources[textureName];
        if (!texture) return;

        // Get specific tessellator for this foliage texture
        let tessellator = this.getTessellator(textureName);
        if (tessellator.material.side !== THREE.DoubleSide) {
            tessellator.material.side = THREE.DoubleSide;
            tessellator.material.alphaTest = 0.1;
        }

        if (!tessellator.material.map || tessellator.material.map.image !== texture) {
            let threeTexture = new THREE.CanvasTexture(texture);
            threeTexture.magFilter = THREE.NearestFilter;
            threeTexture.minFilter = THREE.NearestFilter;
            threeTexture.flipY = false;
            tessellator.bindTexture(threeTexture);
        }

        let color = block.getColor(world, x, y, z, null);
        let red = (color >> 16 & 0xFF) / 255.0;
        let green = (color >> 8 & 0xFF) / 255.0;
        let blue = (color & 0xFF) / 255.0;

        let level = world === null ? 15 : world.getTotalLightAt(x, y, z);
        
        // Visual minimum light level 1
        if (level < 1) level = 1;

        let brightness = 0.9 / 15.0 * level + 0.1;
        let shade = brightness;
        tessellator.setColor(red * shade, green * shade, blue * shade);

        // Determine sprite count per-file.
        let spriteCount = 1;
        if (block.textureName) {
            const name = block.textureName.toLowerCase();
            if (name.includes("foliage.png")) spriteCount = 21;
            else if (name.includes("deadandsugar")) spriteCount = 2;
            else if (name.includes("desert") || name.includes("sandstuff")) spriteCount = 10;
            else if (name.includes("treestuff.png")) spriteCount = 30;
            else if (name.includes("grasslandfoliage.png")) spriteCount = 5;
            else if (name.includes("tulip") || name.includes("lily") || name.includes("mushroom") || name.includes("sapling") || name.includes("grass_bottom") || name.includes("grass_top") || block.getId() === 59) {
                spriteCount = 1;
            }
        }
        let spriteWidth = 1 / spriteCount;

        // FIX: Inset UVs to prevent bleeding
        const eps = 0.0005;
        let minU = block.textureIndex * spriteWidth + eps;
        let maxU = block.textureIndex * spriteWidth + spriteWidth - eps;
        
        let minV = 0;
        let maxV = 1;

        let minX = x + 0.1;
        let minY = y;
        let minZ = z + 0.1;
        let maxX = x + 0.9;
        let maxY = y + 0.8;
        let maxZ = z + 0.9;

        // Fix: Sugarcane (ID 83) and Double Plants render full block height to stack seamlessly.
        if (block.getId() === 83 || block.getRenderType() === BlockRenderType.DOUBLE_PLANT) {
            maxY = y + 1.0;
            
            // Sugarcane also uses full width
            if (block.getId() === 83) {
                minX = x + 0.0;
                minZ = z + 0.0;
                maxX = x + 1.0;
                maxZ = z + 1.0;
            }
        }

        // Plane 1
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(minX, maxY, minZ, minU, minV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(minX, minY, minZ, minU, maxV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(maxX, minY, maxZ, maxU, maxV);
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(maxX, maxY, maxZ, maxU, minV);

        // Plane 2
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(minX, maxY, maxZ, minU, minV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(minX, minY, maxZ, minU, maxV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(maxX, minY, minZ, maxU, maxV);
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(maxX, maxY, minZ, maxU, minV);
    }

    renderCrop(world, block, x, y, z, distSq, textureOverride, textureIndex = 0, spriteCols = 1) {
        let textureName = textureOverride ? textureOverride : "../../" + block.textureName;
        let texture = this.worldRenderer.minecraft.resources[textureName];
        if (!texture) return;

        let tessellator = this.getTessellator(textureName);
        if (tessellator.material.side !== THREE.DoubleSide) {
            tessellator.material.side = THREE.DoubleSide;
            tessellator.material.alphaTest = 0.1;
        }

        if (!tessellator.material.map || tessellator.material.map.image !== texture) {
            let threeTexture = new THREE.CanvasTexture(texture);
            threeTexture.magFilter = THREE.NearestFilter;
            threeTexture.minFilter = THREE.NearestFilter;
            threeTexture.flipY = false;
            tessellator.bindTexture(threeTexture);
        }

        let color = block.getColor(world, x, y, z, null);
        let red = (color >> 16 & 0xFF) / 255.0;
        let green = (color >> 8 & 0xFF) / 255.0;
        let blue = (color & 0xFF) / 255.0;

        let level = world === null ? 15 : world.getTotalLightAt(x, y, z);
        
        // Visual minimum light level 1
        if (level < 1) level = 1;

        let brightness = 0.9 / 15.0 * level + 0.1;
        tessellator.setColor(red * brightness, green * brightness, blue * brightness);

        let spriteWidth = 1.0 / spriteCols;
        const eps = 0.0005;
        let minU = textureIndex * spriteWidth + eps;
        let maxU = minU + spriteWidth - eps * 2;
        let minV = 0;
        let maxV = 1;
        
        // Bounds
        let minX = x; let maxX = x + 1;
        let minZ = z; let maxZ = z + 1;
        let minY = y; let maxY = y + 1;

        // 1. Cross (X)
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(minX, maxY, minZ, minU, minV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(minX, minY, minZ, minU, maxV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(maxX, minY, maxZ, maxU, maxV);
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(maxX, maxY, maxZ, maxU, minV);

        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(minX, maxY, maxZ, minU, minV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(minX, minY, maxZ, minU, maxV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(maxX, minY, minZ, maxU, maxV);
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(maxX, maxY, minZ, maxU, minV);

        // 2. Hash (#) - 4 Orthogonal Planes at offset 0.25
        let o = 0.25;
        
        // Z planes (Along X axis)
        // Front (Z=0.25)
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(minX, maxY, z + o, minU, minV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(minX, minY, z + o, minU, maxV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(maxX, minY, z + o, maxU, maxV);
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(maxX, maxY, z + o, maxU, minV);
        
        // Back (Z=0.75)
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(minX, maxY, z + 1 - o, minU, minV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(minX, minY, z + 1 - o, minU, maxV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(maxX, minY, z + 1 - o, maxU, maxV);
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(maxX, maxY, z + 1 - o, maxU, minV);

        // X planes (Along Z axis)
        // Left (X=0.25)
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(x + o, maxY, maxZ, minU, minV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(x + o, minY, maxZ, minU, maxV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(x + o, minY, minZ, maxU, maxV);
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(x + o, maxY, minZ, maxU, minV);

        // Right (X=0.75)
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(x + 1 - o, maxY, maxZ, minU, minV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(x + 1 - o, minY, maxZ, minU, maxV);
        tessellator.wavingWeight = 0.0;
        tessellator.addVertexWithUV(x + 1 - o, minY, minZ, maxU, maxV);
        tessellator.wavingWeight = 1.0;
        tessellator.addVertexWithUV(x + 1 - o, maxY, minZ, maxU, minV);
    }

    addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red = 1, green = 1, blue = 1) {
        if (face === EnumBlockFace.BOTTOM) {
            this.addBlockCorner(world, face, ambientOcclusion, maxX, minY, maxZ, maxU, maxV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, minY, minZ, maxU, minV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, minX, minY, minZ, minU, minV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, minX, minY, maxZ, minU, maxV, red, green, blue);
        }
        if (face === EnumBlockFace.TOP) {
            this.addBlockCorner(world, face, ambientOcclusion, minX, maxY, maxZ, minU, minV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, minX, maxY, minZ, minU, maxV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, maxY, minZ, maxU, maxV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, maxY, maxZ, maxU, minV, red, green, blue);
        }
        if (face === EnumBlockFace.NORTH) {
            this.addBlockCorner(world, face, ambientOcclusion, minX, maxY, minZ, minU, minV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, minX, minY, minZ, minU, maxV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, minY, minZ, maxU, maxV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, maxY, minZ, maxU, minV, red, green, blue);
        }
        if (face === EnumBlockFace.SOUTH) {
            this.addBlockCorner(world, face, ambientOcclusion, minX, maxY, maxZ, maxU, minV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, maxY, maxZ, minU, minV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, minY, maxZ, minU, maxV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, minX, minY, maxZ, maxU, maxV, red, green, blue);
        }
        if (face === EnumBlockFace.WEST) {
            this.addBlockCorner(world, face, ambientOcclusion, minX, minY, maxZ, minU, maxV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, minX, minY, minZ, maxU, maxV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, minX, maxY, minZ, maxU, minV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, minX, maxY, maxZ, minU, minV, red, green, blue);
        }
        if (face === EnumBlockFace.EAST) {
            this.addBlockCorner(world, face, ambientOcclusion, maxX, maxY, maxZ, maxU, minV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, maxY, minZ, minU, minV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, minY, minZ, minU, maxV, red, green, blue);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, minY, maxZ, maxU, maxV, red, green, blue);
        }
    }

    addBlockCorner(world, face, ambientOcclusion, x, y, z, u, v, red, green, blue) {
        // Smooth lightning
        if (ambientOcclusion) {
            this.setAverageBrightness(world, face, x, y, z, red, green, blue);
        }

        this.tessellator.addVertexWithUV(x, y, z, u, v);
    }

    setAverageBrightness(world, face, x, y, z, red = 1, green = 1, blue = 1) {
        // Get the average light level of all 4 blocks at this corner
        let lightLevelAtThisCorner = this.getAverageLightLevelAt(world, x, y, z);

        // Visual minimum light level 1
        if (lightLevelAtThisCorner < 1) lightLevelAtThisCorner = 1;

        // Check if the current block is a light source and force full brightness
        // We look up the block at the integer coordinate provided by the renderer
        const blockId = world ? world.getBlockAt(Math.floor(x - face.x * 0.1), Math.floor(y - face.y * 0.1), Math.floor(z - face.z * 0.1)) : 0;
        const currentBlock = Block.getById(blockId);
        if (currentBlock && currentBlock.getLightValue() > 0) {
            lightLevelAtThisCorner = 15;
        }

        if (this.worldRenderer.minecraft.player.activeEffects.has("night_vision")) {
            lightLevelAtThisCorner = 15;
        }

        // Convert light level from [0 - 15] to [0.1 - 1.0]
        let light = lightLevelAtThisCorner / 15.0;
        
        // Apply global brightness setting (exponential curve for natural feel)
        let globalBrightness = this.worldRenderer.minecraft.settings.brightness;
        let brightness = Math.pow(light, 1.5 - globalBrightness);
        brightness = 0.1 + 0.9 * brightness;

        let shading = brightness * face.getShading();

        // Transform brightness of edge
        this.tessellator.setColor(red * shading, green * shading, blue * shading);
    }

    getAverageLightLevelAt(world, x, y, z) {
        if (world === null) {
            return 15;
        }

        let totalLightLevel = 0;
        let totalBlocks = 0;

        // For all blocks around this corner
        for (let offsetX = -1; offsetX <= 0; offsetX++) {
            for (let offsetY = -1; offsetY <= 0; offsetY++) {
                for (let offsetZ = -1; offsetZ <= 0; offsetZ++) {
                    let typeId = world.getBlockAt(x + offsetX, y + offsetY, z + offsetZ);
                    let block = typeId === 0 ? null : Block.getById(typeId);

                    // Does it contain air?
                    if (block === null || !block.isSolid()) {
                        // Sum up the light levels
                        totalLightLevel += world.getTotalLightAt(x + offsetX, y + offsetY, z + offsetZ);
                        totalBlocks++;
                    } else {
                        // Count the block if it's on the same level
                        if (offsetY === 0) {
                            totalBlocks++;
                        }
                    }
                }
            }
        }

        // Calculate the average light level of all surrounding blocks
        return totalBlocks === 0 ? 0 : totalLightLevel / totalBlocks;
    }

    renderTorch(world, block, x, y, z, useLOD) {
        // Thickness of the torch
        let size = 1 / 16;

        let distortX = 0;
        let distortZ = 0;

        // Attach torch at wall
        if (world != null && !useLOD) {
            switch (world.getBlockDataAt(x, y, z)) {
                case 1:
                    distortX = -0.2;
                    break;
                case 2:
                    distortX = 0.2;
                    break;
                case 3:
                    distortZ = -0.2;
                    break;
                case 4:
                    distortZ = 0.2;
                    break;
            }
        }

        // Model type
        let centerX = 0.5 + distortX * 1.5;
        let centerZ = 0.5 + distortZ * 1.5;

        // Lift the torch up
        if (distortX !== 0 || distortZ !== 0) {
            y += 0.2;
        }

        // Vertex mappings
        let minX = x + centerX - size;
        let minY = y;
        let minZ = z + centerZ - size;
        let maxX = x + centerX + size;
        let maxY = y + 10 / 16;
        let maxZ = z + centerZ + size;

        // UV Mapping
        // Sample a centered 2x10 pixel crop from the torch's 16x16 sprite inside the 14x1 sprite sheet.
        // sheet dimensions: width = 14 * 16, height = 16
        let textureIndex = block.getTextureForFace(EnumBlockFace.NORTH);
        const SPRITE_PX = 16;
        const SHEET_COLS = 14;
        const SHEET_W = SPRITE_PX * SHEET_COLS; // 224
        const SHEET_H = 16;
        const spriteWidth = 1.0 / SHEET_COLS;
        const uBase = (textureIndex % SHEET_COLS) * spriteWidth;

        // Use normalized ratios for 2x10 crop inside 16x16 to support high-res packs
        const rW = 2/16;
        const rH = 10/16;
        const rX = (1.0 - rW) / 2; // Center horizontally
        const rY = 0.0; // cy was 0 in old code after -3px offset

        let minU = uBase + rX * spriteWidth;
        let maxU = uBase + (rX + rW) * spriteWidth;
        let minV = rY;
        let maxV = rH;

        // Flip V to match renderer convention
        let tmpV = minV; minV = 1.0 - maxV; maxV = 1.0 - tmpV;

        // Set color with shading
        this.tessellator.setColor(1, 1, 1);

        // Add faces to tessellator
        this.addDistortFace(world, EnumBlockFace.NORTH, false, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, distortX, distortZ);
        this.addDistortFace(world, EnumBlockFace.EAST, false, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, distortX, distortZ);
        this.addDistortFace(world, EnumBlockFace.SOUTH, false, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, distortX, distortZ);
        this.addDistortFace(world, EnumBlockFace.WEST, false, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, distortX, distortZ);

        // --- Use explicit 2x2 crop at (7,8) for the top face so it's NOT just a scaled down full sprite ---
        const rsW = 2/16, rsH = 2/16;
        const rsX = 7/16, rsY = 8/16;

        let sMinU = uBase + rsX * spriteWidth;
        let sMaxU = uBase + (rsX + rsW) * spriteWidth;
        let sMinV = rsY;
        let sMaxV = rsY + rsH;
        // Flip V for renderer
        let tmp2 = sMinV; sMinV = 1.0 - sMaxV; sMaxV = 1.0 - tmp2;

        // Add top face using the 2x2 crop UVs
        this.addFace(world, EnumBlockFace.TOP, false, minX, minY, minZ, maxX, maxY, maxZ, sMinU, sMinV, sMaxU, sMaxV);


    }

    addDistortFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, distortX, distortZ) {
        if (face === EnumBlockFace.NORTH) {
            this.addBlockCorner(world, face, ambientOcclusion, minX, maxY, minZ, minU, minV);
            this.addBlockCorner(world, face, ambientOcclusion, minX + distortX, minY, minZ + distortZ, minU, maxV);
            this.addBlockCorner(world, face, ambientOcclusion, maxX + distortX, minY, minZ + distortZ, maxU, maxV);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, maxY, minZ, maxU, minV);
        }
        if (face === EnumBlockFace.SOUTH) {
            this.addBlockCorner(world, face, ambientOcclusion, minX, maxY, maxZ, maxU, minV);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, maxY, maxZ, minU, minV);
            this.addBlockCorner(world, face, ambientOcclusion, maxX + distortX, minY, maxZ + distortZ, minU, maxV);
            this.addBlockCorner(world, face, ambientOcclusion, minX + distortX, minY, maxZ + distortZ, maxU, maxV);
        }
        if (face === EnumBlockFace.WEST) {
            this.addBlockCorner(world, face, ambientOcclusion, minX + distortX, minY, maxZ + distortZ, minU, maxV);
            this.addBlockCorner(world, face, ambientOcclusion, minX + distortX, minY, minZ + distortZ, maxU, maxV);
            this.addBlockCorner(world, face, ambientOcclusion, minX, maxY, minZ, maxU, minV);
            this.addBlockCorner(world, face, ambientOcclusion, minX, maxY, maxZ, minU, minV);
        }
        if (face === EnumBlockFace.EAST) {
            this.addBlockCorner(world, face, ambientOcclusion, maxX, maxY, maxZ, maxU, minV);
            this.addBlockCorner(world, face, ambientOcclusion, maxX, maxY, minZ, minU, minV);
            this.addBlockCorner(world, face, ambientOcclusion, maxX + distortX, minY, minZ + distortZ, minU, maxV);
            this.addBlockCorner(world, face, ambientOcclusion, maxX + distortX, minY, maxZ + distortZ, maxU, maxV);
        }
    }



    renderBlockInFirstPerson(group, block, brightness) {
        const player = this.worldRenderer.minecraft.player;
        const isEating = (player.itemInUse !== null) || (this.worldRenderer.minecraft.currentScreen && this.worldRenderer.minecraft.currentScreen.constructor.name === "GuiDevTools" && this.worldRenderer.minecraft.devTools.mode === "eating");

        // Collect all utilized tessellators to flush vertices from complex blocks
        const tessellators = [
            this.tessellator, this.foliageTessellator,
            this.craftingTableTessellator, this.doorTessellator, this.furnaceTessellator,
            this.chestTessellator, this.fireTessellator, this.portalTessellator,
            ...this.textureTessellators.values()
        ];

        // Prepare all tessellators
        tessellators.forEach(t => {
            t.setTransparent(block.isTranslucent());
            t.startDrawing();
            t.setColor(1, 1, 1, 1);
        });

        // Ensure default terrain is bound
        this.tessellator.bindTexture(this.worldRenderer.textureTerrain);

        // Perform standard rendering
        this.renderBlock(null, block, false, 0, 0, 0, false, 0, group, brightness, true);

        // Change brightness and draw all utilized tessellators
        for (let tess of tessellators) {
            if (tess.addedVertices === 0) continue;

            tess.transformBrightness(brightness);
            let mesh = tess.draw(group);
            if (!mesh) continue;

            mesh.geometry.center();

            if (block.getRenderType() === BlockRenderType.ITEM) {
                mesh.material.side = THREE.DoubleSide;
                
                const dev = this.worldRenderer.minecraft.devTools;
                const mode = isEating ? "eating" : "item";
                const vals = dev[mode];

                mesh.position.set(vals.x, vals.y, vals.z);
                mesh.rotation.order = 'ZYX';
                mesh.rotation.set(vals.rotationX, vals.rotationY, vals.rotationZ);
                mesh.scale.set(vals.scale, vals.scale, vals.scale);
            } else if (block.getRenderType() === BlockRenderType.MAP) {
                mesh.material.side = THREE.DoubleSide;
                
                // Position Map centered relative to parent group
                mesh.position.set(0, 0, 0);
                
                // Rotate to face camera
                mesh.rotation.set(0, Math.PI, 0); 

                // Scale to fill view nicely
                mesh.scale.set(18, 18, 18);
            } else {
                const dev = this.worldRenderer.minecraft.devTools;
                const mode = isEating ? "eating" : "block";
                const vals = dev[mode];

                mesh.position.set(vals.x, vals.y, vals.z);
                mesh.rotation.order = 'ZYX';
                mesh.rotation.set(vals.rotationX, vals.rotationY, vals.rotationZ);
                mesh.scale.set(vals.scale, vals.scale, vals.scale);
            }
        }
    }

    renderGuiBlock(group, block, x, y, size, brightness, force3D = false) {
        const type = block.getRenderType();
        const id = block.getId();

        // Check if the block should be rendered as a 2D texture (sprite) in GUI
        const force2D = !force3D && (
            type === BlockRenderType.CROSS ||
            type === BlockRenderType.TORCH ||
            type === BlockRenderType.LADDER ||
            type === BlockRenderType.RAIL ||
            type === BlockRenderType.PAINTING ||
            type === BlockRenderType.TRAPDOOR ||
            type === BlockRenderType.ITEM ||
            type === BlockRenderType.MAP ||
            type === BlockRenderType.DOUBLE_PLANT ||
            type === BlockRenderType.LEVER ||
            id === 33 || // Dead bush
            id === 83    // Sugar cane
        );

        if (force2D) {
            // Use 0, 0 because the parent group is already positioned at x, -y by the ItemRenderer
            const itemGroup = new THREE.Group();
            this.renderFlatItem(block, 0, 0, -10, itemGroup, brightness, size);
            group.add(itemGroup);
            return;
        }

        // --- 3D GUI Rendering for standard blocks ---

        // Ensure any custom tessellator utilized by renderBlock is initialized and flushed
        if (block.textureName) {
            this.getTessellator(block.textureName);
        }

        // Collect all possible tessellators to flush vertices from complex blocks
        const tessellators = [
            this.tessellator, this.foliageTessellator,
            this.craftingTableTessellator, this.doorTessellator, this.furnaceTessellator,
            this.chestTessellator, this.fireTessellator, this.portalTessellator
        ];
        
        this.textureTessellators.forEach(t => tessellators.push(t));

        // Prepare all tessellators for this pass
        tessellators.forEach(t => {
            t.setTransparent(block.isTranslucent());
            t.startDrawing();
            // Reset color/brightness to white
            t.setColor(1, 1, 1, 1);
        });

        // Ensure default terrain is bound
        this.tessellator.bindTexture(this.worldRenderer.textureTerrain);

        // Perform standard rendering into a temporary group to catch meshes/models
        const tempGroup = new THREE.Group();
        this.renderBlock(null, block, false, 0, 0, 0, false, 0, tempGroup, brightness, force3D);

        // Flush data from all tessellators that were utilized during renderBlock
        tessellators.forEach(t => {
            if (t.addedVertices > 0) {
                t.transformBrightness(brightness);
                t.draw(tempGroup);
            }
        });

        // Calculate combined bounding box of all parts to center the block correctly as a unit
        const combinedBox = new THREE.Box3().setFromObject(tempGroup);
        const center = new THREE.Vector3();
        combinedBox.getCenter(center);

        // Apply GUI transformations (rotation, position, scale) to all children (meshes and models)
        tempGroup.children.forEach(child => {
            // Apply 3D tilt for blocks (showing more side/front for better recognition)
            child.rotation.x = MathHelper.toRadians(30);
            child.rotation.y = MathHelper.toRadians(45);
            child.rotation.z = 0;

            // Adjust scale to fit the slot nicely
            const s = size * 0.9823;
            child.scale.set(s, s, s);

            // Offset child relative to its own center so the group as a whole is centered.
            // Nudge left (0.20 units) and up (0.09 units) to correct the visual bias of rotated blocks in slots.
            child.position.x -= (center.x + 0.20);
            child.position.y -= (center.y - 0.09);
            child.position.z -= center.z;
            child.position.multiplyScalar(s);
            
            // Depth offset
            child.position.z -= 10;
        });

        // Transfer results to the actual target group
        while (tempGroup.children.length > 0) {
            group.add(tempGroup.children[0]);
        }
    }

    renderBed(world, block, ambientOcclusion, x, y, z, group) {
        if (!group) {
            this.renderBedTraditional(world, block, ambientOcclusion, x, y, z);
            return;
        }

        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        let isHead = (meta & 8) !== 0;
        let dir = meta & 3;

        // Only render from the foot part to avoid double rendering
        if (isHead) return;

        if (this.bedModel) {
            let model = this.bedModel.clone();
            
            // Adjust position: foot block is at x, y, z. Bed model is 2 blocks long.
            model.position.set(x + 0.5, y, z + 0.5);
            
            // Apply rotation based on metadata
            // Direction: 0=S, 1=W, 2=N, 3=E
            let rotationY = 0;
            if (dir === 0) { // South (+Z)
                rotationY = 0;
                model.position.z += 0.5;
            } else if (dir === 1) { // West (-X)
                rotationY = Math.PI / 2;
                model.position.x -= 0.5;
            } else if (dir === 2) { // North (-Z)
                rotationY = Math.PI;
                model.position.z -= 0.5;
            } else if (dir === 3) { // East (+X)
                rotationY = -Math.PI / 2;
                model.position.x += 0.5;
            }
            model.rotation.y = rotationY;

            // Apply lighting (Use light above bed for better results, boost min brightness)
            let brightness = world ? Math.max(world.getLightBrightness(x, y + 1, z), 0.4) : 1.0;
            model.traverse(child => {
                if (child.isMesh) {
                    // Clone material for per-instance lighting
                    child.material = child.material.clone();
                    child.material.color.setScalar(brightness);
                }
            });

            group.add(model);
        } else {
            this.renderBedTraditional(world, block, ambientOcclusion, x, y, z);
        }
    }

    renderRail(world, block, x, y, z) {
        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        const id = block.getId();
        
        let isPoweredOn = (id === 159);
        let isPoweredOff = (id === 158);
        let isCurved = meta >= 6;
        
        let textureName = "../../items (1).png";
        let textureIndex = 32;

        if (isCurved) textureIndex = 33;
        else if (isPoweredOn) textureIndex = 34;
        else if (isPoweredOff) textureIndex = 35;
        
        let tessellator = this.getTessellator(textureName);
        this.bindCustomTexture(tessellator, textureName);
        
        let originalTessellator = this.tessellator;
        this.tessellator = tessellator;

        let level = world ? world.getTotalLightAt(x, y, z) : 15;
        let brightness = 0.9 / 15.0 * Math.max(1, level) + 0.1;
        this.tessellator.setColor(brightness, brightness, brightness);

        let yOffset = 0.01; 
        let x0 = x, x1 = x + 1;
        let y0 = y + yOffset;
        let z0 = z, z1 = z + 1;

        // UVs from items (1).png sheet
        let spriteCols = 37;
        let spriteWidth = 1.0 / spriteCols;
        let u0 = textureIndex * spriteWidth;
        let u1 = u0 + spriteWidth;
        let v0 = 0, v1 = 1;

        // Handle Slopes (Meta 2-5)
        // 2: Asc East, 3: Asc West, 4: Asc North, 5: Asc South
        if (meta === 2) { // Ascending East (+X)
            this.tessellator.addVertexWithUV(x0, y0, z1, u0, v1);
            this.tessellator.addVertexWithUV(x0, y0, z0, u0, v0);
            this.tessellator.addVertexWithUV(x1, y0 + 1, z0, u1, v0);
            this.tessellator.addVertexWithUV(x1, y0 + 1, z1, u1, v1);
        } else if (meta === 3) { // Ascending West (-X)
            this.tessellator.addVertexWithUV(x1, y0, z0, u1, v0);
            this.tessellator.addVertexWithUV(x1, y0, z1, u1, v1);
            this.tessellator.addVertexWithUV(x0, y0 + 1, z1, u0, v1);
            this.tessellator.addVertexWithUV(x0, y0 + 1, z0, u0, v0);
        } else if (meta === 4) { // Ascending North (-Z)
            this.tessellator.addVertexWithUV(x1, y0, z1, u1, v1);
            this.tessellator.addVertexWithUV(x0, y0, z1, u0, v1);
            this.tessellator.addVertexWithUV(x0, y0 + 1, z0, u0, v0);
            this.tessellator.addVertexWithUV(x1, y0 + 1, z0, u1, v0);
        } else if (meta === 5) { // Ascending South (+Z)
            this.tessellator.addVertexWithUV(x0, y0, z0, u0, v0);
            this.tessellator.addVertexWithUV(x1, y0, z0, u1, v0);
            this.tessellator.addVertexWithUV(x1, y0 + 1, z1, u1, v1);
            this.tessellator.addVertexWithUV(x0, y0 + 1, z1, u0, v1);
        }
        // Flat Straight
        else if (meta === 0) { // N-S
            this.tessellator.addVertexWithUV(x0, y0, z1, u0, v1);
            this.tessellator.addVertexWithUV(x0, y0, z0, u0, v0);
            this.tessellator.addVertexWithUV(x1, y0, z0, u1, v0);
            this.tessellator.addVertexWithUV(x1, y0, z1, u1, v1);
        } else if (meta === 1) { // E-W
            this.tessellator.addVertexWithUV(x0, y0, z0, u0, v1);
            this.tessellator.addVertexWithUV(x1, y0, z0, u0, v0);
            this.tessellator.addVertexWithUV(x1, y0, z1, u1, v0);
            this.tessellator.addVertexWithUV(x0, y0, z1, u1, v1);
        } 
        // Flat Curved
        else if (meta === 6) { // S-E
            this.tessellator.addVertexWithUV(x0, y0, z1, u0, v1);
            this.tessellator.addVertexWithUV(x0, y0, z0, u0, v0);
            this.tessellator.addVertexWithUV(x1, y0, z0, u1, v0);
            this.tessellator.addVertexWithUV(x1, y0, z1, u1, v1);
        } else if (meta === 7) { // S-W
            this.tessellator.addVertexWithUV(x0, y0, z0, u0, v1);
            this.tessellator.addVertexWithUV(x1, y0, z0, u0, v0);
            this.tessellator.addVertexWithUV(x1, y0, z1, u1, v0);
            this.tessellator.addVertexWithUV(x0, y0, z1, u1, v1);
        } else if (meta === 8) { // N-W
            this.tessellator.addVertexWithUV(x1, y0, z0, u0, v1);
            this.tessellator.addVertexWithUV(x1, y0, z1, u0, v0);
            this.tessellator.addVertexWithUV(x0, y0, z1, u1, v0);
            this.tessellator.addVertexWithUV(x0, y0, z0, u1, v1);
        } else if (meta === 9) { // N-E
            this.tessellator.addVertexWithUV(x1, y0, z1, u0, v1);
            this.tessellator.addVertexWithUV(x0, y0, z1, u0, v0);
            this.tessellator.addVertexWithUV(x0, y0, z0, u1, v0);
            this.tessellator.addVertexWithUV(x1, y0, z0, u1, v1);
        }

        this.tessellator = originalTessellator;
    }

    renderBedTraditional(world, block, ambientOcclusion, x, y, z) {
        let meta = world ? world.getBlockDataAt(x, y, z) : 0;
        let isHead = (meta & 8) !== 0;
        let dir = meta & 3;

        let originalTessellator = this.tessellator;
        let tess = this.getTessellator("../../bed.png");
        this.bindCustomTexture(tess, "../../bed.png");
        this.tessellator = tess;

        const u = 0.25, v = 0.5;
        let bodyMinY = y + 0.1875, bodyMaxY = y + 0.5625;

        for (let face of EnumBlockFace.values()) {
            if (world !== null && face === EnumBlockFace.BOTTOM) continue;
            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                let uIdx = 0, vIdx = 0;
                if (face === EnumBlockFace.TOP) { uIdx = isHead ? 0 : 1; vIdx = 0; }
                else if (face === EnumBlockFace.BOTTOM) { uIdx = 2; vIdx = 1; }
                else {
                    if (isHead) {
                        if ((dir === 0 && face === EnumBlockFace.NORTH) || (dir === 1 && face === EnumBlockFace.EAST) || (dir === 2 && face === EnumBlockFace.SOUTH) || (dir === 3 && face === EnumBlockFace.WEST)) continue;
                        uIdx = ((dir === 0 && face === EnumBlockFace.SOUTH) || (dir === 1 && face === EnumBlockFace.WEST) || (dir === 2 && face === EnumBlockFace.NORTH) || (dir === 3 && face === EnumBlockFace.EAST)) ? 0 : 2;
                        vIdx = ((dir === 0 && face === EnumBlockFace.SOUTH) || (dir === 1 && face === EnumBlockFace.WEST) || (dir === 2 && face === EnumBlockFace.NORTH) || (dir === 3 && face === EnumBlockFace.EAST)) ? 1 : 0;
                    } else {
                        if ((dir === 0 && face === EnumBlockFace.SOUTH) || (dir === 1 && face === EnumBlockFace.WEST) || (dir === 2 && face === EnumBlockFace.NORTH) || (dir === 3 && face === EnumBlockFace.EAST)) continue;
                        uIdx = ((dir === 0 && face === EnumBlockFace.NORTH) || (dir === 1 && face === EnumBlockFace.EAST) || (dir === 2 && face === EnumBlockFace.SOUTH) || (dir === 3 && face === EnumBlockFace.WEST)) ? 1 : 3;
                        vIdx = ((dir === 0 && face === EnumBlockFace.NORTH) || (dir === 1 && face === EnumBlockFace.EAST) || (dir === 2 && face === EnumBlockFace.SOUTH) || (dir === 3 && face === EnumBlockFace.WEST)) ? 1 : 0;
                    }
                }
                let minU = uIdx * u, maxU = minU + u, minV = vIdx * v, maxV = minV + v;
                let tempV = minV; minV = 1.0 - maxV; maxV = 1.0 - tempV;
                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(x + face.x, y + face.y, z + face.z);
                    let b = 0.9 / 15.0 * Math.max(1, level) + 0.1;
                    let shade = b * face.getShading();
                    this.tessellator.setColor(shade, shade, shade);
                }
                this.addFace(world, face, ambientOcclusion, x, bodyMinY, z, x + 1, bodyMaxY, z + 1, minU, minV, maxU, maxV);
            }
        }
        this.tessellator = originalTessellator;
    }

    renderChest(world, block, ambientOcclusion, x, y, z) {
        // Prefer a THREE texture (created via minecraft helper) to avoid comparing raw Image objects
        let threeTexture = null;
        try {
            threeTexture = this.worldRenderer.minecraft.getThreeTexture(block.textureName);
        } catch (e) {
            threeTexture = null;
        }
        // Fallback: try lookup without path if stored under filename key
        if (!threeTexture && block.textureName.includes('/')) {
            const parts = block.textureName.split('/');
            threeTexture = this.worldRenderer.minecraft.getThreeTexture(parts[parts.length - 1]);
        }
        if (!threeTexture) {
            // Last resort: try raw image resource and wrap it (keeps encapsulation local)
            const img = this.worldRenderer.minecraft.resources[block.textureName];
            if (!img) return;
            threeTexture = new THREE.CanvasTexture(img);
            threeTexture.magFilter = THREE.NearestFilter;
            threeTexture.minFilter = THREE.NearestFilter;
            threeTexture.flipY = false;
        }

        // Only rebind when needed
        if (!this.chestTessellator.material.map || this.chestTessellator.material.map !== threeTexture) {
            threeTexture.magFilter = THREE.NearestFilter;
            threeTexture.minFilter = THREE.NearestFilter;
            threeTexture.flipY = false;
            this.chestTessellator.bindTexture(threeTexture);
        }

        let originalTessellator = this.tessellator;
        this.tessellator = this.chestTessellator;

        let boundingBox = block.getBoundingBox(world, x, y, z);

        // Check for adjacent chests
        let adjacentN = world ? world.getBlockAt(x, y, z - 1) === block.getId() : false;
        let adjacentS = world ? world.getBlockAt(x, y, z + 1) === block.getId() : false;
        let adjacentW = world ? world.getBlockAt(x - 1, y, z) === block.getId() : false;
        let adjacentE = world ? world.getBlockAt(x + 1, y, z) === block.getId() : false;

        // chest sprite sheet has 3 columns: 0=front,1=sides,2=top
        let spriteCount = 3;
        let spriteWidth = 1 / spriteCount;

        const eps = 0.0005;

        let values = EnumBlockFace.values();
        for (let i = 0; i < values.length; i++) {
            let face = values[i];

            if (world === null || block.shouldRenderFace(world, x, y, z, face)) {
                
                // Skip internal faces for double chest
                if (face === EnumBlockFace.NORTH && adjacentN) continue;
                if (face === EnumBlockFace.SOUTH && adjacentS) continue;
                if (face === EnumBlockFace.WEST && adjacentW) continue;
                if (face === EnumBlockFace.EAST && adjacentE) continue;

                let minX = x + boundingBox.minX;
                let minY = y + boundingBox.minY;
                let minZ = z + boundingBox.minZ;
                let maxX = x + boundingBox.maxX;
                let maxY = y + boundingBox.maxY;
                let maxZ = z + boundingBox.maxZ;

                // Determine texture index for chest: top/bottom->2, front->0, sides->1
                let textureIndex = 1;
                if (face === EnumBlockFace.TOP || face === EnumBlockFace.BOTTOM) {
                    textureIndex = 2;
                } else {
                    // attempt to use block meta orientation if available (0..3)
                    let meta = world ? world.getBlockDataAt(x, y, z) : 0;
                    let dir = meta & 3;
                    // Map front to one face (use same mapping as doors/furnace code)
                    let isFront = false;
                    if (dir === 0 && face === EnumBlockFace.SOUTH) isFront = true;
                    else if (dir === 1 && face === EnumBlockFace.WEST) isFront = true;
                    else if (dir === 2 && face === EnumBlockFace.NORTH) isFront = true;
                    else if (dir === 3 && face === EnumBlockFace.EAST) isFront = true;
                    
                    if (isFront) textureIndex = 0;
                }

                let minU = textureIndex * spriteWidth + eps;
                let maxU = (textureIndex + 1) * spriteWidth - eps;
                let minV = 0.0;
                let maxV = 1.0;

                // Flip V for renderer
                let tempV = minV;
                minV = 1.0 - maxV; 
                maxV = 1.0 - tempV;

                let color = block.getColor(world, x, y, z, face);
                let red = (color >> 16 & 255) / 255.0;
                let green = (color >> 8 & 255) / 255.0;
                let blue = (color & 255) / 255.0;

                if (!ambientOcclusion) {
                    let level = world === null ? 15 : world.getTotalLightAt(minX + face.x, minY + face.y, minZ + face.z);
                    
                    // Visual minimum light level 1
                    if (level < 1) level = 1;

                    let brightness = 0.9 / 15.0 * level + 0.1;

                    // Apply global brightness setting
                    let globalBrightness = this.worldRenderer.minecraft.settings.brightness;
                    brightness = brightness + (1.0 - brightness) * globalBrightness;

                    let shade = brightness * face.getShading();
                    this.tessellator.setColor(red * shade, green * shade, blue * shade);
                }

                this.addFace(world, face, ambientOcclusion, minX, minY, minZ, maxX, maxY, maxZ, minU, minV, maxU, maxV, red, green, blue);
            }
        }

        this.tessellator = originalTessellator;
    }

    renderFlatItem(block, x, y, z, group, brightness = 1.0, size = 1.0) {
        let textureImage;
        let textureIndex = 0;
        let textureCols = 1;
        let textureRows = 1;
        let color = 0xffffff;

        const type = block.getRenderType();
        const id = block.getId();

        // 1. Determine Texture, Index, and Color (logic ported from Gui.js)
        let textureInfo = block.getTextureForFace(EnumBlockFace.NORTH);

        if (typeof textureInfo === 'object' && textureInfo.type === 'custom') {
            textureImage = this.worldRenderer.minecraft.resources[textureInfo.name];
            textureIndex = textureInfo.index || 0;
            textureCols = textureInfo.cols || 1;
            textureRows = textureInfo.rows || 1;

            if (type === BlockRenderType.CROSS || type === BlockRenderType.DOUBLE_PLANT) {
                color = block.getColor(null, 0, 0, 0, null);
            }
        } else if (block.textureWidth > 0 && block.textureHeight > 0) {
            textureImage = this.worldRenderer.minecraft.resources[block.textureName] || this.worldRenderer.minecraft.resources["../../" + block.textureName] || this.worldRenderer.minecraft.resources[block.textureName.replace(/^\.?\.?\/+/, '')];
            textureCols = Math.floor(block.textureWidth / 16);
            textureRows = Math.floor(block.textureHeight / 16);
            textureIndex = block.textureIndex || 0;
        } else if (type === BlockRenderType.ORE || type === BlockRenderType.MINERAL) {
            let path = block.textureName;
            if (path && !path.startsWith("../../")) path = "../../" + path;
            textureImage = this.worldRenderer.minecraft.resources[path] || this.worldRenderer.minecraft.resources[block.textureName];
            textureIndex = block.textureIndex || 0;
            textureCols = 1;
            if (path && path.includes("orestuff.png")) textureCols = 14;
            else if (path && path.includes("stonesheet.png")) textureCols = 8;
            else if (path && path.includes("nether.png")) textureCols = 5;
            else if (path && path.includes("magma")) textureCols = 3;
            else if (textureImage && textureImage.width > textureImage.height) textureCols = Math.floor(textureImage.width / textureImage.height);
            textureRows = 1;
        } else if (type === BlockRenderType.CROSS || type === BlockRenderType.DOUBLE_PLANT) {
            let path = block.textureName;
            if (path && !path.startsWith("../../")) path = "../../" + path;
            textureImage = this.worldRenderer.minecraft.resources[path] || this.worldRenderer.minecraft.resources[block.textureName];
            textureIndex = block.textureIndex;
            
            if (path && path.includes("foliage.png")) {
                textureCols = 21;
            } else {
                textureCols = (type === BlockRenderType.DOUBLE_PLANT) ? 1 : 3;
                if (block.textureName && type === BlockRenderType.CROSS) {
                    const name = block.textureName.toLowerCase();
                    if (name.includes("deadandsugar")) textureCols = 2;
                    else if (name.includes("desert") || name.includes("sandstuff")) textureCols = 10;
                    else if (name.includes("tulip") || name.includes("lily") || name.includes("mushroom") || name.includes("sapling") || name.includes("wheat_stage")) textureCols = 1;
                }
            }
            color = block.getColor(null, 0, 0, 0, null);
        } else if (type === BlockRenderType.PAINTING) {
            textureImage = this.worldRenderer.minecraft.resources[block.textureName];
            textureCols = 1;
        } else if (type === BlockRenderType.MAP) {
            // Use the standard 2D map icon from tools (1).png for icons
            textureImage = this.worldRenderer.minecraft.resources[block.textureName];
            textureIndex = block.textureIndex !== undefined ? block.textureIndex : 40;
            textureCols = 43; // tools (1).png has 43 cols
        } else if (type === BlockRenderType.BED) {
            textureImage = this.worldRenderer.minecraft.resources["../../bed.png"];
            textureIndex = 1; // Use foot top
            textureCols = 4;
            textureRows = 2;
        } else if (type === BlockRenderType.RAIL) {
            textureImage = this.worldRenderer.minecraft.resources["../../items (1).png"];
            const id = block.getId();
            if (id === 159) textureIndex = 34;
            else if (id === 158) textureIndex = 35;
            else textureIndex = 32;
            textureCols = 37;
        } else if (type === BlockRenderType.LADDER) {
            let path = block.textureName || "../../items (1).png";
            if (path && !path.startsWith("../../")) path = "../../" + path;
            textureImage = this.worldRenderer.minecraft.resources[path] || this.worldRenderer.minecraft.resources[block.textureName];
            textureIndex = block.textureIndex !== undefined ? block.textureIndex : 36;
            textureCols = block.cols || 37;
        } else if (type === BlockRenderType.TORCH) {
            textureImage = this.worldRenderer.minecraft.resources["../../blocks.png"];
            textureIndex = block.getTextureForFace(EnumBlockFace.NORTH);
            textureCols = 14;
        } else if (type === BlockRenderType.DOUBLE_PLANT) {
            let path = block.bottomTexture;
            if (path && !path.startsWith("../../")) path = "../../" + path;
            textureImage = this.worldRenderer.minecraft.resources[path] || this.worldRenderer.minecraft.resources[block.bottomTexture];
            textureCols = 1;
        } else if (type === BlockRenderType.TRAPDOOR) {
            textureImage = this.worldRenderer.minecraft.resources[block.textureName];
            textureIndex = block.textureIndex || 0;
            textureCols = 6;
        } else if (type === BlockRenderType.LEVER) {
            textureImage = this.worldRenderer.minecraft.resources[block.textureName];
            textureIndex = 0;
            textureCols = 1;
        } else if (type === BlockRenderType.ITEM) {
            let textureName = block.textureName;
            textureIndex = block.textureIndex !== undefined ? block.textureIndex : 0;
            textureCols = 1;

            if (textureName === "../../tools (1).png") {
                textureCols = 43;
            } else if (textureName === "../../items (1).png") {
                textureCols = 37;
            } else if (textureName === "../../farming.png") {
                textureCols = 20;
            } else if (textureName === "../../food.png") {
                textureCols = 18;
            } else if (textureName === "../../beetroot (1).png") {
                textureCols = 7;
            } else if (textureName === "../../foliage.png" || textureName === "foliage.png") {
                textureCols = 21;
            } else if (textureName && textureName.includes("dye.png")) {
                textureCols = 16;
            } else if (textureName && textureName.includes("endstuff.png")) {
                textureCols = 7;
            }

            // Handle bow animation in GUI
            if (id === 261 && this.worldRenderer.minecraft.bowPullDuration > 0) {
                let duration = this.worldRenderer.minecraft.bowPullDuration;
                if (duration >= 16) textureName = "../../bowpull3.png";
                else if (duration >= 8) textureName = "../../bowpull2.png";
                else textureName = "../../bowpull1.png";
                textureIndex = 0;
                textureCols = 1;
            }
            textureImage = this.worldRenderer.minecraft.resources[textureName];
        } else {
            // Handle custom objects vs atlas indices
            let textureInfo = block.getTextureForFace(EnumBlockFace.NORTH);
            if (typeof textureInfo === 'object' && textureInfo.type === 'custom') {
                textureImage = this.worldRenderer.minecraft.resources[textureInfo.name];
                textureIndex = textureInfo.index || 0;
                textureCols = textureInfo.cols || 1;
                textureRows = textureInfo.rows || 1;
            } else {
                textureImage = this.worldRenderer.minecraft.resources["../../blocks.png"];
                textureIndex = textureInfo;
                textureCols = 14;
                textureRows = 1;
            }
        }

        if (!textureImage) return;

        // 2. Create and configure the Three.js texture
        let threeTexture = new THREE.CanvasTexture(textureImage);
        threeTexture.magFilter = THREE.NearestFilter;
        threeTexture.minFilter = THREE.NearestFilter;
        threeTexture.flipY = true; // Flips correctly for PlaneGeometry

        // Calculate and set UV offsets/repeats
        const u = (textureIndex % textureCols) / textureCols;
        const v = (Math.floor(textureIndex / textureCols)) / textureRows; // Flipped mapping for three.js
        threeTexture.offset.set(u, v);
        threeTexture.repeat.set(1 / textureCols, 1 / textureRows);

        // 3. Create material and mesh
        let material = new THREE.MeshBasicMaterial({
            map: threeTexture,
            transparent: true,
            alphaTest: 0.1,
            side: THREE.DoubleSide
        });

        // Apply tint color and brightness
        const r = (color >> 16 & 255) / 255.0;
        const g = (color >> 8 & 255) / 255.0;
        const b = (color & 255) / 255.0;
        material.color.setRGB(r * brightness, g * brightness, b * brightness);

        // Use a plane scaled to the requested GUI size
        // Use 1.6x scale for 2D sprites to ensure they fill the slots appropriately
        // Shrunk by another 6% (1.52 * 0.94 ≈ 1.4288)
        let geometry = new THREE.PlaneGeometry(1, 1);
        let mesh = new THREE.Mesh(geometry, material);
        // Nudge up by 0.09 units as requested
        mesh.position.set(x, y + 0.09, z);
        mesh.scale.set(size * 1.4288, size * 1.4288, size * 1.4288);
        
        if (group) group.add(mesh);
    }
} 