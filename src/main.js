/**
 * Phaser game configuration for KataKata Hanabi
 */
import MainMenuScene from './MainMenuScene.js'

import HanabiStartMenuScene from './kata-kata-hanabi/src/scenes/HanabiStartMenuScene.js'
import HanabiPlayScene from './kata-kata-hanabi/src/scenes/HanabiPlayScene.js'

import PicnicWorldSelectScene from './phonics-picnic/src/scenes/WorldSelectScene.js'
import PicnicLevelSelectScene from './phonics-picnic/src/scenes/LevelSelectScene.js'
import PicnicPlayScene from './phonics-picnic/src/scenes/PlayScene.js'

import CapybaraStartScene from './capybara-catch/src/scenes/StartMenuScene.js'
import CapybaraPlayScene from './capybara-catch/src/scenes/PlayScene.js'

import HandwritingPlayScene from './handwriting-game/src/scenes/HandwritingPlayScene.js'
import TemplateRecorderScene from './handwriting-game/src/scenes/TemplateRecorderScene.js'

import SoundSlashMapScene from './sound-slash/src/scenes/RiverMapScene.js'
import SoundSlashScene from './sound-slash/src/scenes/SoundSlashScene.js'
import SoundSlashWallScene from './sound-slash/src/scenes/StarWallScene.js'

import SushiStartScene from './sushi-spelling/src/scenes/StartMenuScene.js'
import SushiPlayScene from './sushi-spelling/src/scenes/PlayScene.js'
import SushiKaitenScene from './sushi-spelling/src/scenes/KaitenScene.js'

import MenuOverlayScene from './ui/MenuOverlayScene.js'

const config = {
    type: Phaser.AUTO,
    width: '100%',
	height: `100%`,
	backgroundColor: "#0b1c2d",
    scale: {
        // RESIZE keeps the game the same size as the window, so the whole
        // screen is used even when the window/pane is resized after load.
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    physics: {
        default: 'arcade',
        arcade: {
            debug: false
        }
    },

    scene: [
        MainMenuScene,
        HanabiStartMenuScene,
        HanabiPlayScene,
        PicnicWorldSelectScene,
        PicnicLevelSelectScene,
        PicnicPlayScene,
        CapybaraStartScene,
        CapybaraPlayScene,
        HandwritingPlayScene,
        TemplateRecorderScene,
        SoundSlashMapScene,
        SoundSlashScene,
        SoundSlashWallScene,
        SushiStartScene,
        SushiPlayScene,
        SushiKaitenScene,
        // Last so it renders (and receives clicks) above every game scene.
        // It starts itself and hides on MainMenuScene.
        MenuOverlayScene
    ]
}

const game = new Phaser.Game(config)

// Scenes lay themselves out from this.scale.width/height in create(), so when
// the window size changes we restart whatever is running (with the same init
// data, e.g. the chosen level) to re-lay it out at the new size. Debounced so
// dragging a window edge only triggers one restart.
let resizeTimer = null
let laidOutAt = null
game.scale.on('resize', (gameSize) => {
    const size = `${Math.round(gameSize.width)}x${Math.round(gameSize.height)}`
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
        if (size === laidOutAt) return
        laidOutAt = size
        game.scene.getScenes(true).forEach((scene) => {
            scene.scene.restart(scene.sys.settings.data)
        })
    }, 200)
})
game.events.once('ready', () => {
    laidOutAt = `${Math.round(game.scale.width)}x${Math.round(game.scale.height)}`
})
