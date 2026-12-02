import { readdir, stat } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { pathToFileURL } from "node:url";

// Marketplace security-baseline-limits.mjs: keep the complete generated runtime
// inspectable. No scanner exclusions, compressed executables or download hooks.
export const limits = { file: 512 * 1024, total: 8 * 1024 * 1024, files: 1000 };

export async function checkRuntime(directory) {
  const root = resolve(directory);
  const files = [];
  async function visit(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const target = resolve(path, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`Runtime contains a symlink: ${relative(root, target)}`);
      if (entry.isDirectory()) await visit(target);
      else if (entry.isFile()) files.push({ path: relative(root, target), size: (await stat(target)).size });
    }
  }
  await visit(root);
  if (!files.length) throw new Error("Runtime is empty");
  const oversized = files.filter(file => file.size > limits.file);
  if (oversized.length) throw new Error(oversized.map(file => `${file.path}: ${file.size} bytes exceeds ${limits.file}`).join("\n"));
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > limits.total || files.length > limits.files) throw new Error("Runtime exceeds marketplace snapshot budget");
  return { files: files.length, total, largest: files.reduce((a, b) => a.size > b.size ? a : b) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = await checkRuntime(process.argv[2] || "dist");
  console.log(`Runtime size check: ${result.files} files, ${result.total} bytes; largest ${result.largest.path} (${result.largest.size} bytes).`);
}
