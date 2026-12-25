import './style.css';
import { GameApp } from './game/gameApp.ts';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const hudLayer = document.getElementById('hud-layer');

if (!canvas || !hudLayer) {
  throw new Error('Missing #game-canvas or #hud-layer in index.html');
}

new GameApp(canvas, hudLayer);
