import { Raycaster, Vector2 } from "three";
import { approach } from "./ease.ts";
import type { Point } from "./look.ts";
import { readPage } from "./page.ts";
import { viewOf } from "./poses.ts";
import { createStage, type Moment } from "./stage.ts";
import { createTroupe } from "./troupe.ts";
import { show } from "./view.ts";

const CALL = 2;

const toPoint = ({ clientX, clientY }: MouseEvent): Point => [(clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2];

const watchPointer = () => {
  let at: Point | undefined;
  addEventListener("pointermove", (event) => (at = event.pointerType === "touch" ? undefined : toPoint(event)), { passive: true });
  document.documentElement.addEventListener("pointerleave", () => (at = undefined));
  return () => at;
};

const start = () => {
  const page = readPage();
  const troupe = createTroupe();
  const pointer = watchPointer();
  let progress = page.progress();

  const draw = (moment: Moment) => {
    const { width, height } = stage.size();
    progress = moment.still ? page.progress() : approach(progress, page.progress(), moment.seconds, 7);
    const view = viewOf({ width, height, progress });
    stage.frame(view);
    page.showWords(progress);
    troupe.act({ moment, progress, view, called: page.called(), pointer: pointer(), dark: page.paint(progress) });
    if (Math.abs(progress - CALL) > 0.5) return;
    troupe.feet().forEach((foot, index) => {
      const { x, y } = foot.project(stage.camera);
      page.placeName(index, ((x + 1) / 2) * width, ((1 - y) / 2) * height);
    });
  };

  const lost = () => {
    page.flatten();
    show("no-3d");
  };

  const stage = createStage({ canvas: page.canvas, draw, lost });
  stage.scene.add(...troupe.bodies);
  stage.start();
  page.onYes(troupe.cheer);
  page.canvas.addEventListener("click", (event) => {
    const finger = new Raycaster();
    finger.setFromCamera(new Vector2(...toPoint(event)), stage.camera);
    const [touched] = finger.intersectObjects(troupe.bodies);
    if (touched) troupe.poke(touched.object);
  });
  show("is-3d");
};

try {
  start();
} catch (error) {
  console.warn("The page shows without its 3D scene:", error);
  show("no-3d");
}
