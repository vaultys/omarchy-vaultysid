# VaultysID for Omarchy

Scan the QR shown on Omarchy’s sign-in or lock screen and approve in the VaultysID app. Omarchy opens the Linux session or unlocks the desktop automatically. On greetd the large QR panel opens first. Use **Use password** (or Escape) to return to the password panel and **Use VaultysID** to switch back. For disconnected use, choose **Use offline QR** on either screen. Both devices need a camera and must be able to see one another’s display in that mode.

This integration supports Omarchy’s stock **SDDM** theme and the **greetd** greeter used on the 4.6 development channel, along with the **Quickshell** lock screen. The installer detects the login manager and checks the active configuration before editing the screens.

## Install

Build the bundle as described below, then run these commands from the project directory on Omarchy while signed in to the Linux user you want to enroll.

```bash
sudo pacman -S --needed nodejs chromium curl acl qrencode python
sudo ./install.sh prepare "$(id -un)"
```

If enrolling for the first time, run `sudo ./install.sh enroll`. Scan the QR displayed in the terminal and approve in VaultysID. The command associates the verified identity with your Linux account and displays its DID. This one-time terminal flow uses PeerJS. For setup without Internet, pass a known DID or fingerprint as the final argument to `prepare`.

Activate the screens you use.

```bash
sudo ./install.sh enable-native both
```

Use `enable-native unlock` for the lock screen alone. Log out and back in to load the Quickshell change. The greetd adapter requires Omarchy’s stock greeter for the enrolled Linux user and the `omarchy-login` PAM service. A machine configured to log in automatically may initially present the lock screen instead of SDDM. Full-disk encryption is handled before these screens, so open a LUKS disk with its normal credential.

The regular password field is available for the tested rollout. The previous release’s VT8 kiosk is removed during setup. Enrollment information and the machine identity are reused.

## Use and recovery

- **PeerJS** is the initial mode. Both devices need signaling and WebRTC connectivity. The default PeerServer is `0.peerjs.com`. Set `peerHost` in `/etc/vaultys-omarchy/account.json` to use a different secure PeerServer and restart the broker and runner.
- **Use offline QR** starts the webcam and shows the animated invitation. Scan it in VaultysID, approve, and face both devices toward each other. On a VM, the guest needs access to the webcam.
- To restore Omarchy’s stock screens and PAM, use `sudo ./install.sh stop` from the extracted folder. You can run that from a text console if the graphical screen is inaccessible. For password recovery alone, run `sudo /usr/local/lib/vaultys-omarchy/pam-config disable omarchy-lock-password sddm omarchy-login`.
- Logs are available with `sudo journalctl -b -u vaultys-omarchy.service -u vaultys-omarchy-runner.service -n 80 --no-pager`.
- An Omarchy update can replace its theme or lock files. Run `enable-native` again if needed. A password remains usable while the package reloads.

The broker holds the machine identity in its own service account. The headless browser handles QR framing, the camera, and WebRTC. It forwards the exchange to the verifier. The verifier issues a short-lived PAM response only to the requesting greeter or lock screen after checking the enrolled DID. The native screen hands that response directly to its existing authentication method. The systemd socket reserves the loopback endpoint across broker restarts.

## Build and verify

Requires Node.js 22.13 or newer and access to a compatible Vaultys `wallet-auth` checkout. In that checkout, install locked dependencies with `pnpm install --frozen-lockfile` and build `@vaultys/wallet-auth` with `pnpm --filter @vaultys/wallet-auth build`. The build records the dependency revision in `dist/WALLET-AUTH-REVISION`.

```bash
./build.sh /path/to/vaultys-wallet-auth
WALLET_AUTH_CHECKOUT=/path/to/vaultys-wallet-auth node --test test/broker.test.mjs
```

Set `VAULTYS_TEST_IN_MEMORY=1` if the test environment prevents local socket bindings. Automated cases exercise the Vaultys exchange, animated QR framing, enrollment, approval delivery, and single-use PAM redemption. The theme and lock-screen insertion points are checked against files from the Omarchy 4.5 ISO and the greetd layout was verified against Omarchy edge revision `a036a69`. Live greeter, Quickshell and webcam verification on an installed machine remains to be done.
