import assert from "node:assert/strict";
import { mkdtemp, copyFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

const checkout = process.env.WALLET_AUTH_CHECKOUT;
const volume = "10000000-0000-4000-8000-000000000001";
const otherVolume = "10000000-0000-4000-8000-000000000002";

function inbox() {
  const messages = [];
  let waiter;
  return {
    push(message) {
      if (!waiter) return messages.push(message);
      waiter(message);
      waiter = undefined;
    },
    receive() {
      if (messages.length) return Promise.resolve(messages.shift());
      return new Promise(resolve => { waiter = resolve; });
    },
  };
}

function channels() {
  const boot = inbox();
  const wallet = inbox();
  return [{ receive: boot.receive, send: wallet.push },
    { receive: wallet.receive, send: message => boot.push(Buffer.from(message)) }];
}

async function setup(t) {
  const folder = await mkdtemp(join(tmpdir(), "vaultys-luks-protocol-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  await Promise.all([
    symlink(resolve(checkout, "packages/wallet-auth/node_modules"), join(folder, "node_modules")),
    copyFile(new URL("../luks-boot.mjs", import.meta.url), join(folder, "luks-boot.mjs")),
    copyFile(new URL("../luks-pilot.mjs", import.meta.url), join(folder, "luks-pilot.mjs")),
    copyFile(new URL("../luks-startup.mjs", import.meta.url), join(folder, "luks-startup.mjs")),
    copyFile(new URL("../ble-transport.mjs", import.meta.url), join(folder, "ble-transport.mjs")),
  ]);
  return { ...(await import(join(folder, "luks-boot.mjs"))),
    ...(await import(join(folder, "luks-pilot.mjs"))),
    ...(await import(join(folder, "luks-startup.mjs"))),
    ...(await import(join(folder, "node_modules/@vaultys/id/dist/node/index.js"))) };
}

const options = { skip: !checkout, timeout: 5000 };

function existingApproval(api, channel, user, machine, appId) {
  const manager = new api.IdManager(user, api.MemoryStorage());
  manager.setProtocolVersion(1);
  return manager.acceptPRF(channel, (contact, requestedAppId) =>
    contact.toVersion(1).did === machine.toVersion(1).did && requestedAppId === appId);
}

async function runPrf(api, machine, user, uuid, changeAppId = appId => appId) {
  const link = new URL(api.makeBootInvitation(machine, uuid, "01".repeat(32)));
  const [boot, wallet] = channels();
  const [prf] = await Promise.all([api.requestBootPrf(boot, machine, user.toVersion(1).did, uuid),
    existingApproval(api, wallet, user, machine, changeAppId(link.searchParams.get("appid")))]);
  return prf;
}

test("the ordinary WalletID PRF flow recovers the slot key on a second approval", options, async t => {
  const api = await setup(t);
  const machine = await api.VaultysId.generateMachine("ed25519");
  const user = await api.VaultysId.generatePerson("ed25519");
  const key = Buffer.alloc(32, 0x45);
  const prf = await runPrf(api, machine, user, volume);
  const envelope = api.wrapSlotKey(prf, volume, key);
  const fresh = await runPrf(api, machine, user, volume);
  assert.deepEqual(prf, fresh);
  assert.notDeepEqual(prf, await runPrf(api, machine, user, otherVolume));
  assert.deepEqual(api.unwrapSlotKey(fresh, volume, envelope), key);
  assert.throws(() => api.unwrapSlotKey(fresh, otherVolume, envelope));
  assert.throws(() => api.unwrapSlotKey(fresh, volume, envelope.slice(0, -2) + (envelope.endsWith("00") ? "01" : "00")));
  const link = new URL(api.makeBootInvitation(machine, volume, "01".repeat(32)));
  assert.equal(link.hostname, "ble");
  assert.equal(link.searchParams.get("service"), "prf");
  assert.equal(link.searchParams.has("purpose"), false);
  assert.match(link.searchParams.get("appid"), /Omarchy LUKS pilot/);
});

test("the pilot rejects a wallet refusal instead of using it as a key", options, async t => {
  const api = await setup(t);
  const machine = await api.VaultysId.generateMachine("ed25519");
  const user = await api.VaultysId.generatePerson("ed25519");
  await assert.rejects(runPrf(api, machine, user, volume, id => `${id}-wrong`), /did not return a PRF key/);
});

test("an unexpected wallet receives no machine proof", options, async t => {
  const api = await setup(t);
  const machine = await api.VaultysId.generateMachine("ed25519");
  const user = await api.VaultysId.generatePerson("ed25519");
  const impostor = await api.VaultysId.generatePerson("ed25519");
  const challenge = new api.Challenger(impostor, 300_000);
  challenge.createChallenge("p2p", "prf", 1, {});
  const refusing = { receive: async () => challenge.getCertificate(), send: () => assert.fail("Wrong wallet received a proof") };
  await assert.rejects(api.requestBootPrf(refusing, machine, user.toVersion(1).did, volume), /Unexpected boot wallet/);
});

const cryptsetup = process.env.VAULTYS_TEST_CRYPTSETUP;
test("startup restores the enrolled machine identity and unwraps the slot with the wallet PRF alone", options, async t => {
  const api = await setup(t);
  const seed = "11".repeat(32);
  const machine = await api.startupMachine(seed);
  const rebootedMachine = await api.startupMachine(seed);
  const otherMachine = await api.startupMachine("22".repeat(32));
  const user = await api.VaultysId.generatePerson("ed25519");
  const prf = await runPrf(api, machine, user, volume);
  const rebootedPrf = await runPrf(api, rebootedMachine, user, volume);
  const otherPrf = await runPrf(api, otherMachine, user, volume);
  const slot = Buffer.alloc(32, 0x33);
  const envelope = api.wrapSlotKey(prf, volume, slot);
  assert.deepEqual(api.unwrapSlotKey(rebootedPrf, volume, envelope), slot);
  assert.throws(() => api.unwrapSlotKey(otherPrf, volume, envelope));
  await assert.rejects(api.startupMachine("11"), /Invalid boot machine seed/);
});

test("the wallet-derived slot and recovery key both authenticate to LUKS2",
  { skip: !checkout || !cryptsetup || process.platform !== "linux", timeout: 60_000 }, async t => {
    const api = await setup(t);
    const machine = await api.VaultysId.generateMachine("ed25519");
    const user = await api.VaultysId.generatePerson("ed25519");
    await api.testDisposableLuks(uuid => runPrf(api, machine, user, uuid), cryptsetup);
  });
