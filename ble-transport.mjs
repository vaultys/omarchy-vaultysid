import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { EventEmitter, once } from "node:events";
import { createInterface } from "node:readline";

// WalletID native BLE protocol, not the older Nordic-UART bluetooth:// channel.
export const BLE_RX = "8b7e0002-5641-554c-5459-532d424c4500";
export const BLE_TX = "8b7e0003-5641-554c-5459-532d424c4500";
export function bleServiceUuid(key) {
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error("Invalid Bluetooth session key");
  const hex = createHash("sha256").update(`vaultys-ble/${key}`).digest("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export class BluezDriver extends EventEmitter {
  constructor({ spawnProcess = spawn } = {}) {
    super();
    this.spawnProcess = spawnProcess;
    this.pending = new Map();
    this.sequence = 0;
    this.closed = false;
  }
  async start(service) {
    this.child = this.spawnProcess("/usr/bin/python3", ["-I", "/usr/local/lib/vaultys-omarchy/ble-peripheral"], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.child.on("error", error => this.fail(error));
    this.child.on("exit", () => { if (!this.closed) this.fail(new Error("Bluetooth helper stopped")); });
    // Never log radio packets or session keys from the helper.
    this.child.stderr.resume();
    this.child.stdin.on("error", error => this.fail(error));
    this.lines = createInterface({ input: this.child.stdout });
    this.lines.on("line", line => {
      try {
        if (line.length > 4096) throw new Error("Oversized Bluetooth event");
        const event = JSON.parse(line);
        if (event.state === "error") {
          if (typeof event.code === "string" && /^[A-Za-z0-9_.-]{1,80}$/.test(event.code)) console.error(`VaultysID Bluetooth: ${event.code}`);
          return this.fail(new Error("Bluetooth adapter unavailable; check Bluetooth is enabled and supports BLE advertising"));
        }
        if (event.state === "disconnected") return this.fail(new Error("Bluetooth disconnected"));
        if (event.state === "sent") {
          this.pending.get(event.id)?.resolve();
          this.pending.delete(event.id);
        } else if (event.state === "data") {
          if (typeof event.packet !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(event.packet) || event.packet.length > 684) throw new Error("Invalid Bluetooth packet");
          this.emit("data", Buffer.from(event.packet, "base64"));
        } else if (["ready", "connected"].includes(event.state)) this.emit(event.state);
      } catch (error) { this.fail(error); }
    });
    const ready = once(this, "ready");
    const failure = once(this, "failure").then(([error]) => { throw error; });
    const timeout = setTimeout(() => this.fail(new Error("Bluetooth adapter did not become ready")), 4000);
    this.write({ service });
    try { await Promise.race([ready, failure]); }
    finally { clearTimeout(timeout); }
  }
  write(value) {
    if (this.failure) throw this.failure;
    if (!this.child || this.closed || !this.child.stdin.writable) throw new Error("Bluetooth helper is closed");
    this.child.stdin.write(JSON.stringify(value) + "\n");
  }
  send(packet) {
    return new Promise((resolve, reject) => {
      const id = ++this.sequence;
      this.pending.set(id, { resolve, reject });
      try { this.write({ id, packet: Buffer.from(packet).toString("base64") }); }
      catch (error) { this.pending.delete(id); reject(error); }
    });
  }
  fail(error) {
    if (this.closed || this.failure) return;
    this.failure = error;
    for (const pending of this.pending.values()) pending.reject(error);
    this.pending.clear();
    this.emit("failure", error);
  }
  async close() {
    if (this.closed) return;
    this.fail(new Error("Bluetooth closed"));
    this.closed = true;
    for (const pending of this.pending.values()) pending.reject(new Error("Bluetooth closed"));
    this.pending.clear();
    this.lines?.close();
    if (this.child?.pid && this.child.exitCode === null && this.child.signalCode === null) {
      const exited = once(this.child, "exit").catch(() => {});
      this.child.kill("SIGTERM");
      const kill = setTimeout(() => this.child.kill("SIGKILL"), 1500);
      try { await exited; } finally { clearTimeout(kill); }
    }
  }
}

export class BleChannel {
  constructor({ key, cipher, driver = new BluezDriver(), onState = () => {} }) {
    this.key = key;
    this.service = bleServiceUuid(key);
    this.secret = Buffer.from(key, "hex");
    this.cipher = cipher;
    this.driver = driver;
    this.onState = onState;
    this.inbox = [];
    this.waiters = [];
    this.partial = [];
    this.length = 0;
    this.chain = Promise.resolve();
    driver.on("data", packet => {
      try { this.read(packet); } catch (error) { this.fail(error); }
    });
    driver.on("connected", () => onState("connected"));
    driver.on("failure", error => this.fail(error));
  }
  async start() {
    this.onState("starting");
    await this.driver.start(this.service);
    if (this.failure) throw this.failure;
    if (this.closed) throw new Error("Bluetooth cancelled");
    this.onState("advertising");
  }
  read(packet) {
    if (this.closed || this.failure || this.peerClosed) return;
    if (!packet.length || packet.length > 512 || ![0, 1, 2].includes(packet[0]) ||
        (packet[0] === 2 ? packet.length !== 1 : packet.length < 2)) throw new Error("Invalid Bluetooth packet");
    if (packet[0] === 2) {
      this.peerClosed = true;
      for (const waiter of this.waiters.splice(0)) waiter.reject(new Error("Bluetooth peer closed"));
      return;
    }
    this.length += packet.length - 1;
    if (this.length > 64000) throw new Error("Bluetooth message too large");
    this.partial.push(packet.subarray(1));
    if (packet[0] === 0) return;
    const sealed = Buffer.concat(this.partial);
    this.partial = [];
    this.length = 0;
    const message = Buffer.from(this.cipher.decrypt(sealed, this.secret));
    const waiter = this.waiters.shift();
    if (waiter) waiter.resolve(message);
    else {
      if (this.inbox.length >= 2) throw new Error("Too many Bluetooth messages");
      this.inbox.push(message);
    }
  }
  receive() {
    if (this.closed) return Promise.reject(new Error("Bluetooth closed"));
    // A peer may disconnect immediately after delivering its final signature.
    if (this.inbox.length) return Promise.resolve(this.inbox.shift());
    if (this.failure) return Promise.reject(this.failure);
    if (this.peerClosed) return Promise.reject(new Error("Bluetooth peer closed"));
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }
  send(data) {
    const send = async () => {
      if (this.closed || this.failure) throw this.failure ?? new Error("Bluetooth closed");
      const sealed = Buffer.from(this.cipher.encrypt(Buffer.from(data), this.secret));
      if (sealed.length > 64000) throw new Error("Bluetooth message too large");
      // 20-byte ATT payload works with the mandatory minimum BLE MTU (23).
      for (let offset = 0; offset < sealed.length; offset += 19) {
        await this.driver.send(Buffer.concat([Buffer.from([offset + 19 >= sealed.length ? 1 : 0]), sealed.subarray(offset, offset + 19)]));
      }
    };
    const result = this.chain.then(send);
    this.chain = result.catch(() => {});
    return result;
  }
  fail(error) {
    if (this.failure || this.closed) return;
    this.failure = error;
    this.partial = [];
    for (const waiter of this.waiters.splice(0)) waiter.reject(error);
    this.onState("failed");
  }
  async close() {
    if (this.closed) return;
    this.closed = true;
    for (const waiter of this.waiters.splice(0)) waiter.reject(new Error("Bluetooth closed"));
    this.inbox = [];
    this.partial = [];
    await this.driver.close();
  }
}
