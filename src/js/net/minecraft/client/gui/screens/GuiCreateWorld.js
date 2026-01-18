import GuiScreen from "../GuiScreen.js";
import GuiButton from "../widgets/GuiButton.js";
import World from "../../world/World.js";
import GuiTextField from "../widgets/GuiTextField.js";
import Random from "../../../util/Random.js";
import Long from "../../../../../../../libraries/long.js";
import GuiSwitchButton from "../widgets/GuiSwitchButton.js";

export default class GuiCreateWorld extends GuiScreen {

    constructor(previousScreen, preset = null) {
        super();

        this.previousScreen = previousScreen;
        this.preset = preset;

        // State
        this.inSettings = false;
        
        // Default Values
        this.gameType = "normal"; // "normal" or "skyblock"
        this.worldType = 0;
        this.gameMode = 0;
        this.bonusChest = false;
        this.startingMap = false;

        this.cachedName = "New World";
        this.cachedSeed = "";

        this.superflatLayers = [
            { id: 7, count: 1 },
            { id: 3, count: 2 },
            { id: 2, count: 1 }
        ];

        // Apply Preset
        if (this.preset) {
            if (this.preset.name) this.cachedName = "Copy of " + this.preset.name;
            if (this.preset.seed) this.cachedSeed = this.preset.seed;
            if (this.preset.worldType !== undefined) this.worldType = this.preset.worldType;
            if (this.preset.gameMode !== undefined) this.gameMode = this.preset.gameMode;
            if (this.preset.bonusChest !== undefined) this.bonusChest = this.preset.bonusChest;
            // startingMap and gameType not in preset structure currently, use defaults
        }
        
        this.worldTypeNames = ["Default", "Flat", "Small (350x350)", "Large (1000x1000)", "Amplified"];
    }

    init() {
        super.init();
        this.buttonList = []; // Clear

        if (this.inSettings) {
            this.initSettings();
        } else {
            this.initMain();
        }
    }

    initMain() {
        let y = this.height / 4;

        // --- Row -1: Game Type Button (Above Name) ---
        // Using a single button to cycle types instead of two
        
        let typeLabel = "Game Type: Normal";
        if (this.gameType === "skyblock") typeLabel = "Game Type: Skyblock";
        if (this.gameType === "oneblock") typeLabel = "Game Type: One Block";

        this.btnGameType = new GuiButton(typeLabel, this.width / 2 - 100, y - 24, 200, 20, () => {
            if (this.gameType === "normal") this.gameType = "skyblock";
            else if (this.gameType === "skyblock") this.gameType = "oneblock";
            else this.gameType = "normal";
            
            this.refreshGameTypeButtons();
        });
        
        this.buttonList.push(this.btnGameType);


        // --- Row 0: World Name ---
        this.fieldName = new GuiTextField(this.width / 2 - 100, y + 20, 200, 20);
        this.fieldName.maxLength = 32;
        this.fieldName.text = this.cachedName;
        this.buttonList.push(this.fieldName);


        // --- Row 1: World Seed ---
        this.fieldSeed = new GuiTextField(this.width / 2 - 100, y + 60, 200, 20);
        this.fieldSeed.maxLength = 30;
        this.fieldSeed.text = this.cachedSeed;
        this.buttonList.push(this.fieldSeed);


        // --- Row 2: World Settings Button (Under Seed) ---
        this.buttonList.push(new GuiButton("World Settings...", this.width / 2 - 100, y + 90, 200, 20, () => {
            this.cacheFields();
            this.inSettings = true;
            this.init();
        }));


        // --- Row 3: Game Mode ---
        this.btnGameMode = new GuiButton("Game Mode: " + (this.gameMode === 1 ? "Creative" : "Survival"), this.width / 2 - 100, y + 114, 98, 20, () => {
            this.gameMode = (this.gameMode + 1) % 2;
            this.btnGameMode.string = "Game Mode: " + (this.gameMode === 1 ? "Creative" : "Survival");
        });
        this.buttonList.push(this.btnGameMode);

        const difficulties = ["Peaceful", "Easy", "Normal", "Hard"];
        this.btnDifficulty = new GuiButton("Difficulty: " + difficulties[this.gameMode === 1 ? 0 : 2], this.width / 2 + 2, y + 114, 98, 20, () => {
            this.minecraft.settings.difficulty = (this.minecraft.settings.difficulty + 1) % 4;
            this.btnDifficulty.string = "Difficulty: " + difficulties[this.minecraft.settings.difficulty];
        });
        this.buttonList.push(this.btnDifficulty);


        // --- Footer: Create / Cancel ---
        let buttonY = this.height - 52;
        this.buttonList.push(new GuiButton("Create New World", this.width / 2 - 154, buttonY, 150, 20, () => {
            this.cacheFields();
            this.createWorld();
        }));
        this.buttonList.push(new GuiButton("Cancel", this.width / 2 + 4, buttonY, 150, 20, () => {
            this.minecraft.displayScreen(this.previousScreen);
        }));
    }

    initSettings() {
        let y = this.height / 4;
        
        // Starter Chest (Bonus Chest)
        this.buttonList.push(new GuiSwitchButton("Starter Chest", this.bonusChest, this.width / 2 - 100, y + 20, 200, 20, value => {
            this.bonusChest = value;
        }));

        // Starting Map
        this.buttonList.push(new GuiSwitchButton("Starting Map", this.startingMap, this.width / 2 - 100, y + 44, 200, 20, value => {
            this.startingMap = value;
        }));
        
        // World Type
        this.btnWorldType = new GuiButton("World Type: " + this.worldTypeNames[this.worldType], this.width / 2 - 100, y + 68, 200, 20, () => {
            this.worldType = (this.worldType + 1) % this.worldTypeNames.length;
            this.btnWorldType.string = "World Type: " + this.worldTypeNames[this.worldType];
            this.init(); 
        });
        this.buttonList.push(this.btnWorldType);

        if (this.worldType === 1) {
            // Synchronous button placeholder
            const btnCustomize = new GuiButton("Customize Flat...", this.width / 2 - 100, y + 92, 200, 20, () => {
                import("./GuiSuperflatLayers.js").then(module => {
                    this.minecraft.displayScreen(new module.default(this, this.superflatLayers));
                });
            });
            this.buttonList.push(btnCustomize);
        }

        // Done
        this.buttonList.push(new GuiButton("Done", this.width / 2 - 100, this.height - 52, 200, 20, () => {
            this.inSettings = false;
            this.init();
        }));
    }

    refreshGameTypeButtons() {
        if (this.btnGameType) {
            let label = "Game Type: Normal";
            if (this.gameType === "skyblock") label = "Game Type: Skyblock";
            if (this.gameType === "oneblock") label = "Game Type: One Block";
            this.btnGameType.string = label;
        }
    }

    cacheFields() {
        if (this.fieldName) this.cachedName = this.fieldName.getText();
        if (this.fieldSeed) this.cachedSeed = this.fieldSeed.getText();
    }

    createWorld() {
        let seed = this.cachedSeed;
        if (seed.length === 0) {
            seed = new Random().nextLong();
        } else if (typeof seed === "string") {
            let h = 0;
            for (let i = 0; i < seed.length; i++) {
                h = 31 * h + seed.charCodeAt(i);
            }
            seed = Long.fromNumber(h);
        }

        const worldId = 'w_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        const world = new World(this.minecraft, seed, worldId, this.gameMode);
        world.name = this.cachedName || "New World";
        world.worldType = this.worldType;
        if (this.worldType === 1) {
            world.superflatLayers = this.superflatLayers;
        }
        
        // Set options
        world._bonusChest = !!this.bonusChest;
        world._startingMap = !!this.startingMap;
        world._gameType = this.gameType; // "normal" or "skyblock"

        this.minecraft.loadWorld(world);
    }

    drawScreen(stack, mouseX, mouseY, partialTicks) {
        // Background
        this.drawDefaultBackground(stack);

        // Title
        this.drawCenteredString(stack, this.inSettings ? "World Settings" : "Create New World", this.width / 2, 20);

        if (!this.inSettings) {
            let y = this.height / 4;
            this.drawString(stack, "World Name", this.width / 2 - 100, y + 7, -6250336);
            this.drawString(stack, "World Seed", this.width / 2 - 100, y + 47, -6250336);
        }

        super.drawScreen(stack, mouseX, mouseY, partialTicks);
    }

    onClose() {

    }

}