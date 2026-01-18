import GuiButton from "../widgets/GuiButton.js";
import GuiScreen from "../GuiScreen.js";
import GuiOptions from "./GuiOptions.js";
import GuiMainMenu from "./GuiMainMenu.js";
import GuiSkins from "./GuiSkins.js";
import GuiSaveError from "./GuiSaveError.js";

export default class GuiIngameMenu extends GuiScreen {

    constructor() {
        super();
    }

    init() {
        super.init();

        let y = this.height / 2 - 50;
        this.buttonList.push(new GuiButton("Back to Game", this.width / 2 - 100, y, 200, 20, () => {
            this.minecraft.displayScreen(null);
        }));

        this.buttonList.push(new GuiButton("Options...", this.width / 2 - 100, y + 24, 200, 20, () => {
            this.minecraft.displayScreen(new GuiOptions(this));
        }));

        this.buttonList.push(new GuiButton("Item Dev Tools", this.width / 2 - 100, y + 48, 200, 20, () => {
            import("./GuiDevTools.js").then(module => {
                this.minecraft.displayScreen(new module.default(this));
            });
        }));

        this.buttonList.push(new GuiButton("Skin", this.width / 2 - 100, y + 72, 200, 20, () => {
            this.minecraft.displayScreen(new GuiSkins(this));
        }));

        let isHosting = this.minecraft.multiplayer && this.minecraft.multiplayer.isHosting;
        if (isHosting) {
            this.buttonList.push(new GuiButton("Multiplayer Settings", this.width / 2 - 100, y + 96, 200, 20, () => {
                import("./GuiMultiplayerHostSettings.js").then(module => {
                    this.minecraft.displayScreen(new module.default(this));
                });
            }));
            y += 24;
        }
        
        let isClient = this.minecraft.multiplayer && this.minecraft.multiplayer.connected && !this.minecraft.multiplayer.isHosting;
        let quitText = isClient ? "Disconnect" : "Save and Quit to Title";

        this.buttonList.push(new GuiButton(quitText, this.width / 2 - 100, y + 96, 200, 20, () => {
            if (isClient) {
                // Client: Save info to host, then disconnect without local download
                this.minecraft.multiplayer.saveClientData();
                this.minecraft.multiplayer.disconnect();
                this.minecraft.loadWorld(null);
            } else if (this.minecraft.world) {
                // Host/Singleplayer: Save to disk
                // Display a "Saving..." message
                this.minecraft.displaySavingScreen("Saving world...");

                // Save asynchronously
                this.minecraft.world.saveWorldData().then(result => {
                    if (result.success) {
                        this.minecraft.loadWorld(null);
                    } else {
                        // If saving fails, show the error screen with download option
                        if (result.data) {
                            this.minecraft.displayScreen(new GuiSaveError(this, result.data, (this.minecraft.world.name || "world") + ".json"));
                        } else {
                            // If fatal error without data, just go back to menu
                            console.error("Fatal save error:", result.error);
                            this.minecraft.displayScreen(this);
                        }
                    }
                });
            } else {
                this.minecraft.loadWorld(null);
            }
        }));
    }

    drawScreen(stack, mouseX, mouseY, partialTicks) {
        // Background
        this.drawRect(stack, 0, 0, this.width, this.height, 'black', 0.6);

        // Title
        this.drawCenteredString(stack, "Game Menu", this.width / 2, 50);

        super.drawScreen(stack, mouseX, mouseY, partialTicks);
    }

}