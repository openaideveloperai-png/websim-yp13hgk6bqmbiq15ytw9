import Block from "../world/block/Block.js";
import * as THREE from "three";

export default class SoundManager {

    static SOUND_DATA = {
        // Footsteps (Walking Only)
        "step.grass": ["https://files.catbox.moe/om0tev.ogg", "https://files.catbox.moe/meul49.ogg", "https://files.catbox.moe/fjiuid.ogg", "https://files.catbox.moe/tezv1w.ogg", "https://files.catbox.moe/ijmxt1.ogg", "https://files.catbox.moe/yozoe8.ogg"],
        "step.stone": ["https://files.catbox.moe/myn1kf.ogg", "https://files.catbox.moe/sbu2lg.ogg", "https://files.catbox.moe/1m77rk.ogg", "https://files.catbox.moe/xafhdo.ogg", "https://files.catbox.moe/3co712.ogg", "https://files.catbox.moe/3anmn3.ogg"],
        "step.wood": ["https://files.catbox.moe/urfeck.ogg", "https://files.catbox.moe/jbwnts.ogg", "https://files.catbox.moe/k78xmf.ogg"],
        "step.gravel": ["https://files.catbox.moe/gz4k62.ogg", "https://files.catbox.moe/2otebe.ogg", "https://files.catbox.moe/0o7k35.ogg", "https://files.catbox.moe/ttve2x.ogg"],
        "step.sand": ["https://files.catbox.moe/k953qy.ogg", "https://files.catbox.moe/rz8x7a.ogg", "https://files.catbox.moe/kkf7fk.ogg", "https://files.catbox.moe/7pjaxm.ogg", "https://files.catbox.moe/qzr297.ogg"],
        "step.snow": ["https://files.catbox.moe/odrfi5.ogg", "https://files.catbox.moe/nm9b04.ogg", "https://files.catbox.moe/ljxrad.ogg", "https://files.catbox.moe/zk614y.ogg"],
        "step.cloth": ["https://files.catbox.moe/96cniu.ogg", "https://files.catbox.moe/d2mpp9.ogg", "https://files.catbox.moe/tixqrd.ogg", "https://files.catbox.moe/wjopw2.ogg"],
        "step.granite": ["../../granite.mp3"],
        "step.diorite": ["../../diorite.mp3"],
        "step.andesite": ["../../andesite.mp3"],

        // Break sounds (Non-walking)
        "break.wood": ["https://files.catbox.moe/9nsv6m.ogg", "https://files.catbox.moe/my9f8i.ogg", "https://files.catbox.moe/uncvvr.ogg", "https://files.catbox.moe/gv6l11.ogg"],
        "break.stone": ["https://files.catbox.moe/7wcrra.ogg", "https://files.catbox.moe/ivmlma.ogg", "https://files.catbox.moe/1qv0d6.ogg", "https://files.catbox.moe/r0i4wa.ogg"],
        "break.gravel": ["https://files.catbox.moe/w1yc5h.ogg", "https://files.catbox.moe/rlfob5.ogg", "https://files.catbox.moe/io2933.ogg", "https://files.catbox.moe/38zp1h.ogg"],
        "break.grass": ["https://files.catbox.moe/wxs6dq.ogg", "https://files.catbox.moe/loq7ii.ogg", "https://files.catbox.moe/u10ym2.ogg", "https://files.catbox.moe/sisoxn.ogg"],
        "break.granite": ["../../granite.mp3"],
        "break.diorite": ["../../diorite.mp3"],
        "break.andesite": ["../../andesite.mp3"],
        "block.glass.break": ["https://files.catbox.moe/8lbkbr.ogg"],

        // Player/Entity Actions
        "random.eat": ["https://files.catbox.moe/1ttyoa.ogg", "https://files.catbox.moe/cj06h4.ogg", "https://files.catbox.moe/o02gwo.ogg"],
        "random.hit": ["https://files.catbox.moe/o6864w.ogg", "https://files.catbox.moe/56aorm.ogg", "https://files.catbox.moe/yc4ism.ogg"],
        "random.fall.small": ["https://files.catbox.moe/8p28to.ogg"],
        "random.fall.big": ["https://files.catbox.moe/rlq8qo.ogg"],
        "random.break_tool": ["https://files.catbox.moe/tmnqzr.ogg"],
        "random.explode": ["https://files.catbox.moe/pq0igw.ogg", "https://files.catbox.moe/bb14va.ogg"],
        
        // Interactions
        "crop.break": ["https://files.catbox.moe/mr95n1.ogg", "https://files.catbox.moe/cghc4r", "https://files.catbox.moe/s9o1pd.ogg"],
        "hoe.till": ["https://files.catbox.moe/edzsyr.ogg", "https://files.catbox.moe/lyzd05.ogg"],
        "item.bonemeal": ["https://files.catbox.moe/l4f09o.ogg"],
        "bucket.fill_water": ["https://files.catbox.moe/egop5b.ogg"],
        "bucket.fill_lava": ["https://files.catbox.moe/5audft.ogg"],
        "bucket.empty": ["https://files.catbox.moe/tsbw2y.ogg"],
        "armor.equip_iron": ["https://files.catbox.moe/saoahc.ogg"],
        "armor.equip_gold": ["https://files.catbox.moe/aqlvay.ogg"],
        "armor.equip_diamond": ["https://files.catbox.moe/ycwmhd.ogg"],
        "door.open": ["https://files.catbox.moe/ymqnaw.ogg"],
        "door.close": ["https://files.catbox.moe/psf4il.ogg"],
        "chest.open": ["https://files.catbox.moe/z3dq74.ogg"],
        "chest.close": ["https://files.catbox.moe/gqrolb.ogg"],
        "random.click": ["https://files.catbox.moe/gu6j81.ogg"],
        "random.pop": ["https://files.catbox.moe/9hyb58.ogg"],
        "random.hurt": ["https://files.catbox.moe/o6864w.ogg", "https://files.catbox.moe/56aorm.ogg", "https://files.catbox.moe/yc4ism.ogg"],
        "fire.ignite": ["https://esm.sh/minecraft-assets/data/1.12.2/assets/minecraft/sounds/fire/ignite.ogg"],
        "random.fizz": ["https://esm.sh/minecraft-assets/data/1.12.2/assets/minecraft/sounds/random/fizz.ogg"],
        "random.levelup": ["https://esm.sh/minecraft-assets/data/1.12.2/assets/minecraft/sounds/random/levelup.ogg"],
        "random.bow": ["https://esm.sh/minecraft-assets/data/1.12.2/assets/minecraft/sounds/random/bow.ogg"],
        "random.bowhit": ["https://esm.sh/minecraft-assets/data/1.12.2/assets/minecraft/sounds/random/bowhit1.ogg"],

        // New Explosive/Liquid/Minecart sounds
        "random.fuse": ["https://files.catbox.moe/3df2ok.ogg"],
        "random.splash": ["https://files.catbox.moe/d2ljrc.ogg", "https://files.catbox.moe/wgdcy5.ogg"],
        "random.splash_heavy": ["https://files.catbox.moe/je5qoi.ogg"],
        "liquid.water": ["https://files.catbox.moe/k5tpdj.ogg"],
        "liquid.lava": ["https://files.catbox.moe/emgytv.ogg"],
        "minecart.inside": ["https://files.catbox.moe/juaupg.ogg"],
        "minecart.base": ["https://files.catbox.moe/5m5i60.ogg"],
        "random.swim": [
            "https://files.catbox.moe/qffkdh.ogg", "https://files.catbox.moe/ilqxrv.ogg", "https://files.catbox.moe/vu231n.ogg", 
            "https://files.catbox.moe/va0hce.ogg", "https://files.catbox.moe/e8oaxb.ogg", "https://files.catbox.moe/lvwgew.ogg", 
            "https://files.catbox.moe/hzpiss.ogg", "https://files.catbox.moe/6w8ovz.ogg", "https://files.catbox.moe/k4q5y1.ogg", 
            "https://files.catbox.moe/399c0o.ogg", "https://files.catbox.moe/u9l0ky.ogg", "https://files.catbox.moe/bkqglk.ogg", 
            "https://files.catbox.moe/u4k0h9.ogg", "https://files.catbox.moe/2x1ml2.ogg", "https://files.catbox.moe/vtl1sg.ogg", 
            "https://files.catbox.moe/342d3o.ogg", "https://files.catbox.moe/a6md9u.ogg", "https://files.catbox.moe/fob75b.ogg"
        ],

        // Mob Sounds
        "mob.chicken.hurt": ["https://files.catbox.moe/vnzuqf.ogg", "https://files.catbox.moe/7st65l.ogg"],
        "mob.chicken.say": ["https://files.catbox.moe/qt2dt6.ogg", "https://files.catbox.moe/e1mn2r.ogg", "https://files.catbox.moe/k00xnz.ogg"],
        
        "mob.cow.hurt": ["https://files.catbox.moe/1vuudx.ogg", "https://files.catbox.moe/o4df1s.ogg", "https://files.catbox.moe/6cagxg.ogg"],
        "mob.cow.say": ["https://files.catbox.moe/uy3ke9.ogg", "https://files.catbox.moe/f2xd9o.ogg", "https://files.catbox.moe/1jtije", "https://files.catbox.moe/undr8t.ogg"],
        
        "mob.pig.death": ["https://files.catbox.moe/qxyz6t.ogg"],
        "mob.pig.say": ["https://files.catbox.moe/iet4jp.ogg", "https://files.catbox.moe/9qbr2t.ogg", "https://files.catbox.moe/rmxel2.ogg"],
        
        "mob.sheep.say": ["https://files.catbox.moe/76z03c.ogg", "https://files.catbox.moe/zvczub.ogg", "https://files.catbox.moe/l353hv.ogg"],
        "mob.sheep.shear": ["https://files.catbox.moe/bqysye.ogg"],

        // Villager
        "mob.villager.hurt": ["https://files.catbox.moe/r281k6.ogg", "https://files.catbox.moe/v8dt6g.ogg", "https://files.catbox.moe/b47syf.ogg", "https://files.catbox.moe/ttczoq.ogg"],
        "mob.villager.say": ["https://files.catbox.moe/ijtu5u.ogg", "https://files.catbox.moe/nrzimo.ogg", "https://files.catbox.moe/abdd9v.ogg"],
        "mob.villager.haggle": ["https://files.catbox.moe/clzbd2.ogg", "https://files.catbox.moe/lvb1r0.ogg", "https://files.catbox.moe/ese31o.ogg"],
        "mob.villager.death": ["https://files.catbox.moe/ets5a6.ogg"],

        // Spider
        "mob.spider.say": ["https://files.catbox.moe/9izc8l.ogg", "https://files.catbox.moe/x0ke82.ogg", "https://files.catbox.moe/qplh6m.ogg", "https://files.catbox.moe/tz72uv.ogg"],
        "mob.spider.death": ["https://files.catbox.moe/cfunby.ogg"],

        // Zombie
        "mob.zombie.hurt": ["https://files.catbox.moe/u4jjzz.ogg", "https://files.catbox.moe/34zs5l.ogg"],
        "mob.zombie.say": ["https://files.catbox.moe/g9ouwl.ogg", "https://files.catbox.moe/yhwhho.ogg", "https://files.catbox.moe/e8a7nh.ogg"],
        "mob.zombie.death": ["https://files.catbox.moe/5emczz.ogg"],

        // Creeper
        "mob.creeper.say": ["https://files.catbox.moe/wmuikz.ogg", "https://files.catbox.moe/krmptk.ogg", "https://files.catbox.moe/o1wrlo.ogg", "https://files.catbox.moe/tapt7d.ogg"],
        "mob.creeper.death": ["https://files.catbox.moe/rqmuyk.ogg"],

        // Slime
        "mob.slime.say": ["https://files.catbox.moe/pqw3y7.ogg"],
        "mob.slime.death": ["https://files.catbox.moe/l46l2w.ogg"]
    };

    constructor() {
        this.audioLoader = new THREE.AudioLoader();
        this.audioListener = null;
        this.bufferCache = new Map(); // name -> AudioBuffer[]
        this.bgm = null;
        this.voicePool = []; // Idle THREE.Audio/PositionalAudio objects

        // Track sounds triggered in the current frame to prevent "machine gun" effects during catch-up ticks
        this.soundsPlayedThisFrame = new Set();
        this.lastFrameTime = 0;
        
        // Add more categories for fallbacks
        SoundManager.SOUND_DATA["mob.creeper.fuse"] = ["https://files.catbox.moe/3df2ok.ogg"];
    }

    async create(worldRenderer) {
        this.worldRenderer = worldRenderer;
        this.scene = worldRenderer.scene;

        this.audioListener = new THREE.AudioListener();
        worldRenderer.camera.add(this.audioListener);

        // Aggressively preload and decode everything
        const loadPromises = [];
        for (let name in SoundManager.SOUND_DATA) {
            loadPromises.push(this.preloadSoundGroup(name));
        }
        await Promise.all(loadPromises);

        // Start background music
        this.playBackgroundMusic('../../minecraft.mp3', 0.4);
    }

    async preloadSoundGroup(name) {
        const urls = SoundManager.SOUND_DATA[name];
        if (!urls) return;

        const buffers = [];
        for (const url of urls) {
            try {
                const buffer = await this.loadBuffer(url);
                if (buffer) buffers.push(buffer);
            } catch (e) {
                console.warn(`Failed to preload sound: ${url}`, e);
            }
        }
        this.bufferCache.set(name, buffers);
    }

    loadBuffer(url) {
        return new Promise((resolve, reject) => {
            this.audioLoader.load(url, resolve, undefined, reject);
        });
    }

    updateVolumes() {
        const settings = this.worldRenderer?.minecraft?.settings;
        if (!settings) return;

        if (this.bgm) {
            this.bgm.setVolume(0.4 * settings.musicVolume);
        }
    }

    playBackgroundMusic(path, volume) {
        if (!this.audioListener || this.bgm) return;
        this.bgm = new THREE.Audio(this.audioListener);
        this.audioLoader.load(path, (buffer) => {
            this.bgm.setBuffer(buffer);
            this.bgm.setLoop(true);
            const musicVol = this.worldRenderer?.minecraft?.settings?.musicVolume ?? 1.0;
            this.bgm.setVolume(volume * musicVol);
            this.bgm.play();
        });
    }

    playSound(name, x, y, z, volume, pitch = 1.0) {
        if (!this.isCreated()) return null;

        // Prevent "Machine Gun" sound stacking during high-latency catch-up ticks
        const now = Date.now();
        if (now !== this.lastFrameTime) {
            this.soundsPlayedThisFrame.clear();
            this.lastFrameTime = now;
        }
        
        // If this specific sound variant (e.g. step.grass) already started this frame, skip it.
        // We allow some overlap for distinct sounds like hits vs steps.
        if (this.soundsPlayedThisFrame.has(name)) {
            return null;
        }
        this.soundsPlayedThisFrame.add(name);
        
        // Defensive check: prevent non-finite coordinates from reaching WebAudio spatialization
        if (isNaN(x) || isNaN(y) || isNaN(z)) return null;

        let masterVol = 1.0;
        if (this.worldRenderer?.minecraft?.settings) {
            masterVol = this.worldRenderer.minecraft.settings.soundVolume;
        }
        if (masterVol <= 0.001) return null;

        const buffers = this.bufferCache.get(name);
        if (!buffers || buffers.length === 0) {
            // Fallback load if not in cache (should be rare with preloading)
            this.preloadSoundGroup(name); 
            return null;
        }

        const buffer = buffers[Math.floor(Math.random() * buffers.length)];
        const isUI = name.includes("click") || name.includes("pop") || name.includes("levelup");

        // Find or create an available voice
        // Prefer finding one that is truly NOT playing to avoid cutting off active sounds
        let audio = this.voicePool.find(v => !v.isPlaying && (isUI ? !(v instanceof THREE.PositionalAudio) : (v instanceof THREE.PositionalAudio)));

        if (!audio) {
            if (isUI) {
                audio = new THREE.Audio(this.audioListener);
            } else {
                audio = new THREE.PositionalAudio(this.audioListener);
                // Adjust distance model for Minecraft-like falloff
                audio.setRefDistance(4.0); // Distance at which volume starts to drop
                audio.setRolloffFactor(1.0); // Speed of volume drop
                audio.setDistanceModel('inverse');
            }
            this.voicePool.push(audio);
            if (!isUI && this.scene) this.scene.add(audio);
        }

        // If we found a voice or created one, make sure it is ready
        if (audio.isPlaying) {
             // Only stop if we really have to (pool exhausted)
             audio.stop();
        }

        audio.setBuffer(buffer);
        if (audio instanceof THREE.PositionalAudio) {
            if (isFinite(x) && isFinite(y) && isFinite(z)) {
                audio.position.set(x, y, z);
                audio.updateMatrixWorld();
            } else {
                return null;
            }
        }

        // Standardize pitch variation (randomize only slightly)
        const finalPitch = pitch * (0.95 + Math.random() * 0.1);
        audio.setVolume(volume * masterVol * 0.7);
        if (audio.setPlaybackRate) {
            audio.setPlaybackRate(finalPitch);
        }

        audio.play();
        return audio;
    }

    stopAllSounds() {
        if (!this.voicePool) return;
        for (let audio of this.voicePool) {
            if (audio.isPlaying) audio.stop();
        }
    }

    isCreated() {
        return this.audioListener !== null;
    }
}