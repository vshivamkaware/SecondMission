import fs from "node:fs";
import path from "node:path";
import { openApiSpec } from "../src/lib/openapi";

const target = path.join(process.cwd(), "docs", "openapi.json");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, `${JSON.stringify(openApiSpec, null, 2)}\n`);
console.log(`Wrote ${path.relative(process.cwd(), target)}`);
