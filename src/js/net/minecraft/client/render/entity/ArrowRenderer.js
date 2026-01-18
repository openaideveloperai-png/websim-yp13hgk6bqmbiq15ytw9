import EntityRenderer from "./EntityRenderer.js";
import * as THREE from "three";
import MathHelper from "../../../util/MathHelper.js";

export default class ArrowRenderer extends EntityRenderer {

    constructor(worldRenderer) {
        super(null);
        this.worldRenderer = worldRenderer;
        
        // Use a persistent mesh for the arrow sprite (a plane that rotates to point)
        const geometry = new THREE.PlaneGeometry(0.5, 0.5);
        const texture = worldRenderer.minecraft.getThreeTexture("../../arrow.png");
        
        if (texture) {
            texture.magFilter = THREE.NearestFilter;
            texture.minFilter = THREE.NearestFilter;
        }

        const material = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            alphaTest: 0.5,
            side: THREE.DoubleSide
        });

        this.mesh = new THREE.Mesh(geometry, material);
        // Standard arrow texture is diagonal. Rotate it to point forward along local Y.
        this.mesh.rotation.z = -Math.PI / 4; 
        
        this.group.add(this.mesh);
    }

    render(entity, partialTicks) {
        // Update texture if resource changed (e.g. resource pack applied)
        const currentRes = this.worldRenderer.minecraft.resources["../../arrow.png"];
        if (this.mesh && this.mesh.material && this.mesh.material.map && this.mesh.material.map.image !== currentRes) {
            const newTex = this.worldRenderer.minecraft.getThreeTexture("../../arrow.png");
            if (newTex) {
                newTex.magFilter = THREE.NearestFilter;
                newTex.minFilter = THREE.NearestFilter;
                this.mesh.material.map = newTex;
                this.mesh.material.needsUpdate = true;
            }
        }

        // Position
        let x = entity.prevX + (entity.x - entity.prevX) * partialTicks;
        let y = entity.prevY + (entity.y - entity.prevY) * partialTicks;
        let z = entity.prevZ + (entity.z - entity.prevZ) * partialTicks;
        this.group.position.set(x, y, z);

        // Calculate motion vector for orientation
        let mx = entity.motionX;
        let my = entity.motionY;
        let mz = entity.motionZ;
        
        if (mx*mx + my*my + mz*mz > 0.001) {
            // Point towards motion
            let dir = new THREE.Vector3(mx, my, mz).normalize();
            
            // Align local Y axis of the mesh with the direction of travel
            // This ensures the "point" of the arrow texture faces forward
            let up = new THREE.Vector3(0, 1, 0);
            if (Math.abs(dir.y) > 0.99) up.set(1, 0, 0);
            
            this.group.lookAt(x + dir.x, y + dir.y, z + dir.z);
            this.group.rotateX(Math.PI / 2); // Correct plane orientation
        }
        
        // Visible always
        this.group.visible = true;
    }
}
