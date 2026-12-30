import {
  DirectionalLight, Mesh, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { View } from "./poses.ts";

const LENS = 28;
const REACH = 9;
const SHARPEST = 2;
const SOFTEST = 0.75;

export type Moment = { readonly seconds: number; readonly time: number; readonly still: boolean };
type Options = { readonly canvas: HTMLCanvasElement; readonly draw: (moment: Moment) => void; readonly lost: () => void };
export type Stage = {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly size: () => { readonly width: number; readonly height: number };
  readonly frame: (view: View) => void;
  readonly start: () => void;
};

const createLights = () => {
  const key = new DirectionalLight("#fff4e8", 3.7);
  key.position.set(-5, 7, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 7;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: 30 });
  const rim = new DirectionalLight("#ffe1d6", 1.6);
  rim.position.set(7, 3, -2);
  return [key, rim];
};

const createWall = () => {
  const wall = new Mesh(new PlaneGeometry(90, 60), new ShadowMaterial({ color: "#04242a", opacity: 0.26 }));
  wall.position.z = -1.1;
  wall.receiveShadow = true;
  return wall;
};

const createRenderer = (canvas: HTMLCanvasElement) => {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  return renderer;
};

const createScene = (renderer: WebGLRenderer) => {
  const scene = new Scene();
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.27;
  scene.add(createWall(), ...createLights());
  return scene;
};

const createSharpness = (apply: (ratio: number) => void) => {
  let ratio = Math.min(devicePixelRatio || 1, SHARPEST);
  let slow = 0;
  let seen = 0;
  apply(ratio);
  return (milliseconds: number) => {
    seen += 1;
    if (seen < 40 || milliseconds > 250) return;
    slow = milliseconds > 22 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow <= 30 || ratio <= SOFTEST) return;
    ratio = Math.max(SOFTEST, ratio * 0.8);
    slow = 0;
    seen = 0;
    apply(ratio);
  };
};

const createClock = (tick: (moment: Moment, milliseconds: number) => void) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let request = 0;
  let last = 0;
  let time = 0;
  const loop = (now: number) => {
    const milliseconds = last ? now - last : 16;
    const seconds = Math.min(milliseconds / 1000, 0.05);
    last = now;
    time += calm.matches ? 0 : seconds;
    tick({ seconds, time, still: calm.matches }, milliseconds);
    request = requestAnimationFrame(loop);
  };
  return (running: boolean) => {
    cancelAnimationFrame(request);
    last = 0;
    if (running) request = requestAnimationFrame(loop);
  };
};

export const createStage = ({ canvas, draw, lost }: Options): Stage => {
  const renderer = createRenderer(canvas);
  const scene = createScene(renderer);
  const camera = new PerspectiveCamera(LENS, 1, 0.5, 80);
  const size = () => ({ width: canvas.clientWidth || 1, height: canvas.clientHeight || 1 });
  const fit = () => renderer.setSize(size().width, size().height, false);
  const watch = createSharpness((ratio) => renderer.setPixelRatio(ratio));
  const run = createClock((moment, milliseconds) => {
    draw(moment);
    renderer.render(scene, camera);
    watch(milliseconds);
  });

  const frame = ({ aspect, span, shift: [x, y] }: View) => {
    const { width, height } = size();
    camera.aspect = aspect;
    camera.position.z = span / (2 * Math.tan((LENS * Math.PI) / 360));
    camera.setViewOffset(width, height, -x * width, y * height, width, height);
  };

  const start = () => {
    let visible = true;
    let works = true;
    fit();
    new ResizeObserver(fit).observe(canvas);
    const update = () => run(works && visible && !document.hidden);
    new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      update();
    }).observe(canvas);
    document.addEventListener("visibilitychange", update);
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      works = false;
      update();
      lost();
    });
  };

  return { scene, camera, size, frame, start };
};
