// Lets the integration tests run the real model code without Next.js or MongoDB:
//   "@/..." imports resolve to src/, and "@/lib/db" is replaced by fakedb.mjs.
import { fileURLToPath, pathToFileURL } from "node:url";
import fs from "node:fs";

const SRC = fileURLToPath(new URL("../../src/", import.meta.url));
const FAKE_DB = new URL("./fakedb.mjs", import.meta.url).href;

export async function resolve(specifier, context, next) {
  if (specifier === "@/lib/db") return { url: FAKE_DB, shortCircuit: true };

  if (specifier.startsWith("@/")) {
    let path = SRC + specifier.slice(2);
    if (!fs.existsSync(path) && fs.existsSync(path + ".js")) path += ".js";
    return { url: pathToFileURL(path).href, shortCircuit: true };
  }

  return next(specifier, context);
}
