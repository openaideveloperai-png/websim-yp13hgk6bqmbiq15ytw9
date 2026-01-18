export default class ScreenRenderer {

    constructor(minecraft, window) {
        this.minecraft = minecraft;
        this.window = window;
    }

    initialize() {
        this.resolution = this.minecraft.isInGame() ? 1 : this.minecraft.window.scaleFactor;

        // Update canvas sizes
        this.window.canvas2d.width = this.window.width * this.resolution;
        this.window.canvas2d.height = this.window.height * this.resolution;
        this.window.canvasCounts.width = this.window.width * this.resolution;
        this.window.canvasCounts.height = this.window.height * this.resolution;

        // Get context stacks
        this.stack2d = this.window.canvas2d.getContext('2d');
        this.stackCounts = this.window.canvasCounts.getContext('2d');
        
        [this.stack2d, this.stackCounts].forEach(ctx => {
            ctx.webkitImageSmoothingEnabled = false;
            ctx.mozImageSmoothingEnabled = false;
            ctx.imageSmoothingEnabled = false;
        });
    }

    render(partialTicks) {
        let mouseX = this.minecraft.window.mouseX;
        let mouseY = this.minecraft.window.mouseY;

        // Clear canvases using physical pixel dimensions
        this.stack2d.clearRect(0, 0, this.window.width * this.resolution, this.window.height * this.resolution);
        this.stackCounts.clearRect(0, 0, this.window.width * this.resolution, this.window.height * this.resolution);

        // Prepare context for GUI
        this.stack2d.save();
        this.stack2d.scale(this.resolution, this.resolution);

        // Prepare context for Item Counts (separate layer)
        this.stackCounts.save();
        this.stackCounts.scale(this.resolution, this.resolution);

        try {
            if (this.minecraft.isInGame() && this.minecraft.loadingScreen === null) {
                // Overlay (Bars, Hotbar Background)
                this.minecraft.ingameOverlay.render(this.stack2d, mouseX, mouseY, partialTicks);
                
                // Item Counts (Rendered onto top layer canvasCounts)
                this.minecraft.ingameOverlay.renderCounts(this.stackCounts, mouseX, mouseY, partialTicks);
            }

            if (this.minecraft.currentScreen !== null) {
                this.minecraft.currentScreen.drawScreen(this.stack2d, mouseX, mouseY, partialTicks);
                
                // Draw tooltips on top of everything else (including 3D items)
                if (typeof this.minecraft.currentScreen.drawForeground === 'function') {
                    this.minecraft.currentScreen.drawForeground(this.stackCounts, mouseX, mouseY, partialTicks);
                }

                // Draw Controller Cursor if active
                if (this.minecraft.usingControllerCursor) {
                    this.drawControllerCursor(this.stackCounts, mouseX, mouseY);
                }
            }

            // Render 3D items AFTER screens have queued them for the current frame
            if ((this.minecraft.isInGame() || this.minecraft.currentScreen !== null) && this.minecraft.loadingScreen === null) {
                this.minecraft.itemRenderer.render(partialTicks);
            }
        } catch (e) {
            console.error(e);
        }

        this.stack2d.restore();
        this.stackCounts.restore();
    }

    drawControllerCursor(stack, x, y) {
        // Simple pixel-art cursor rendering
        const size = 12;
        const colorBorder = "#FFFFFF";
        const colorFill = "#000000";

        stack.save();
        stack.translate(x, y);
        
        // Drop shadow / Outer border
        stack.fillStyle = "rgba(0,0,0,0.3)";
        stack.beginPath();
        stack.moveTo(1, 1);
        stack.lineTo(1, size + 1);
        stack.lineTo(size * 0.7 + 1, size * 0.7 + 1);
        stack.closePath();
        stack.fill();

        // Main White Border
        stack.fillStyle = colorBorder;
        stack.beginPath();
        stack.moveTo(0, 0);
        stack.lineTo(0, size);
        stack.lineTo(size * 0.7, size * 0.7);
        stack.closePath();
        stack.fill();

        // Inner Black Fill
        stack.fillStyle = colorFill;
        stack.beginPath();
        stack.moveTo(1.5, 2.5);
        stack.lineTo(1.5, size - 3.5);
        stack.lineTo(size * 0.5 - 0.5, size * 0.5 - 0.5);
        stack.closePath();
        stack.fill();

        stack.restore();
    }

    reset() {
        this.stack2d.clearRect(0, 0, this.window.width * this.resolution, this.window.height * this.resolution);
        this.stackCounts.clearRect(0, 0, this.window.width * this.resolution, this.window.height * this.resolution);
    }

}