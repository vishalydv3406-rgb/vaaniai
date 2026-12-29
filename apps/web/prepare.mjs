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
// ONNX Runtime selects its WASM loader at runtime according to the browser.
for (const variant of ["asyncify", "jspi"]) {
  for (const ext of ["mjs", "wasm"]) {
    const name = "ort-wasm-simd-threaded." + variant + "." + ext;
    copyFileSync(
      "node_modules/onnxruntime-web/dist/" + name,
      "public/runtime/" + name,
    );
  }
}
for (const name of [
  "ort.wasm.min.mjs",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
]) {
  copyFileSync(
    "node_modules/onnxruntime-web/dist/" + name,
    "public/runtime/" + name,
  );
}
