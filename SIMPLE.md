# Progressive Web App (PWA) Setup with Vite

This guide explains how to configure a **Progressive Web App (PWA)** in a Vite + React project using `vite-plugin-pwa`.

After completing this setup, your application will:

- 📱 Be installable on desktop and mobile devices
- ⚡ Cache assets for faster loading
- 🌐 Support offline usage
- 🔄 Automatically update when a new version is deployed

# 1. Install

Install the PWA plugin.

```bash
npm install -D vite-plugin-pwa
```

# 2. Configure Vite

Update your `vite.config.js`.

```js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const pwaOptions = Object.freeze({
  registerType: "autoUpdate",

  workbox: {
    cleanupOutdatedCaches: true,
    clientsClaim: true,
    skipWaiting: true,
    navigateFallback: "/index.html",
  },

  manifest: {
    name: "ERP System",
    short_name: "ERP",
    description: "ERP Management System",

    theme_color: "#ffffff",
    background_color: "#ffffff",

    display: "standalone",
    start_url: "/",

    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  },
});

export default defineConfig({
  plugins: [react(), VitePWA(pwaOptions)],
});
```

## Configuration Overview

### `registerType: "autoUpdate"`

Automatically checks for and installs a new service worker whenever a new version of the application is available.

### Workbox Options

| Option | Description |
|---------|-------------|
| `cleanupOutdatedCaches` | Removes old caches after deployment. |
| `clientsClaim` | Allows the new service worker to immediately control existing pages. |
| `skipWaiting` | Activates the new service worker without waiting for open tabs to close. |
| `navigateFallback` | Redirects navigation requests to `index.html`, enabling SPA routing. |

### Manifest Options

The Web App Manifest controls how the application appears when installed.

| Property | Description |
|----------|-------------|
| `name` | Full application name. |
| `short_name` | Short name shown below the app icon. |
| `description` | Description of the application. |
| `theme_color` | Browser toolbar color. |
| `background_color` | Splash screen background color. |
| `display` | Launch mode (`standalone` behaves like a native app). |
| `start_url` | Initial page when the app launches. |

# 3. Add App Icons
Store all icons inside:

```text
public/icons/
```

## Recommended Icon Sizes

```text
icons/
├── icon-72x72.png
├── icon-96x96.png
├── icon-128x128.png
├── icon-144x144.png
├── icon-152x152.png
├── icon-167x167.png
├── icon-180x180.png
├── icon-192x192.png
├── icon-256x256.png
├── icon-384x384.png
├── icon-512x512.png
├── maskable-icon-512x512.png
└── apple-touch-icon.png (180×180)
```

### Description

| Size | Purpose | Required |
|------|---------|----------|
| **72×72** | Older Android devices and low-resolution launcher icons. | Optional |
| **96×96** | Legacy Android devices and small launcher icons. | Optional |
| **128×128** | Used by some browsers and desktop shortcuts. | Optional |
| **144×144** | Windows tiles and some Android launchers. | Optional |
| **152×152** | Apple iPad Home Screen icon (Retina). | Optional |
| **167×167** | Apple iPad Pro Home Screen icon. | Optional |
| **180×180** | Apple iPhone Home Screen icon (`apple-touch-icon`). | Recommended for iOS |
| **192×192** | Standard Android Home Screen icon. Required by Chrome for installation. | **Required** |
| **256×256** | Desktop shortcuts and high-DPI displays. | Optional |
| **384×384** | High-resolution Android launcher icon. | Optional |
| **512×512** | Splash screen, installation image, and app stores. Required by most browsers. | **Required** |
| **512×512 (Maskable)** | Adaptive Android icon that fills different launcher shapes without cropping important content. | **Strongly Recommended** |


## Minimum Required

If you want the smallest supported setup, only these files are needed:

```text
icons/
├── icon-192x192.png
├── icon-512x512.png
├── maskable-icon-512x512.png
└── apple-touch-icon.png (180×180)
```

### Which Platforms Use Each Icon?

| Platform | Icon Used |
|----------|-----------|
| Chrome (Android) | 192×192, 512×512 |
| Edge | 192×192, 512×512 |
| Firefox | 192×192, 512×512 |
| Android Launcher | 192×192, 384×384, 512×512 |
| Android Adaptive Icon | 512×512 Maskable |
| Windows PWA | 144×144, 192×192, 256×256, 512×512 |
| macOS Dock | 192×192 or 512×512 |
| iPhone Home Screen | 180×180 (`apple-touch-icon`) |
| iPad Home Screen | 152×152, 167×167, 180×180 |

# 4. Register the Service Worker

Create a new file.

```
src/pwa.js
```

```js
import { registerSW } from "virtual:pwa-register";

export const updateSW = registerSW({
  immediate: true,

  onNeedRefresh() {
    console.log("A new version is available.");
  },

  onOfflineReady() {
    console.log("App is ready to work offline.");
  },
});
```

### Callback Functions

| Callback | Description |
|----------|-------------|
| `onNeedRefresh()` | Triggered when a new version is available. |
| `onOfflineReady()` | Triggered once the application is cached for offline use. |

# 5. Import the PWA Registration

Import the service worker registration once in your application entry file.

```js
import "./pwa";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

# 6. Build the Application

Generate the production build.

```bash
npm run build
```

Preview the production build.

```bash
npm run preview
```

# 7. Testing the PWA

PWA features are **not fully available** during development.

❌ Development server

```bash
npm run dev
```

✅ Production preview

```bash
npm run build
npm run preview
```

You can also deploy the application to any static hosting provider to verify installation and offline functionality.

# Project Structure

```text
project/
├── public/
│   └── icons/
│       ├── icon-192.png
│       ├── icon-512.png
│       └── icon-512-maskable.png
│
├── src/
│   ├── pwa.js
│   └── main.js
│
├── vite.config.js
└── package.json
```

# Verify the Installation

After running the production build:

- Build completes without errors.
- A service worker is generated.
- The browser displays an **Install App** prompt (supported browsers).
- The application loads while offline after the first successful visit.
- New deployments automatically update the service worker.

# Notes

- Always test PWA functionality using `npm run preview` or a deployed production build.
- Keep icon files inside the `public/icons` directory.
- Use high-quality PNG images for all icons.
- Increment your application version when releasing updates so users receive the latest cached assets.
- Clear browser site data if you encounter stale cache issues during development.