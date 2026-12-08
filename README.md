# VaultysID for Omarchy

VaultysID is available under the [MIT license](LICENSE). Bundled dependencies retain their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md).

Scan the QR shown on Omarchy’s sign-in or lock screen and approve in the VaultysID app. Omarchy opens the Linux session or unlocks the desktop automatically. On greetd and the lock screen, a large centered QR panel opens first. Use **Use password** (or Escape) to return to the password panel and **Use VaultysID** (or Alt+V) to switch back. For disconnected use, choose **Use offline QR** on either screen. Both devices need a camera and must be able to see one another’s display in that mode.

This integration supports Omarchy’s stock **SDDM** theme and the **greetd** greeter used on the 4.6 development channel, along with the **Quickshell** lock screen. The installer detects the login manager and checks the active configuration before editing the screens.

![PAM QR login screen with the VaultysID approval app overlaid](preview.png)

Illustrative preview with a demo QR and an Omarchy approval-screen composite. See [preview sources](assets/preview.md).

## Install

On Omarchy with shell plugin support, open **Setup > Plugins > Add** and paste:

```text
https://github.com/vaultys/omarchy-vaultysid
```

Enable the plugin, then click the **Vaultys logo** in the bar. Or install and enable it from a terminal:

```bash
omarchy plugin add https://github.com/vaultys/omarchy-vaultysid --enable
```

The logo opens a compact graphical management menu. System installation uses a root-owned trusted installer, bootstrapped once as described below. Once that helper is installed, **Install VaultysID** and **Update VaultysID** use Omarchy's graphical polkit prompt. The helper downloads and authenticates canonical upstream content itself; it never executes the user-writable plugin checkout.

Open **Allowed identities** to enroll and manage phones, **Required approvals** to set the threshold, **Screens** to enable login/unlocking or restore the stock screens, and **Logs & diagnostics** to browse logs and export reports. Enrollment shows its QR directly in the popup. Click outside to dismiss it; Escape returns to the main menu or closes it. Configuration refreshes when opening the menu and after changes. Existing IDs and policy are preserved during updates.

### One-time trusted bootstrap (also required for older installations)

Review the [exact bootstrap helper at commit `35cfdea260efb7fab5d0fea2ae316419b35cab47`](https://github.com/vaultys/omarchy-vaultysid/blob/35cfdea260efb7fab5d0fea2ae316419b35cab47/native/release-install). Its SHA-256 is `07f2e2a2a228903183846af3b5126603463c83429ee1dcffee305ffc339d0f7f`. Obtain this pin from the reviewed source or a trusted release announcement, not from a mutable local checkout.

Run the complete block below in an Omarchy terminal. The subshell stops on a failed transfer or checksum, uses a fresh root-owned temporary directory, and replaces the installed helper only after verification. An existing helper is left untouched if download or verification fails.

```bash
(
  set -euo pipefail
  readonly bootstrap_revision='35cfdea260efb7fab5d0fea2ae316419b35cab47'
  readonly bootstrap_sha256='07f2e2a2a228903183846af3b5126603463c83429ee1dcffee305ffc339d0f7f'

  sudo /usr/bin/install -d -o root -g root -m 0755 /usr/local/lib/vaultys-omarchy
  bootstrap_root_dir=$(sudo /usr/bin/mktemp -d /usr/local/lib/vaultys-omarchy/.bootstrap.XXXXXXXX)
  readonly bootstrap_root_dir
  cleanup_bootstrap() {
    sudo /usr/bin/rm -- "$bootstrap_root_dir/release-install" 2>/dev/null || true
    sudo /usr/bin/rmdir -- "$bootstrap_root_dir"
  }
  trap cleanup_bootstrap EXIT

  sudo /usr/bin/curl --disable --noproxy '*' --cacert /etc/ssl/cert.pem \
    --proto '=https' --proto-redir '=https' --tlsv1.2 --fail --location \
    "https://raw.githubusercontent.com/vaultys/omarchy-vaultysid/${bootstrap_revision}/native/release-install" \
    --output "$bootstrap_root_dir/release-install"
  printf '%s  %s\n' "$bootstrap_sha256" "$bootstrap_root_dir/release-install" | \
    sudo /usr/bin/sha256sum --check --strict -
  sudo /usr/bin/chown root:root "$bootstrap_root_dir/release-install"
  sudo /usr/bin/chmod 0755 "$bootstrap_root_dir/release-install"
  sudo /usr/bin/mv -T -- "$bootstrap_root_dir/release-install" /usr/local/lib/vaultys-omarchy/release-install
  sudo /usr/local/lib/vaultys-omarchy/release-install --user "$(id -un)"
)
```

This pins and verifies the initial helper. Its reviewed behavior still trusts subsequent canonical default-branch releases, authenticated independently over system TLS and Git blob hashes. It does not silently pin all future application updates to the bootstrap commit.

Do not use `sudo ./install.sh prepare`, elevate checkout helpers, or copy a checkout's helper into the root-owned location as a substitute. Installation refuses stages that are not protected and authenticated. If the helper is missing, the popup displays bootstrap instructions and fails closed.

The helper resolves the canonical repository's default-branch tip independently, downloads its Git tree over system-authenticated HTTPS, and checks every installation file's Git blob hash against that tree. It rejects unexpected revisions, redirects, symlinks, archive traversal, missing files, duplicate entries and hash mismatches before running package management or installer code. Downloads and extraction live under `/var/lib/vaultys-omarchy-installer` with root-only access. A requested revision is only a consistency check; it cannot select a fork, local changes or an arbitrary upstream object. `SOURCE_REVISION` and `VERIFIED_RELEASE.json` record the content that was actually installed.

This authenticates source through GitHub/TLS; it is not an author-signature or independent code audit. The installed helper trusts subsequent canonical default-branch releases. Administrators may audit an immutable upstream commit when establishing the initial helper trust.

Omarchy's plugin installer clones and validates plugins; it does not install system services. The repository includes the built runtime, so Node build tools and a separate wallet-auth checkout are unnecessary on the target machine. The popup uses the shell's `KeyboardPanel` contract, Quickshell process APIs, and a graphical polkit agent. It never requests passwords inside the plugin or installs a passwordless policy.

For terminal management after bootstrap, use the installed command:

```bash
sudo vaultys-omarchy configure
sudo vaultys-omarchy enroll "My phone"
sudo vaultys-omarchy enable-native both
```

Terminal enrollment uses PeerJS by default; append `ble` to enroll over Bluetooth. Full-disk encryption is handled before login, so open a LUKS disk with its normal credential. Stock SDDM, greetd and lock-screen compatibility checks still apply. Sign out and back in after enabling the screen adapters.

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
- To restore Omarchy’s stock screens and PAM, run `sudo /usr/local/bin/vaultys-omarchy stop`. This also works from a text console without the original checkout or plugin. For password recovery alone, run `sudo /usr/local/lib/vaultys-omarchy/pam-config disable omarchy-lock-password sddm omarchy-login`.
- Open **Logs & diagnostics** in the popup for status, current/previous-boot logs, and report export. The terminal menu's **Explore logs and export diagnostics** option also offers live service logs while reproducing an issue. In the terminal log viewer, press `q` to return; in the live view, press Ctrl+C.
- An Omarchy update can replace its theme or lock files. Run `enable-native` again if needed. A password remains usable while the package reloads.

The initial offline invitation stays still until the computer reads a QR frame from your phone. After approving on the phone, face the phone's QR toward the computer's webcam while keeping the computer's QR in the phone camera's view. **Face your phone’s QR code toward this computer’s webcam** means no matching phone frame has been decoded yet; **Exchanging animated QR codes…** means the return path is working. The camera light alone confirms access, but does not confirm that a phone frame has been decoded. Native screens receive the actual PNG with each update, so advancing frames cannot expire during a separate image download.

After the challenge is sent, **Waiting for signed reply** means the computer needs to read the phone's final QR. **Signature verified — finishing connection…** means the cryptographic proof passed and the computer is showing the final transport acknowledgements. Reading the signed reply continues while the outgoing challenge awaits acknowledgement, so a missing acknowledgement cannot block proof verification.

Bluetooth requires a powered adapter supporting BLE peripheral advertising inside Omarchy. Setup installs `bluez`, `bluez-utils`, and `python-dbus-next` and enables the Bluetooth service. Turn Bluetooth on before locking the computer. In a VM, the adapter must be visible to the guest, typically through USB passthrough; the Mac's host radio alone is insufficient. Check guest adapter visibility with `bluetoothctl list` and `bluetoothctl show`. If BLE is unavailable or disconnected, choose PeerJS or offline QR instead.

**iOS pairing prompt during BLE approval.** VaultysID BLE approval works without Bluetooth pairing. If iOS shows a system pairing dialog, dismiss it and continue the VaultysID approval. If the dialog keeps returning, set `ReverseServiceDiscovery = false` under `[General]` in `/etc/bluetooth/main.conf`, then run `sudo systemctl restart bluetooth.service` and scan a fresh BLE QR. This setting applies to the whole BlueZ daemon and can affect workflows that depend on reverse service discovery. Restarting BlueZ briefly disconnects active Bluetooth devices. Stock BlueZ has no per-advertisement setting for reverse discovery. To undo the workaround, restore the previous setting and restart `bluetooth.service` again.

### Experimental LUKS unlock pilot

The pilot runs on an already unlocked Omarchy system. It creates a disposable 32 MiB LUKS2 image, asks for two BLE approvals, and verifies both the new VaultysID keyslot and the original recovery key. It uses the installed plugin's BLE helper, the system `cryptsetup`, `qrencode`, and BlueZ, and the ordinary PRF approval screen in the native VaultysID app.

Run the pilot with the full fingerprint (DID) of the WalletID profile to approve with and scan both QR codes from inside the app.

```bash
sudo /usr/bin/node dist/luks-pilot.mjs 'did:vaultys:<40 lowercase hex digits>'
```

The phone derives a PRF from an app ID scoped to the machine DID and the disposable volume UUID. The machine uses the PRF to unwrap a random keyslot credential and pipes it to `cryptsetup`. The pilot keeps its machine identity in memory and removes the test image when it exits. The ordinary PRF response uses the BLE channel key carried in the QR.

### Experimental startup unlock

Startup unlock uses the existing native VaultysID app. The phone PRF alone unwraps the VaultysID keyslot credential. The alternate initramfs contains the machine identity and wrapped credential. Treat this as a test configuration. Anyone who captures both the QR and the BLE exchange can recover the PRF, and anyone who can read the alternate initramfs can copy its machine identity.

1. On the running Omarchy system, use `findmnt -no SOURCE /` to identify the current root mapper. For `/dev/mapper/root[/@]`, the mapper is `root`.
2. From a reviewed checkout, run the following commands with your mapper and full WalletID DID. Enrollment requests two BLE approvals, then adds a separate LUKS2 keyslot using your existing passphrase. It checks the new slot before publishing the enrollment.

   ```bash
   sudo /usr/bin/node dist/luks-startup.mjs enroll root 'did:vaultys:<40 lowercase hex digits>'
   sudo /usr/bin/bash native/luks-initrd/build-image /boot/initramfs-vaultys.img
   ```

3. Duplicate the working boot entry, including its kernel and existing options. In the duplicate, replace only the main initramfs with `initramfs-vaultys.img`, keep any separate microcode image, and append `vaultys-luks=on` to the kernel options. Select this entry manually for the first reboot. It supports the mkinitcpio `encrypt` and `sd-encrypt` paths with a directly mapped LUKS2 root. A boot entry that uses a unified kernel image needs a separately built and trusted UKI containing this initramfs.
4. The alternate entry should show a VaultysID QR. Scan and approve. A failed or expired BLE attempt returns control to the stock passphrase prompt. Test both paths before making this entry your default. Keep the original entry for recovery and rebuild the alternate initramfs after kernel updates.

The builder preserves the current boot entry and stock image. To stop using VaultysID, choose the original entry. To revoke enrollment, use the original passphrase and remove the specific VaultysID keyslot printed during enrollment. After revocation, discard the alternate image and enrollment record under `/etc/vaultys-luks`. If enrollment stops after adding a slot, inspect `/etc/vaultys-luks/.enrolling/enrollment.json` for its number before retrying. If you already enrolled with the USB prototype, boot the original entry and revoke that enrollment before enrolling again. Its keyslot and wrapped credential use a different key.

For a report from a text console, run `sudo vaultys-omarchy diagnostics export`. It prints the path of a private `.txt` file in `/var/tmp`, readable by the user who invoked sudo. Attach that file to your issue. The report includes package and service status, screen patch presence, graphics and Bluetooth information, and bounded current/previous-boot logs. Missing tools or journals are noted without stopping collection. Account keys and machine identity files are never collected; the policy summary includes only identity counts and the approval threshold. Common credentials, DIDs, local usernames, hostname, IPv4 and Bluetooth addresses are filtered from logs. Review the report before sharing. Previous-boot logs require a persistent system journal. The other console commands are `diagnostics status`, `diagnostics logs`, `diagnostics previous`, and `diagnostics live`.

The Linux helper uses BlueZ's GATT/advertising APIs under the broker service account. It keeps BlueZ running alongside ordinary Bluetooth devices and does not grant raw-radio capabilities to Node. It registers a fresh service UUID derived from the QR session key, with encrypted `MORE`/`LAST` packets and the RX/TX characteristics used by WalletID's native BLE channel. It targets `vaultys://ble`, rather than the older `vaultys://bluetooth` Nordic UART demo protocol. The protocol reference is WalletID revision `3ab47e9501bf8800b9b2f1197d78c2e8adaef0eb`, particularly `src/lib/channels/proximity/{bleLink,proximityChannel}.ts` and the Android/iOS `BleTransport` implementations. Cancellation, expiry, or completion unregisters the temporary service; a valid signature is always required before PAM approval.

Click **Update VaultysID** in the popup to fetch the latest repository code and reinstall the system files. Managed plugins use `omarchy plugin update vaultys.vaultysid --yes` after your confirmation; manual Git checkouts fetch `origin`'s default branch and fast-forward only. Git runs as the desktop user. The root-owned helper independently authenticates the canonical revision and uses its own protected download, rather than installing that checkout. Uncommitted changes or divergent history stop the update without overwriting local work. Administrator authorization is requested only after the repository update succeeds. The update runs independently of the shell, so Omarchy reloading the plugin cannot interrupt installation. Reopen the popup to see its progress or final result; the installed revision is shown after success. Logs and job status are stored under `${XDG_STATE_HOME:-~/.local/state}/vaultys-omarchy/update/`.

When upgrading from an older popup that only reinstalls the existing checkout, first run `omarchy plugin update vaultys.vaultysid`, complete the one-time trusted bootstrap, then reopen the popup and use **Update VaultysID**. Plugin updates alone do not modify the installed services. After updating the QML adapters, use **Screens** to enable your screens again, then sign out and back in.

For removal, choose **Remove plugin** in the main popup. It restores stock PAM and screens and stops the authentication services before asking Omarchy to remove the plugin. Cleanup failure stops deletion. Managed installations also install `vaultys-omarchy-plugin-watch.timer`, which checks every 15 seconds after startup: removing the plugin through Omarchy's own menu or CLI triggers the same cleanup even though Omarchy has no uninstall hook. The watcher stops itself after successful cleanup. It does not treat a disabled bar widget, a plugin reload, an unavailable home directory, or deletion of a standalone installer checkout as plugin removal. Enrollment and machine identity are retained for reuse. Disabling the bar widget alone keeps authentication enabled.

For an older installation that was already removed without cleanup, run `sudo /usr/local/bin/vaultys-omarchy stop`. This works without the repository. Sign out and back in (or reboot) to unload already-running screen components; cleanup does not force a logout or restart the display manager. Install/update the system files once to enable the removal watcher on an existing installation.

The popup binds to Omarchy's live `Commons.Color` palette, including popup surface, text, accent, borders and status colors. Native unlock and greetd panels inherit their host's theme colors too. After upgrading the adapters, re-enable the screens and start a fresh session to load these bindings.

The broker holds the machine identity in its own service account. The headless browser handles QR framing, the camera, and WebRTC. It forwards the exchange to the verifier. The verifier issues a short-lived PAM response only to the requesting greeter or lock screen after checking the allowed DIDs and required approval count. The native screen hands that response directly to its existing authentication method. The systemd socket reserves the loopback endpoint across broker restarts.

## Build and verify

GitHub Actions runs on every push, pull request and manual dispatch. The workflow tests security and management helpers on Python 3.11/3.14, the bundled runtime on Node 22/24, and the management UI with Qt 6.12. It also checks shell syntax, QML lint and marketplace runtime sizes. The full broker, animated-QR and simulated-BLE browser tests use the public `vaultys/wallet-auth` checkout at the exact revision in `dist/WALLET-AUTH-REVISION`, locked browser dependencies, and test Chromium. No repository secrets are required. These jobs do not install the plugin into a real Omarchy session or test physical BLE/webcam hardware.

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
python3 -B test/release-install.test.py
python3 -B test/plugin-lifecycle.test.py
python3 -B test/stop-cleanup.test.py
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
