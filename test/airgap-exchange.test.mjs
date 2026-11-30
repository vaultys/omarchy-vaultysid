import assert from "node:assert/strict";
import test from "node:test";
import { exchangeAirgapProof } from "../web/airgap-exchange.mjs";

test("verifies a signed reply even when the challenge acknowledgement never arrives", { timeout: 1000 }, async () => {
  const frames = [Buffer.from("request"), Buffer.from("signed reply")];
  const stages = [];
  let closed = false;
  let rejectSend;
  const channel = {
    receive: async () => frames.shift(),
    send(reply) {
      assert.equal(reply.toString(), "challenge");
      return new Promise((_, reject) => { rejectSend = reject; });
    },
    async close() {
      closed = true;
      rejectSend(new Error("No transport acknowledgement"));
    },
  };
  const received = [];
  await exchangeAirgapProof(channel, async frame => {
    received.push(frame.toString());
    return received.length === 1 ? { reply: Buffer.from("challenge") } : { verified: true };
  }, new AbortController().signal, stage => stages.push(stage));
  assert.deepEqual(received, ["request", "signed reply"]);
  assert.deepEqual(stages, ["receiving-request", "waiting-signature", "verified"]);
  assert.equal(closed, true);
});

test("a delivery failure rejects an exchange that has no verified proof", async () => {
  let calls = 0;
  const channel = {
    receive: () => ++calls === 1 ? Promise.resolve(Buffer.from("request")) : new Promise(() => {}),
    send: () => Promise.reject(new Error("Camera disconnected")),
    close: () => assert.fail("Unverified exchange must not finish"),
  };
  await assert.rejects(exchangeAirgapProof(channel, async () => ({ reply: Buffer.from("challenge") }),
    new AbortController().signal), /Camera disconnected/);
});

test("an incomplete proof is refused", async () => {
  const channel = { receive: async () => Buffer.from("incomplete"), close: () => assert.fail() };
  await assert.rejects(exchangeAirgapProof(channel, async () => ({}), new AbortController().signal), /incomplete/);
});

test("cancellation prevents accepting a verified reply", async () => {
  const controller = new AbortController();
  const channel = { receive: async () => Buffer.from("proof"), close: () => assert.fail() };
  await assert.rejects(exchangeAirgapProof(channel, async () => {
    controller.abort(new Error("Cancelled"));
    return { verified: true };
  }, controller.signal), /Cancelled/);
});
