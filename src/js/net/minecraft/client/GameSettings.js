export default class GameSettings {

    constructor() {
        this.crouching = 'ShiftLeft';
        this.sprinting = 'ControlLeft';
        this.togglePerspective = 'F5';
        
        this.forward = 'KeyW';
        this.back = 'KeyS';
        this.left = 'KeyA';
        this.right = 'KeyD';
        this.jump = 'Space';
        this.inventory = 'KeyE';
        this.drop = 'KeyQ';
        this.chat = 'KeyT';
        this.command = 'Slash';

        this.thirdPersonView = 0;
        this.fov = 85;
        this.viewBobbing = true;
        this.ambientOcclusion = true;
        this.brightness = 0.5; // 0 to 1.0 (0.5 is default "Moody" vs "Bright")
        this.sensitivity = 100;
        this.viewDistance = 3;
        this.chunkLoad = 1; // número de chunks a carregar / opção "Carregar Chunks" (1-100)
        this.difficulty = 2; // 0: Peaceful, 1: Easy, 2: Normal, 3: Hard
        this.skin = "char.png";
        this.fogDensity = 0.2; // Default moderate fog
        this.optimizedLeaves = true;
        this.particles = 1; // 0: Minimal, 1: Normal, 2: Extra
        this.wavingFoliage = true;
        this.realisticWater = false;
        this.realisticClouds = false;
        this.activeResourcePack = null;
        this.foliageColorMode = 'base';
        this.foliageColorIntensity = 100;

        // New: low quality texture mode to improve performance (false = normal, true = low)
        this.lowQualityTextures = false;
        // New: resolution scaling (0.25 to 1.0)
        this.resolutionScale = 1.0;
        // New: remember first-run choice
        this.textureChoiceMade = false;

        this.username = "Player";

        // Visuals
        this.bilinearFiltering = false;

        // Accessibility & Chat Settings
        this.fpsCap = 130; // 130 = Unlimited
        this.soundVolume = 1.0;
        this.musicVolume = 1.0;
        this.mobVolume = 1.0;
        this.sfxVolume = 1.0;
        this.chatOpacity = 0.5; // Default background opacity
        this.chatTextOpacity = 1.0; // Default text opacity
        this.chatFadeSpeed = 6.0; // Default 6 seconds
        this.chatScale = 1.0;
        this.chatNameColor = 0; // 0=Default (White/Team)
        this.chatMessageColor = 0; // 0=Default (White)
        this.highContrast = false; // Fake setting for now
        this.textBackground = true; // Fake setting for now

        // Debug Info Toggles
        this.showCoordinates = true;
        this.showFPS = true;
        this.showLightUpdates = true;
        this.showChunkBorders = false;
        this.showEntityHitboxes = false;

        // Controller Settings
        this.controllerDeadzone = 0.15;
        this.controllerInvertY = false;
        this.controllerCursorSpeed = 6.0;
        this.controllerBinds = {
            "jump": 0,          // A / Cross
            "inventory": 3,     // Y / Triangle
            "drop": 12,         // Dpad Up
            "perspective": 8,   // Back / Share
            "next_item": 5,     // RB / R1
            "prev_item": 4,     // LB / L1
            "mine": 7,          // RT / R2
            "place": 6,         // LT / L2
            "menu": 9,          // Start / Options
            "menu2": 3,         // Y / Triangle
            "chat": 13,         // Dpad Down
            "sneak": 1,         // B / Circle
            "sprint": 10        // LS Click
        };
    }

    load() {
        for (let prop in this) {
            let nameEQ = prop + "=";
            let ca = document.cookie.split(';');
            for (let i = 0; i < ca.length; i++) {
                let c = ca[i];
                while (c.charAt(0) === ' ') c = c.substring(1, c.length);
                if (c.indexOf(nameEQ) === 0) {
                    let value = c.substring(nameEQ.length, c.length);
                    
                    // Handle JSON objects (like controllerBinds)
                    if (value.startsWith("{") || value.startsWith("[")) {
                        try {
                            value = JSON.parse(value);
                        } catch (e) {
                            // fallback to default if malformed
                            continue;
                        }
                    } else if (value.match(/^-?[0-9.]+$/)) {
                        value = parseFloat(value);
                    } else if (value === "true" || value === "false") {
                        value = (value === "true");
                    }
                    
                    this[prop] = value;
                }
            }
        }
    }

    save() {
        for (let prop in this) {
            let val = this[prop];
            // Serialize objects for cookie storage
            if (typeof val === 'object' && val !== null) {
                val = JSON.stringify(val);
            }
            document.cookie = prop + "=" + val + "; path=/; expires=Fri, 31 Dec 9999 23:59:59 GMT";
        }
    }

    reset() {
        const defaults = new GameSettings();
        for (let prop in defaults) {
            if (typeof defaults[prop] !== 'function') {
                this[prop] = defaults[prop];
            }
        }
        this.save();
    }

}