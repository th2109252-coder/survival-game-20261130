// Keyboard + mouse input, mapped into the plain object the world steps with.
// Mouse coordinates are converted from page pixels into the 1280x720 field.
import { VIEW } from './config.js';

export function createInput(canvas) {
  const input = {
    mx: 0, my: 0,
    interact: false, attack: false, attackAngle: null,
    eat: false, buildFire: false, buildShelter: false,
    mouseX: VIEW.width / 2, mouseY: 200,
    pressedStart: false, pressedRestart: false, pressedPause: false, pressedMute: false,
  };
  const keys = {};
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW.width,
      y: ((clientY - rect.top) / rect.height) * VIEW.height,
    };
  }
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys[event.code] = true;
    if (event.code === 'Enter' || event.code === 'Space') input.pressedStart = true;
    if (event.code === 'KeyR') input.pressedRestart = true;
    if (event.code === 'KeyP') input.pressedPause = true;
    if (event.code === 'KeyM') input.pressedMute = true;
    if (event.code === 'Space') event.preventDefault();
    sync();
  });
  window.addEventListener('keyup', (event) => {
    keys[event.code] = false;
    sync();
  });
  function sync() {
    const up = keys.KeyW || keys.ArrowUp;
    const down = keys.KeyS || keys.ArrowDown;
    const left = keys.KeyA || keys.ArrowLeft;
    const right = keys.KeyD || keys.ArrowRight;
    input.mx = (right ? 1 : 0) - (left ? 1 : 0);
    input.my = (down ? 1 : 0) - (up ? 1 : 0);
    input.interact = !!keys.KeyE;
    input.attack = !!keys.Space;
    if (keys.KeyQ && !input.eatQueued) { input.eat = true; input.eatQueued = true; }
    if (!keys.KeyQ) input.eatQueued = false;
    if (keys.Digit1 && !input.fireQueued) { input.buildFire = true; input.fireQueued = true; }
    if (!keys.Digit1) input.fireQueued = false;
    if (keys.Digit2 && !input.shelterQueued) { input.buildShelter = true; input.shelterQueued = true; }
    if (!keys.Digit2) input.shelterQueued = false;
  }
  canvas.addEventListener('mousemove', (event) => {
    const p = toField(event.clientX, event.clientY);
    input.mouseX = p.x; input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toField(event.clientX, event.clientY);
    input.mouseX = p.x; input.mouseY = p.y;
    input.pressedStart = true;
    input.mouseAttack = true;
    input.mouseAttackX = p.x;
    input.mouseAttackY = p.y;
    sync();
  });
  window.addEventListener('mouseup', () => {
    input.mouseAttack = false;
    sync();
  });
  input.consume = () => {
    const out = {
      start: input.pressedStart, restart: input.pressedRestart,
      pause: input.pressedPause, mute: input.pressedMute,
    };
    input.pressedStart = false; input.pressedRestart = false;
    input.pressedPause = false; input.pressedMute = false;
    return out;
  };
  input.consumeActions = () => {
    const out = { eat: input.eat, buildFire: input.buildFire, buildShelter: input.buildShelter };
    input.eat = false; input.buildFire = false; input.buildShelter = false;
    return out;
  };
  return input;
}
