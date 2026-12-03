# PWA Setup Guide for Vite and React

This guide is based on the official Vite PWA documentation:

- [Vite PWA guide](https://vite-pwa-org.netlify.app/guide/)
- [PWA minimal requirements](https://vite-pwa-org.netlify.app/guide/pwa-minimal-requirements)
- [PWA assets generator](https://vite-pwa-org.netlify.app/assets-generator/)
- [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa)
- [@vite-pwa/assets-generator](https://github.com/vite-pwa/assets-generator)

A PWA needs two things:

1. A web app manifest that describes the installed application.
2. A service worker that provides offline behavior and update handling.

This project, PWA Forge, generates the icons and manifest data. It does not yet enable PWA behavior in its own Vite application.

## 1. Install dependencies

Run this in the project that needs PWA support:

```bash
npm install -D vite-plugin-pwa
npm install -D @vite-pwa/assets-generator
```

`vite-plugin-pwa` generates and registers the service worker and web app manifest.

`@vite-pwa/assets-generator` generates PWA icons from one source image.

## 2. Generate PWA assets

Use an SVG source image when possible. SVG sources scale without losing quality.

The recommended `minimal-2023` preset generates:

```text
public/
|-- favicon.ico
|-- favicon.svg              Only if an SVG source was used
|-- pwa-64x64.png
|-- pwa-192x192.png
|-- pwa-512x512.png
|-- maskable-icon-512x512.png
`-- apple-touch-icon-180x180.png
```

For example, generate assets with the assets-generator package:

```bash
npx pwa-assets-generator \
  --preset minimal-2023 \
  public/icon.svg
```

The assets-generator package has CLI and API options. See:

- [Assets generator CLI](https://vite-pwa-org.netlify.app/assets-generator/cli)
- [Assets generator API](https://vite-pwa-org.netlify.app/assets-generator/api)

## 3. Configure the web entry point

Update `index.html` inside the `<head>` section:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />

    <title>My PWA</title>
    <meta
      name="description"
      content="A description of my installable application"
    />

    <meta name="theme-color" content="#153b35" />

    <link rel="icon" href="/favicon.ico" sizes="48x48" />
    <link
      rel="icon"
      href="/favicon.svg"
      sizes="any"
      type="image/svg+xml"
    />
    <link
      rel="apple-touch-icon"
      href="/apple-touch-icon-180x180.png"
      sizes="180x180"
    />

  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

The SVG favicon line is optional. When an SVG favicon is not generated, remove the SVG link.

Keep `viewport`, `title`, `description`, `theme-color`, favicon, and Apple touch icon in the entry point.

## 4. Configure `vite-plugin-pwa`

Update `vite.config.js`:

```js
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',

      includeAssets: [
        'favicon.ico',
        'favicon.svg',
        'apple-touch-icon-180x180.png',
      ],

      manifest: {
        name: 'My PWA',
        short_name: 'MyPWA',
        description: 'A description of my installable application',

        theme_color: '#153b35',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        scope: '/',

        icons: [
          {
            src: '/pwa-64x64.png',
            sizes: '64x64',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
})
```

Required manifest entries are a name, a 192x192 icon, and a 512x512 icon. The 64x64 icon is recommended for Windows.

Avoid combining `purpose: 'any maskable'` because it is not supported consistently by every browser. Use separate entries with `purpose: 'any'` and `purpose: 'maskable'`.

For an application hosted below the domain root, replace the leading `/` paths with paths that match the Vite `base` option and deployment URL.

## 5. Register the service worker

The plugin can register the service worker automatically. The simplest setup is:

```js
VitePWA({
  registerType: 'autoUpdate',
})
```

With this setup, `vite-plugin-pwa` injects the registration script into the build.

For custom update UI or callbacks, create `src/pwa.js`:

```js
import { registerSW } from 'virtual:pwa-register'

const updateSW = registerSW({
  immediate: true,

  onNeedRefresh() {
    console.log('A new PWA version is available.')
  },

  onOfflineReady() {
    console.log('The PWA is ready for offline use.')
  },
})

export { updateSW }
```

Import it once in `src/main.jsx`:

```js
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import './pwa.js'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

Do not register the service worker manually if `injectRegister` is already enabled by the plugin.

## 6. Build and preview

PWA behavior should be tested in a production build, not only with `npm run dev`.

```bash
npm run build
npm run preview
```

Open the preview URL, then verify in browser developer tools:

1. The manifest is loaded.
2. The manifest contains the 192x192 and 512x512 icons.
3. A service worker is registered.
4. The page loads after the browser is taken offline.
5. Reloading a deployed build receives updates.

The browser must support PWA installation, and installation is not available in every browser or context.

## 7. Deploy correctly

The production server must:

- serve the application over HTTPS;
- serve `manifest.webmanifest` with `application/manifest+json`;
- redirect HTTP to HTTPS;
- serve `index.html` for application routes when using an SPA.

At the domain root, `manifest.webmanifest` and generated assets should be inside `public/`:

```text
public/
|-- manifest.webmanifest
|-- favicon.ico
|-- favicon.svg
|-- pwa-64x64.png
|-- pwa-192x192.png
|-- pwa-512x512.png
|-- maskable-icon-512x512.png
`-- apple-touch-icon-180x180.png
```

Vite copies files in `public/` to the build output at the same public path.

## 8. Minimal install checklist

Before deploying:

- [ ] 192x192 manifest icon exists.
- [ ] 512x512 manifest icon exists.
- [ ] 512x512 maskable icon exists.
- [ ] 180x180 Apple touch icon exists.
- [ ] The manifest has `name`, `short_name`, `start_url`, `display`, `theme_color`, and `icons`.
- [ ] `index.html` has viewport, title, description, theme color, and favicon links.
- [ ] The manifest link is available through generated plugin configuration.
- [ ] `vite-plugin-pwa` is configured.
- [ ] The service worker is registered.
- [ ] The production build has been previewed.
- [ ] The application is deployed over HTTPS.

## 9. PWA Forge generator behavior

The PWA Forge ZIP may contain:

| File | Purpose |
|---|---|
| `favicon.ico` | Legacy browser favicon |
| `favicon.svg` | Scalable browser/favicon source |
| `pwa-64x64.png` | Manifest icon for Windows and Edge |
| `pwa-192x192.png` | Required manifest icon |
| `pwa-512x512.png` | Required manifest icon |
| `maskable-icon-512x512.png` | Adaptive Android icon |
| `apple-touch-icon-180x180.png` | iOS and macOS Home Screen icon |
| `manifest.webmanifest` | Web app manifest |
| `head.html` | Favicon, Apple touch icon, and manifest link snippet |

Add the generated PNG, ICO, and SVG files to `public/`. Copy the manifest and icon entries into `vite.config.js`, or use `manifest.webmanifest` as a custom public manifest.

The generated `head.html` snippet should be copied into the `<head>` section of `index.html`. When using `vite-plugin-pwa`, the plugin can generate the manifest and add the manifest link automatically.
