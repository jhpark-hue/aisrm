export const MODELS = Object.freeze({
  "3b": { parameters: 3, filename: "qwen2.5-3b-instruct-q4_k_m.gguf" },
  "7b": { parameters: 7, filename: "qwen2.5-7b-instruct-q4_k_m.gguf" },
  "8b": { parameters: 8, filename: "Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf" },
});

export function chooseModel({ ramGb = 0, avx2 = false, cores = 1, vramMb = 0, requested = "auto" }) {
  if (requested !== "auto") {
    if (!Object.hasOwn(MODELS, requested)) throw new Error(`Unsupported model: ${requested}`);
    return requested;
  }
  if (!avx2 || ramGb < 12) return "3b";
  if (ramGb >= 32 && (vramMb >= 12000 || cores >= 12)) return "8b";
  return "7b";
}

export function assertModelCap(model) {
  const entry = MODELS[model];
  if (!entry || entry.parameters > 8) throw new Error(`Model exceeds the 8B cap: ${model}`);
  return entry;
}

if (process.argv[1]?.endsWith("/model-selection.mjs") || process.argv[1] === "model-selection.mjs") {
  const args = process.argv.slice(2).reduce((all, value, index, values) => {
      if (!value.startsWith("--")) return all;
      all[value.slice(2)] = values[index + 1];
      return all;
    }, {});
  const selected = chooseModel({
    ramGb: Number(args.ram ?? 0),
    avx2: args.avx2 === "yes",
    cores: Number(args.cores ?? 1),
    vramMb: Number(args.vram ?? 0),
    requested: args.model ?? "auto",
  });
  assertModelCap(selected);
  console.log(selected);
}