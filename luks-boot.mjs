import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { Challenger, VaultysId } from "@vaultys/id";

const SERVICE = "luks-boot";
const DOMAIN = "vaultys-omarchy-luks-v1";
const DID = /^did:vaultys:[0-9a-f]{40}$/;
export const LUKS_UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const KEY = /^[0-9a-f]{64}$/;
const didOf = identity => VaultysId.fromId(identity.id).toVersion(1).did;

export function makeBootInvitation(machine, volume, key) {
  if (!LUKS_UUID.test(volume) || !KEY.test(key)) throw new Error("Invalid LUKS invitation");
  const url = new URL("vaultys://ble");
  // Older wallets can display a PRF invitation but cannot authorize this request.
  // The legacy PRF handler rejects app IDs containing a vertical bar.
  url.search = new URLSearchParams({ key, protocol: "p2p", service: "prf", purpose: SERVICE,
    appid: "Omarchy disk unlock | updated WalletID required", v: "1",
    id: machine.toVersion(1).id.toString("base64"), name: "Omarchy disk unlock", volume });
  return url.href;
}

export async function requestBootPrf(channel, machine, walletDid, volume) {
  if (!DID.test(walletDid) || !LUKS_UUID.test(volume)) throw new Error("Invalid disk enrollment");
  const handshake = new Challenger(machine, 300_000);
  const hello = await channel.receive();
  const offer = Challenger.deserializeCertificate(hello);
  if (offer.protocol === "p2p" && offer.service === "prf") {
    throw new Error("This WalletID build does not support LUKS unlock. Install the patched native wallet and scan a fresh QR.");
  }
  if (offer.protocol !== "p2p" || offer.service !== SERVICE || offer.version !== 1 ||
      !offer.pk1 || didOf(VaultysId.fromId(offer.pk1)) !== walletDid) throw new Error("Unexpected boot wallet");

  const attempt = randomBytes(32).toString("hex");
  await handshake.update(hello, { volume, attempt });
  await channel.send(handshake.getCertificate());
  await handshake.update(await channel.receive());
  if (!handshake.isComplete()) throw new Error("Incomplete boot approval");

  const wallet = handshake.getContactId();
  if (didOf(wallet) !== walletDid) throw new Error("Unexpected boot wallet");
  const sealed = await channel.receive();
  const payload = JSON.parse(await machine.decrypt(sealed.toString("utf8"), wallet.id));
  if (payload?.volume !== volume || payload.attempt !== attempt || !KEY.test(payload.prf)) {
    throw new Error("Invalid boot approval");
  }
  return Buffer.from(payload.prf, "hex");
}

function useWrappingKey(prf, volume, fn) {
  if (prf.length !== 32 || !LUKS_UUID.test(volume)) throw new Error("Invalid key derivation context");
  const key = Buffer.from(hkdfSync("sha256", prf, Buffer.from(volume), Buffer.from(DOMAIN), 32));
  try { return fn(key); }
  finally { key.fill(0); }
}

export function wrapSlotKey(prf, volume, slotKey) {
  if (slotKey.length !== 32) throw new Error("Invalid LUKS slot key");
  return useWrappingKey(prf, volume, key => {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const ciphertext = Buffer.concat([cipher.update(slotKey), cipher.final()]);
    return Buffer.concat([iv, ciphertext, cipher.getAuthTag()]).toString("hex");
  });
}

export function unwrapSlotKey(prf, volume, envelope) {
  if (typeof envelope !== "string" || !/^[0-9a-f]{120}$/.test(envelope)) throw new Error("Invalid LUKS key envelope");
  const bytes = Buffer.from(envelope, "hex");
  return useWrappingKey(prf, volume, key => {
    const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
    cipher.setAuthTag(bytes.subarray(44));
    const plaintext = cipher.update(bytes.subarray(12, 44));
    try { cipher.final(); return plaintext; }
    catch (error) { plaintext.fill(0); throw error; }
  });
}
