import { createScene } from './scene.js';
import { createTrack } from './track.js';
import { createPlayer } from './player.js';
import { createObstacles } from './obstacles.js';
import { createHud } from './hud.js';
import { createGame } from './game.js';
import { registerInput } from './input.js';
import { startLoop } from './loop.js';

const { scene, camera, renderer } = createScene();
const track = createTrack(scene);
const player = createPlayer(scene);
const obstacles = createObstacles(scene);
const hud = createHud();
const game = createGame({ track, player, obstacles, hud });

hud.showHome(game.start);
registerInput({
  onStart: game.start,
  onLeft: player.moveLeft,
  onRight: player.moveRight,
  onJump: player.jump,
  onSlide: player.slide,
  isPlaying: game.isPlaying
});
startLoop({ game, scene, camera, renderer, player });
