import { createScene } from './scene.js';
import { createTrack } from './track.js';
import { createPlayer } from './player.js';
import { createObstacles } from './obstacles.js';
import { createHud } from './hud.js';
import { createGame } from './game.js';
import { registerInput } from './input.js';
import { startLoop } from './loop.js';
import { createCoachingMode } from './coaching.js';
import { registerCoachingInput } from './coachingInput.js';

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

<<<<<<< HEAD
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
=======
hud.showHome(game.start);
>>>>>>> eb539da5da279133e47c69f33b8f331c84f89fc9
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
