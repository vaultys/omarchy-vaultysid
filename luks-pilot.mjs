import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, open, rm, statfs, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { CryptoChannel, VaultysId } from "@vaultys/id";
import { BleChannel } from "./ble-transport.mjs";
import { makeBootInvitation, requestBootPrf, unwrapSlotKey, wrapSlotKey } from "./luks-boot.mjs";

export function run(path, args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(path, args, { stdio: [input ? "pipe" : "inherit", "inherit", "inherit"] });
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve() : reject(new Error(`${path} failed`)));
    if (input) {
      child.stdin.on("error", reject);
      child.stdin.end(input);
    }
  });
}

export async function scan(machine, wallet, volume, instruction, signal) {
  const key = randomBytes(32).toString("hex");
  const channel = new BleChannel({ key, cipher: CryptoChannel });
  const cancel = () => { void channel.close(); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    signal.throwIfAborted();
    await channel.start();
    console.log(instruction);
    await run("/usr/bin/qrencode", ["-t", "ANSIUTF8", "-m", "3", "-o", "-"], makeBootInvitation(machine, volume, key));
    return await requestBootPrf(channel, machine, wallet, volume);
  } finally {
    signal.removeEventListener("abort", cancel);
    await channel.close();
  }
}

export async function testDisposableLuks(getPrf, cryptsetupPath = "/usr/bin/cryptsetup") {
  const cryptsetup = (args, input) => run(cryptsetupPath, args, input);
  const test = (image, key) => cryptsetup(["open", "--type", "luks2", "--test-passphrase", "--key-file=-", image], key);
  const volume = randomUUID();
  const recoveryKey = randomBytes(32);
  const slotKey = randomBytes(32);
  const directory = await mkdtemp(join(tmpdir(), "vaultys-luks-"));
  let ram;
  try {
    if ((await statfs("/dev/shm")).type !== 0x01021994) throw new Error("The pilot requires tmpfs at /dev/shm");
    ram = await mkdtemp("/dev/shm/vaultys-luks-");
    const image = join(directory, "disk.img");
    const recoveryFile = join(ram, "recovery.key");
    const file = await open(image, "wx", 0o600);
    try { await file.truncate(32 * 1024 * 1024); }
    finally { await file.close(); }
    await cryptsetup(["luksFormat", "--type", "luks2", "--batch-mode", "--uuid", volume, "--key-file=-", image], recoveryKey);
    await test(image, recoveryKey);

    const enrollmentPrf = await getPrf(volume, "Scan to enroll your VaultysID on the disposable disk.");
    let envelope;
    try { envelope = wrapSlotKey(enrollmentPrf, volume, slotKey); }
    finally { enrollmentPrf.fill(0); }
    await writeFile(recoveryFile, recoveryKey, { flag: "wx", mode: 0o600 });
    try { await cryptsetup(["luksAddKey", "--key-file", recoveryFile, "--new-keyfile=-", image], slotKey); }
    finally { slotKey.fill(0); await rm(recoveryFile, { force: true }); }

    const bootPrf = await getPrf(volume, "Scan the new QR to verify disk unlock.");
    try {
      const unlocked = unwrapSlotKey(bootPrf, volume, envelope);
      try { await test(image, unlocked); }
      finally { unlocked.fill(0); }
    } finally { bootPrf.fill(0); }
    await test(image, recoveryKey);
    console.log("Both the VaultysID keyslot and the original recovery key unlocked the disposable LUKS2 image.");
  } finally {
    recoveryKey.fill(0);
    slotKey.fill(0);
    await Promise.all([rm(directory, { recursive: true, force: true }), ram && rm(ram, { recursive: true, force: true })]);
  }
}

async function main(wallet) {
  if (process.platform !== "linux" || process.argv.length !== 3 || !/^did:vaultys:[0-9a-f]{40}$/.test(wallet)) {
    console.error("On Omarchy, run: node dist/luks-pilot.mjs did:vaultys:<40 lowercase hex digits>");
    process.exitCode = 1;
    return;
  }
  const controller = new AbortController();
  const stop = () => controller.abort();
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, stop);
  try {
    const machine = await VaultysId.generateMachine("ed25519");
    await testDisposableLuks((volume, instruction) => scan(machine, wallet, volume, instruction, controller.signal));
  }
  catch (error) {
    console.error(controller.signal.aborted ? "LUKS pilot cancelled." : `LUKS pilot stopped: ${error.message}`);
    process.exitCode = 1;
  } finally {
    for (const signal of ["SIGINT", "SIGTERM"]) process.removeListener(signal, stop);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2]);
