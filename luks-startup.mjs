import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, rmdir, stat, statfs, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { VaultysId, Buffer as VaultysBuffer } from "@vaultys/id";
import { LUKS_UUID, unwrapSlotKey, wrapSlotKey } from "./luks-boot.mjs";
import { run, scan } from "./luks-pilot.mjs";

const configDir = "/etc/vaultys-luks";
const configFile = `${configDir}/enrollment.json`;
const cryptsetup = "/usr/bin/cryptsetup";
const mapperPattern = /^[a-zA-Z0-9_][a-zA-Z0-9_-]{0,62}$/;
const didPattern = /^did:vaultys:[0-9a-f]{40}$/;
const seedPattern = /^[0-9a-f]{64}$/;
const command = (file, args) => execFileSync(file, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: 5000 }).trim();
const block = async file => (await stat(file)).isBlockDevice();

export async function startupMachine(machineSeed) {
  if (typeof machineSeed !== "string" || !seedPattern.test(machineSeed)) throw new Error("Invalid boot machine seed");
  const entropy = VaultysBuffer.from(machineSeed, "hex");
  try { return await VaultysId.machineFromEntropy(entropy); }
  finally { entropy.fill(0); }
}

async function privateConfig() {
  const info = await lstat(configDir);
  if (!info.isDirectory() || info.uid !== 0 || info.mode & 0o077) throw new Error(`Expected a private root directory at ${configDir}`);
}

async function enroll(mapper, wallet, signal) {
  if (!mapperPattern.test(mapper) || !didPattern.test(wallet)) throw new Error("Usage: enroll MAPPER WALLET_DID");
  if (!process.stdin.isTTY) throw new Error("Enrollment needs a terminal for the existing LUKS passphrase");
  const root = command("/usr/bin/findmnt", ["-nro", "SOURCE", "--target", "/"]).split("[")[0];
  if (await realpath(root) !== await realpath(`/dev/mapper/${mapper}`)) throw new Error("That mapper is not the current root filesystem");
  const status = command(cryptsetup, ["status", mapper]);
  const device = status.match(/^\s*device:\s+(\/dev\/\S+)$/m)?.[1];
  if (!device || !await block(device)) throw new Error("Cannot resolve the backing LUKS device");
  const volume = command(cryptsetup, ["luksUUID", device]);
  if (!LUKS_UUID.test(volume)) throw new Error("Invalid LUKS UUID");
  await mkdir(configDir, { recursive: true, mode: 0o700 });
  await privateConfig();
  const lock = join(configDir, ".enrolling");
  await mkdir(lock, { mode: 0o700 });
  const slotKey = randomBytes(32);
  let slotAdded = false;
  let ram;
  try {
    try { await lstat(configFile); throw new Error("Boot unlock is already enrolled"); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    const metadata = JSON.parse(command(cryptsetup, ["luksDump", "--dump-json-metadata", device]));
    const slot = Array.from({ length: 32 }, (_, number) => number).find(number => !Object.hasOwn(metadata.keyslots, number));
    if (slot === undefined) throw new Error("No free LUKS2 keyslot");
    const machineSeed = randomBytes(32).toString("hex");
    const machine = await startupMachine(machineSeed);
    const prf = await scan(machine, wallet, volume, "Scan to authorize VaultysID startup unlock.", signal);
    let envelope;
    try { envelope = wrapSlotKey(prf, volume, slotKey); }
    finally { prf.fill(0); }
    // Check a separate phone approval before touching the real LUKS header.
    const retry = await scan(machine, wallet, volume, "Scan again to verify enrollment.", signal);
    try { unwrapSlotKey(retry, volume, envelope).fill(0); }
    finally { retry.fill(0); }
    signal.throwIfAborted();
    if ((await statfs("/dev/shm")).type !== 0x01021994) throw new Error("Enrollment requires tmpfs at /dev/shm");
    ram = await mkdtemp("/dev/shm/vaultys-enroll-");
    const slotPath = join(ram, "slot.key");
    await writeFile(slotPath, slotKey, { mode: 0o600, flag: "wx" });
    const pending = join(lock, "enrollment.json");
    await writeFile(pending, `${JSON.stringify({ version: 2, mapper, volume, machineSeed, wallet, slot, envelope })}\n`, { flag: "wx", mode: 0o600 });
    console.log(`Adding LUKS2 keyslot ${slot} on ${device}. Enter your existing LUKS passphrase.`);
    await run(cryptsetup, ["luksAddKey", "--new-key-slot", String(slot), "--new-keyfile", slotPath, device]);
    slotAdded = true;
    await run(cryptsetup, ["open", "--type", "luks2", "--test-passphrase", "--key-slot", String(slot), "--key-file=-", device], slotKey);
    await rename(pending, configFile);
    console.log(`VaultysID keyslot ${slot} verified. The regular passphrase remains available.`);
  } finally {
    slotKey.fill(0);
    if (ram) await rm(ram, { recursive: true, force: true });
    if (!slotAdded) {
      await rm(lock, { recursive: true, force: true });
    } else {
      try { await rmdir(lock); }
      catch (error) { if (error.code !== "ENOTEMPTY") throw error; }
    }
  }
}

async function unlock(signal) {
  const args = (await readFile("/proc/cmdline", "utf8")).trim().split(/\s+/);
  if (!args.includes("vaultys-luks=on")) return;
  await privateConfig();
  const { version, mapper, volume, wallet, slot, envelope, machineSeed } = JSON.parse(await readFile(configFile, "utf8"));
  if (version !== 2 || !mapperPattern.test(mapper) || !LUKS_UUID.test(volume) ||
      !didPattern.test(wallet) || !Number.isInteger(slot) || slot < 0 || slot > 31) throw new Error("Invalid boot enrollment");
  const device = `/dev/disk/by-uuid/${volume}`;
  if (!await block(device)) throw new Error("The enrolled LUKS volume is not available");
  const machine = await startupMachine(machineSeed);
  const prf = await scan(machine, wallet, volume, "Scan to unlock the Omarchy disk with VaultysID.", signal);
  try {
    signal.throwIfAborted();
    const key = unwrapSlotKey(prf, volume, envelope);
    try {
      const discard = args.some(arg => arg.startsWith("cryptdevice=") && /[:,](allow-discards|discard)(,|$)/.test(arg) ||
        arg.startsWith(`rd.luks.options=${volume}=`) && /[=,]discard(,|$)/.test(arg));
      const options = discard ? ["--allow-discards"] : [];
      await run(cryptsetup, ["open", "--type", "luks2", "--key-slot", String(slot), "--key-file=-", ...options, device, mapper], key);
    } finally { key.fill(0); }
  } finally { prf.fill(0); }
}

async function main([action, ...args]) {
  if (process.platform !== "linux" || process.getuid?.() !== 0) throw new Error("Run on Omarchy as root");
  const controller = new AbortController();
  const stop = () => controller.abort(new Error("VaultysID unlock cancelled"));
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, stop);
  try {
    if (action === "enroll" && args.length === 2) await enroll(...args, controller.signal);
    else if (action === "unlock" && args.length === 0) await unlock(controller.signal);
    else throw new Error("Usage: enroll MAPPER WALLET_DID");
  } finally {
    for (const signal of ["SIGINT", "SIGTERM"]) process.removeListener(signal, stop);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(process.argv.slice(2)); }
  catch (error) { console.error(`VaultysID startup: ${error.message}`); process.exitCode = 1; }
}
