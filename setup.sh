#!/bin/bash
set -euo pipefail
cd -- "$(dirname -- "$0")"

die() { printf '%s\n' "$*" >&2; exit 1; }
[[ $(uname -s) == Linux && -x /usr/bin/pacman ]] || die "Run this setup on Omarchy Linux."
[[ -t 0 && -t 1 ]] || die "Open a terminal and run ./setup.sh to enroll your VaultysID."
finish() {
    local status=$?
    if (( status != 0 )); then
        printf '%s\n' 'Setup stopped. Review the error above before retrying.' \
            'If services were already installed, recovery is: sudo /usr/local/bin/vaultys-omarchy stop'
    fi
    read -r -p 'Press Enter to close. ' answer || true
    exit "$status"
}
trap finish EXIT
username=${SUDO_USER:-$(id -un)}
[[ $username != root && $(id -u "$username") -ge 1000 ]] || die "Run setup as the desktop user you want to enroll."
[[ -f dist/broker.mjs && -f dist/web/index.html ]] || die "The runtime bundle is missing. Build it with ./build.sh first."

printf '%s\n' "VaultysID setup for $username" \
    'This installs system services and adds QR authentication to your selected screens.' \
    'Your password remains available. First-time setup requires scanning a QR with VaultysID.'
read -r -p 'Continue? [y/N] ' answer
[[ $answer == y || $answer == Y ]] || exit 0
printf '%s\n' 'Choose screens: 1) Login and unlock  2) Unlock only  3) Login only'
read -r -p 'Screens [1]: ' answer
case ${answer:-1} in
    1) screens=both ;;
    2) screens=unlock ;;
    3) screens=login ;;
    *) die "Choose 1, 2, or 3." ;;
esac

# Build tooling is unnecessary: the git repository includes the runtime bundle.
sudo pacman -S --needed --noconfirm nodejs chromium curl acl qrencode python
sudo ./install.sh prepare "$username"
enrolled=$(sudo /usr/bin/python3 -I -c 'import json; print(bool(json.load(open("/etc/vaultys-omarchy/account.json")).get("expectedDid")))')
if [[ $enrolled != True ]]; then
    sudo ./install.sh enroll
fi
sudo ./install.sh enable-native "$screens"
printf '%s\n' 'Setup complete. Sign out and back in to load the screens.' \
    'Recovery: sudo /usr/local/bin/vaultys-omarchy stop' \
    'Removing the shell plugin only removes its setup button; run the recovery command first to disable authentication.'
