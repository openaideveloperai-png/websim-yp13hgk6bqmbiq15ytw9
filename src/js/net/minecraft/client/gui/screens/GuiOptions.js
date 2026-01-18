import GuiScreen from "../GuiScreen.js";
import GuiButton from "../widgets/GuiButton.js";
import GuiSwitchButton from "../widgets/GuiSwitchButton.js";
import GuiSliderButton from "../widgets/GuiSliderButton.js";
import GuiControls from "./GuiControls.js";
import GuiAccessibility from "./GuiAccessibility.js";
import GuiLANOpened from "./GuiLANOpened.js";
import GuiResourcePacks from "./GuiResourcePacks.js";

export default class GuiOptions extends GuiScreen {

    constructor(previousScreen) {
        super();

        this.previousScreen = previousScreen;
    }

    init() {
        super.init();

        let settings = this.minecraft.settings;

        // New two-column layout to match screenshot aesthetics
        const columnWidth = 150;
        const columnGap = 10;
        const totalWidth = columnWidth * 2 + columnGap;
        const startX = Math.round(this.width / 2 - totalWidth / 2);
        
        // Compact mode for small heights
        const isCompact = this.height < 280;
        const rowH = isCompact ? 22 : 28;
        
        let startY = Math.round(this.height / 2 - (isCompact ? 100 : 80));

        const leftX = startX;
        const rightX = startX + columnWidth + columnGap;
        let row = 0;

        // Column 1
        this.buttonList.push(new GuiButton("Sounds...", leftX, startY + 0 * rowH, columnWidth, 20, () => {
            import("./GuiSoundSettings.js").then(module => {
                this.minecraft.displayScreen(new module.default(this));
            });
        }));

        this.buttonList.push(new GuiSwitchButton("Smooth Lighting", settings.ambientOcclusion, leftX, startY + 1 * rowH, columnWidth, 20, value => {
            settings.ambientOcclusion = value;
            this.minecraft.worldRenderer.rebuildAll();
        }));

        // Controls swapped to where View Bobbing was
        this.buttonList.push(new GuiButton("Controls...", leftX, startY + 2 * rowH, columnWidth, 20, () => {
            this.minecraft.displayScreen(new GuiControls(this));
        }));

        this.buttonList.push(new GuiSliderButton("Field of View", settings.fov, 50, 115, leftX, startY + 3 * rowH, columnWidth, 20, value => {
            settings.fov = value;
        }));

        this.buttonList.push(new GuiSliderButton("Render Distance", settings.viewDistance, 2, 20, leftX, startY + 4 * rowH, columnWidth, 20, value => {
            settings.viewDistance = value;
        }));

        this.buttonList.push(new GuiButton("Resource Packs - Still being crafted.", leftX, startY + 5 * rowH, columnWidth, 20, () => {
            this.minecraft.displayScreen(new GuiResourcePacks(this));
        }).setEnabled(false));

        // Column 2
        this.buttonList.push(new GuiSliderButton("FPS CAP", settings.fpsCap, 20, 130, rightX, startY + 0 * rowH, columnWidth, 20, value => {
            settings.fpsCap = value;
        }, 5).setDisplayNameBuilder((name, value) => {
            if (value >= 121) return name + ": Unlimited";
            return name + ": " + Math.floor(value);
        }));

        this.buttonList.push(new GuiSliderButton("Fog Density", settings.fogDensity, 0.0, 1.0, rightX, startY + 1 * rowH, columnWidth, 20, value => {
            settings.fogDensity = value;
        }, 0.01).setDisplayNameBuilder((name, value) => name + ": " + Math.floor(value * 100) + "%"));

        // Accessibility moved under Fog Density
        this.buttonList.push(new GuiButton("Accessibility...", rightX, startY + 2 * rowH, columnWidth, 20, () => {
            this.minecraft.displayScreen(new GuiAccessibility(this));
        }));

        // Resolution Scale moved under Accessibility (Column 2)
        this.buttonList.push(new GuiSliderButton("Resolution Scale", settings.resolutionScale, 0.25, 1.0, rightX, startY + 3 * rowH, columnWidth, 20, value => {
            settings.resolutionScale = value;
            this.minecraft.window.updateWindowSize();
        }, 0.25).setDisplayNameBuilder((name, value) => name + ": " + Math.floor(value * 100) + "%"));

        // Open to LAN and Difficulty moved further down in Column 2 if inGame
        if (this.minecraft.isInGame()) {
            this.buttonList.push(new GuiButton("Open to LAN", rightX, startY + 4 * rowH, columnWidth, 20, async () => {
                if (this.minecraft.multiplayer.isHosting) {
                    this.minecraft.displayScreen(new GuiLANOpened(this, this.minecraft.multiplayer.lanCode));
                } else if (this.minecraft.multiplayer.connected) {
                    this.minecraft.addMessageToChat("§cYou cannot host while joined to another LAN game.");
                    this.minecraft.displayScreen(null);
                } else if (this.minecraft.isInGame()) {
                    const code = await this.minecraft.multiplayer.host(this.minecraft.world);
                    if (code) {
                        this.minecraft.displayScreen(new GuiLANOpened(this, code));
                    }
                } else {
                    this.minecraft.addMessageToChat("§cEnter a world to start a LAN game.");
                }
            }));

            const difficulties = ["Peaceful", "Easy", "Normal", "Hard"];
            this.btnDifficulty = new GuiButton("Difficulty: " + difficulties[settings.difficulty], rightX, startY + 5 * rowH, columnWidth, 20, () => {
                settings.difficulty = (settings.difficulty + 1) % 4;
                this.btnDifficulty.string = "Difficulty: " + difficulties[settings.difficulty];
                settings.save();
            });
            this.buttonList.push(this.btnDifficulty);
        }

        // Done button centered below columns
        const doneY = startY + 7 * rowH + 10;
        this.buttonList.push(new GuiButton("Done", Math.round(this.width / 2 - 100), doneY, 200, 20, () => {
            this.minecraft.displayScreen(this.previousScreen);
        }));
    }

    drawScreen(stack, mouseX, mouseY, partialTicks) {
        // Use darker pixelated background for consistency and dim overlay
        this.drawDefaultBackground(stack);

        // Title - larger and centered
        this.drawCenteredString(stack, "Options", this.width / 2, 24);

        // Draw subtle subtitle line to match spacing from screenshot
        this.drawCenteredString(stack, "", this.width / 2, 36);

        // Render buttons (they have been positioned in init to form two columns)
        super.drawScreen(stack, mouseX, mouseY, partialTicks);
    }

    onClose() {
        // Save settings
        this.minecraft.settings.save();
    }

}