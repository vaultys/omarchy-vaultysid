#!/bin/bash
set -euo pipefail
cd -- "$(dirname -- "$0")"

if [[ $# == 0 ]]; then
    if [[ -x ./setup.sh ]]; then exec ./setup.sh; fi
    set -- --help
fi
if [[ ${1:-} == --help || ${1:-} == -h ]]; then
    printf '%s\n' 'Usage: vaultys-omarchy {configure|diagnostics [status|logs|previous|live|export]|list-ids|enroll [NAME] [peerjs|ble]|add-id DID NAME|remove-id DID|rename-id DID NAME|threshold M|enable-native unlock|login|both|disable-pam [SERVICE...]|stop}' \
        'From a source checkout, run ./setup.sh for guided installation.'
    exit 0
fi

lib=/usr/local/lib/vaultys-omarchy
config=/etc/vaultys-omarchy
vt=/etc/systemd/system/getty@tty8.service.d
unit=/etc/systemd/system/vaultys-omarchy.service
services=(omarchy-lock-password sddm omarchy-login)

die() { printf '%s\n' "$*" >&2; exit 1; }
[[ $EUID == 0 ]] || die "Run as root on the Omarchy machine."
[[ $(uname -s) == Linux && -x /usr/bin/systemctl ]] || die "This installer targets Omarchy Linux."
umask 022

account_config() {
    "$lib/account-config" "$config/account.json" "$@"
}

wait_for_broker() {
    local attempt
    for ((attempt = 0; attempt < 15; attempt++)); do
        if curl --noproxy '*' --fail --silent --max-time 1 http://localhost:46731/ >/dev/null &&
            [[ -S /run/vaultys-omarchy/pam.sock && -S /run/vaultys-omarchy/enroll.sock ]]; then
            return
        fi
        sleep 0.4
    done
    journalctl -b -u vaultys-omarchy.socket -u vaultys-omarchy.service -n 25 --no-pager >&2 || true
    die "The VaultysID broker did not become ready. See the startup log above."
}

start_services() {
    if [[ -f $config/plugin-install.json ]]; then
        systemctl enable --now vaultys-omarchy-plugin-watch.timer
    fi
    systemctl start vaultys-omarchy.socket
    systemctl start vaultys-omarchy.service vaultys-omarchy-runner.service
    wait_for_broker
}

if [[ ${1:-} == configure ]]; then
    [[ $# == 1 ]] || die "Usage: vaultys-omarchy configure"
    exec "$lib/manage"
fi

if [[ ${1:-} == diagnostics ]]; then
    [[ $# -le 2 ]] || die "Usage: vaultys-omarchy diagnostics [status|logs|previous|live|export]"
    exec "$lib/diagnostics" "${2:-status}"
fi

install -d -m 0755 "$config"
exec 9>"$config/install.lock"
/usr/bin/flock -x 9

case ${1:-} in
    prepare)
        # prepare may consume only a sealed, root-owned release downloaded by
        # the trusted installer. It must not import code from a user checkout.
        /usr/bin/python3 -I "$lib/release-install" --check-stage "$PWD"
        [[ $# == 2 || $# == 3 ]] || die "Usage: sudo ./install.sh prepare USER [DID_OR_FINGERPRINT]"
        for program in chromium curl node python3 qrencode setfacl systemctl useradd; do
            [[ -x /usr/bin/$program ]] || die "Missing $program. See README.md for dependencies."
        done
        /usr/bin/python3 -I -c 'import dbus_next' || die "Install python-dbus-next (or run ./setup.sh) for Bluetooth support."
        [[ -f dist/broker.mjs && -f dist/web/index.html ]] || die "Use the release archive or build dist first."
        username=$2
        [[ $username =~ ^[a-z_][a-z0-9_-]{0,31}$ && $username != vaultys-qr && $username != vaultys-broker ]] ||
            die "Enter an existing regular Linux username."
        [[ $(id -u "$username") -ge 1000 ]] || die "Enter an existing regular Linux username."
        did=""
        if [[ $# == 3 ]]; then did=$(/usr/bin/node dist/broker.mjs did "$3"); fi
        for account in vaultys-broker vaultys-qr; do
            if getent passwd "$account" >/dev/null && [[ ! -f $config/installed-accounts ]]; then
                die "An account named $account already exists."
            fi
        done

        install -d -m 0755 "$lib" "$config"
        touch "$config/installed-accounts"
        # Install content-addressed dependencies before switching the entry point.
        # Keep older chunks so the running broker can finish using its graph.
        install -d -m 0755 "$lib/chunks"
        for chunk in dist/chunks/*.mjs; do install -m 0644 "$chunk" "$lib/chunks/${chunk##*/}"; done
        install -m 0644 dist/broker.mjs "$lib/broker.mjs"
        install -m 0755 system/{pam-check,pam-config} "$lib/"
        install -m 0755 native/{runner,configure,patch-screens,enroll-terminal,account-config,manage,diagnostics,gui,release-install,plugin-lifecycle,ble-peripheral} "$lib/"
        install -m 0755 install.sh "$lib/install.sh"
        install -D -m 0755 system/vaultys-omarchy /usr/local/bin/vaultys-omarchy
        install -D -m 0644 dist/AIRGAP-LICENSE "$lib/licenses/AIRGAP-LICENSE"
        install -D -m 0644 dist/web/.vite/license.md "$lib/licenses/web-dependencies.md"
        install -m 0644 dist/WALLET-AUTH-REVISION "$lib/WALLET-AUTH-REVISION"
        install -D -m 0644 dist/web/index.html "$lib/web/index.html"
        for asset in dist/web/assets/*; do install -D -m 0644 "$asset" "$lib/web/assets/${asset##*/}"; done
        if ! getent passwd vaultys-broker >/dev/null; then
            useradd --system --user-group --shell /usr/bin/nologin vaultys-broker
        fi
        if ! getent passwd vaultys-qr >/dev/null; then
            useradd --system --user-group --create-home --home-dir /var/lib/vaultys-qr --shell /usr/bin/nologin vaultys-qr
        fi
        if [[ ! -f $config/kiosk.key ]]; then
            (umask 077; /usr/bin/python3 -I -c 'import secrets; print(secrets.token_hex(32))' > "$config/kiosk.key.new")
            chown root:vaultys-qr "$config/kiosk.key.new"
            chmod 0640 "$config/kiosk.key.new"
            mv -fT "$config/kiosk.key.new" "$config/kiosk.key"
        fi
        account_config prepare "$username" "$did"
        "$lib/plugin-lifecycle" bind "$username" "$PWD"
        install -m 0644 system/vaultys-omarchy.service "$unit"
        "$lib/configure" "$username" native/VaultysInline.qml
        install -m 0644 native/{vaultys-omarchy-runner.service,vaultys-omarchy.socket,vaultys-omarchy-plugin-watch.service,vaultys-omarchy-plugin-watch.timer} /etc/systemd/system/
        if [[ -f $vt/90-vaultys-omarchy.conf ]]; then
            systemctl disable --now getty@tty8.service
            rm -f -- "$vt/90-vaultys-omarchy.conf"
        fi
        if [[ $(getent passwd vaultys-qr | cut -d: -f7) == "$lib/kiosk" ]]; then
            /usr/bin/usermod --shell /usr/bin/nologin vaultys-qr
        fi
        systemctl daemon-reload
        if [[ -f $config/plugin-install.json ]]; then
            systemctl enable --now vaultys-omarchy-plugin-watch.timer
        else
            systemctl disable --now vaultys-omarchy-plugin-watch.timer
        fi
        systemctl enable vaultys-omarchy.socket vaultys-omarchy.service vaultys-omarchy-runner.service
        systemctl stop vaultys-omarchy.socket vaultys-omarchy.service
        systemctl start vaultys-omarchy.socket
        systemctl restart vaultys-omarchy.service vaultys-omarchy-runner.service
        wait_for_broker
        printf '%s\n' 'VaultysID services are ready. Run sudo vaultys-omarchy configure to manage IDs, approval policy, and screens.'
        ;;
    enroll|enroll-gui)
        [[ $# -ge 1 && $# -le 3 ]] || die "Usage: vaultys-omarchy enroll [NAME] [peerjs|ble]"
        enrollment_mode=${3:-peerjs}
        [[ $enrollment_mode == peerjs || $enrollment_mode == ble ]] || die "Choose peerjs or ble for terminal enrollment."
        account_config require-prepared
        start_services
        /usr/bin/node "$lib/broker.mjs" begin-enrollment
        # Closing the root-only enrollment window also clears any unfinished proof.
        trap '/usr/bin/node "$lib/broker.mjs" end-enrollment || true' EXIT
        if [[ $1 == enroll-gui ]]; then
            # Progress travels over fd 3; stdout remains the verified DID only.
            # The GUI bridge signals the whole process group when cancelling.
            trap 'exit 130' INT TERM HUP
            exec 3>&1
            did=$("$lib/enroll-terminal" "$enrollment_mode" --json)
            exec 3>&-
        else
            did=$("$lib/enroll-terminal" "$enrollment_mode")
        fi
        account_config add "$did" "${2:-}"
        /usr/bin/node "$lib/broker.mjs" end-enrollment
        trap - EXIT
        systemctl restart vaultys-omarchy.service vaultys-omarchy-runner.service
        wait_for_broker
        printf 'Enrolled %s\n' "$did"
        ;;
    list-ids)
        [[ $# == 1 ]] || die "Usage: vaultys-omarchy list-ids"
        account_config list
        ;;
    add-id|remove-id|rename-id|threshold)
        action=$1
        case $action in
            add-id|rename-id) [[ $# == 3 ]] || die "Usage: vaultys-omarchy $action DID NAME" ;;
            remove-id|threshold) [[ $# == 2 ]] || die "Usage: vaultys-omarchy $action VALUE" ;;
        esac
        shift
        case $action in
            add-id) account_config add "$@" ;;
            remove-id) account_config remove "$@" ;;
            rename-id) account_config rename "$@" ;;
            threshold) account_config threshold "$@" ;;
        esac
        # Discard partial approvals and already-issued PAM codes on every policy change.
        systemctl restart vaultys-omarchy.service vaultys-omarchy-runner.service
        wait_for_broker
        account_config list
        ;;
    enable-native)
        [[ $# == 2 ]] || die "Usage: sudo ./install.sh enable-native unlock|login|both"
        case "$2" in
            unlock) screens=(unlock); stacks=(omarchy-lock-password) ;;
            login) screens=(login); stacks=(sddm) ;;
            both) screens=(unlock login); stacks=(omarchy-lock-password sddm) ;;
            *) die "Use unlock, login, or both." ;;
        esac
        account_config require-did
        systemctl enable vaultys-omarchy.socket vaultys-omarchy.service vaultys-omarchy-runner.service
        start_services
        if [[ " ${screens[*]} " == *" login "* ]]; then
            if systemctl is-active --quiet greetd.service; then
                backend=greetd
            elif systemctl is-active --quiet sddm.service; then
                backend=sddm
            elif systemctl is-enabled --quiet greetd.service; then
                backend=greetd
            elif systemctl is-enabled --quiet sddm.service; then
                backend=sddm
            else
                die "Neither Omarchy greetd nor SDDM is active or enabled."
            fi
            if [[ $backend == greetd ]]; then
                screens=("${screens[@]/login/greetd}")
                stacks=("${stacks[@]/sddm/omarchy-login}")
                [[ -f $lib/greetd/VaultysScreenConfig.qml && -f $lib/greetd/VaultysGreeterPanel.qml ]] ||
                    die "Run prepare from this archive with the Omarchy greeter user present."
            else
                [[ -f $lib/login/VaultysScreenConfig.qml ]] || die "Run prepare with the SDDM user present."
            fi
        fi
        "$lib/patch-screens" check "${screens[@]}"
        "$lib/pam-config" enable "${stacks[@]}"
        if ! "$lib/patch-screens" enable "${screens[@]}"; then
            "$lib/patch-screens" disable "${screens[@]}" || true
            "$lib/pam-config" disable "${stacks[@]}"
            die "The login-screen changes could not be installed."
        fi
        printf '%s\n' 'Native VaultysID enabled. Sign out and back in or reboot to load the new screens.'
        ;;
    disable-pam)
        shift
        if [[ $# == 0 ]]; then set -- "${services[@]}"; fi
        "$lib/pam-config" disable "$@"
        if [[ -x $lib/patch-screens ]]; then
            for stack in "$@"; do
                case "$stack" in
                    sddm) "$lib/patch-screens" disable login ;;
                    omarchy-login) "$lib/patch-screens" disable greetd ;;
                    omarchy-lock-password) "$lib/patch-screens" disable unlock ;;
                esac
            done
        fi
        ;;
    stop)
        cleanup_failed=0
        for stack in "${services[@]}"; do
            "$lib/pam-config" disable "$stack" || cleanup_failed=1
        done
        if [[ -x $lib/patch-screens ]]; then
            for screen in unlock login greetd; do
                "$lib/patch-screens" disable "$screen" || cleanup_failed=1
            done
        fi
        if [[ -f $vt/90-vaultys-omarchy.conf ]]; then
            systemctl disable --now getty@tty8.service || cleanup_failed=1
            rm -f -- "$vt/90-vaultys-omarchy.conf"
        fi
        if [[ -f /etc/systemd/system/vaultys-omarchy-runner.service ]]; then
            systemctl disable --now vaultys-omarchy-runner.service || cleanup_failed=1
        fi
        if [[ -f /etc/systemd/system/vaultys-omarchy.socket ]]; then
            systemctl disable --now vaultys-omarchy.socket || cleanup_failed=1
        fi
        if [[ -f $unit ]]; then
            systemctl disable --now vaultys-omarchy.service || cleanup_failed=1
        fi
        systemctl daemon-reload || cleanup_failed=1
        (( cleanup_failed == 0 )) || die "Authentication cleanup was incomplete. Review the errors above and retry vaultys-omarchy stop."
        if [[ -f /etc/systemd/system/vaultys-omarchy-plugin-watch.timer ]]; then
            systemctl disable --now vaultys-omarchy-plugin-watch.timer
        fi
        printf '%s\n' 'Stock PAM and screens restored. Sign out and back in to unload already-running screen components.'
        ;;
    *)
        die "Usage: sudo ./install.sh {prepare USER [DID]|configure|list-ids|enroll [NAME] [peerjs|ble]|add-id DID NAME|remove-id DID|rename-id DID NAME|threshold M|enable-native unlock|login|both|disable-pam [SERVICE...]|stop}"
        ;;
esac
