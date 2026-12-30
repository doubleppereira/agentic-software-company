import { show } from "./view.ts";

const SCENE = "home/scene.js";

const loadScene = () => {
  const script = document.createElement("script");
  script.src = SCENE;
  script.addEventListener("error", () => show("no-3d"));
  document.head.append(script);
};

const savesData = "connection" in navigator && (navigator.connection as { readonly saveData?: boolean }).saveData === true;

if (savesData) show("no-3d");
else requestAnimationFrame(() => setTimeout(loadScene));
