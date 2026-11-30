import { createRequire } from "node:module";
import { createServer } from "node:http";
import { once } from "node:events";
import assert from "node:assert/strict";
import { createBroker } from "../dist/broker.mjs";
import { resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import test from "node:test";
// Optional optical regression: requires the developer wallet-auth checkout and
// a directory with playwright-core, jsqr, pngjs, and qrcode installed.
const enabled = Boolean(
  process.env.WALLET_AUTH_CHECKOUT && process.env.VAULTYS_BROWSER_TEST_DEPS,
);
for (const withholdAcknowledgements of [false, true])
  test(
    withholdAcknowledgements
      ? "native offline QR verifies the final signature when optical acknowledgements are lost"
      : "native offline QR exchanges changing images through a simulated webcam",
    { skip: !enabled, timeout: 45000 },
    async (t) => {
      const checkout = resolve(process.env.WALLET_AUTH_CHECKOUT);
      const { AirgapChannel } = await import(
        pathToFileURL(
          resolve(
            checkout,
            "packages/wallet-auth/dist/airgap/airgapChannel.js",
          ),
        )
      );
      const { decodeFrame, encodeFrame } = await import(
        pathToFileURL(
          resolve(checkout, "packages/wallet-auth/dist/airgap/frames.js"),
        )
      );
      let suppressedAcknowledgements = 0;
      const deps = createRequire(
        resolve(process.env.VAULTYS_BROWSER_TEST_DEPS, "package.json"),
      );
      const walletDeps = createRequire(
        resolve(checkout, "packages/wallet-auth/package.json"),
      );
      const { chromium } = deps("playwright-core");
      const jsQR = deps("jsqr");
      const { PNG } = deps("pngjs");
      const QRCode = deps("qrcode");
      const { VaultysId, Challenger } = walletDeps("@vaultys/id");
      const identity = (await VaultysId.generateMachine("ed25519")).toVersion(
        1,
      );
      const wallet = (await VaultysId.generatePerson("ed25519")).toVersion(1);
      const nativeKeys = {
        login: "a".repeat(64),
        unlock: "b".repeat(64),
        enroll: "c".repeat(64),
      };
      const key = "d".repeat(64);
      let phonePNG = PNG.sync.write(
        new PNG({ width: 640, height: 640, fill: true }),
      );
      let broker;
      const server = createServer((req, res) => {
        if (req.url === "/favicon.ico") {
          res.writeHead(204);
          res.end();
        } else if (req.url.startsWith("/test-phone.png")) {
          res.writeHead(200, {
            "Content-Type": "image/png",
            "Cache-Control": "no-store",
          });
          res.end(phonePNG);
        } else broker.http.emit("request", req, res);
      });
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      const origin = `http://localhost:${server.address().port}`;
      broker = createBroker({
        identity,
        username: "tester",
        expectedDid: wallet.did,
        key,
        nativeKeys,
        origin,
        webDir: fileURLToPath(new URL("../dist/web", import.meta.url)),
      });
      let browser, phone, pollTimer, cameraTimer;
      let snapshot,
        approved,
        pollError,
        lastImage = "",
        frames = new Set(),
        phase = new Set();
      const poll = async () => {
        const result = await fetch(origin + "/native/screen", {
          method: "POST",
          headers: {
            authorization: "Bearer " + nativeKeys.unlock,
            "content-type": "application/json",
          },
          body: JSON.stringify({ purpose: "unlock", mode: "airgap" }),
        });
        snapshot = await result.json();
        if (snapshot.response) approved = snapshot;
        if (snapshot.frame) frames.add(snapshot.frame);
        phase.add(`${snapshot.cameraReady}:${snapshot.framesRead}`);
      };
      try {
        browser = await chromium.launch({
          executablePath: process.env.CHROMIUM_EXECUTABLE,
          headless: true,
          args: [
            "--disable-gpu",
            "--disable-background-timer-throttling",
            "--autoplay-policy=no-user-gesture-required",
          ],
        });
        const page = await browser.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.addInitScript(() => {
          navigator.mediaDevices.getUserMedia = async () => {
            const canvas = document.createElement("canvas");
            canvas.width = 640;
            canvas.height = 640;
            const context = canvas.getContext("2d");
            context.fillStyle = "white";
            context.fillRect(0, 0, 640, 640);
            let busy = false;
            setInterval(async () => {
              if (busy) return;
              busy = true;
              try {
                const blob = await (await fetch("/test-phone.png")).blob();
                const bitmap = await createImageBitmap(blob);
                context.drawImage(bitmap, 0, 0, 640, 640);
                bitmap.close();
              } catch {
              } finally {
                busy = false;
              }
            }, 50);
            return canvas.captureStream(25);
          };
        });
        await poll();
        pollTimer = setInterval(() => {
          if (!approved)
            void poll().catch((error) => {
              pollError = error;
            });
        }, 100);
        await page.goto(origin + "/#" + key + ".runner");
        const wait = async (fn, ms = 20000) => {
          const end = Date.now() + ms;
          while (Date.now() < end) {
            if (pollError) throw pollError;
            const result = await fn();
            if (result) return result;
            await new Promise((r) => setTimeout(r, 50));
          }
          throw new Error(
            "Timed out: " +
              JSON.stringify({ frames: frames.size, phase: [...phase] }),
          );
        };
        const decode = () => {
          if (!snapshot?.frame) return;
          const png = PNG.sync.read(
            Buffer.from(snapshot.frame.split(",")[1], "base64"),
          );
          return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)
            ?.data;
        };
        const invitation = await wait(() => decode());
        assert.ok(invitation.includes("vaultys://airgap"));
        assert.equal(snapshot.cameraReady, true);
        let drawing = Promise.resolve();
        let previousText = "";
        phone = AirgapChannel.fromConnectionString(invitation, {
          display: {
            show(text) {
              if (withholdAcknowledgements) {
                const frame = decodeFrame(text);
                if (frame && frame.ack > 0) {
                  // The proof remains intact; only delivery acknowledgement is lost.
                  frame.ack = 0;
                  text = encodeFrame(frame);
                  suppressedAcknowledgements++;
                }
              }
              if (text === previousText) return;
              previousText = text;
              drawing = drawing.then(async () => {
                phonePNG = await QRCode.toBuffer(text, {
                  width: 640,
                  margin: 4,
                  errorCorrectionLevel: "L",
                });
              });
            },
          },
          camera: {
            start(read) {
              cameraTimer = setInterval(() => {
                if (snapshot?.frame === lastImage) return;
                lastImage = snapshot?.frame;
                const text = decode();
                if (text) read(text);
              }, 75);
            },
            stop() {
              clearInterval(cameraTimer);
            },
          },
          frameInterval: 200,
          ackTimeout: 5000,
          linger: 500,
        });
        await phone.start();
        const proof = new Challenger(wallet);
        proof.createChallenge("p2p", "auth", 1, {});
        const exchange = (async () => {
          await phone.send(proof.getCertificate());
          await proof.update(await phone.receive());
          await phone.send(proof.getCertificate());
          await phone.close();
        })();
        await Promise.race([exchange, wait(() => approved, 25000)]);
        await wait(() => approved, 25000);
        assert.match(approved.response, /^V[0-9]{16}$/);
        assert.ok(frames.size > 3);
        if (withholdAcknowledgements) assert.ok(suppressedAcknowledgements > 0);
        assert.deepEqual(errors, []);
        t.diagnostic(
          "Distinct QR images delivered to the native screen: " + frames.size,
        );
      } finally {
        clearInterval(pollTimer);
        clearInterval(cameraTimer);
        await phone?.abort();
        await browser?.close();
        server.closeAllConnections();
        server.close();
      }
    },
  );
