import { fileURLToPath } from "url";
import path from "path";

export const LOCAL_LLM_FILE_NAME = "qwen2.5-3b-instruct-q4_k_m.gguf";
export const LOCAL_LLM_NAME = "Installer-selected GGUF (up to 8B)";

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));

export function getLocalLlmPath(): string {
  return path.resolve(
    process.env.LLAMA_MODEL_PATH ||
      path.join(serverDirectory, "..", "models", "llama", LOCAL_LLM_FILE_NAME),
  );
}