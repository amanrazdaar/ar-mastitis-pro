# AR Mastitis Pro

**Smart Mastitis Diagnosis & Treatment Support**  
Offline-first veterinary clinical decision-support PWA built for veterinarians and dairy farmers in India (initially targeting Haryana).

> **Mandatory Veterinary Disclaimer:** AR Mastitis Pro is a veterinary clinical decision-support tool, not a substitute for professional veterinary examination, diagnosis, or prescription.

---

## Development Sequence

- **Phase 1 (Complete):** Chrome-compatible offline PWA with shared zero-dependency codebase, local IndexedDB storage, English/Hindi UI, dual milk image compression, editable Indian regulatory compliance rules (including **Gazette Order S.O. 3224(E), 15 July 2025**), PDF case export/share/print, and automated test coverage across all 15 required clinical scenarios.
- **Phase 2 (Next):** Field testing, bug fixes, and veterinary expert validation of product-specific dose/withdrawal tables.
- **Phase 3 (Approved Only):** Package this exact shared codebase into an Android APK using **Capacitor** (do not build a separate codebase).

---

## Architecture

```
ar-mastitis-pro/
├── index.html                  # Mobile-first PWA shell
├── manifest.webmanifest        # Installable Android Chrome PWA manifest
├── sw.js                       # Offline-first Service Worker (precaches entire app)
├── public/                     # Custom cow + buffalo veterinary shield icons
├── css/                        # Vanilla CSS tokens, layout, components, A4 print/PDF
├── js/
│   ├── data/                   # Research sources, S.O. 3224(E) rules, medicines, knowledge base
│   ├── engine/                 # Pure deterministic diagnostic & 10-rule treatment engines
│   ├── i18n/                   # Complete English + veterinary Hindi (Devanagari)
│   ├── db/                     # Native IndexedDB adapter + JSON backup/restore
│   ├── utils/                  # Image compression, SVG icons, bilingual PDF export, WhatsApp handoff
│   └── ui/                     # 3-step workflow, Home, History, Settings, About, First-Launch Gate
└── tests/
    └── clinical-engine.test.mjs
```

---

## Running Locally & On Android Chrome

1. Start the local server:
   ```bash
   cd ar-mastitis-pro
   python3 -m http.server 8080 --bind 0.0.0.0
   ```
2. On the computer: open `http://localhost:8080`.
3. On Android Chrome (same Wi-Fi network): open `http://<YOUR-PC-LAN-IP>:8080` (for full PWA install + Service Worker on Android Chrome, serve over HTTPS or via `adb reverse tcp:8080 tcp:8080` and open `http://localhost:8080` on Chrome for Android).
4. Tap Chrome menu (`⋮`) → **Add to Home screen / Install app**.
5. After initial load, the app runs **100% offline** with all data kept locally on the device.

## Running Automated Clinical Tests

```bash
npm test
# or:
node --test tests/clinical-engine.test.mjs
```

---

## Phase 3 Preview (Do NOT run until Phase 1/2 are approved)

When approved for APK packaging, wrap this exact folder with Capacitor:
1. `npm init -y && npm install @capacitor/core @capacitor/cli @capacitor/android`
2. Configure `capacitor.config.json` with `webDir: "."` (or copy web assets to `www/`).
3. `npx cap add android && npx cap sync android`
4. Open in Android Studio to build the signed/debug APK.
