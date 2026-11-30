/**
 * Always-on-top overlay with a single "Menu" (home) button, so players can get
 * back to the main menu from any game screen without reloading.
 *
 * It starts with the game (active: true), sits above every game scene, and
 * hides itself while MainMenuScene is running. Only the button is interactive,
 * so clicks anywhere else fall through to the game underneath.
 *
 * The button lives in the bottom-right corner: the top corners are already used
 * by scores, back buttons and progress HUDs in most games.
 */
const MENU_SCENE = 'MainMenuScene';

export default class MenuOverlayScene extends Phaser.Scene {
    constructor() {
        super({ key: 'MenuOverlayScene', active: true });
    }

    create() {
        const W = this.scale.width;
        const H = this.scale.height;
        const SU = Phaser.Math.Clamp(Math.min(W, H) / 600, 0.7, 1.4);

        const margin = 14 * SU;
        const label = this.add.text(0, 0, '🏠 Menu', {
            fontFamily: 'Arial Rounded MT Bold, Arial, sans-serif',
            fontSize: `${Math.round(20 * SU)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#1b2a3a',
            strokeThickness: Math.max(2, Math.round(3 * SU)),
        }).setOrigin(0.5);

        const w = label.width + 28 * SU;
        const h = label.height + 14 * SU;
        const r = h / 2;

        // Dark translucent pill with a white rim: readable on dark and light backgrounds.
        const bg = this.add.graphics();
        const draw = (hover) => {
            bg.clear();
            bg.fillStyle(0x000000, 0.18).fillRoundedRect(-w / 2, -h / 2 + 3 * SU, w, h, r);
            bg.fillStyle(hover ? 0x3a6ea5 : 0x1b2a3a, hover ? 0.95 : 0.8).fillRoundedRect(-w / 2, -h / 2, w, h, r);
            bg.lineStyle(Math.max(2, 2.5 * SU), 0xffffff, 0.95).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
        };
        draw(false);

        this.button = this.add.container(W - margin - w / 2, H - margin - h / 2, [bg, label])
            .setSize(w, h)
            .setInteractive({ useHandCursor: true });

        this.button.on('pointerover', () => { draw(true); this.button.setScale(1.05); });
        this.button.on('pointerout', () => { draw(false); this.button.setScale(1); });
        this.button.on('pointerdown', (pointer, x, y, event) => {
            event.stopPropagation();
            this.goToMenu();
        });

        this.syncVisibility();
    }

    update() {
        this.syncVisibility();

        // Stay above every game scene, even if one calls bringToTop itself.
        const manager = this.scene.manager;
        if (manager.getIndex(this) !== manager.scenes.length - 1) {
            this.scene.bringToTop();
        }
    }

    // Invisible game objects receive no input, so hiding also disables the button.
    syncVisibility() {
        const visible = !this.scene.isActive(MENU_SCENE);
        if (this.button.visible !== visible) {
            this.button.setVisible(visible);
            if (!visible) this.input.setDefaultCursor('default');
        }
    }

    goToMenu() {
        const { INIT, SHUTDOWN } = Phaser.Scenes;
        this.scene.manager.getScenes(false).forEach((scene) => {
            const key = scene.sys.settings.key;
            // Anything started and not yet shut down: running, paused, sleeping,
            // or still loading its assets (which isActive() would miss).
            const status = scene.sys.settings.status;
            if (key !== this.sys.settings.key && status >= INIT && status < SHUTDOWN) {
                this.scene.stop(key);
            }
        });
        this.sound.stopAll();
        // launch (not start): start would shut this overlay down too.
        this.scene.launch(MENU_SCENE);
        this.button.setVisible(false);
        this.input.setDefaultCursor('default');
    }
}
