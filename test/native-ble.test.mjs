import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { EventEmitter, once } from "node:events";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { createBroker } from "../dist/broker.mjs";
import { BleChannel } from "../ble-transport.mjs";

const enabled = Boolean(
  process.env.WALLET_AUTH_CHECKOUT && process.env.VAULTYS_BROWSER_TEST_DEPS,
);
test(
  "native BLE renders an invitation and authenticates without opening a webcam",
  { skip: !enabled, timeout: 20000 },
  async () => {
    const deps = createRequire(
      resolve(process.env.VAULTYS_BROWSER_TEST_DEPS, "package.json"),
    );
    const require = createRequire(
      resolve(
        process.env.WALLET_AUTH_CHECKOUT,
        "packages/wallet-auth/package.json",
      ),
    );
    const { VaultysId, Challenger, CryptoChannel } = require("@vaultys/id");
    const { chromium } = deps("playwright-core");
    const jsQR = deps("jsqr");
    const { PNG } = deps("pngjs");
    const identity = (await VaultysId.generateMachine("ed25519")).toVersion(1);
    const wallet = (await VaultysId.generatePerson("ed25519")).toVersion(1);
    const key = "d".repeat(64),
      nativeKeys = {
        login: "a".repeat(64),
        unlock: "b".repeat(64),
        enroll: "c".repeat(64),
      };
    let phone;
    class Radio extends EventEmitter {
      async start() {
        this.emit("connected");
      }
      async send(packet) {
        this.other.emit("data", packet);
      }
      async close() {
        this.other.emit("failure", new Error("Disconnected"));
      }
    }
    const server = createServer();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const origin = `http://localhost:${server.address().port}`;
    const broker = createBroker({
      identity,
      username: "tester",
      expectedDid: wallet.did,
      key,
      nativeKeys,
      origin,
      webDir: fileURLToPath(new URL("../dist/web", import.meta.url)),
      bleFactory: (options) => {
        const a = new Radio(),
          b = new Radio();
        a.other = b;
        b.other = a;
        phone = new BleChannel({
          key: options.key,
          cipher: CryptoChannel,
          driver: b,
        });
        return new BleChannel({ ...options, cipher: CryptoChannel, driver: a });
      },
    });
    server.on("request", (req, res) => broker.http.emit("request", req, res));
    const poll = async () => {
      const result = await fetch(origin + "/native/screen", {
        method: "POST",
        headers: {
          authorization: "Bearer " + nativeKeys.unlock,
          "content-type": "application/json",
        },
        body: JSON.stringify({ purpose: "unlock", mode: "ble" }),
      });
      return result.json();
    };
    let browser, approved, snapshot, pollError;
    const wait = async (fn) => {
      const until = Date.now() + 12000;
      while (Date.now() < until) {
        if (pollError) throw pollError;
        const result = await fn();
        if (result) return result;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      assert.fail("BLE UI did not finish");
    };
    const timer = setInterval(() => {
      if (!approved)
        void poll()
          .then((value) => {
            snapshot = value;
            if (value.response) approved = value;
          })
          .catch((error) => {
            pollError = error;
          });
    }, 100);
    try {
      await poll();
      browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_EXECUTABLE,
        headless: true,
      });
      const page = await browser.newPage();
      await page.addInitScript(() => {
        navigator.mediaDevices.getUserMedia = async () => {
          throw new Error("BLE must not start a camera");
        };
      });
      await page.goto(origin + "/#" + key + ".runner");
      await wait(() => snapshot?.frame && phone);
      const png = PNG.sync.read(
        Buffer.from(snapshot.frame.split(",")[1], "base64"),
      );
      const invitation = new URL(
        jsQR(new Uint8ClampedArray(png.data), png.width, png.height).data,
      );
      assert.equal(invitation.hostname, "ble");
      assert.equal(invitation.searchParams.get("key"), phone.key);
      const proof = new Challenger(wallet);
      proof.createChallenge("p2p", "auth", 1, {});
      await phone.send(proof.getCertificate());
      await proof.update(await phone.receive());
      await phone.send(proof.getCertificate());
      await wait(() => approved);
      assert.match(approved.response, /^V[0-9]{16}$/);
      assert.equal(approved.username, "tester");
    } finally {
      clearInterval(timer);
      await browser?.close();
      server.closeAllConnections();
      server.close();
      await phone?.close();
    }
  },
);
