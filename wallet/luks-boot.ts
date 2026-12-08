import { Challenger, VaultysId, crypto, type Channel, type IdManager } from "@vaultys/id";

const SERVICE = "luks-boot";
const DOMAIN = "vaultys-omarchy-luks-v1";
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const NONCE = /^[0-9a-f]{64}$/;

export async function approveLuksBoot(profile: IdManager, channel: Channel, expectedDid: string | undefined, volume: string) {
  if (!expectedDid || !UUID.test(volume)) throw new Error("Invalid LUKS invitation");
  const exchange = new Challenger(profile.vaultysId, 300_000);
  exchange.createChallenge("p2p", SERVICE, 1, {});
  await channel.send(exchange.getCertificate()!);
  const response = await channel.receive();
  const { pk2 } = Challenger.deserializeCertificate(response);
  if (!pk2 || VaultysId.fromId(pk2).toVersion(1).did !== expectedDid) throw new Error("Unexpected boot machine");
  await exchange.update(response);
  if (!exchange.isComplete()) throw new Error("Incomplete boot request");

  const proof = exchange.getCertificate()!;
  const contact = exchange.getContactId();
  const context = Challenger.deserializeCertificate(proof).metadata?.pk2;
  if (!contact.isMachine() || context?.volume !== volume || typeof context.attempt !== "string" || !NONCE.test(context.attempt)) {
    throw new Error("Invalid signed LUKS request");
  }
  // Use a different HMAC domain from generic PRF requests. Including the verified
  // machine DID prevents another machine from requesting this volume's PRF output.
  const prf = await profile.vaultysId.hmac(`${DOMAIN}|${expectedDid}|${volume}`);
  if (!prf || prf.length !== 32) throw new Error("This VaultysID cannot derive a boot key");
  try {
    const sealed = await profile.vaultysId.signcrypt(JSON.stringify({ volume, attempt: context.attempt, prf: prf.toString("hex") }), [contact.id]);
    await channel.send(proof);
    await channel.send(crypto.Buffer.from(sealed, "utf8"));
    return contact;
  } finally {
    crypto.secureErase(prf);
  }
}
