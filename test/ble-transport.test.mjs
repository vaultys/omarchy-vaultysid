import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { EventEmitter } from "node:events";
import test from "node:test";
import { BleChannel, bleServiceUuid } from "../ble-transport.mjs";
const require = createRequire(resolve(process.env.WALLET_AUTH_CHECKOUT, "packages/wallet-auth/package.json"));
const { CryptoChannel } = require("@vaultys/id");
const key = "a".repeat(64);
class Driver extends EventEmitter {
  sent = [];
  async start(service) { this.service = service; }
  async send(packet) { this.sent.push(packet); }
  async close() { this.closed = true; }
}
function pair() {
  const driver = new Driver();
  const channel = new BleChannel({ key, cipher: CryptoChannel, driver });
  return { driver, channel };
}
// WalletID ProximityChannel wire format: CryptoChannel ciphertext with MORE/LAST.
function phonePackets(message) {
  const sealed = Buffer.from(CryptoChannel.encrypt(message, Buffer.from(key, "hex")));
  return Array.from({ length: Math.ceil(sealed.length / 19) }, (_, i) => Buffer.concat([
    Buffer.from([(i + 1) * 19 >= sealed.length ? 1 : 0]), sealed.subarray(i * 19, (i + 1) * 19),
  ]));
}

test("BLE service UUID is a session-specific UUID compatible with WalletID", async () => {
  const { channel, driver } = pair();
  await channel.start();
  assert.equal(driver.service, bleServiceUuid(key));
  assert.notEqual(bleServiceUuid(key), bleServiceUuid("b".repeat(64)));
  assert.throws(() => bleServiceUuid("invalid"));
  await channel.close();
});

test("encrypted incoming packets reassemble and survive a following BYE", async () => {
  const { channel, driver } = pair();
  const message = Buffer.alloc(1000, 7);
  for (const packet of phonePackets(message)) driver.emit("data", packet);
  driver.emit("data", Buffer.from([2]));
  assert.deepEqual(await channel.receive(), message);
  await assert.rejects(channel.receive(), /peer closed/);
  await channel.close();
});

test("outgoing packets use the minimum ATT MTU and retain message order", async () => {
  const { channel, driver } = pair();
  const messages = [Buffer.alloc(1000, 8), Buffer.from("second")];
  await Promise.all(messages.map(message => channel.send(message)));
  const decoded = [];
  let parts = [];
  for (const packet of driver.sent) {
    assert.ok(packet.length <= 20);
    parts.push(packet.subarray(1));
    if (packet[0] === 1) {
      decoded.push(Buffer.from(CryptoChannel.decrypt(Buffer.concat(parts), Buffer.from(key, "hex"))));
      parts = [];
    }
  }
  assert.deepEqual(decoded, messages);
  await channel.close();
});

test("disconnect rejects an incomplete message and closing releases the driver", async () => {
  const { channel, driver } = pair();
  driver.emit("data", phonePackets(Buffer.from("incomplete"))[0]);
  const pending = channel.receive();
  driver.emit("failure", new Error("Radio disconnected"));
  await assert.rejects(pending, /disconnected/);
  await channel.close();
  assert.equal(driver.closed, true);
});

test("invalid packets and unauthentic ciphertext are refused", async () => {
  for (const packet of [Buffer.from([9]), Buffer.from([0]), Buffer.from([1]), Buffer.from([2, 1]), Buffer.from([1, 0, 1, 2]), Buffer.alloc(513)]) {
    const { channel, driver } = pair();
    driver.emit("data", packet);
    await assert.rejects(channel.receive());
    await channel.close();
  }
});

test("oversized partial messages are bounded", async () => {
  const { channel, driver } = pair();
  const packet = Buffer.alloc(512);
  for (let i = 0; i < 126; i++) driver.emit("data", packet);
  await assert.rejects(channel.receive(), /too large/);
  await channel.close();
});

test("a complete signed message survives an immediate radio disconnect", async () => {
  const { channel, driver } = pair();
  const message = Buffer.from('final proof');
  for (const packet of phonePackets(message)) driver.emit('data', packet);
  driver.emit('failure', new Error('Radio disconnected'));
  assert.deepEqual(await channel.receive(), message);
  await assert.rejects(channel.receive(), /disconnected/);
  await channel.close();
});

test('BlueZ bridge starts, waits for notification delivery, and stops its helper', async () => {
  const { BluezDriver } = await import('../ble-transport.mjs');
  const { PassThrough, Writable } = await import('node:stream');
  const commands = [];
  const child = new EventEmitter();
  Object.assign(child, { pid: 12345, exitCode: null, signalCode: null,
    stdout: new PassThrough(), stderr: new PassThrough(),
    stdin: new Writable({ write(chunk, _, done) { commands.push(JSON.parse(chunk.toString())); done(); } }),
    kill(signal) { queueMicrotask(() => { child.signalCode = signal; child.emit('exit', null, signal); }); },
  });
  const driver = new BluezDriver({ spawnProcess: (file, args) => {
    assert.equal(file, '/usr/bin/python3');
    assert.equal(args[0], '-I');
    assert.equal(args.includes(key), false);
    return child;
  } });
  const started = driver.start(bleServiceUuid(key));
  child.stdout.write(JSON.stringify({ state: 'ready' }) + '\n');
  await started;
  assert.deepEqual(commands[0], { service: bleServiceUuid(key) });
  const sent = driver.send(Buffer.from([1, 2]));
  child.stdout.write(JSON.stringify({ state: 'sent', id: commands[1].id }) + '\n');
  await sent;
  await driver.close();
  assert.equal(child.signalCode, 'SIGTERM');
});

test('cancelling BlueZ during startup rejects readiness and reaps the helper', async () => {
  const { BluezDriver } = await import('../ble-transport.mjs');
  const { PassThrough } = await import('node:stream');
  const child = new EventEmitter();
  Object.assign(child, { pid: 12345, exitCode: null, signalCode: null,
    stdout: new PassThrough(), stderr: new PassThrough(), stdin: new PassThrough(),
    kill(signal) { queueMicrotask(() => { child.signalCode = signal; child.emit('exit', null, signal); }); },
  });
  const driver = new BluezDriver({ spawnProcess: () => child });
  const started = driver.start(bleServiceUuid(key));
  const rejected = assert.rejects(started, /closed/);
  await driver.close();
  await rejected;
});
