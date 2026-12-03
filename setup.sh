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
installer=/usr/local/lib/vaultys-omarchy/release-install
[[ -x $installer ]] || die "Install the trusted system installer first: follow the one-time bootstrap in README.md. Do not run checkout installers with sudo."

if [[ -x /usr/local/lib/vaultys-omarchy/manage ]]; then
    printf '%s\n' '1) Configure VaultysIDs, enrollment, and approval policy' '2) Install/update authenticated upstream system files'
    read -r -p 'Choose [1]: ' answer
    case ${answer:-1} in
        1) sudo /usr/local/bin/vaultys-omarchy configure; exit 0 ;;
        2) ;;
        *) die "Choose 1 or 2." ;;
    esac
fi

printf '%s\n' "VaultysID setup for $username" \
    'This installs system services for QR authentication.' \
    'Your password remains available. Use configuration to enroll IDs and enable screens.'
read -r -p 'Continue? [y/N] ' answer
[[ $answer == y || $answer == Y ]] || exit 0
sudo "$installer" --user "$username"
sudo /usr/local/bin/vaultys-omarchy configure
