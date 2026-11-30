#!/bin/bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
checkout=${1:?Usage: ./build.sh /path/to/vaultys-wallet-auth}
checkout=$(cd -- "$checkout" && pwd -P)
if [[ ! -f $checkout/packages/wallet-auth/dist/index.js || ! -d $checkout/examples/direct/node_modules/vite ]]; then
    printf '%s\n' 'Run pnpm install --frozen-lockfile and pnpm --filter @vaultys/wallet-auth build in the wallet-auth checkout.' >&2
    exit 1
fi
temp=$(mktemp -d)
trap 'rm -rf -- "$temp"' EXIT
ln -s "$checkout/examples/direct/node_modules" "$temp/node_modules"
cp -R web "$temp/web"
cp broker.mjs ble-transport.mjs "$temp"
cat > "$temp/build.mjs" <<'BUILD'
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { build } from "vite";

const output = resolve(process.argv[2]);
const viteRequire = createRequire(import.meta.resolve("vite"));
const { rolldown } = viteRequire("rolldown");
await build({
  root: resolve("web"), configFile: false,
  build: {
    outDir: resolve(output, "web"), emptyOutDir: true, license: true,
    chunkSizeWarningLimit: 1200,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const server = await rolldown({
  input: "./broker.mjs", platform: "node",
  output: { format: "esm", codeSplitting: false, comments: "legal" },
});
await server.write({ file: resolve(output, "broker.mjs") });
await server.close();
BUILD
output=$PWD/dist
(cd -- "$temp" && node build.mjs "$output")
cp "$checkout/packages/wallet-auth/src/airgap/LICENSE" "$output/AIRGAP-LICENSE"
git -C "$checkout" rev-parse HEAD > "$output/WALLET-AUTH-REVISION"
