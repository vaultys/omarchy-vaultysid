# Third-party notices

The root [MIT license](LICENSE) covers this integration. It does not replace the licenses or notices of bundled dependencies or grant trademark rights.

- The Vaultys airgap implementation retains its [MIT notice](dist/AIRGAP-LICENSE), including the original copyright attribution.
- The browser bundle's dependency names, versions, license identifiers, and available license text are recorded in [Vite's generated license report](dist/web/.vite/license.md). Rebuilding the browser bundle regenerates that report.
- The broker entry point and dependency chunks retain third-party license comments in `dist/broker.mjs` and `dist/chunks/*.mjs`. `build.sh` preserves legal comments during bundling.
- The Vaultys logo in `assets/vaultys.svg` is supplied by Vaultys. Its inclusion identifies this integration; the software license does not grant rights to the Vaultys name or marks.
- Omarchy, Quickshell, Chromium, BlueZ, Python, and dbus-next are external system dependencies installed through Arch packages. Their respective upstream licenses apply; these programs are not distributed as binaries in this repository.

The installer copies the airgap notice and browser dependency report to `/usr/local/lib/vaultys-omarchy/licenses/` alongside the installed runtime. The bundled broker keeps its legal comments when installed.
