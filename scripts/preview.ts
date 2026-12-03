import { mkdirSync, writeFileSync } from "node:fs";
import { catalog } from "../server/catalog.js";
mkdirSync("public/preview", { recursive: true });
writeFileSync("public/preview/pokedex.json", JSON.stringify(catalog));
