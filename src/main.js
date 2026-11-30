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

const config = {
    type: Phaser.AUTO,
    width: '100%',
	height: `100%`,
	backgroundColor: "#0b1c2d",
    scale: {
        mode: Phaser.Scale.FIT,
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
        SushiKaitenScene
    ]
}

const game = new Phaser.Game(config)
