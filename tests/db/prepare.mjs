// Builds the template database once before the test files run.
import { buildTemplate } from "./helpers.mjs";

await buildTemplate();
console.log("✓ test template database ready (shim + migrations + seed)");
