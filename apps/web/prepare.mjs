import { mkdirSync, copyFileSync } from "node:fs";
mkdirSync("public/runtime", { recursive: true });
for (const name of ["transformers.min.js", "ort-wasm-simd-threaded.jsep.mjs"]) {
  copyFileSync(
    "node_modules/@huggingface/transformers/dist/" + name,
    "public/runtime/" + name,
  );
}
const wasm = "ort-wasm-simd-threaded.jsep.wasm";
copyFileSync(
  "node_modules/onnxruntime-web/dist/" + wasm,
  "public/runtime/" + wasm,
);
