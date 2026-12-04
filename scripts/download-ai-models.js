#!/usr/bin/env node

/**
 * Install the Transformers.js runtime models into one canonical directory.
 * The installer deliberately does not accept or print Hugging Face tokens.
 */
import { pipeline, env } from '@xenova/transformers';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCHEMA_VERSION = 1;
const MODELS = [
  { task: 'zero-shot-classification', id: 'Xenova/mobilebert-uncased-mnli', variant: 'default' },
  { task: 'image-feature-extraction', id: 'Xenova/clip-vit-base-patch32', variant: 'unquantized', options: { quantized: false } },
  { task: 'feature-extraction', id: 'Xenova/all-MiniLM-L6-v2', variant: 'quantized', options: { quantized: true } },
];

function destinationFromArgs() {
  const index = process.argv.indexOf('--dest');
  if (index !== -1) {
    if (!process.argv[index + 1]) throw new Error('--dest requires a directory');
    return path.resolve(process.argv[index + 1]);
  }
  // HF_HOME and TRANSFORMERS_CACHE are supported for container deployments.
  return path.resolve(process.env.HF_HOME || process.env.TRANSFORMERS_CACHE || path.join(ROOT, 'models', 'transformers'));
}

function isVerifyOnly() {
  return process.argv.includes('--verify-only');
}

function filesUnder(directory) {
  if (!fs.existsSync(directory)) return [];
  const output = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) output.push(...filesUnder(full));
    else output.push(full);
  }
  return output;
}

function modelDirectory(cacheRoot, id) {
  const [owner, name] = id.split('/');
  const candidates = [
    path.join(cacheRoot, id),
    path.join(cacheRoot, owner, name),
    path.join(cacheRoot, `models--${owner}--${name}`, 'snapshots'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const dirs = [candidate, ...fs.readdirSync(candidate, { withFileTypes: true })
        .filter(entry => entry.isDirectory()).map(entry => path.join(candidate, entry.name))];
      const found = dirs.find(directory => filesUnder(directory).some(file => path.basename(file) === 'config.json'));
      if (found) return found;
    }
  }
  return undefined;
}

function verifyModel(cacheRoot, model) {
  const directory = modelDirectory(cacheRoot, model.id);
  if (!directory) throw new Error(`${model.id}: model directory/config.json is missing`);
  const files = filesUnder(directory);
  const names = new Set(files.map(file => path.basename(file)));
  if (!names.has('config.json')) throw new Error(`${model.id}: config.json is missing`);
  if (!names.has('tokenizer.json') && !names.has('tokenizer_config.json')) {
    throw new Error(`${model.id}: tokenizer artifact is missing`);
  }
  if (!files.some(file => file.endsWith('.onnx') && fs.statSync(file).size > 0)) {
    throw new Error(`${model.id}: no non-empty ONNX artifact was found`);
  }
  return directory;
}

function manifest(destination) {
  return {
    schemaVersion: SCHEMA_VERSION,
    models: MODELS.map(({ id, task, variant }) => ({ id, task, variant })),
    installedAt: new Date().toISOString(),
  };
}

async function main() {
  const destination = destinationFromArgs();
  if (isVerifyOnly()) {
    MODELS.forEach(model => verifyModel(destination, model));
    console.log(`Transformers.js models verified: ${destination}`);
    return;
  }

  const parent = path.dirname(destination);
  fs.mkdirSync(parent, { recursive: true });
  const staging = fs.mkdtempSync(path.join(parent, `.transformers-staging-${process.pid}-`));
  try {
    env.cacheDir = staging;
    env.localModelPath = staging;
    env.allowRemoteModels = true;
    env.allowLocalModels = true;
    for (const model of MODELS) {
      console.log(`Downloading ${model.id} (${model.variant})...`);
      const instance = await pipeline(model.task, model.id, model.options || {});
      if (instance && typeof instance.dispose === 'function') await instance.dispose();
      verifyModel(staging, model);
    }
    fs.writeFileSync(path.join(staging, 'manifest.json'), `${JSON.stringify(manifest(destination), null, 2)}\n`, { mode: 0o644 });
    const backup = `${destination}.previous-${process.pid}`;
    if (fs.existsSync(destination)) fs.renameSync(destination, backup);
    fs.renameSync(staging, destination);
    if (fs.existsSync(backup)) fs.rmSync(backup, { recursive: true, force: true });
    console.log(`Transformers.js models installed: ${destination}`);
  } catch (error) {
    console.error(`Transformers.js model installation failed: ${error instanceof Error ? error.message : String(error)}`);
    throw error;
  } finally {
    if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true });
  }
}

main().catch(() => process.exit(1));