import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, "../src/shared");
mkdirSync(out, { recursive: true });
for (const f of ["raceSim.ts", "vehicles.ts"]) {
  copyFileSync(resolve(here, "../../lib", f), resolve(out, f));
}
console.log("synced shared files from ../lib");