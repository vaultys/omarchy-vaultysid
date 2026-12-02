# VaultysID for Omarchy

VaultysID is available under the [MIT license](LICENSE). Bundled dependencies retain their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md).

Scan the QR shown on Omarchy’s sign-in or lock screen and approve in the VaultysID app. Omarchy opens the Linux session or unlocks the desktop automatically. On greetd and the lock screen, a large centered QR panel opens first. Use **Use password** (or Escape) to return to the password panel and **Use VaultysID** (or Alt+V) to switch back. For disconnected use, choose **Use offline QR** on either screen. Both devices need a camera and must be able to see one another’s display in that mode.

This integration supports Omarchy’s stock **SDDM** theme and the **greetd** greeter used on the 4.6 development channel, along with the **Quickshell** lock screen. The installer detects the login manager and checks the active configuration before editing the screens.

![PAM QR login screen with the VaultysID approval app overlaid](preview.png)

Illustrative preview with a demo QR and the app's Playground approval example. See [preview sources](assets/preview.md).

## Install

On Omarchy with shell plugin support, open **Setup > Plugins > Add** and paste:

```text
https://github.com/vaultys/omarchy-vaultysid
```

Enable the plugin, then click the **Vaultys logo** in the bar. Or install and enable it from a terminal:

```bash
omarchy plugin add https://github.com/vaultys/omarchy-vaultysid --enable
```

The logo opens a compact graphical management menu. Choose **Install VaultysID** on first use and authorize with Omarchy's graphical polkit prompt. Installation adds the dependencies and system services for your Linux account. Open **Allowed identities** to enroll and manage phones, **Required approvals** to set the threshold, **Screens** to enable login/unlocking or restore the stock screens, and **Logs & diagnostics** to browse logs and export reports. Enrollment shows its QR directly in the popup. Click outside to dismiss the popup; Escape returns to the main menu or closes it. Configuration refreshes when opening the menu and after changes. Existing IDs and policy are preserved during updates. The repository includes the built runtime, so no Node build tools or separate wallet-auth checkout are needed for installation.

Omarchy's plugin installer clones and validates plugins; it does not run installation hooks or request sudo. Adding or enabling this plugin only adds the management button. Click it to install the authentication services. The popup uses the shell's `KeyboardPanel` contract, Quickshell process APIs, and `pkexec` with a graphical polkit agent. It never asks for passwords inside the plugin. Each privileged operation requires administrator authorization; no passwordless policy is installed. The existing screen compatibility checks still apply and setup stops if the installed screen layout is unsupported. Terminal setup remains available as a fallback.

For Omarchy versions without shell plugins, use a terminal:

```bash
git clone https://github.com/vaultys/omarchy-vaultysid
cd omarchy-vaultysid
./setup.sh
```

For manual installation, run these commands from the project directory on Omarchy while signed in to the Linux user you want to enroll.

```bash
sudo pacman -S --needed nodejs chromium curl acl qrencode python bluez bluez-utils python-dbus-next
sudo systemctl enable --now bluetooth.service
sudo ./install.sh prepare "$(id -un)"
```

If enrolling for the first time, run `sudo ./install.sh enroll`. Scan the QR displayed in the terminal and approve in VaultysID. The command associates the verified identity with your Linux account and displays its DID. Terminal enrollment uses PeerJS by default; use `sudo ./install.sh enroll "My phone" ble` to enroll over Bluetooth without Internet. For setup without either connection, pass a known DID or fingerprint as the final argument to `prepare`.

Activate the screens you use.

```bash
sudo ./install.sh enable-native both
```

Use `enable-native unlock` for the lock screen alone. Log out and back in to load the Quickshell change. The greetd adapter requires Omarchy’s stock greeter for the enrolled Linux user and the `omarchy-login` PAM service. A machine configured to log in automatically may initially present the lock screen instead of SDDM. Full-disk encryption is handled before these screens, so open a LUKS disk with its normal credential.

The regular password field is available for the tested rollout. The previous release’s VT8 kiosk is removed during setup. Enrollment information and the machine identity are reused.

## Configure IDs and required approvals

Click the Vaultys logo to open the graphical popup. For the terminal menu, run:

```bash
sudo vaultys-omarchy configure
```

The popup and terminal menu list all allowed IDs and their names, and support QR enrollment, adding a known full DID or fingerprint, renaming, removal, the required approval count, screen activation, and disabling QR authentication. These IDs all authorize the single Linux account selected during setup. In the popup, select an ID to rename or remove it. Policy changes, manual ID additions, screen changes, and disabling authentication have an explicit confirmation step.

Use a **1-of-n** policy to let any allowed VaultysID connect. For **m-of-n**, enroll n distinct identities and set the required approval count to m. For example, enroll three IDs and set the count to 2 for **2-of-3** sign-in and unlocking. Each phone approves its own fresh challenge; the broker counts distinct verified IDs in the same authentication session and issues a single-use PAM response only when the threshold is met. Repeated approval by the same ID counts once. The screen shows progress and presents a new QR for the next signer.

Approvals expire after five minutes and are scoped to login or unlocking. Returning to the password panel, changing the QR connection mode, or restarting the broker discards native partial approvals. Changing the ID list or threshold restarts the verifier and invalidates outstanding approvals and PAM codes. The threshold applies to VaultysID QR authentication; the existing Linux password and other stock authentication methods remain available.

QR enrollment opens a temporary enrollment window through the root-only management socket. Choose PeerJS or BLE, scan the QR in the popup (or terminal), and approve with the new VaultysID; its DID is added only after the proof is verified. QR login is paused while this window is open. Use **Cancel enrollment** or close the popup to cancel a pending enrollment; timing out also closes the window. A duplicate enrollment leaves the existing policy intact.

The same operations are available individually:

| Command (run with sudo) | Action |
| --- | --- |
| `vaultys-omarchy list-ids` | List allowed identities and m-of-n policy |
| `vaultys-omarchy enroll "Work phone"` | Verify and add an identity by QR |
| `vaultys-omarchy enroll "Work phone" ble` | Verify and add an identity over Bluetooth LE |
| `vaultys-omarchy add-id FULL_DID "Backup"` | Add a known DID or complete fingerprint |
| `vaultys-omarchy rename-id FULL_DID "New name"` | Rename an identity |
| `vaultys-omarchy threshold 2` | Require two distinct approvals |
| `vaultys-omarchy remove-id FULL_DID` | Remove an allowed identity |

The threshold must be between 1 and n. Lower it before removing an ID if removal would make the policy impossible. Keep at least one allowed identity; use the disable option to turn off QR authentication. Older single-ID configurations migrate automatically to a 1-of-1 policy on installation/update.

## Use and recovery

- **PeerJS** is the initial mode. Both devices need signaling and WebRTC connectivity. The default PeerServer is `0.peerjs.com`. Set `peerHost` in `/etc/vaultys-omarchy/account.json` to use a different secure PeerServer and restart the broker and runner.
- **Use offline QR** starts the webcam and shows the animated invitation. Scan it in VaultysID, approve, and face both devices toward each other. On a VM, the guest needs access to the webcam.
- **Use Bluetooth** shows a static, one-time QR invitation. Scan it in the native VaultysID app and approve; the challenge and signed reply travel over encrypted BLE, with no Internet or computer webcam required. Login, unlocking, and enrollment use the same allowed IDs and m-of-n policy as the other connections.
- To restore Omarchy’s stock screens and PAM, run `sudo /usr/local/bin/vaultys-omarchy stop`. This also works from a text console without the original checkout or plugin. You can also use `sudo ./install.sh stop` from the project folder. For password recovery alone, run `sudo /usr/local/lib/vaultys-omarchy/pam-config disable omarchy-lock-password sddm omarchy-login`.
- Open **Logs & diagnostics** in the popup for status, current/previous-boot logs, and report export. The terminal menu's **Explore logs and export diagnostics** option also offers live service logs while reproducing an issue. In the terminal log viewer, press `q` to return; in the live view, press Ctrl+C.
- An Omarchy update can replace its theme or lock files. Run `enable-native` again if needed. A password remains usable while the package reloads.

The initial offline invitation stays still until the computer reads a QR frame from your phone. After approving on the phone, face the phone's QR toward the computer's webcam while keeping the computer's QR in the phone camera's view. **Face your phone’s QR code toward this computer’s webcam** means no matching phone frame has been decoded yet; **Exchanging animated QR codes…** means the return path is working. The camera light alone confirms access, but does not confirm that a phone frame has been decoded. Native screens receive the actual PNG with each update, so advancing frames cannot expire during a separate image download.

After the challenge is sent, **Waiting for signed reply** means the computer needs to read the phone's final QR. **Signature verified — finishing connection…** means the cryptographic proof passed and the computer is showing the final transport acknowledgements. Reading the signed reply continues while the outgoing challenge awaits acknowledgement, so a missing acknowledgement cannot block proof verification.

Bluetooth requires a powered adapter supporting BLE peripheral advertising inside Omarchy. Setup installs `bluez`, `bluez-utils`, and `python-dbus-next` and enables the Bluetooth service. Turn Bluetooth on before locking the computer. In a VM, the adapter must be visible to the guest, typically through USB passthrough; the Mac's host radio alone is insufficient. Check guest adapter visibility with `bluetoothctl list` and `bluetoothctl show`. If BLE is unavailable or disconnected, choose PeerJS or offline QR instead.

For a report from a text console, run `sudo vaultys-omarchy diagnostics export`. It prints the path of a private `.txt` file in `/var/tmp`, readable by the user who invoked sudo. Attach that file to your issue. The report includes package and service status, screen patch presence, graphics and Bluetooth information, and bounded current/previous-boot logs. Missing tools or journals are noted without stopping collection. Account keys and machine identity files are never collected; the policy summary includes only identity counts and the approval threshold. Common credentials, DIDs, local usernames, hostname, IPv4 and Bluetooth addresses are filtered from logs. Review the report before sharing. Previous-boot logs require a persistent system journal. The other console commands are `diagnostics status`, `diagnostics logs`, `diagnostics previous`, and `diagnostics live`.

The Linux helper uses BlueZ's GATT/advertising APIs under the broker service account. It keeps BlueZ running alongside ordinary Bluetooth devices and does not grant raw-radio capabilities to Node. It registers a fresh service UUID derived from the QR session key, with encrypted `MORE`/`LAST` packets and the RX/TX characteristics used by WalletID's native BLE channel. It targets `vaultys://ble`, rather than the older `vaultys://bluetooth` Nordic UART demo protocol. The protocol reference is WalletID revision `3ab47e9501bf8800b9b2f1197d78c2e8adaef0eb`, particularly `src/lib/channels/proximity/{bleLink,proximityChannel}.ts` and the Android/iOS `BleTransport` implementations. Cancellation, expiry, or completion unregisters the temporary service; a valid signature is always required before PAM approval.

Click **Update VaultysID** in the popup to fetch the latest repository code and reinstall the system files. Managed plugins use `omarchy plugin update vaultys.vaultysid --yes` after your confirmation; manual Git checkouts fetch `origin`'s default branch and fast-forward only. Git runs as the desktop user. Uncommitted changes or divergent history stop the update without overwriting local work. Administrator authorization is requested only after the repository update succeeds. The update runs independently of the shell, so Omarchy reloading the plugin cannot interrupt installation. Reopen the popup to see its progress or final result; the installed revision is shown after success. Logs and job status are stored under `${XDG_STATE_HOME:-~/.local/state}/vaultys-omarchy/update/`.

When upgrading from an older popup that only reinstalls the existing checkout, first run `omarchy plugin update vaultys.vaultysid`, then reopen the popup and use **Update VaultysID** (or **Install VaultysID** when the graphical backend is not installed yet). Plugin updates alone do not modify the installed services. After updating the QML adapters, use **Screens** to enable your screens again, then sign out and back in.

For removal, choose **Remove plugin** in the main popup. It restores stock PAM and screens and stops the authentication services before asking Omarchy to remove the plugin. Cleanup failure stops deletion. Managed installations also install `vaultys-omarchy-plugin-watch.timer`, which checks every 15 seconds after startup: removing the plugin through Omarchy's own menu or CLI triggers the same cleanup even though Omarchy has no uninstall hook. The watcher stops itself after successful cleanup. It does not treat a disabled bar widget, a plugin reload, an unavailable home directory, or deletion of a standalone installer checkout as plugin removal. Enrollment and machine identity are retained for reuse. Disabling the bar widget alone keeps authentication enabled.

For an older installation that was already removed without cleanup, run `sudo /usr/local/bin/vaultys-omarchy stop`. This works without the repository. Sign out and back in (or reboot) to unload already-running screen components; cleanup does not force a logout or restart the display manager. Install/update the system files once to enable the removal watcher on an existing installation.

The popup binds to Omarchy's live `Commons.Color` palette, including popup surface, text, accent, borders and status colors. Native unlock and greetd panels inherit their host's theme colors too. After upgrading the adapters, re-enable the screens and start a fresh session to load these bindings.

The broker holds the machine identity in its own service account. The headless browser handles QR framing, the camera, and WebRTC. It forwards the exchange to the verifier. The verifier issues a short-lived PAM response only to the requesting greeter or lock screen after checking the allowed DIDs and required approval count. The native screen hands that response directly to its existing authentication method. The systemd socket reserves the loopback endpoint across broker restarts.

## Build and verify

Requires Node.js 22.13 or newer and access to a compatible Vaultys `wallet-auth` checkout. In that checkout, install locked dependencies with `pnpm install --frozen-lockfile` and build `@vaultys/wallet-auth` with `pnpm --filter @vaultys/wallet-auth build`. The build records the dependency revision in `dist/WALLET-AUTH-REVISION`.

Generated broker dependencies live in `dist/chunks/`; installation copies them alongside the broker. The browser uses the published SDK's modular encryption and QR components instead of its full prebuilt browser bundle; identity verification remains in the broker. Build output is staged and checked before replacing `dist`. `scripts/check-runtime-size.mjs` enforces the marketplace's 512 KiB per-file, 8 MiB total, and 1,000-file limits for the generated runtime. Files remain ordinary, inspectable JavaScript. This size check does not replace the marketplace's complete security baseline or its manual review.

```bash
./build.sh /path/to/vaultys-wallet-auth
node --test test/runtime-package.test.mjs
WALLET_AUTH_CHECKOUT=/path/to/vaultys-wallet-auth node --test test/broker.test.mjs test/ble-transport.test.mjs
node --test test/airgap-exchange.test.mjs
python3 test/account-config.test.py
python3 test/patch-screens.test.py
python3 test/ble-peripheral.test.py
python3 -B test/gui.test.py
python3 -B test/updater.test.py
python3 -B test/plugin-lifecycle.test.py
python3 -B test/diagnostics.test.py
# Optional Qt UI tests (requires PySide6):
python3 -B test/management.test.py
```

An optional browser regression test exercises the built headless runner with a simulated webcam. It renders and decodes actual QR images in both directions, then checks that the broker delivers changing frames and a verified approval to the native screen. Set `VAULTYS_BROWSER_TEST_DEPS` to a directory with `playwright-core`, `jsqr`, `pngjs`, and `qrcode` installed, and use an existing Chrome/Chromium executable:

```bash
WALLET_AUTH_CHECKOUT=/path/to/vaultys-wallet-auth \
VAULTYS_BROWSER_TEST_DEPS=/path/to/browser-test-dependencies \
CHROMIUM_EXECUTABLE=/path/to/chromium \
node --test test/native-airgap.test.mjs test/native-ble.test.mjs
```

This verifies the browser, optical transport, and native frame payload, including final signature delivery with missing optical acknowledgements. The BLE browser test uses a software GATT link and verifies that the static invitation leads to authentication without opening the webcam. The Python BLE suite requires `dbus-next` and tests the helper's GATT interfaces and registration cleanup against a simulated BlueZ service. Real BLE radio/phone interoperability, live Qt rendering, and real webcam conditions still require an Omarchy machine.

`dist/` is tracked to make a repository URL install self-contained. After changing the broker, web client, or wallet-auth dependency, rebuild, run the tests, and include the updated bundle and `dist/WALLET-AUTH-REVISION` in the same commit. `build.sh` requires a developer checkout of wallet-auth; end users do not need access to it. Validate the shell plugin on Omarchy with `omarchy plugin validate .`. The plugin targets the interface documented in [Omarchy's shell plugin guide](https://github.com/omacom/omarchy/blob/quattro/manual/32-shell-plugins.md).

Set `VAULTYS_TEST_IN_MEMORY=1` if the test environment prevents local socket bindings. Automated cases exercise the Vaultys exchange, animated QR framing, enrollment, approval delivery, and single-use PAM redemption. The theme and lock-screen insertion points are checked against files from the Omarchy 4.5 ISO and the greetd layout was verified against Omarchy edge revision `a036a69`. Live greeter, Quickshell and webcam verification on an installed machine remains to be done.
