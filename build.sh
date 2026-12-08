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
cp broker.mjs ble-transport.mjs luks-boot.mjs luks-pilot.mjs luks-startup.mjs "$temp"
cat > "$temp/build.mjs" <<'BUILD'
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { build } from "vite";

const output = resolve(process.argv[2]);
const viteRequire = createRequire(import.meta.resolve("vite"));
const { rolldown } = viteRequire("rolldown");
const require = createRequire(import.meta.url);
const vaultysEntry = require.resolve("@vaultys/id");
const walletEntry = require.resolve("@vaultys/wallet-auth");
// The browser relays proofs to the local verifier. Reuse the published modular
// encryption/QR implementations rather than the indivisible full UMD SDK.
const moduleUrl = (entry, path) => JSON.stringify(new URL(path, pathToFileURL(entry)).href);
await writeFile("browser-crypto.mjs", `export * as crypto from ${moduleUrl(vaultysEntry, "./src/crypto.js")};
export * as CryptoChannel from ${moduleUrl(vaultysEntry, "./src/cryptoChannel.js")};
`);
await writeFile("browser-airgap.mjs", `export { AirgapChannel } from ${moduleUrl(walletEntry, "./airgap/airgapChannel.js")};
export { QrCodeDisplay, QrScannerCamera } from ${moduleUrl(walletEntry, "./airgap/browser.js")};
`);
const codeSplitting = { groups: [{ name: "vendor", test: /node_modules/, maxSize: 160 * 1024 }] };
await build({
  root: resolve("web"), configFile: false,
  resolve: { alias: [
    { find: /^@vaultys\/id$/, replacement: resolve("browser-crypto.mjs") },
    { find: /^@vaultys\/wallet-auth\/airgap$/, replacement: resolve("browser-airgap.mjs") },
  ] },
  build: {
    outDir: resolve(output, "web"), emptyOutDir: true, license: true,
    chunkSizeWarningLimit: 512,
    rolldownOptions: { output: { codeSplitting } },
  },
});
const server = await rolldown({
  input: ["./broker.mjs", "./luks-pilot.mjs", "./luks-startup.mjs"], platform: "node",
  experimental: { attachDebugInfo: "none" },
});
await server.write({ dir: output, entryFileNames: "[name].mjs", chunkFileNames: "chunks/[name]-[hash].mjs", format: "esm", codeSplitting, comments: { legal: true } });
await server.close();
BUILD
output=$temp/dist
(cd -- "$temp" && node build.mjs "$output")
cp "$checkout/packages/wallet-auth/src/airgap/LICENSE" "$output/AIRGAP-LICENSE"
git -C "$checkout" rev-parse HEAD > "$output/WALLET-AUTH-REVISION"
node scripts/check-runtime-size.mjs "$output"
# Only replace the generated runtime once both builds and size checks succeed.
node --input-type=module - "$output" "$PWD/dist" <<'COPY'
import { cp, rm } from "node:fs/promises";
await rm(process.argv[3], { recursive: true, force: true });
await cp(process.argv[2], process.argv[3], { recursive: true });
COPY
