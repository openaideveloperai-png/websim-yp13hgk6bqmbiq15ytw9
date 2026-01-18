import BlockRenderer from "./BlockRenderer.js";
import EntityRenderManager from "./entity/EntityRenderManager.js";
import MathHelper from "../../util/MathHelper.js";
import Block from "../world/block/Block.js";
import Tessellator from "./Tessellator.js";
import ChunkSection from "../world/ChunkSection.js";
import Random from "../../util/Random.js";
import Vector3 from "../../util/Vector3.js";
import * as THREE from "three";
import { BlockRegistry } from "../world/block/BlockRegistry.js";
import { Water } from 'three/addons/objects/Water.js';

export default class WorldRenderer {

    static THIRD_PERSON_DISTANCE = 4;

    constructor(minecraft, window) {
        this.minecraft = minecraft;
        this.window = window;
        this.chunkSectionUpdateQueue = [];

        // expose THREE reference so other modules can reuse if needed
        this.THREE = THREE;

        this.tessellator = new Tessellator();

        // Load terrain texture
        this.textureTerrain = minecraft.getThreeTexture('../../blocks.png');
        this.textureTerrain.magFilter = THREE.NearestFilter;
        this.textureTerrain.minFilter = THREE.NearestFilter;
        // Fix: blocks.png spritesheet is upside-down, disable automatic vertical flip so UVs match sprite layout
        if (this.textureTerrain) this.textureTerrain.flipY = false;

        // Load sun texture
        this.textureSun = minecraft.getThreeTexture('terrain/sun.png');
        this.textureSun.magFilter = THREE.NearestFilter;
        this.textureSun.minFilter = THREE.NearestFilter;

        // Load moon texture
        this.textureMoon = minecraft.getThreeTexture('terrain/moon.png');
        this.textureMoon.magFilter = THREE.NearestFilter;
        this.textureMoon.minFilter = THREE.NearestFilter;

        // Load break animation texture
        this.textureBreakAnimation = minecraft.getThreeTexture('../../breakanimation.png');
        this.textureBreakAnimation.magFilter = THREE.NearestFilter;
        this.textureBreakAnimation.minFilter = THREE.NearestFilter;
        this.textureBreakAnimation.wrapS = THREE.RepeatWrapping;
        
        // The break animation sheet contains 6 frames. Pre-configure repeat so
        // we only need to update offset.x per frame. Use the stored frame count.
        this._breakAnimationFrameCount = 6;
        this.textureBreakAnimation.repeat.set(1 / this._breakAnimationFrameCount, 1);

        // Load water flow texture (standardized asset name from project_assets)
        this.textureWaterFlow = minecraft.getThreeTexture('../../water_flow (4).png');
        if (this.textureWaterFlow) {
            this.textureWaterFlow.magFilter = THREE.NearestFilter;
            this.textureWaterFlow.minFilter = THREE.NearestFilter;
            this.textureWaterFlow.wrapS = THREE.RepeatWrapping;
            this.textureWaterFlow.wrapT = THREE.RepeatWrapping;
            this.textureWaterFlow.flipY = false;
            // 32 frames vertical strip
            this.textureWaterFlow.repeat.set(1, 1 / 32);
        }

        // Load cloud texture
        this.textureClouds = minecraft.getThreeTexture('../../clouds.png');
        if (this.textureClouds) {
            this.textureClouds.magFilter = THREE.NearestFilter;
            this.textureClouds.minFilter = THREE.NearestFilter;
            this.textureClouds.wrapS = THREE.RepeatWrapping;
            this.textureClouds.wrapT = THREE.RepeatWrapping;
        }

        // Load portal texture
        this.texturePortal = minecraft.getThreeTexture('../../nether_portal.png');
        if (this.texturePortal) {
            this.texturePortal.magFilter = THREE.NearestFilter;
            this.texturePortal.minFilter = THREE.NearestFilter;
            this.texturePortal.wrapS = THREE.RepeatWrapping;
            this.texturePortal.wrapT = THREE.RepeatWrapping;
            // 32 frames vertical
            this.texturePortal.repeat.set(1, 1/32);
        }

        // Cloud state
        this.cloudWidth = 1;

        // Map for active spawner internal mobs
        this.spawnerMobEntities = new Map();

        // Block Renderer
        this.blockRenderer = new BlockRenderer(this);

        // Entity render manager
        this.entityRenderManager = new EntityRenderManager(this);

        this.equippedProgress = 0;
        this.prevEquippedProgress = 0;
        this.itemToRender = 0;

        this.prevFogBrightness = 0;
        this.fogBrightness = 0;

        this.flushRebuild = false;

        this.rainParams = {
            count: 20000,
            speed: 1.2,
            windX: 0.1,
            windZ: 0.05,
            areaX: 80,
            areaZ: 80,
            height: 40
        };
        this.rainVelocities = [];

        this.initialize();
    }

    createRainTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createLinearGradient(0, 0, 0, 32);
        gradient.addColorStop(0, 'rgba(255,255,255,0)');
        gradient.addColorStop(1, 'rgba(255,255,255,0.8)');
        ctx.fillStyle = gradient;
        ctx.fillRect(14, 0, 4, 32);
        const tex = new THREE.CanvasTexture(canvas);
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        return tex;
    }

    createWaterNormals() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#8080ff'; 
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        for (let i = 0; i < 1000; i++) {
            const x = Math.random() * canvas.width;
            const y = Math.random() * canvas.height;
            const r = Math.random() * 40 + 10;
            const red = 128 + (Math.random() * 100 - 50);
            const green = 128 + (Math.random() * 100 - 50);
            ctx.fillStyle = `rgba(${Math.floor(red)}, ${Math.floor(green)}, 255, 0.1)`;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        return texture;
    }

    initialize() {
        // Create world camera
        this.camera = new THREE.PerspectiveCamera(0, 1, 0.001, 1000);
        this.camera.rotation.order = 'ZYX';
        this.camera.up = new THREE.Vector3(0, 0, 1);

        // Frustum
        this.frustum = new THREE.Frustum();

        // Create background scene
        this.background = new THREE.Scene();
        this.background.matrixAutoUpdate = false;

        // Create world scene
        this.scene = new THREE.Scene();
        this.scene.matrixAutoUpdate = false;

        // Create overlay for first person model rendering
        this.overlay = new THREE.Scene();
        this.overlay.matrixAutoUpdate = false;

        // Create web renderer
        this.webRenderer = new THREE.WebGLRenderer({
            canvas: this.window.canvas,
            antialias: false,
            alpha: true
        });

        // Settings
        this.webRenderer.setSize(this.window.width, this.window.height);
        this.webRenderer.shadowMap.enabled = true;
        this.webRenderer.shadowMap.type = THREE.PCFSoftShadowMap; // default THREE.PCFShadowMap
        this.webRenderer.autoClear = false;
        this.webRenderer.sortObjects = false;
        this.webRenderer.setClearColor(0x000000, 0);
        this.webRenderer.clear();

        // Create break animation mesh
        let geometryBreak = new THREE.BoxGeometry(1.002, 1.002, 1.002);
        this.breakAnimationMaterial = new THREE.MeshBasicMaterial({
            map: this.textureBreakAnimation,
            transparent: true,
            alphaTest: 0.1,
            side: THREE.DoubleSide,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1
        });
        this.breakAnimationMesh = new THREE.Mesh(geometryBreak, this.breakAnimationMaterial);
        this.breakAnimationMesh.visible = false;
        this.scene.add(this.breakAnimationMesh);

        // Create sky
        this.generateSky();

        // Create block hit box
        let geometry = new THREE.BoxGeometry(1, 1, 1);
        let edges = new THREE.EdgesGeometry(geometry);
        this.blockHitBox = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
            color: 0x000000
        }));
        this.scene.add(this.blockHitBox);

        // Debug geometry helpers
        this.debugGroup = new THREE.Group();
        this.scene.add(this.debugGroup);
        this.chunkBorderMaterial = new THREE.LineBasicMaterial({ color: 0xFFFF00 });
        this.hitboxMaterial = new THREE.LineBasicMaterial({ color: 0xFFFFFF });

        // Initialize Snow System
        this.initSnow();

        // Structure Outline
        this.structureOutlineMaterial = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
        this.structureOutlines = new THREE.Group();
        this.scene.add(this.structureOutlines);

        // Fishing Line
        const lineMat = new THREE.LineBasicMaterial({ color: 0x222222 });
        const lineGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0,0,0,0,0,0], 3));
        this.fishingLine = new THREE.Line(lineGeo, lineMat);
        this.fishingLine.visible = false;
        this.fishingLine.frustumCulled = false;
        this.scene.add(this.fishingLine);

        // Realistic Cloud Shader Plane
        const cloudGeo = new THREE.PlaneGeometry(4000, 4000, 32, 32);
        this.realisticCloudMaterial = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            uniforms: {
                time: { value: 0 },
                color: { value: new THREE.Color(1, 1, 1) },
                nightFactor: { value: 0.0 },
                rainFactor: { value: 0.0 }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float time;
                uniform vec3 color;
                uniform float nightFactor;
                uniform float rainFactor;
                varying vec2 vUv;

                float hash(vec2 p) {
                    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
                }

                float noise(vec2 p) {
                    vec2 i = floor(p);
                    vec2 f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);
                    return mix(mix(hash(i + vec2(0,0)), hash(i + vec2(1,0)), f.x),
                               mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
                }

                float fbm(vec2 p) {
                    float v = 0.0;
                    float a = 0.5;
                    for (int i = 0; i < 6; i++) {
                        v += a * noise(p);
                        p *= 2.0;
                        a *= 0.5;
                    }
                    return v;
                }

                void main() {
                    vec2 uv = vUv * (25.0 + 10.0 * rainFactor);
                    uv.x += time * (0.01 + 0.03 * rainFactor);
                    uv.y += time * 0.006;
                    
                    float n = fbm(uv + fbm(uv * 0.6 + time * 0.04));
                    
                    // Create puffy 3D shadow effect using derivatives
                    float dX = dFdx(n) * 10.0;
                    float dY = dFdy(n) * 10.0;
                    float shadow = clamp(1.0 - (dX + dY), 0.5, 1.0);
                    
                    float threshold = 0.4 - (0.1 * rainFactor);
                    float alpha = smoothstep(threshold, threshold + 0.25, n) * (0.8 + 0.2 * rainFactor);
                    
                    // Dynamic coloring based on time and weather
                    vec3 finalColor = color;
                    finalColor *= mix(1.0, 0.15, nightFactor); // Darken at night
                    finalColor *= mix(1.0, 0.4, rainFactor);  // Heavier look during rain
                    finalColor *= (0.7 + 0.3 * shadow);       // Puffy internal shadows
                    
                    gl_FragColor = vec4(finalColor, alpha);
                }
            `
        });
        this.realisticCloudMesh = new THREE.Mesh(cloudGeo, this.realisticCloudMaterial);
        this.realisticCloudMesh.rotation.x = Math.PI / 2;
        this.realisticCloudMesh.position.y = 280; // Raised from 150
        this.realisticCloudMesh.visible = false;
        this.scene.add(this.realisticCloudMesh);

        // Realistic Water Setup
        const waterGeometry = new THREE.PlaneGeometry(10000, 10000, 16, 16);
        this.realisticWaterMesh = new Water(
            waterGeometry,
            {
                textureWidth: 512,
                textureHeight: 512,
                waterNormals: this.createWaterNormals(),
                sunDirection: new THREE.Vector3(),
                sunColor: 0xffffff,
                waterColor: 0x004d99,
                distortionScale: 3.7,
                fog: true
            }
        );
        this.realisticWaterMesh.rotation.x = - Math.PI / 2;
        this.realisticWaterMesh.position.y = 63.8; // seaLevel (64) - 0.2
        this.realisticWaterMesh.visible = false;
        this.scene.add(this.realisticWaterMesh);

        // Setup Rain System
        this.initRain();
    }

    initRain() {
        const rainMaterial = new THREE.PointsMaterial({
            color: 0xaaaaaa,
            size: 0.15,
            map: this.createRainTexture(),
            transparent: true,
            opacity: 0.4,
            depthWrite: false,
            blending: THREE.NormalBlending,
            sizeAttenuation: true
        });

        this.rainGeo = new THREE.BufferGeometry();
        const positions = new Float32Array(this.rainParams.count * 3);
        this.rainVelocities = [];
        
        for (let i = 0; i < this.rainParams.count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * this.rainParams.areaX;
            positions[i * 3 + 1] = Math.random() * this.rainParams.height;
            positions[i * 3 + 2] = (Math.random() - 0.5) * this.rainParams.areaZ;
            this.rainVelocities.push(0.7 + Math.random() * 0.5);
        }
        
        this.rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.rainSystem = new THREE.Points(this.rainGeo, rainMaterial);
        this.rainSystem.visible = false;
        this.rainSystem.frustumCulled = false;
        this.scene.add(this.rainSystem);
    }

    updateRain(partialTicks) {
        if (!this.rainSystem || !this.minecraft.world || !this.minecraft.player) return;
        if (this.minecraft.isPaused()) return; // Freeze weather

        const player = this.minecraft.player;
        const px = player.x;
        const py = player.y;
        const pz = player.z;

        // Weather check logic
        let isSnowing = this.minecraft.world.isSnowBiome(px, pz);
        if (this.minecraft.world.weather === "snow") isSnowing = true;
        else if (this.minecraft.world.weather === "clear") isSnowing = false;
        else if (this.minecraft.world.weather === "rain") isSnowing = false;

        let isRaining = !isSnowing && !this.minecraft.world.isDesertBiome(px, pz);
        if (this.minecraft.world.weather === "rain") isRaining = true;
        else if (this.minecraft.world.weather === "clear" || this.minecraft.world.weather === "snow") isRaining = false;

        this.rainSystem.visible = isRaining;
        if (!isRaining) return;

        const positions = this.rainGeo.attributes.position.array;
        const count = this.rainParams.count;
        const { areaX, areaZ, height, speed, windX, windZ } = this.rainParams;

        for (let i = 0; i < count; i++) {
            const v = this.rainVelocities[i] * speed;
            
            // Motion
            positions[i * 3] += windX * v * 0.5;
            positions[i * 3 + 1] -= v;
            positions[i * 3 + 2] += windZ * v * 0.5;

            // Wrapping logic around player
            let dx = positions[i * 3] - px;
            let dz = positions[i * 3 + 2] - pz;
            let dy = positions[i * 3 + 1] - py;

            // X-Z Wrap
            if (dx > areaX / 2) positions[i * 3] -= areaX;
            if (dx < -areaX / 2) positions[i * 3] += areaX;
            if (dz > areaZ / 2) positions[i * 3 + 2] -= areaZ;
            if (dz < -areaZ / 2) positions[i * 3 + 2] += areaZ;

            // Y Reset
            if (dy < -10) {
                positions[i * 3 + 1] = py + height;
                positions[i * 3] = px + (Math.random() - 0.5) * areaX;
                positions[i * 3 + 2] = pz + (Math.random() - 0.5) * areaZ;
            }
        }
        this.rainGeo.attributes.position.needsUpdate = true;
    }

    initSnow() {
        // Create textures for snow particles
        const size = 4; // 4x4 pixel texture is enough for 3x3 patterns
        
        // Type 1: Plus (+) with no center
        // . # .
        // # . #
        // . # .
        const canvas1 = document.createElement('canvas');
        canvas1.width = size; canvas1.height = size;
        const ctx1 = canvas1.getContext('2d');
        ctx1.fillStyle = 'white';
        ctx1.fillRect(1, 0, 1, 1); // Top
        ctx1.fillRect(0, 1, 1, 1); // Left
        ctx1.fillRect(2, 1, 1, 1); // Right
        ctx1.fillRect(1, 2, 1, 1); // Bottom
        const tex1 = new THREE.CanvasTexture(canvas1);
        tex1.magFilter = THREE.NearestFilter;
        tex1.minFilter = THREE.NearestFilter;

        // Type 2: X shape
        // # . #
        // . # .
        // # . #
        const canvas2 = document.createElement('canvas');
        canvas2.width = size; canvas2.height = size;
        const ctx2 = canvas2.getContext('2d');
        ctx2.fillStyle = 'white';
        ctx2.fillRect(0, 0, 1, 1); // TL
        ctx2.fillRect(2, 0, 1, 1); // TR
        ctx2.fillRect(1, 1, 1, 1); // Center
        ctx2.fillRect(0, 2, 1, 1); // BL
        ctx2.fillRect(2, 2, 1, 1); // BR
        const tex2 = new THREE.CanvasTexture(canvas2);
        tex2.magFilter = THREE.NearestFilter;
        tex2.minFilter = THREE.NearestFilter;

        // Create particle systems
        const particleCount = 1500;
        this.snowSystems = [];

        // Helper to create system
        const createSystem = (texture) => {
            const geo = new THREE.BufferGeometry();
            const positions = [];
            const velocities = [];
            
            for (let i = 0; i < particleCount / 2; i++) {
                // Random positions in a box around 0,0,0
                positions.push(
                    (Math.random() - 0.5) * 20,
                    (Math.random() - 0.5) * 20,
                    (Math.random() - 0.5) * 20
                );
                velocities.push(0.02 + Math.random() * 0.08); // Falling speed
            }
            
            geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            
            const mat = new THREE.PointsMaterial({
                map: texture,
                size: 0.15, // Small size
                color: 0xffffff,
                transparent: true,
                opacity: 0.8,
                sizeAttenuation: true,
                alphaTest: 0.5
            });
            
            const points = new THREE.Points(geo, mat);
            points.userData = { velocities: velocities };
            points.visible = false; // Hidden by default
            points.frustumCulled = false; // Fix disappearance when looking away from origin
            this.scene.add(points);
            return points;
        };

        this.snowSystems.push(createSystem(tex1));
        this.snowSystems.push(createSystem(tex2));
    }

    updateSnow(partialTicks) {
        if (!this.minecraft.world || !this.minecraft.player) return;
        if (this.minecraft.isPaused()) return; // Freeze weather

        const player = this.minecraft.player;
        const px = player.x;
        const py = player.y;
        const pz = player.z;

        // Check biome using world generator logic
        let isSnowing = this.minecraft.world.isSnowBiome(px, pz);
        
        // Apply weather override
        if (this.minecraft.world.weather === "snow") isSnowing = true;
        else if (this.minecraft.world.weather === "clear") isSnowing = false;

        // Update particles
        const range = 16; // 16 block radius box
        const height = 16;

        for (const points of this.snowSystems) {
            if (!isSnowing) {
                points.visible = false;
                continue;
            }
            points.visible = true;

            const positions = points.geometry.attributes.position.array;
            const velocities = points.userData.velocities;

            for (let i = 0; i < velocities.length; i++) {
                let y = positions[i * 3 + 1];
                
                // Fall down
                y -= velocities[i];

                // Wrap around player
                // Calculate relative pos
                let dx = positions[i * 3] - px;
                let dz = positions[i * 3 + 2] - pz;
                let dy = y - py;

                // Wrap X
                if (dx > range) positions[i * 3] -= range * 2;
                if (dx < -range) positions[i * 3] += range * 2;
                
                // Wrap Z
                if (dz > range) positions[i * 3 + 2] -= range * 2;
                if (dz < -range) positions[i * 3 + 2] += range * 2;

                // Wrap Y
                if (dy < -5) { // Reset if too far below
                    y = py + height;
                    positions[i * 3] = px + (Math.random() - 0.5) * range * 2;
                    positions[i * 3 + 2] = pz + (Math.random() - 0.5) * range * 2;
                }

                positions[i * 3 + 1] = y;
            }
            points.geometry.attributes.position.needsUpdate = true;
        }
    }

    render(partialTicks) {
        this.webRenderer.clear();

        const isPaused = this.minecraft.isPaused();

        // Calculate delta time for animations
        const now = performance.now();
        if (!this._lastFrameTime) this._lastFrameTime = now;
        const delta = (now - this._lastFrameTime) / 1000;
        this._lastFrameTime = now;
        this.animationDelta = isPaused ? 0 : delta;

        // Update Global Shader Uniforms and texture animations only if not paused
        if (!isPaused) {
            Tessellator.timeUniform.value = (performance.now() / 1000.0);

            // Update Water Texture Animation (Spritesheet)
            let waterTess = this.blockRenderer.textureTessellators.get("../../water_flow (4).png");
            if (waterTess && waterTess.material.map) {
                let tex = waterTess.material.map;
                let frameCount = 32;
                let frameHeight = 1.0 / frameCount;
                let currentFrame = Math.floor(Date.now() / 40) % frameCount;
                tex.offset.y = (frameCount - 1 - currentFrame) * frameHeight;
                tex.needsUpdate = true;
            }

            // Update Fire Animation
            if (this.fireTexture) {
                let frameCount = this.fireTexture.userData.frameCount || 31;
                let frameHeight = 1.0 / frameCount;
                let currentFrame = Math.floor(Date.now() / 40) % frameCount;
                this.fireTexture.offset.y = (frameCount - 1 - currentFrame) * frameHeight;
            }

            // Update Magma Animation
            let magmaTess = this.blockRenderer.textureTessellators.get("../../magma3sheet.png");
            if (magmaTess && magmaTess.material.map && magmaTess.material.map.image) {
                let tex = magmaTess.material.map;
                let img = tex.image;
                let frameCount = 3;
                
                if (img.width > 0 && img.height > 0) {
                    let isVertical = img.height > img.width;
                    let step = 1.0 / frameCount;
                    let currentFrame = Math.floor(Date.now() / 250) % frameCount;

                    if (isVertical) {
                        tex.repeat.set(1, step);
                        tex.offset.set(0, (frameCount - 1 - currentFrame) * step);
                        tex.wrapT = THREE.RepeatWrapping;
                        tex.wrapS = THREE.ClampToEdgeWrapping;
                    } else {
                        tex.repeat.set(step, 1);
                        tex.offset.set(currentFrame * step, 0);
                        tex.wrapS = THREE.RepeatWrapping;
                        tex.wrapT = THREE.ClampToEdgeWrapping;
                    }
                    tex.needsUpdate = true;
                }
            }

            // Update Portal Animation
            if (this.texturePortal) {
                let frameCount = 32;
                let frameHeight = 1.0 / frameCount;
                let currentFrame = Math.floor(Date.now() / 50) % frameCount;
                this.texturePortal.offset.y = (frameCount - 1 - currentFrame) * frameHeight;
            }
        }
        
        Tessellator.wavingEnabledUniform.value = this.minecraft.settings.wavingFoliage ? 1.0 : 0.0;

        // Update Weather
        this.updateSnow(partialTicks);
        this.updateRain(partialTicks);



        // Setup camera
        this.orientCamera(partialTicks);

        // Render chunks
        let player = this.minecraft.player;
        let cameraChunkX = Math.floor(player.x) >> 4;
        let cameraChunkZ = Math.floor(player.z) >> 4;
        this.renderChunks(cameraChunkX, cameraChunkZ);

        // Render sky
        this.renderSky(partialTicks);

        // Render target block
        this.renderBlockHitBox(player, partialTicks);

        // Render Spawner Mobs
        this.renderSpawnerMobs(partialTicks);

        // Render Structure Outlines
        this.renderStructureOutlines(partialTicks);

        // Render Fishing Line
        this.renderFishingLine(partialTicks);

        // Render breaking animation
        this.renderBreakingAnimation(partialTicks);

        // Animate dropped items (bob + slow yaw)
        try {
            if (this.minecraft.world && Array.isArray(this.minecraft.world.droppedItems)) {
                let time = performance.now() / 1000;
                for (let i = this.minecraft.world.droppedItems.length - 1; i >= 0; i--) {
                    let item = this.minecraft.world.droppedItems[i];
                    let mesh = item.mesh;
                    if (!mesh || !mesh.userData) continue;

                    let interpolatedX = item.prevX + (item.x - item.prevX) * partialTicks;
                    let interpolatedY = item.prevY + (item.y - item.prevY) * partialTicks;
                    let interpolatedZ = item.prevZ + (item.z - item.prevZ) * partialTicks;

                    // bobbing motion
                    let hoverOffset = 0.25;
                    mesh.position.y = interpolatedY + hoverOffset + Math.sin(time * mesh.userData.bobSpeed + mesh.userData.bobOffset) * mesh.userData.bobHeight;
                    mesh.position.x = interpolatedX;
                    mesh.position.z = interpolatedZ;
                    
                    // Spin 3D items
                    if (mesh.userData.is3D) {
                        mesh.rotation.y = time * mesh.userData.rotateSpeed;
                    }

                    // Apply Dynamic Lighting
                    let light = item.world.getLightBrightness(Math.floor(item.x), Math.floor(item.y + 0.2), Math.floor(item.z));
                    if (player && player.activeEffects.has("night_vision")) {
                        light = 1.0;
                    }
                    let globalBrightness = this.minecraft.settings.brightness;
                    let brightness = Math.pow(light, 1.5 - globalBrightness);
                    brightness = Math.max(0.1, 0.1 + 0.9 * brightness);

                    mesh.traverse(child => {
                        if ((child.isMesh || child.isSprite) && child.material) {
                            if (child.material.color.r !== brightness) {
                                child.material.color.setScalar(brightness);
                            }
                        }
                    });
                }
            }
        } catch (e) {
            // ignore animation errors
        }

        // Hide all entities and make them visible during rendering
        for (let entity of this.minecraft.world.entities) {
            entity.renderer.group.visible = false;
        }

        // Render entities
        let showHitboxes = this.minecraft.settings.showEntityHitboxes;
        for (let entity of this.minecraft.world.entities) {
            if (entity === player && this.minecraft.settings.thirdPersonView === 0) {
                // Still show hitbox for local player in first person if enabled
                if (showHitboxes) {
                    let bb = entity.boundingBox;
                    let helper = new THREE.BoxHelper(new THREE.Mesh(new THREE.BoxGeometry(bb.maxX - bb.minX, bb.maxY - bb.minY, bb.maxZ - bb.minZ)), 0xFFFFFF);
                    helper.position.set(entity.x, entity.y + (bb.maxY - bb.minY) / 2, entity.z);
                    this.debugGroup.add(helper);
                }
                continue;
            }

            // Render entity
            entity.renderer.render(entity, partialTicks);
            entity.renderer.group.visible = true;

            if (showHitboxes) {
                let bb = entity.boundingBox;
                let helper = new THREE.BoxHelper(new THREE.Mesh(new THREE.BoxGeometry(bb.maxX - bb.minX, bb.maxY - bb.minY, bb.maxZ - bb.minZ)), 0xFFFFFF);
                helper.position.set(entity.x, entity.y + (bb.maxY - bb.minY) / 2, entity.z);
                this.debugGroup.add(helper);
            }
        }

        // Render particles
        if (this.minecraft.particleManager) {
            this.minecraft.particleManager.render(this.camera, partialTicks);
        }

        // Render hand
        this.renderHand(partialTicks);

        // Render background scene
        this.webRenderer.render(this.background, this.camera);

        // Render actual scene
        this.webRenderer.render(this.scene, this.camera);

        // Render overlay with a static FOV
        this.camera.fov = 70;
        this.camera.updateProjectionMatrix();
        this.webRenderer.clearDepth(); // Clear depth so overlay draws on top but with self-occlusion enabled
        this.webRenderer.render(this.overlay, this.camera);
    }

    renderBreakingAnimation(partialTicks) {
        if (this.minecraft.currentBreakingBlockPos && this.minecraft.breakingProgress > 0) {
            this.breakAnimationMesh.visible = true;

            let pos = this.minecraft.currentBreakingBlockPos;
            // Expand slightly to prevent z-fighting
            this.breakAnimationMesh.scale.set(1.002, 1.002, 1.002);
            this.breakAnimationMesh.position.set(pos.x + 0.5, pos.y + 0.5, pos.z + 0.5);

            let progress = this.minecraft.breakingProgress;

            // Correct frame handling: sheet contains 6 frames.
            let frameCount = this._breakAnimationFrameCount || 6;

            // Compute frame from progress
            let frame = Math.floor(progress * frameCount);
            if (frame < 0) frame = 0;
            if (frame >= frameCount) frame = frameCount - 1;

            // Map frame to sprite sheet offset
            // Assuming 0 is left, count-1 is right.
            // If textures are backward, flip indexing. Usually progress 0 -> frame 0.
            let frameU = 1 / frameCount;
            
            this.textureBreakAnimation.offset.x = frame * frameU;
            this.textureBreakAnimation.repeat.x = frameU;
            
            if (this.breakAnimationMaterial && this.breakAnimationMaterial.map) {
                this.breakAnimationMaterial.map.needsUpdate = true;
            }

        } else {
            this.breakAnimationMesh.visible = false;
        }
    }

    onTick() {
        // Rebuild chunk sections each tick
        // Use a time budget logic to clear the update queue faster during lighting transitions
        // This prevents "unupdated chunks" artifacts when skylight changes globally
        const startTime = performance.now();
        // Increased time budget from 6ms to 10ms to allow more chunk geometry work per tick
        const timeBudget = 10; 
        let processed = 0;

        while (this.chunkSectionUpdateQueue.length > 0) {
            let chunkSection = this.chunkSectionUpdateQueue.shift();
            if (chunkSection != null) {
                // Rebuild chunk
                chunkSection.rebuild(this);
            }
            
            processed++;
            // Check budget every few chunks
            if (processed >= 2 && (processed % 2 === 0)) {
                if (performance.now() - startTime > timeBudget) {
                    break;
                }
            }
        }

        this.prevFogBrightness = this.fogBrightness;
        this.prevEquippedProgress = this.equippedProgress;

        let player = this.minecraft.player;
        let itemStack = player.inventory.getItemInSelectedSlot();

        let showHand = false;
        if (this.itemToRender != null && itemStack != null) {
            if (this.itemToRender !== itemStack) {
                showHand = true;
            }
        } else if (this.itemToRender == null && itemStack == null) {
            showHand = false;
        } else {
            showHand = true;
        }

        // Update equip progress
        this.equippedProgress += MathHelper.clamp((showHand ? 0.0 : 1.0) - this.equippedProgress, -0.4, 0.4);

        if (this.equippedProgress < 0.1) {
            this.itemToRender = itemStack;
        }

        // Update fog brightness
        let brightnessAtPosition = this.minecraft.world.getLightBrightnessForEntity(player);
        
        if (player.activeEffects.has("night_vision")) {
            brightnessAtPosition = 1.0;
        }

        let renderDistance = this.minecraft.settings.viewDistance / 32.0;
        let fogBrightness = brightnessAtPosition * (1.0 - renderDistance) + renderDistance;
        this.fogBrightness += (fogBrightness - this.fogBrightness) * 0.1;
    }

    orientCamera(partialTicks) {
        let player = this.minecraft.player;

        // Reset rotation stack
        let stack = this.camera;

        // Position
        let x = player.prevX + (player.x - player.prevX) * partialTicks;
        let y = player.prevY + (player.y - player.prevY) * partialTicks + player.getEyeHeight();
        let z = player.prevZ + (player.z - player.prevZ) * partialTicks;

        // Rotation
        let yaw = player.prevRotationYaw + (player.rotationYaw - player.prevRotationYaw) * partialTicks;
        let pitch = player.prevRotationPitch + (player.rotationPitch - player.prevRotationPitch) * partialTicks;

        // Add camera offset
        let mode = this.minecraft.settings.thirdPersonView;
        if (mode !== 0) {
            let distance = WorldRenderer.THIRD_PERSON_DISTANCE;
            let frontView = mode === 2;

            // Calculate vector of yaw and pitch
            let vector = player.getVectorForRotation(pitch, yaw);

            // Calculate max possible position of the third person camera
            let maxX = x - vector.x * distance * (frontView ? -1 : 1);
            let maxY = y - vector.y * distance * (frontView ? -1 : 1);
            let maxZ = z - vector.z * distance * (frontView ? -1 : 1);

            // Make 8 different ray traces to make sure we don't get stuck in walls
            for (let i = 0; i < 8; i++) {
                // Calculate all possible offset variations (Basically a binary counter)
                let offsetX = ((i & 1) * 2 - 1) * 0.1;
                let offsetY = ((i >> 1 & 1) * 2 - 1) * 0.1;
                let offsetZ = ((i >> 2 & 1) * 2 - 1) * 0.1;

                // Calculate ray trace from and to position
                let from = new Vector3(x, y, z);
                let to = new Vector3(maxX, maxY, maxZ);

                // Add offset of this variation
                from = from.addVector(offsetX, offsetY, offsetZ);
                to = to.addVector(offsetX, offsetY, offsetZ);

                // Make ray trace
                let target = this.minecraft.world.rayTraceBlocks(from, to);
                if (target === null) {
                    continue;
                }

                // Calculate distance to collision
                let distanceToCollision = target.vector.distanceTo(new Vector3(x, y, z));
                if (distanceToCollision < distance) {
                    distance = distanceToCollision;
                }
            }

            // Move camera to third person sphere
            x -= vector.x * distance * (frontView ? -1 : 1);
            y -= vector.y * distance * (frontView ? -1 : 1);
            z -= vector.z * distance * (frontView ? -1 : 1);

            // Flip camera around if front view is enabled
            if (frontView) {
                pitch *= -1;
                yaw += 180;
            }
        }

        // Update camera rotation
        stack.rotation.x = -MathHelper.toRadians(pitch);
        stack.rotation.y = -MathHelper.toRadians(yaw + 180);
        stack.rotation.z = 0;

        // Update camera position
        if (isFinite(x) && isFinite(y) && isFinite(z)) {
            stack.position.set(x, y, z);
        }

        // Apply hurt tilt
        if (player.hurtTime > 0) {
            let hurtFactor = (player.hurtTime - partialTicks) / 10.0;
            let tilt = Math.sin(hurtFactor * hurtFactor * hurtFactor * hurtFactor * Math.PI) * 14.0;
            stack.rotateZ(MathHelper.toRadians(tilt));
        }

        // Apply bobbing animation
        if (mode === 0 && this.minecraft.settings.viewBobbing) {
            // Camera tilt/bob removed — only hand/item should bob when walking.
        }

        // Update FOV
        this.camera.fov = this.minecraft.settings.fov + player.getFOVModifier();
        this.camera.updateProjectionMatrix();

        // Update frustum
        this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));

        // Setup fog
        this.setupFog(x, z, player.isHeadInWater(), partialTicks);
    }

    generateSky() {
        // Create background center group
        this.backgroundCenter = new THREE.Object3D();
        this.background.add(this.backgroundCenter);

        let size = 64;
        let scale = 256 / size + 2;

        // Generate sky color
        {
            let y = 16;
            this.listSky = new THREE.Object3D();
            this.tessellator.startDrawing();
            this.tessellator.setColor(1, 1, 1);
            for (let x = -size * scale; x <= size * scale; x += size) {
                for (let z = -size * scale; z <= size * scale; z += size) {
                    this.tessellator.addVertex(x + size, y, z);
                    this.tessellator.addVertex(x, y, z);
                    this.tessellator.addVertex(x, y, z + size);
                    this.tessellator.addVertex(x + size, y, z + size);
                }
            }
            let mesh = this.tessellator.draw(this.listSky);
            mesh.material.depthTest = false;
            this.backgroundCenter.add(this.listSky);
        }

        // Generate sunrise/sunset color
        {
            this.listSunset = new THREE.Object3D();
            this.tessellator.startDrawing();

            let amount = 16;
            let width = (Math.PI * 2.0) / amount;

            for (let index = 0; index < amount; index++) {
                let rotation = (index * Math.PI * 2.0) / amount;

                let x1 = Math.sin(rotation);
                let y1 = Math.cos(rotation);

                let x2 = Math.sin(rotation + width);
                let y2 = Math.cos(rotation + width);

                this.tessellator.setColor(1, 1, 1, 1);
                this.tessellator.addVertex(0.0, 100, 0.0);
                this.tessellator.addVertex(0.0, 100, 0.0);

                this.tessellator.setColor(1, 1, 1, 0);
                this.tessellator.addVertex(x1 * 120, y1 * 120, -y1 * 40);
                this.tessellator.addVertex(x2 * 120, y2 * 120, -y2 * 40);
            }

            let mesh = this.tessellator.draw(this.listSunset);
            mesh.material = mesh.material.clone();
            mesh.material.depthTest = false;
            mesh.material.opacity = 0.6;
            mesh.material.side = THREE.DoubleSide;
            this.backgroundCenter.add(this.listSunset);
        }

        // Create cycle group
        this.cycleGroup = new THREE.Object3D();

        // Generate stars
        {
            this.listStars = new THREE.Object3D();
            this.tessellator.startDrawing();
            this.tessellator.setColor(1, 1, 1);

            // Generate 1500 stars
            let random = new Random(10842);
            for (let i = 0; i < 1500; i++) {
                // Random vector
                let vectorX = random.nextFloat() * 2.0 - 1.0;
                let vectorY = random.nextFloat() * 2.0 - 1.0;
                let vectorZ = random.nextFloat() * 2.0 - 1.0;

                // Skip invalid vectors
                let distance = vectorX * vectorX + vectorY * vectorY + vectorZ * vectorZ;
                if (distance >= 1.0 || distance <= 0.01) {
                    continue;
                }

                // Create sphere
                distance = 1.0 / Math.sqrt(distance);
                vectorX *= distance;
                vectorY *= distance;
                vectorZ *= distance;

                // Increase sphere size
                let x = vectorX * 100;
                let y = vectorY * 100;
                let z = vectorZ * 100;

                // Rotate the stars on the sphere
                let rotationX = Math.atan2(vectorX, vectorZ);
                let sinX = Math.sin(rotationX);
                let cosX = Math.cos(rotationX);

                // Face the stars to the middle of the sphere
                let rotationY = Math.atan2(Math.sqrt(vectorX * vectorX + vectorZ * vectorZ), vectorY);
                let sinY = Math.sin(rotationY);
                let cosY = Math.cos(rotationY);

                // Tilt the stars randomly
                let rotationZ = random.nextFloat() * Math.PI * 2;
                let sinZ = Math.sin(rotationZ);
                let cosZ = Math.cos(rotationZ);

                // Random size of the star - made smaller for better look
                let size = 0.05 + random.nextFloat() * 0.08;

                // Add vertices for each edge of the star
                for (let edge = 0; edge < 4; edge++) {
                    // Calculate the position of the edge on a 2D plane
                    let tileX = ((edge & 2) - 1) * size;
                    let tileZ = ((edge + 1 & 2) - 1) * size;

                    // Project tile position onto the sphere
                    let sphereX = tileX * cosZ - tileZ * sinZ;
                    let sphereY = tileZ * cosZ + tileX * sinZ;
                    let sphereZ = -sphereX * cosY;

                    // Calculate offset of the edge on the sphere
                    let offsetX = sphereZ * sinX - sphereY * cosX;
                    let offsetY = sphereX * sinY;
                    let offsetZ = sphereY * sinX + sphereZ * cosX;

                    // Add vertex for the edge of the star
                    this.tessellator.addVertex(x + offsetX, y + offsetY, z + offsetZ);
                }
            }

            let mesh = this.tessellator.draw(this.listStars);
            mesh.material = mesh.material.clone();
            mesh.material.depthTest = true;
            mesh.material.side = THREE.BackSide;
            this.cycleGroup.add(this.listStars);
        }

        // Create sun
        let geometry = new THREE.PlaneGeometry(1, 1);
        let materialSun = new THREE.MeshBasicMaterial({
            side: THREE.FrontSide,
            map: this.textureSun,
            alphaMap: this.textureSun,
            blending: THREE.AdditiveBlending,
            transparent: true
        });
        this.sun = new THREE.Mesh(geometry, materialSun);
        this.sun.translateZ(-2);
        this.sun.material.depthTest = false;
        this.cycleGroup.add(this.sun);

        // Create moon
        let materialMoon = new THREE.MeshBasicMaterial({
            side: THREE.BackSide,
            map: this.textureMoon,
            alphaMap: this.textureMoon,
            blending: THREE.AdditiveBlending,
            transparent: true
        });
        this.moon = new THREE.Mesh(geometry, materialMoon);
        this.moon.translateZ(2);
        this.moon.material.depthTest = false;
        this.cycleGroup.add(this.moon);

        // Add cycle group before the void to hide the cycling elements behind the void
        this.backgroundCenter.add(this.cycleGroup);

        // Cloud group
        this.cloudGroup = new THREE.Group();
        this.scene.add(this.cloudGroup);

        // Generate void color
        {
            let y = -16;
            this.listVoid = new THREE.Object3D();
            this.tessellator.startDrawing();
            this.tessellator.setColor(1, 1, 1);
            for (let x = -size * scale; x <= size * scale; x += size) {
                for (let z = -size * scale; z <= size * scale; z += size) {
                    this.tessellator.addVertex(x, y, z);
                    this.tessellator.addVertex(x + size, y, z);
                    this.tessellator.addVertex(x + size, y, z + size);
                    this.tessellator.addVertex(x, y, z + size);
                }
            }
            let mesh = this.tessellator.draw(this.listVoid);
            mesh.material = mesh.material.clone();
            mesh.material.depthTest = false;
            mesh.material.opacity = 1;
            this.backgroundCenter.add(this.listVoid);
        }
    }

    renderSky(partialTicks) {
        // Center sky (stars, sun, moon, void)
        this.backgroundCenter.position.copy(this.camera.position);

        const isEnd = this.minecraft.world.dimension === 1;

        // Update settings-based visibility
        const isRealisticClouds = this.minecraft.settings.realisticClouds;
        this.cloudGroup.visible = !isRealisticClouds && !isEnd;
        this.realisticCloudMesh.visible = isRealisticClouds && !isEnd;

        this.sun.visible = !isEnd;
        this.moon.visible = !isEnd;

        const weather = this.minecraft.world.weather;
        const rainFactor = (weather === "rain") ? 1.0 : 0.0;
        const angle = this.minecraft.world.getCelestialAngle(partialTicks);
        const nightFactor = MathHelper.clamp(Math.sin((angle - 0.2) * Math.PI * 1.5) * 2.0, 0.0, 1.0);

        // Update Block glossiness based on rain
        Tessellator.rainIntensityUniform.value = rainFactor;
        const sunX = Math.sin(angle * Math.PI * 2);
        const sunY = Math.cos(angle * Math.PI * 2);
        Tessellator.sunDirUniform.value.set(sunX, sunY, 0.5).normalize();

        if (isRealisticClouds) {
            this.realisticCloudMaterial.uniforms.time.value = (performance.now() / 1000.0);
            this.realisticCloudMaterial.uniforms.nightFactor.value = nightFactor;
            this.realisticCloudMaterial.uniforms.rainFactor.value = rainFactor;
            this.realisticCloudMesh.position.x = this.camera.position.x;
            this.realisticCloudMesh.position.z = this.camera.position.z;
            
            // Tint clouds slightly by sky color
            let skyColor = this.minecraft.world.getSkyColor(Math.floor(this.camera.position.x), Math.floor(this.camera.position.z), partialTicks);
            this.realisticCloudMaterial.uniforms.color.value.setRGB(
                0.8 + skyColor.x * 0.2,
                0.8 + skyColor.y * 0.2,
                0.8 + skyColor.z * 0.2
            );
        }

        // Update realistic water
        if (this.realisticWaterMesh) {
            this.realisticWaterMesh.visible = this.minecraft.settings.realisticWater && this.minecraft.world.dimension === 0;
            if (this.realisticWaterMesh.visible) {
                this.realisticWaterMesh.material.uniforms['time'].value += 1.0 / 60.0;
                
                // Update sun direction for water reflection (using values calculated above)
                this.realisticWaterMesh.material.uniforms['sunDirection'].value.set(sunX, sunY, 0.5).normalize();
            }
        }

        // Update clouds
        let player = this.minecraft.player;
        if (player && this.cloudGroup && this.cloudWidth > 1) {
            let px = player.prevX + (player.x - player.prevX) * partialTicks;
            let pz = player.prevZ + (player.z - player.prevZ) * partialTicks;
            
            // Cloud drift speed (blocks per tick)
            const driftSpeed = 0.12;
            const drift = this.minecraft.world.time * driftSpeed;
            
            // Wrapping logic for infinite clouds using the large geometry tile
            const interval = this.cloudWidth;
            let cx = Math.round((px + drift) / interval) * interval - drift;
            let cz = Math.round(pz / interval) * interval;
            
            this.cloudGroup.position.set(cx, 135, cz);
        } else if (player && this.cloudGroup && this.textureClouds && this.textureClouds.image && this.textureClouds.image.width > 1) {
            // First time load or rebuild required
            this.rebuildClouds();
        }

        // Rotate sky cycle (using angle calculated at the top of renderSky)
        this.cycleGroup.rotation.set(angle * Math.PI * 2 + Math.PI / 2, 0, 0);


    }

    setupFog(x, z, inWater, partialTicks) {
        if (inWater) {
            let player = this.minecraft.player;
            let color = new THREE.Color(0.4, 0.4, 0.7);
            if (player.activeEffects.has("night_vision") || player.activeEffects.has("water_breathing")) {
                 color = new THREE.Color(0.6, 0.6, 0.9);
            }
            this.background.background = color;
            
            let fogFar = 10;
            if (player.activeEffects.has("night_vision") || player.activeEffects.has("water_breathing")) {
                fogFar = 40;
            }
            this.scene.fog = new THREE.Fog(color, 0.0025, fogFar);
        } else {
            let world = this.minecraft.world;

            let viewDistance = this.minecraft.settings.viewDistance * ChunkSection.SIZE;
            let viewFactor = 1.0 - Math.pow(0.25 + 0.75 * this.minecraft.settings.viewDistance / 32.0, 0.25);

            let angle = world.getCelestialAngle(partialTicks);

            let skyColor = world.getSkyColor(x, z, partialTicks);
            let fogColor = world.getFogColor(partialTicks);
            let sunsetColor = world.getSunriseSunsetColor(partialTicks);

            let starBrightness = world.getStarBrightness(partialTicks);
            let brightness = this.prevFogBrightness + (this.fogBrightness - this.prevFogBrightness) * partialTicks;

            let red = (fogColor.x + (skyColor.x - fogColor.x) * viewFactor) * brightness;
            let green = (fogColor.y + (skyColor.y - fogColor.y) * viewFactor) * brightness;
            let blue = (fogColor.z + (skyColor.z - fogColor.z) * viewFactor) * brightness;

            // Deepen night colors for better atmospheric look
            if (angle > 0.25 && angle < 0.75) { // Nighttime range
                let nightFactor = Math.sin((angle - 0.25) * Math.PI);
                red *= (1.0 - nightFactor * 0.2);
                green *= (1.0 - nightFactor * 0.2);
                blue *= (1.0 - nightFactor * 0.1); // Keep a bit more blue
            }

            // Update background color
            this.background.background = new THREE.Color(red, green, blue);

            // Update fog color
            // Modulate fog distance based on density setting
            // Density 0.0 -> Far fog (2.5x render distance)
            // Density 1.0 -> Thick fog (0.5x render distance)
            let density = this.minecraft.settings.fogDensity;
            let fogMultiplier = 2.5 - (density * 2.0);
            
            this.scene.fog = new THREE.Fog(new THREE.Color(red, green, blue), 0.0025, viewDistance * fogMultiplier);

            let skyMesh = this.listSky.children[0];
            let voidMesh = this.listVoid.children[0];
            let starsMesh = this.listStars.children[0];
            let sunsetMesh = this.listSunset.children[0];

            // Update sky and void color
            skyMesh.material.color.set(new THREE.Color(skyColor.x, skyColor.y, skyColor.z));
            voidMesh.material.color.set(new THREE.Color(
                skyColor.x * 0.2 + 0.04,
                skyColor.y * 0.2 + 0.04,
                skyColor.z * 0.6 + 0.1
            ));

            // Update star brightness
            if (starBrightness > 0) {
                starsMesh.material.opacity = starBrightness;
                starsMesh.material.color.set(new THREE.Color(starBrightness, starBrightness, starBrightness));
            }
            this.listStars.visible = starBrightness > 0;

            // Update sunset
            if (sunsetColor !== null) {
                sunsetMesh.material.opacity = sunsetColor.w;
                sunsetMesh.material.color.set(new THREE.Color(sunsetColor.x, sunsetColor.y, sunsetColor.z));
                sunsetMesh.rotation.x = MathHelper.toRadians(angle <= 0.5 ? 90 : 135);
            }
            sunsetMesh.visible = sunsetColor !== null;
        }

        this.background.fog = this.scene.fog;
    }

    renderChunks(cameraChunkX, cameraChunkZ) {
        let world = this.minecraft.world;
        let renderDistance = this.minecraft.settings.viewDistance;
        let showBorders = this.minecraft.settings.showChunkBorders;

        if (showBorders) {
            this.updateChunkBorders(cameraChunkX, cameraChunkZ, renderDistance);
        } else {
            this.debugGroup.visible = false;
        }

        // Update chunks
        for (let [index, chunk] of world.chunks) {
            let distanceX = Math.abs(cameraChunkX - chunk.x);
            let distanceZ = Math.abs(cameraChunkZ - chunk.z);

            // Is in render distance check
            if (distanceX < renderDistance && distanceZ < renderDistance) {
                // Make chunk visible
                chunk.group.visible = true;
                chunk.loaded = true;

                // For all chunk sections
                for (let y in chunk.sections) {
                    let chunkSection = chunk.sections[y];

                    // Is in camera view check
                    if (this.frustum.intersectsBox(chunkSection.boundingBox) && !chunkSection.isEmpty()) {
                        // Make section visible
                        chunkSection.group.visible = true;

                        // Render chunk section
                        chunkSection.render();

                        // Queue for rebuild
                        if (chunkSection.isModified && !this.chunkSectionUpdateQueue.includes(chunkSection)) {
                            this.chunkSectionUpdateQueue.push(chunkSection);
                        }
                    } else {
                        // Hide section
                        chunkSection.group.visible = false;
                    }
                }
            } else {
                // Hide chunk
                chunk.group.visible = false;

                // Unload chunk
                if (chunk.loaded) {
                    chunk.unload();

                    // TODO Implement chunk unloading
                    //let index = chunk.x + (chunk.z << 16);
                    //world.chunks.delete(index);
                    //world.group.remove(chunk.group);
                }
            }
        }

        // Sort update queue only occasionally or if small, chunk sections that are closer to the camera get a higher priority
        if (this.chunkSectionUpdateQueue.length > 0 && (this.minecraft.frames % 10 === 0 || this.chunkSectionUpdateQueue.length < 20)) {
            this.chunkSectionUpdateQueue.sort((section1, section2) => {
                let distance1 = (section1.x - cameraChunkX)**2 + (section1.z - cameraChunkZ)**2;
                let distance2 = (section2.x - cameraChunkX)**2 + (section2.z - cameraChunkZ)**2;
                return distance1 - distance2;
            });
        }

        // Update render order of chunks to Front-to-Back (Ascending distance) to maximize Early-Z culling
        // Only sort if camera moved to a new chunk to avoid per-frame overhead
        if (this._lastCameraChunkX !== cameraChunkX || this._lastCameraChunkZ !== cameraChunkZ) {
            world.group.children.sort((a, b) => {
                let distance1 = (a.chunkX - cameraChunkX)**2 + (a.chunkZ - cameraChunkZ)**2;
                let distance2 = (b.chunkX - cameraChunkX)**2 + (b.chunkZ - cameraChunkZ)**2;
                return distance1 - distance2;
            });
            this._lastCameraChunkX = cameraChunkX;
            this._lastCameraChunkZ = cameraChunkZ;
        }

        // Flush by rebuilding chunk sections
        if(this.flushRebuild) {
            this.flushRebuild = false;

            // Reduced flush limit to prevent lag spikes
            const FLUSH_LIMIT = 8; // Reduced from 32
            for (let i = 0; i < FLUSH_LIMIT; i++) {
                if (this.chunkSectionUpdateQueue.length !== 0) {
                    let chunkSection = this.chunkSectionUpdateQueue.shift();
                    if (chunkSection != null) {
                        // Rebuild chunk
                        chunkSection.rebuild(this);
                    }
                }
            }
        }
    }

    rebuildAll() {
        let world = this.minecraft.world;
        for (let [index, chunk] of world.chunks) {
            chunk.setModifiedAllSections();
        }
    }

    updateChunkBorders(cameraChunkX, cameraChunkZ, renderDistance) {
        this.debugGroup.visible = true;
        this.debugGroup.clear();

        const geo = new THREE.BoxGeometry(16, 128, 16);
        const edges = new THREE.EdgesGeometry(geo);

        // Iterate all loaded chunks to show borders for everyone
        for (let [key, chunk] of this.minecraft.world.chunks) {
            if (!chunk.loaded) continue;
            
            const line = new THREE.LineSegments(edges, this.chunkBorderMaterial);
            line.position.set(chunk.x * 16 + 8, 64, chunk.z * 16 + 8);
            this.debugGroup.add(line);
        }
    }

    renderHand(partialTicks) {
        // Hide hand before rendering
        let player = this.minecraft.player;

        // Ensure first person model is ready (includes main and offhand checks)
        player.renderer.prepareModel(player);

        let stack = player.renderer.firstPersonGroup;
        let offhandStack = player.renderer.firstPersonOffhandGroup;
        stack.visible = false;
        offhandStack.visible = false;

        let firstPerson = this.minecraft.settings.thirdPersonView === 0;
        let itemId = firstPerson ? this.itemToRender : player.inventory.getItemInSelectedSlot();
        let hasItem = itemId !== 0;

        // Hide in third person
        if (!firstPerson) {
            return;
        }

        // Apply matrix mode (Put object in front of camera)
        stack.position.copy(this.camera.position);
        stack.rotation.copy(this.camera.rotation);
        stack.rotation.order = 'ZYX';

        // Scale down
        stack.scale.set(0.0625, 0.0625, 0.0625);
        
        // Setup offhand stack
        offhandStack.position.copy(this.camera.position);
        offhandStack.rotation.copy(this.camera.rotation);
        offhandStack.rotation.order = 'ZYX';
        offhandStack.scale.set(0.0625, 0.0625, 0.0625);

        let equipProgress = this.prevEquippedProgress + (this.equippedProgress - this.prevEquippedProgress) * partialTicks;
        let swingProgress = player.getSwingProgress(partialTicks);

        let pitchArm = player.prevRenderArmPitch + (player.renderArmPitch - player.prevRenderArmPitch) * partialTicks;
        let yawArm = player.prevRenderArmYaw + (player.renderArmYaw - player.prevRenderArmYaw) * partialTicks;

        // Bobbing animation
        if (this.minecraft.settings.viewBobbing) {
            this.bobbingAnimation(player, stack, partialTicks, true);
            this.bobbingAnimation(player, offhandStack, partialTicks, true, true);
        }

        let factor = 0.8;
        let zOffset = Math.sin(swingProgress * Math.PI);
        let yOffset = Math.sin(Math.sqrt(swingProgress) * Math.PI * 2.0);
        let xOffset = Math.sin(Math.sqrt(swingProgress) * Math.PI);

        let sqrtRotation = Math.sin(Math.sqrt(swingProgress) * Math.PI);
        let powRotation = Math.sin(swingProgress * swingProgress * Math.PI);

        // Camera rotation movement
        stack.rotateX(MathHelper.toRadians((player.rotationPitch - pitchArm) * 0.1));
        stack.rotateY(MathHelper.toRadians((player.rotationYaw - yawArm) * 0.1));
        
        offhandStack.rotateX(MathHelper.toRadians((player.rotationPitch - pitchArm) * 0.1));
        offhandStack.rotateY(MathHelper.toRadians((player.rotationYaw - yawArm) * 0.1));

        // Render Offhand Item if present
        let offhandId = player.inventory.offhand.id;
        if (offhandId !== 0) {
            // Apply similar mirrored transform
            this.translate(offhandStack, xOffset * 0.4, yOffset * 0.2, -zOffset * 0.2);
            this.translate(offhandStack, -0.7 * factor, -0.4 * factor - (1.0 - equipProgress) * 0.6, -0.9 * factor);

            offhandStack.rotateY(MathHelper.toRadians(-45));
            offhandStack.rotateY(MathHelper.toRadians(powRotation * 20));
            offhandStack.rotateZ(MathHelper.toRadians(sqrtRotation * 20));
            offhandStack.rotateX(MathHelper.toRadians(-sqrtRotation * 80));

            offhandStack.scale.x *= 0.4;
            offhandStack.scale.y *= 0.4;
            offhandStack.scale.z *= 0.4;
            
            offhandStack.visible = true;
        }

        if (hasItem) {
            // Check if Eating or in Eating Dev Mode
            const isDevEating = (player.itemInUse !== null) || (this.minecraft.currentScreen && this.minecraft.currentScreen.constructor.name === "GuiDevTools" && this.minecraft.devTools.mode === "eating");

            if (isDevEating) {
                const dev = player.minecraft.devTools;
                const e = dev.eating;

                // Apply subtle bobbing based on the eating timer
                let bob = Math.sin((player.itemInUseTimer || 0) * 0.6) * 0.08;
                
                // Position in center of screen and apply bob
                this.translate(stack, -xOffset * 0.1, yOffset * 0.1 + bob, -zOffset * 0.1);
                this.translate(stack, e.x, e.y, e.z);
                
                // Apply corrective rotations to face the item toward the player during eating
                stack.rotateX(e.rotationX);
                stack.rotateY(e.rotationY);
                stack.rotateZ(e.rotationZ);
                
                // apply scale relative to base 1/16 scale
                stack.scale.set(0.0625 * e.scale, 0.0625 * e.scale, 0.0625 * e.scale);

                player.renderer.updateFirstPerson(player);
                return;
            }

            // Check if Sword Blocking
            const isSword = [268, 272, 267, 283, 276].includes(itemId);
            if (isSword && player.isBlocking) {
                // Apply Blocking Transform - use simplified hand position
                // The actual item transform is handled in BlockRenderer.renderBlockInFirstPerson
                this.translate(stack, -xOffset * 0.1, yOffset * 0.1, -zOffset * 0.1);
                this.translate(stack, 0.2 * factor, -0.4 * factor - (1.0 - equipProgress) * 0.6, -0.4 * factor);

                // Render item
                player.renderer.updateFirstPerson(player);
                return;
            }

            // Check if Map
            if (itemId === 358) { // Map ID
                // Map specific transform: Centered, lower, tilted up
                
                // Adjust for equip progress (slide up)
                let equipOffset = (1.0 - equipProgress) * 2.0;
                
                // Dynamic Tilt & Position based on pitch
                // Pitch: -90 (Up) to +90 (Down)
                let pitch = player.rotationPitch;
                let pitchFactor = pitch / 90.0;
                if (pitchFactor < -1.0) pitchFactor = -1.0;
                if (pitchFactor > 1.0) pitchFactor = 1.0;
                
                // Values for Looking Forward (Pitch 0) - "Holding Mode"
                // Lower on screen, tilted away to be flatter
                let yHold = -0.6;
                let zHold = -1.1;
                let tiltHold = 50.0;
                
                // Values for Looking Down (Pitch 90) - "Reading Mode"
                // Higher (centered), flat facing camera
                let yRead = -0.22;
                let zRead = -0.75;
                let tiltRead = 0.0;
                
                let curY, curZ, curTilt;
                
                if (pitchFactor > 0) {
                    // Looking Down: Interpolate Hold -> Read
                    curY = yHold + pitchFactor * (yRead - yHold);
                    curZ = zHold + pitchFactor * (zRead - zHold);
                    curTilt = tiltHold + pitchFactor * (tiltRead - tiltHold);
                } else {
                    // Looking Up: Keep relative to Hold, but slightly adjust to stay nice
                    // "Lower it to be flatter in the players view at the bottom"
                    // We tilt it more flat as we look up, and keep Y relatively stable so it doesn't slide off
                    let upFactor = Math.abs(pitchFactor);
                    
                    curY = yHold - (upFactor * 0.1); // Minimal lowering
                    curZ = zHold;
                    curTilt = tiltHold + (upFactor * 15.0); // Tilt more flat (up to ~65 deg)
                }

                // Base position: Centered X
                this.translate(stack, 0.0 + xOffset * 0.03, curY + yOffset * 0.05 - equipOffset, curZ + zOffset * 0.05);

                // Apply Tilt
                stack.rotateX(MathHelper.toRadians(curTilt));
                
                // Render item
                player.renderer.updateFirstPerson(player);
            } else {
                // Standard Item Transform
                
                // Initial offset on screen
                this.translate(stack, -xOffset * 0.4, yOffset * 0.2, -zOffset * 0.2);
                this.translate(stack, 0.7 * factor, -0.4 * factor - (1.0 - equipProgress) * 0.6, -0.9 * factor);

                // Rotation of hand
                stack.rotateY(MathHelper.toRadians(45));
                stack.rotateY(MathHelper.toRadians(-powRotation * 20));
                stack.rotateZ(MathHelper.toRadians(-sqrtRotation * 20));
                stack.rotateX(MathHelper.toRadians(-sqrtRotation * 80));

                // Scale down
                stack.scale.x *= 0.4;
                stack.scale.y *= 0.4;
                stack.scale.z *= 0.4;

                // Render item
                player.renderer.updateFirstPerson(player);
            }
        } else {
            // Initial offset on screen
            this.translate(stack, -xOffset * 0.3, yOffset * 0.4, -zOffset * 0.4);
            this.translate(stack, 0.8 * factor, -0.75 * factor - (1.0 - equipProgress) * 0.6, -0.9 * factor);

            // Rotation of hand
            stack.rotateY(MathHelper.toRadians(45));
            stack.rotateY(MathHelper.toRadians(sqrtRotation * 70));
            stack.rotateZ(MathHelper.toRadians(-powRotation * 20));

            // Post transform
            this.translate(stack, -1, 3.6, 3.5);
            stack.rotateZ(MathHelper.toRadians(120));
            stack.rotateX(MathHelper.toRadians(200));
            stack.rotateY(MathHelper.toRadians(-135));
            this.translate(stack, 5.6, 0.0, 0.0);

            // Render hand
            player.renderer.renderRightHand(player, partialTicks);
        }
    }

    renderFishingLine(partialTicks) {
        let player = this.minecraft.player;
        if (!player || !player.fishEntity) {
            this.fishingLine.visible = false;
            return;
        }

        let hook = player.fishEntity;
        this.fishingLine.visible = true;

        // Rod position (approximation of hand/rod tip)
        let rodX, rodY, rodZ;
        
        if (this.minecraft.settings.thirdPersonView === 0) {
            // In 1st person, calculate a world-space point that matches the rod tip on screen
            // Standard rod tip offset in local camera space
            let rodOffset = new THREE.Vector3(0.42, -0.38, -0.85);
            
            // Account for walk bobbing to keep line attached to rod tip
            if (this.minecraft.settings.viewBobbing) {
                let walked = player.prevDistanceWalked + (player.distanceWalked - player.prevDistanceWalked) * partialTicks;
                let cameraYaw = player.prevCameraYaw + (player.cameraYaw - player.prevCameraYaw) * partialTicks;
                
                let bobX = Math.sin(walked * Math.PI) * cameraYaw * 0.55;
                let bobY = -Math.abs(Math.cos(walked * Math.PI) * cameraYaw * 0.35);
                
                rodOffset.x += bobX;
                rodOffset.y += bobY;
            }

            // If the player is swinging, the line should follow the animation
            let swingProgress = player.getSwingProgress(partialTicks);
            if (swingProgress > 0) {
                let factor = 0.8;
                let swingZ = Math.sin(swingProgress * Math.PI);
                let swingY = Math.sin(Math.sqrt(swingProgress) * Math.PI * 2.0);
                let swingX = Math.sin(Math.sqrt(swingProgress) * Math.PI);

                rodOffset.x -= swingX * 0.4;
                rodOffset.y += swingY * 0.2;
                rodOffset.z += swingZ * 0.3;
            }

            rodOffset.applyQuaternion(this.camera.quaternion);
            rodOffset.add(this.camera.position);
            
            rodX = rodOffset.x;
            rodY = rodOffset.y;
            rodZ = rodOffset.z;
        } else {
            // Third person rod tip approx (center-chest area)
            let interpX = player.prevX + (player.x - player.prevX) * partialTicks;
            let interpY = player.prevY + (player.y - player.prevY) * partialTicks + player.getEyeHeight();
            let interpZ = player.prevZ + (player.z - player.prevZ) * partialTicks;
            
            let look = player.getLook(partialTicks);
            rodX = interpX + look.x * 0.3;
            rodY = interpY + look.y * 0.3 - 0.4;
            rodZ = interpZ + look.z * 0.3;
        }

        // Hook position
        let hx = hook.prevX + (hook.x - hook.prevX) * partialTicks;
        let hy = hook.prevY + (hook.y - hook.prevY) * partialTicks + 0.125;
        let hz = hook.prevZ + (hook.z - hook.prevZ) * partialTicks;

        const positions = this.fishingLine.geometry.attributes.position.array;
        positions[0] = rodX; positions[1] = rodY; positions[2] = rodZ;
        positions[3] = hx;   positions[4] = hy;   positions[5] = hz;
        this.fishingLine.geometry.attributes.position.needsUpdate = true;
    }

    renderSpawnerMobs(partialTicks) {
        if (!this.minecraft.world || !this.minecraft.player) return;
        const world = this.minecraft.world;
        const time = performance.now() / 1000.0;
        const activeSpawners = new Set();

        world.tileEntities.forEach((te, key) => {
            const coords = key.split(",");
            const x = parseInt(coords[0]);
            const y = parseInt(coords[1]);
            const z = parseInt(coords[2]);

            // Optimization: distance check for spawner rendering
            const distSq = (x + 0.5 - this.camera.position.x)**2 + (y + 0.5 - this.camera.position.y)**2 + (z + 0.5 - this.camera.position.z)**2;
            if (distSq > 1024) return; // 32 blocks

            const id = world.getBlockAt(x, y, z);
            if (id === 52 && te.mobType) {
                activeSpawners.add(key);
                
                let ent = this.spawnerMobEntities.get(key);
                const mobKey = te.mobType.replace("Entity", "").toLowerCase();
                const MobClass = this.minecraft.commandHandler.mobMap[mobKey];
                
                if (!ent || ent.constructor !== MobClass) {
                    if (ent && ent.renderer && ent.renderer.group) {
                        this.scene.remove(ent.renderer.group);
                    }
                    if (MobClass) {
                        ent = new MobClass(this.minecraft, world);
                        this.spawnerMobEntities.set(key, ent);
                    }
                }

                if (ent) {
                    ent.prevX = ent.x = x + 0.5;
                    ent.prevY = ent.y = y + 0.3; // Offset up slightly to center shrunken mob
                    ent.prevZ = ent.z = z + 0.5;
                    
                    // Use a time-based rotation that includes partial ticks for frame-perfect smoothness
                    const rotation = (this.minecraft.world.time + partialTicks) * 6.0; 
                    ent.prevRotationYaw = ent.rotationYaw = rotation % 360;
                    ent.prevRenderYawOffset = ent.renderYawOffset = ent.rotationYaw;
                    ent.rotationYawHead = ent.rotationYaw;
                    ent.scale = 0.25; 

                    // Force idle animation for spawner display
                    ent.getAnimationName = () => "idle";
                    
                    if (ent.renderer && ent.renderer.group && !ent.renderer.group.parent) {
                        this.scene.add(ent.renderer.group);
                    }
                    
                    if (ent.renderer) {
                        ent.renderer.render(ent, partialTicks);
                        ent.renderer.group.visible = true;
                    }
                }
            }
        });

        // Cleanup
        for (let [key, ent] of this.spawnerMobEntities) {
            if (!activeSpawners.has(key)) {
                if (ent.renderer && ent.renderer.group) this.scene.remove(ent.renderer.group);
                this.spawnerMobEntities.delete(key);
            }
        }
    }

    renderStructureOutlines(partialTicks) {
        this.structureOutlines.clear();
        if (!this.minecraft.world) return;

        const world = this.minecraft.world;
        const player = this.minecraft.player;

        world.tileEntities.forEach((te, key) => {
            const coords = key.split(",");
            const x = parseInt(coords[0]);
            const y = parseInt(coords[1]);
            const z = parseInt(coords[2]);

            const id = world.getBlockAt(x, y, z);
            if (id === 255) { // Structure Block ID
                // Draw outline for this structure block
                const sx = te.sizeX || 1;
                const sy = te.sizeY || 1;
                const sz = te.sizeZ || 1;
                const ox = x + (te.offsetX || 0);
                const oy = y + (te.offsetY || 0);
                const oz = z + (te.offsetZ || 0);

                const geo = new THREE.BoxGeometry(sx, sy, sz);
                const edges = new THREE.EdgesGeometry(geo);
                const line = new THREE.LineSegments(edges, this.structureOutlineMaterial);
                
                // Position at center of capture box
                line.position.set(ox + sx / 2, oy + sy / 2, oz + sz / 2);
                this.structureOutlines.add(line);
            }
        });
    }

    renderBlockHitBox(player, partialTicks) {
        let hitResult = player.rayTrace(5, partialTicks);
        let hitBoxVisible = !(hitResult === null);
        if ((this.blockHitBox.visible = hitBoxVisible)) {
            let x = hitResult.x;
            let y = hitResult.y;
            let z = hitResult.z;

            // Get block type
            let world = this.minecraft.world;
            let typeId = world.getBlockAt(x, y, z);
            let block = Block.getById(typeId);

            if (typeId !== 0) {
                let boundingBox = block.getBoundingBox(world, x, y, z);

                let offset = 0.01;

                let width = boundingBox.width() + offset;
                let height = boundingBox.height() + offset;
                let depth = boundingBox.depth() + offset;

                // Update size of hit box
                this.blockHitBox.scale.set(
                    width,
                    height,
                    depth
                );

                // Update position of hit box
                this.blockHitBox.position.set(
                    x + width / 2 / width - 0.5 + boundingBox.maxX - width / 2 + offset / 2,
                    y + height / 2 / height - 0.5 + boundingBox.maxY - height / 2 + offset / 2,
                    z + depth / 2 / depth - 0.5 + boundingBox.maxZ - depth / 2 + offset / 2,
                );
            }
        }
    }

    translate(stack, x, y, z) {
        stack.translateX(x);
        stack.translateY(y);
        stack.translateZ(z);
    }

    rebuildClouds() {
        if (!this.textureClouds || !this.textureClouds.image || this.textureClouds.image.width <= 1) return;
        
        this.cloudGroup.clear();
        
        const img = this.textureClouds.image;
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        
        const w = canvas.width;
        const h = canvas.height;
        
        // 1 pixel = 16 blocks (1 chunk width)
        const scale = 16; 
        const thickness = 4; // Height of cloud layer
        this.cloudWidth = w * scale;
        
        const isSolid = (x, z) => {
            if (x < 0 || x >= w || z < 0 || z >= h) return false;
            // Check alpha channel
            return data[(z * w + x) * 4 + 3] > 64;
        };

        const cloudTess = new Tessellator();
        // Cloud material: opaque white
        cloudTess.material.side = THREE.DoubleSide;
        cloudTess.material.transparent = false;
        cloudTess.material.opacity = 1.0;
        cloudTess.material.depthWrite = true;
        
        cloudTess.startDrawing();
        
        for (let z = 0; z < h; z++) {
            for (let x = 0; x < w; x++) {
                if (!isSolid(x, z)) continue;
                
                // Box coords
                const x0 = x * scale;
                const x1 = x0 + scale;
                const z0 = z * scale;
                const z1 = z0 + scale;
                const y0 = 0;
                const y1 = thickness;
                
                // Top face (Y+)
                cloudTess.setColor(1.0, 1.0, 1.0);
                cloudTess.addVertex(x0, y1, z1);
                cloudTess.addVertex(x1, y1, z1);
                cloudTess.addVertex(x1, y1, z0);
                cloudTess.addVertex(x0, y1, z0);
                
                // Bottom face (Y-)
                cloudTess.setColor(0.7, 0.7, 0.7);
                cloudTess.addVertex(x0, y0, z0);
                cloudTess.addVertex(x1, y0, z0);
                cloudTess.addVertex(x1, y0, z1);
                cloudTess.addVertex(x0, y0, z1);
                
                // Sides (Shaded for 3D depth effect)
                const s1 = 0.85; // North/South shading
                const s2 = 0.75; // East/West shading
                
                if (!isSolid(x, z - 1)) { // North
                    cloudTess.setColor(s1, s1, s1);
                    cloudTess.addVertex(x0, y1, z0);
                    cloudTess.addVertex(x1, y1, z0);
                    cloudTess.addVertex(x1, y0, z0);
                    cloudTess.addVertex(x0, y0, z0);
                }
                if (!isSolid(x, z + 1)) { // South
                    cloudTess.setColor(s1, s1, s1);
                    cloudTess.addVertex(x0, y0, z1);
                    cloudTess.addVertex(x1, y0, z1);
                    cloudTess.addVertex(x1, y1, z1);
                    cloudTess.addVertex(x0, y1, z1);
                }
                if (!isSolid(x - 1, z)) { // West
                    cloudTess.setColor(s2, s2, s2);
                    cloudTess.addVertex(x0, y1, z1);
                    cloudTess.addVertex(x0, y1, z0);
                    cloudTess.addVertex(x0, y0, z0);
                    cloudTess.addVertex(x0, y0, z1);
                }
                if (!isSolid(x + 1, z)) { // East
                    cloudTess.setColor(s2, s2, s2);
                    cloudTess.addVertex(x1, y0, z1);
                    cloudTess.addVertex(x1, y0, z0);
                    cloudTess.addVertex(x1, y1, z0);
                    cloudTess.addVertex(x1, y1, z1);
                }
            }
        }
        
        const mesh = cloudTess.draw(this.cloudGroup);
        if (mesh) {
            // Center the geometry so movement is relative to mesh center
            mesh.geometry.center();
            mesh.matrixAutoUpdate = true;
        }
    }

    bobbingAnimation(player, stack, partialTicks, isHand, mirrored = false) {
        let walked = player.prevDistanceWalked + (player.distanceWalked - player.prevDistanceWalked) * partialTicks;
        let yaw = player.prevCameraYaw + (player.cameraYaw - player.prevCameraYaw) * partialTicks;
        let pitch = player.prevCameraPitch + (player.cameraPitch - player.prevCameraPitch) * partialTicks;
    
        if (isHand) {
            let bobX = Math.sin(walked * Math.PI) * yaw * 0.8;
            let bobY = -Math.abs(Math.cos(walked * Math.PI) * yaw * 0.4);
            let bobAngle = Math.sin(walked * Math.PI) * yaw * 4.0;
            
            if (mirrored) {
                bobX = -bobX;
                bobAngle = -bobAngle;
            }

            this.translate(stack, bobX, bobY, 0.0);
            stack.rotateZ(MathHelper.toRadians(bobAngle));
        } else {
             this.translate(
                stack,
                Math.sin(walked * Math.PI) * yaw * 0.5,
                -Math.abs(Math.cos(walked * Math.PI) * yaw),
                0.0
            );
    
            stack.rotateZ(MathHelper.toRadians(Math.sin(walked * Math.PI) * yaw * 3.0));
            stack.rotateX(MathHelper.toRadians(Math.abs(Math.cos(walked * Math.PI - 0.2) * yaw) * 5.0));
        }
    
        stack.rotateX(MathHelper.toRadians(pitch));
    }

    reset() {
        if (this.minecraft.world !== null) {
            this.scene.remove(this.minecraft.world.group);
        }
        this.webRenderer.clear();
        this.overlay.clear();
    }
}