# VaultysID for Omarchy

Scan the QR shown on Omarchy’s sign-in or lock screen and approve in the VaultysID app. Omarchy opens the Linux session or unlocks the desktop automatically. On greetd and the lock screen, a large centered QR panel opens first. Use **Use password** (or Escape) to return to the password panel and **Use VaultysID** (or Alt+V) to switch back. For disconnected use, choose **Use offline QR** on either screen. Both devices need a camera and must be able to see one another’s display in that mode.

This integration supports Omarchy’s stock **SDDM** theme and the **greetd** greeter used on the 4.6 development channel, along with the **Quickshell** lock screen. The installer detects the login manager and checks the active configuration before editing the screens.

## Install

On Omarchy with shell plugin support, open **Setup > Plugins > Add** and paste:

```text
https://github.com/vaultys/omarchy-vaultysid
```

Enable the plugin, then click **VaultysID** in the bar. Or install and enable it from a terminal:

```bash
omarchy plugin add https://github.com/vaultys/omarchy-vaultysid --enable
```

The button opens guided setup in a terminal. It asks for sudo to install dependencies and system services, enrolls your VaultysID by QR on first use, then enables login, unlocking, or both. Run it as the desktop user you want to enroll. Existing enrollment is preserved when you run setup again. The repository includes the built runtime, so no Node build tools or separate wallet-auth checkout are needed for installation.

Omarchy's plugin installer clones and validates plugins; it does not run installation hooks or request sudo. Adding or enabling this plugin only adds the setup button. Click it to install the authentication services. This requires Omarchy's Quickshell plugin system; the existing screen compatibility checks still apply and setup stops if the installed screen layout is unsupported.

For Omarchy versions without shell plugins, use a terminal:

```bash
git clone https://github.com/vaultys/omarchy-vaultysid
cd omarchy-vaultysid
./setup.sh
```

For manual installation, run these commands from the project directory on Omarchy while signed in to the Linux user you want to enroll.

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
- To restore Omarchy’s stock screens and PAM, run `sudo /usr/local/bin/vaultys-omarchy stop`. This also works from a text console without the original checkout or plugin. You can also use `sudo ./install.sh stop` from the project folder. For password recovery alone, run `sudo /usr/local/lib/vaultys-omarchy/pam-config disable omarchy-lock-password sddm omarchy-login`.
- Logs are available with `sudo journalctl -b -u vaultys-omarchy.service -u vaultys-omarchy-runner.service -n 80 --no-pager`.
- An Omarchy update can replace its theme or lock files. Run `enable-native` again if needed. A password remains usable while the package reloads.

Update the plugin with `omarchy plugin update vaultys.vaultysid`, then click the bar button again to update the system files. Plugin updates alone do not modify the installed services. To remove the integration, run `sudo /usr/local/bin/vaultys-omarchy stop` before `omarchy plugin remove vaultys.vaultysid`. Removing or disabling the bar widget alone leaves authentication services installed. Recovery preserves your enrollment and machine identity for reuse.

The broker holds the machine identity in its own service account. The headless browser handles QR framing, the camera, and WebRTC. It forwards the exchange to the verifier. The verifier issues a short-lived PAM response only to the requesting greeter or lock screen after checking the enrolled DID. The native screen hands that response directly to its existing authentication method. The systemd socket reserves the loopback endpoint across broker restarts.

## Build and verify

Requires Node.js 22.13 or newer and access to a compatible Vaultys `wallet-auth` checkout. In that checkout, install locked dependencies with `pnpm install --frozen-lockfile` and build `@vaultys/wallet-auth` with `pnpm --filter @vaultys/wallet-auth build`. The build records the dependency revision in `dist/WALLET-AUTH-REVISION`.

```bash
./build.sh /path/to/vaultys-wallet-auth
WALLET_AUTH_CHECKOUT=/path/to/vaultys-wallet-auth node --test test/broker.test.mjs
```

`dist/` is tracked to make a repository URL install self-contained. After changing the broker, web client, or wallet-auth dependency, rebuild, run the tests, and include the updated bundle and `dist/WALLET-AUTH-REVISION` in the same commit. `build.sh` requires a developer checkout of wallet-auth; end users do not need access to it. Validate the shell plugin on Omarchy with `omarchy plugin validate .`. The plugin targets the interface documented in [Omarchy's shell plugin guide](https://github.com/omacom/omarchy/blob/quattro/manual/32-shell-plugins.md).

Set `VAULTYS_TEST_IN_MEMORY=1` if the test environment prevents local socket bindings. Automated cases exercise the Vaultys exchange, animated QR framing, enrollment, approval delivery, and single-use PAM redemption. The theme and lock-screen insertion points are checked against files from the Omarchy 4.5 ISO and the greetd layout was verified against Omarchy edge revision `a036a69`. Live greeter, Quickshell and webcam verification on an installed machine remains to be done.
