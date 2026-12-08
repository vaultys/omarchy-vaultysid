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

function channels(onWalletMessage = message => message) {
  const boot = inbox();
  const wallet = inbox();
  return [{ receive: boot.receive, send: wallet.push },
    { receive: wallet.receive, send: message => boot.push(onWalletMessage(message)) }];
}

async function setup(t) {
  const folder = await mkdtemp(join(tmpdir(), "vaultys-luks-protocol-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  await Promise.all([
    symlink(resolve(checkout, "packages/wallet-auth/node_modules"), join(folder, "node_modules")),
    copyFile(new URL("../luks-boot.mjs", import.meta.url), join(folder, "luks-boot.mjs")),
    copyFile(new URL("../luks-pilot.mjs", import.meta.url), join(folder, "luks-pilot.mjs")),
    copyFile(new URL("../ble-transport.mjs", import.meta.url), join(folder, "ble-transport.mjs")),
    copyFile(new URL("../wallet/luks-boot.ts", import.meta.url), join(folder, "wallet.mts")),
  ]);
  return { ...(await import(join(folder, "luks-boot.mjs"))), ...(await import(join(folder, "wallet.mts"))),
    ...(await import(join(folder, "luks-pilot.mjs"))),
    ...(await import(join(folder, "node_modules/@vaultys/id/dist/node/index.js"))) };
}

const options = { skip: !checkout, timeout: 5000 };

test("a second BLE approval recovers the slot key and an observer cannot decrypt the PRF", options, async t => {
  const api = await setup(t);
  const machine = await api.VaultysId.generateMachine("ed25519");
  const user = await api.VaultysId.generatePerson("ed25519");
  const observer = await api.VaultysId.generateMachine("ed25519");
  const run = async () => {
    let prfFrame;
    const [boot, wallet] = channels(message => { prfFrame = message; return message; });
    const [prf] = await Promise.all([api.requestBootPrf(boot, machine, user.toVersion(1).did, volume),
      api.approveLuksBoot({ vaultysId: user }, wallet, machine.toVersion(1).did, volume)]);
    await assert.rejects(() => observer.decrypt(prfFrame.toString("utf8"), user.id));
    return [prf, Buffer.from(prfFrame)];
  };
  const key = Buffer.alloc(32, 0x45);
  const [prf, firstResponse] = await run();
  const envelope = api.wrapSlotKey(prf, volume, key);
  const [fresh, secondResponse] = await run();
  assert.deepEqual(prf, fresh);
  assert.notDeepEqual(firstResponse, secondResponse);
  assert.deepEqual(api.unwrapSlotKey(fresh, volume, envelope), key);
  assert.throws(() => api.unwrapSlotKey(fresh, otherVolume, envelope));
  assert.throws(() => api.unwrapSlotKey(fresh, volume, envelope.slice(0, -2) + (envelope.endsWith("00") ? "01" : "00")));
  const link = new URL(api.makeBootInvitation(machine, volume, "01".repeat(32)));
  assert.equal(link.hostname, "ble");
  assert.equal(link.searchParams.get("service"), "prf");
  assert.equal(link.searchParams.get("purpose"), "luks-boot");
  assert.match(link.searchParams.get("appid"), /\|/);
});

test("an older wallet gets an upgrade error before the machine signs anything", options, async t => {
  const api = await setup(t);
  const machine = await api.VaultysId.generateMachine("ed25519");
  const user = await api.VaultysId.generatePerson("ed25519");
  const legacy = new api.Challenger(user, 300_000);
  legacy.createChallenge("p2p", "prf", 1, {});
  const boot = { receive: async () => legacy.getCertificate(), send: () => assert.fail("Legacy wallet received a proof") };
  await assert.rejects(api.requestBootPrf(boot, machine, user.toVersion(1).did, volume), /does not support LUKS unlock/);
});

test("a previously encrypted PRF response fails the fresh boot challenge", options, async t => {
  const api = await setup(t);
  const machine = await api.VaultysId.generateMachine("ed25519");
  const user = await api.VaultysId.generatePerson("ed25519");
  const run = filter => {
    const [boot, wallet] = channels(filter);
    return Promise.all([api.requestBootPrf(boot, machine, user.toVersion(1).did, volume),
      api.approveLuksBoot({ vaultysId: user }, wallet, machine.toVersion(1).did, volume)]);
  };
  let captured;
  await run(message => { captured = message; return message; });
  let count = 0;
  await assert.rejects(run(message => ++count === 3 ? captured : message), /Invalid boot approval/);
});

test("device and wallet pins are checked before accepting an approval", options, async t => {
  const api = await setup(t);
  const machine = await api.VaultysId.generateMachine("ed25519");
  const user = await api.VaultysId.generatePerson("ed25519");
  const impostor = await api.VaultysId.generatePerson("ed25519");
  const challenge = new api.Challenger(impostor, 300_000);
  challenge.createChallenge("p2p", "luks-boot", 1, {});
  const refusing = { receive: async () => challenge.getCertificate(), send: () => assert.fail("Wrong wallet received a proof") };
  await assert.rejects(api.requestBootPrf(refusing, machine, user.toVersion(1).did, volume), /Unexpected boot wallet/);
  const wallet = { receive: async () => {
    const pc = new api.Challenger(machine, 300_000);
    await pc.update(wallet.hello, { volume, attempt: "00".repeat(32) });
    return pc.getCertificate();
  }, send: async hello => { wallet.hello = hello; } };
  await assert.rejects(api.approveLuksBoot({ vaultysId: user }, wallet, impostor.toVersion(1).did, volume), /Unexpected boot machine/);
});

const cryptsetup = process.env.VAULTYS_TEST_CRYPTSETUP;
test("the wallet-derived slot and recovery key both authenticate to LUKS2",
  { skip: !checkout || !cryptsetup || process.platform !== "linux", timeout: 60_000 }, async t => {
    const api = await setup(t);
    const machine = await api.VaultysId.generateMachine("ed25519");
    const user = await api.VaultysId.generatePerson("ed25519");
    await api.testDisposableLuks(async uuid => {
      const [boot, wallet] = channels();
      const [prf] = await Promise.all([api.requestBootPrf(boot, machine, user.toVersion(1).did, uuid),
        api.approveLuksBoot({ vaultysId: user }, wallet, machine.toVersion(1).did, uuid)]);
      return prf;
    }, cryptsetup);
  });
