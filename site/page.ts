import { Color } from "three";
import { isAwake } from "./awake.ts";
import { part, smooth } from "./ease.ts";
import { progressOf, visibilityOf } from "./progress.ts";

const need = <Kind extends Element>(selector: string, kind: new () => Kind): Kind => {
  const found = document.querySelector(selector);
  if (!(found instanceof kind)) throw new Error(`the page has no ${selector}`);
  return found;
};

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

const luminance = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

export const readPage = () => {
  const stage = need("#stage", HTMLElement);
  const canvas = need("#stage canvas", HTMLCanvasElement);
  const panels = all("[data-scene]");
  const words = all("[data-scene] > div");
  const seats = all("[data-from]");
  const grounds = panels.map((panel) => new Color(getComputedStyle(panel).getPropertyValue("--ground").trim()));

  const progress = () => {
    const boxes = panels.map((panel) => panel.getBoundingClientRect());
    return progressOf({ panels: boxes, screen: canvas.clientHeight || innerHeight });
  };

  const showWords = (now: number) =>
    words.forEach((element, index) => {
      const seen = visibilityOf({ index, progress: now });
      element.style.opacity = String(seen);
      element.toggleAttribute("data-away", seen === 0);
    });

  const paint = (now: number): number => {
    const first = Math.min(panels.length - 2, Math.floor(now));
    const [from, to] = [grounds[first], grounds[first + 1]];
    if (!from || !to) return 1;
    const ground = from.clone().lerp(to, smooth(part(now - first, 0.3, 0.7)));
    stage.style.backgroundColor = ground.getStyle();
    return 1 - smooth(part(luminance(ground), 0.05, 0.2));
  };

  const called = (): readonly number[] => {
    const size = document.querySelector<HTMLInputElement>('[name="size"]:checked')?.value ?? "s";
    const risky = need('[value="risk"]', HTMLInputElement).checked;
    return seats.map(({ dataset }) => (isAwake({ from: dataset["from"] ?? "", size, risky }) ? 1 : 0));
  };

  const placeName = (index: number, x: number, y: number) => {
    const seat = seats[index];
    const frame = seat?.closest("[data-scene] > div")?.getBoundingClientRect();
    if (seat && frame) seat.style.transform = `translate(${x - frame.left}px, ${y - frame.top}px) translate(-50%, 0)`;
  };

  const onYes = (cheer: () => void) =>
    need("#yes", HTMLButtonElement).addEventListener("click", () => {
      need("#answer", HTMLElement).textContent = "The team is happy. Nothing was really shipped: this is only the website.";
      cheer();
    });

  const flatten = () => {
    stage.style.backgroundColor = "";
    seats.forEach((seat) => (seat.style.transform = ""));
    words.forEach((element) => {
      element.style.opacity = "";
      element.removeAttribute("data-away");
    });
  };

  return { canvas, progress, showWords, paint, called, placeName, onYes, flatten };
};
