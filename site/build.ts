import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { bundleSite } from "./bundle.ts";

const home = join(import.meta.dirname, "..", "docs", "home");
const scripts = await bundleSite();
scripts.forEach(({ name, text }) => writeFileSync(join(home, name), text));
