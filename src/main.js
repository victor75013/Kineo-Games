import { createScene } from './core/scene.js';
import { createTrack } from './gameplay/track.js';
import { createPlayer } from './gameplay/player.js';
import { createObstacles } from './gameplay/obstacles.js';
import { createHud } from './ui/hud.js';
import { createGame } from './core/game.js';
import { registerInput } from './input/input.js';
import { startLoop } from './core/loop.js';
import { createCoachingMode } from './gameplay/coaching.js';
import { registerCoachingInput } from './input/coachingInput.js';

const { scene, camera, renderer, showRunnerBackground, showCoachingBackground } = createScene();
const track = createTrack(scene);
const player = createPlayer(scene);
const obstacles = createObstacles(scene);
const hud = createHud();
const game = createGame({ track, player, obstacles, hud });
const coaching = createCoachingMode(scene, hud, () => {
  coaching.resetVisual();
  showRunnerBackground();
  game.home(startCoaching);
});

function startRunner() {
  coaching.resetVisual();
  showRunnerBackground();
  game.start();
}

function startCoaching() {
  coaching.resetVisual();
  game.home(startCoaching);
  showCoachingBackground();
  coaching.start();
}

game.home(startCoaching);
hud.onPause(game.pause);
registerInput({
  onStart: startRunner,
  onLeft: player.moveLeft,
  onRight: player.moveRight,
  onJump: player.jump,
  onSlide: player.slide,
  isPlaying: game.isPlaying
});
registerCoachingInput(coaching);
startLoop({ game, coaching, scene, camera, renderer, player });
