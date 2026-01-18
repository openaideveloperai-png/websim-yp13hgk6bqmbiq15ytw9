export default class AchievementManager {
    constructor(minecraft) {
        this.minecraft = minecraft;
        this.achievements = {
            'takinginventory': { name: 'Taking Inventory', desc: 'Press E to open your inventory', icon: 'takinginventory.png' },
            'gettingwood': { name: 'Getting Wood', desc: 'Attack a tree until a block of wood pops out', icon: 'gettingwood.png' },
            'benchmaking': { name: 'Benchmarking', desc: 'Craft a workbench with four blocks of planks', icon: 'benchmaking.png' },
            'timetomine': { name: 'Time to Mine!', desc: 'Use planks and sticks to make a pickaxe', icon: 'timetomine.png' },
            'gettinganupgrade': { name: 'Getting an Upgrade', desc: 'Construct a better pickaxe', icon: 'gettinganupgrade.png' },
            'timetostrike': { name: 'Time to Strike!', desc: 'Use planks and sticks to make a sword', icon: 'timetostrike.png' },
            'acquirehardware': { name: 'Acquire Hardware', desc: 'Smelt an iron ingot', icon: 'acquirehardware.png' },
            'diamonds': { name: 'DIAMONDS!', desc: 'Acquire diamonds with your iron tools', icon: 'DIAMONDS.png' },
            'cowtipper': { name: 'Cow Tipper', desc: 'Acquire leather from a cow', icon: 'Cowtipper.png' },
            'intothenether': { name: 'Into the Nether', desc: 'Enter the Nether dimension', icon: 'Intothenether.png' },
            'thehaggler': { name: 'The Haggler', desc: 'Trade for more than 3 emeralds', icon: 'Thehaggler.png' },
            'timetofarm': { name: 'Time to Farm', desc: 'Plant a crop', icon: 'Timetofarmadvancement.png' },
            'hottopic': { name: 'Hot Topic', desc: 'Construct a furnace', icon: 'hottopic.png' },
            'bakebread': { name: 'Bake Bread', desc: 'Turn wheat into bread', icon: 'bakebread.png' },
            'porkchop': { name: 'Delicious', desc: 'Cook a porkchop', icon: 'porkchop (3).png' },
            'monsterhunter': { name: 'Monster Hunter', desc: 'Attack and kill a monster', icon: 'monsterhunter.png' },
            'ironman': { name: 'Iron Man', desc: 'Wear a full set of Iron Armor', icon: 'ironman.png' },
            'yummyfish': { name: 'A Delicious Fish', desc: 'Cook and eat a fish', icon: 'yummyfish.png' },
            'whenpigsfly': { name: 'When Pigs Fly', desc: 'Saddled pig died from falling', icon: 'whenpigsfly.png' },
            'dispsensewiththis': { name: 'Dispense With This', desc: 'Craft a dispenser', icon: 'dispsensewiththis.png' }
        };
        this.unlocked = {};
        this.queue = [];
        this.currentToast = null;
        this.toastTimer = 0;
        
        // Load unlocked from localStorage
        try {
            const saved = localStorage.getItem('mc_achievements_v1');
            if (saved) this.unlocked = JSON.parse(saved);
        } catch(e) {
            console.warn("Failed to load achievements", e);
        }
    }

    grant(id) {
        if (this.unlocked[id] || !this.achievements[id]) return;
        
        this.unlocked[id] = true;
        this.queue.push(this.achievements[id]);
        
        try {
            localStorage.setItem('mc_achievements_v1', JSON.stringify(this.unlocked));
        } catch (e) {
            console.warn("Failed to save achievement", e);
        }
        
        // Play sound if possible
        if (this.minecraft.player) {
            // this.minecraft.soundManager.playSound("random.levelup", this.minecraft.player.x, this.minecraft.player.y, this.minecraft.player.z, 1.0, 1.0);
            let username = this.minecraft.player.username || "Player";
            this.minecraft.addMessageToChat("§e" + username + " has just earned the achievement [" + this.achievements[id].name + "]");
        }
    }

    update() {
        if (this.currentToast) {
            this.toastTimer++;
            if (this.toastTimer > 150) { 
                this.currentToast = null;
            }
        } else if (this.queue.length > 0) {
            this.currentToast = this.queue.shift();
            this.toastTimer = 0;
        }
    }
    
    // Debug method to reset achievements
    reset() {
        this.unlocked = {};
        localStorage.removeItem('mc_achievements_v1');
        this.minecraft.addMessageToChat("Achievements reset.");
    }
}


