# Marketplace preview

The root `preview.png` combines the repository's PAM greeter UI with the VaultysID connection approval screen. It is an illustrative composite, not a capture of an authenticated session.

- Desktop: `native/VaultysGreeterPanel.qml` and `native/VaultysInline.qml`, rendered offscreen with Qt 6.12.1 and a mock broker. The QR contains `https://vaultys.com/preview-not-a-login`; it cannot authorize a session.
- Phone: [VaultysID connection request screenshot](https://docs.vaultys.com/assets/images/02.connection-request-b639947c31fc9d0d1b1c4b7fc7fc8682.png), supplied by the maintainer. The source phone image is the documentation's Playground example. Its service labels are adapted to Omarchy in the illustrative preview.
- Composition: built-in imagegen, using both images as inputs.

## Composition prompt

Use case: compositing. Asset type: Omarchy Plugin Marketplace preview, wide 16:9 image. Input image 1 is the actual Qt-rendered PAM login screen with demo QR data; preserve this desktop screen's layout, colors, QR pattern and all English text exactly. Input image 2 is the VaultysID phone approval screenshot, a supporting insert. Overlay that phone screenshot upright on the right-hand side of the desktop screen, at approximately x=1180 to 1540 on a 1600x900 canvas, vertically centered, with a restrained soft shadow. Preserve the phone screenshot's exact French UI, logo, avatar, approval button, device outline and proportions. Do not cover the desktop QR code, title or any buttons. Keep the desktop screen full bleed and visually dominant. No added marketing text, no decorations, no invented UI, no perspective distortion. The result should clearly show the new large QR login screen and the real VaultysID approval app overlaid.

## Service-name correction

Built-in imagegen edit: replace all three phone service labels with Omarchy: “Se connecter à Omarchy ?”, “Non vérifié · Omarchy”, and “Omarchy recevra”. Preserve the unverified warning and every other part of the composite. This remains an illustrative image, not a live authentication capture.

## English localization

Built-in imagegen edit: translate the phone approval UI to English, preserving the Omarchy service name, unverified warning, layout, and all desktop content. Exact labels: “Connection request”, “Connect to Omarchy?”, “Unverified · Omarchy”, “First connection”, “Omarchy will receive”, “Your name, Camille Martin”, “Your public ID (never your keys)”, “Connecting as”, “Connect”, and “Not now”.
