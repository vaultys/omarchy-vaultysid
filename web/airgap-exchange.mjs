// Keep receiving while a sent message waits for its optical acknowledgement.
// The signed reply can arrive before that acknowledgement is observed.
export async function exchangeAirgapProof(channel, verify, signal, onStage = () => {}) {
  let rejectDelivery;
  const deliveryFailure = new Promise((_, reject) => { rejectDelivery = reject; });
  onStage("receiving-request");
  for (let step = 0; step < 2; step++) {
    signal.throwIfAborted();
    const frame = await Promise.race([channel.receive(), deliveryFailure]);
    signal.throwIfAborted();
    const result = await verify(frame);
    signal.throwIfAborted();
    if (result.verified) {
      onStage("verified");
      // Continue showing acknowledgements so the phone can finish its send.
      await channel.close();
      signal.throwIfAborted();
      return;
    }
    if (!result.reply || step === 1) break;
    // send() waits for delivery, rather than just enqueueing the QR frames.
    // Waiting here prevents receive() from consuming an already-arrived proof.
    channel.send(result.reply).catch(rejectDelivery);
    onStage("waiting-signature");
  }
  throw new Error("VaultysID approval is incomplete.");
}
