import * as THREE from "three";

export default class Tessellator {

    static timeUniform = { value: 0 };
    static wavingEnabledUniform = { value: 1.0 };
    static rainIntensityUniform = { value: 0.0 };
    static sunDirUniform = { value: new THREE.Vector3(0, 1, 0) };

    constructor() {
        this.material = new THREE.MeshBasicMaterial({
            side: THREE.FrontSide,
            transparent: false,
            depthTest: true,
            vertexColors: true,
            alphaTest: 0.5
        });

        this.material.onBeforeCompile = (shader) => {
            shader.uniforms.time = Tessellator.timeUniform;
            shader.uniforms.wavingEnabled = Tessellator.wavingEnabledUniform;
            shader.uniforms.rainIntensity = Tessellator.rainIntensityUniform;
            shader.uniforms.sunDir = Tessellator.sunDirUniform;

            shader.vertexShader = `
                uniform float time;
                uniform float wavingEnabled;
                attribute float waving;
                varying vec3 vWorldPosition;
                varying vec3 vNormalAttrib;
            ` + shader.vertexShader;

            shader.vertexShader = shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
                vNormalAttrib = normal;
                vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                vWorldPosition = worldPosition.xyz;
                vec3 transformed = vec3( position );
                if (wavingEnabled > 0.5 && waving > 0.01) {
                    float wave = sin(time * 2.2 + position.x * 0.4 + position.z * 0.4) * 0.12 * waving;
                    transformed.x += wave;
                    transformed.z += wave;
                }
                `
            );

            shader.fragmentShader = `
                uniform float rainIntensity;
                uniform vec3 sunDir;
                varying vec3 vWorldPosition;
                varying vec3 vNormalAttrib;
            ` + shader.fragmentShader;

            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <color_fragment>',
                `
                #include <color_fragment>
                if (rainIntensity > 0.01) {
                    vec3 viewDir = normalize(cameraPosition - vWorldPosition);
                    vec3 halfwayDir = normalize(sunDir + viewDir);
                    float spec = pow(max(dot(vNormalAttrib, halfwayDir), 0.0), 32.0);
                    // Add glossy specular highlight during rain
                    diffuseColor.rgb += vec3(0.4, 0.5, 0.6) * spec * rainIntensity;
                    // Slightly darken and saturate for "wet" look
                    diffuseColor.rgb *= (1.0 - 0.15 * rainIntensity);
                }
                `
            );
        };

        // Ensure Three.js treats this material as unique so onBeforeCompile is triggered and not cached as standard
        this.material.customProgramCacheKey = () => "waving_foliage_v2";

        this.red = 0;
        this.green = 0;
        this.blue = 0;
        this.alpha = 0;
    }

    bindTexture(texture) {
        this.material.map = texture;
        this.material.needsUpdate = true;
    }

    setTransparent(transparent) {
        this.material.transparent = transparent;
        // Translucent objects should not write to depth buffer to avoid occlusion of items/entities behind them
        this.material.depthWrite = !transparent;

        // Apply a subtle polygon offset to translucent materials to help resolve z-fighting 
        // with solid geometry at shared boundaries (like glass touching stone).
        if (transparent) {
            this.material.polygonOffset = true;
            this.material.polygonOffsetFactor = -0.05;
            this.material.polygonOffsetUnits = -0.05;
        } else {
            this.material.polygonOffset = false;
        }
    }

    startDrawing() {
        this.addedVertices = 0;
        this.vertices = [];
        this.uv = [];
        this.colors = [];
        this.wavingWeights = [];
        this.wavingWeight = 0.0;
    }

    setColorRGB(red, green, blue) {
        this.red = red;
        this.green = green;
        this.blue = blue;
    }

    setColor(red, green, blue, alpha = 1) {
        this.setColorRGB(red, green, blue);
        this.setAlpha(alpha);
    }

    multiplyColor(red, green, blue, alpha = 1) {
        this.red *= red;
        this.green *= green;
        this.blue *= blue;
        this.alpha *= alpha;
    }

    setAlpha(alpha) {
        this.alpha = alpha;
    }

    addVertex(x, y, z) {
        this.addedVertices++;

        // Add vertex
        this.vertices.push(x);
        this.vertices.push(y);
        this.vertices.push(z);

        // Add colors
        this.colors.push(this.red);
        this.colors.push(this.green);
        this.colors.push(this.blue);
        this.colors.push(this.alpha);

        // Add waving weight
        this.wavingWeights.push(this.wavingWeight);
    }

    addVertexWithUV(x, y, z, u, v) {
        this.addVertex(x, y, z);

        // Add UV
        this.uv.push(u);
        this.uv.push(v);
    }

    transformBrightness(brightness) {
        for (let i = 0; i < this.colors.length / 4; i++) {
            this.colors[i * 4 + 0] *= brightness;
            this.colors[i * 4 + 1] *= brightness;
            this.colors[i * 4 + 2] *= brightness;
        }
    }

    draw(group) {
        if (this.addedVertices === 0) {
            return null;
        }

        let geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.vertices), 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.colors), 4));
        geometry.setAttribute('waving', new THREE.BufferAttribute(new Float32Array(this.wavingWeights), 1));
        
        // Generate normals for lighting/gloss effects
        const normals = new Float32Array(this.addedVertices * 3);
        for(let i=0; i<this.addedVertices; i+=4) {
            // Basic face normal calculation for quads
            const p0 = new THREE.Vector3(this.vertices[i*3], this.vertices[i*3+1], this.vertices[i*3+2]);
            const p1 = new THREE.Vector3(this.vertices[(i+1)*3], this.vertices[(i+1)*3+1], this.vertices[(i+1)*3+2]);
            const p2 = new THREE.Vector3(this.vertices[(i+2)*3], this.vertices[(i+2)*3+1], this.vertices[(i+2)*3+2]);
            const v1 = new THREE.Vector3().subVectors(p1, p0);
            const v2 = new THREE.Vector3().subVectors(p2, p0);
            const n = new THREE.Vector3().crossVectors(v1, v2).normalize();
            for(let j=0; j<4; j++) {
                normals[(i+j)*3] = n.x;
                normals[(i+j)*3+1] = n.y;
                normals[(i+j)*3+2] = n.z;
            }
        }
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));

        if (this.uv.length > 0) {
            geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
        }

        // Create index array
        let index = [];
        let verticesPerFace = 4;
        for (let i = 0; i < this.addedVertices / verticesPerFace; i++) {
            index.push(i * verticesPerFace + 0);
            index.push(i * verticesPerFace + 2);
            index.push(i * verticesPerFace + 1);
            index.push(i * verticesPerFace + 0);
            index.push(i * verticesPerFace + 3);
            index.push(i * verticesPerFace + 2);
        }
        geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));

        let mesh = new THREE.Mesh(geometry, this.material.clone());
        // In some Three.js versions onBeforeCompile isn't automatically cloned; ensure it's copied
        mesh.material.onBeforeCompile = this.material.onBeforeCompile;
        mesh.material.customProgramCacheKey = this.material.customProgramCacheKey;
        group.add(mesh);
        return mesh;
    }

}