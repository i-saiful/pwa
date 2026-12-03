import { useState } from 'react'
import JSZip from 'jszip'
import { FileUpload } from 'tavix'

const iconSpecs = [
  { name: 'pwa-64x64.png', size: 64, padding: 0.05, kind: 'PWA icon', purpose: 'any' },
  { name: 'pwa-192x192.png', size: 192, padding: 0.05, kind: 'PWA icon', purpose: 'any' },
  { name: 'pwa-512x512.png', size: 512, padding: 0.05, kind: 'PWA icon', purpose: 'any' },
  { name: 'maskable-icon-512x512.png', size: 512, padding: 0.3, background: '#ffffff', kind: 'Maskable', purpose: 'maskable' },
  { name: 'apple-touch-icon-180x180.png', size: 180, padding: 0.3, background: '#ffffff', kind: 'Apple touch', purpose: 'apple' },
]

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const objectUrl = URL.createObjectURL(file)
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('This image could not be opened. Try a PNG, JPEG, WebP, or SVG.'))
    }
    image.src = objectUrl
  })
}

function renderIcon(image, { size, padding, background }) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')

  if (!context) throw new Error('Your browser could not create an image canvas.')
  if (background) {
    context.fillStyle = background
    context.fillRect(0, 0, size, size)
  }

  const safeSize = size * (1 - padding * 2)
  const scale = Math.min(safeSize / image.width, safeSize / image.height)
  const width = image.width * scale
  const height = image.height * scale
  context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height)

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve({ blob, preview: canvas.toDataURL('image/png') })
      else reject(new Error('The browser could not export this image.'))
    }, 'image/png')
  })
}

async function createFaviconIco(pngBlob) {
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer())
  const ico = new ArrayBuffer(22 + pngBytes.length)
  const view = new DataView(ico)
  view.setUint16(2, 1, true)
  view.setUint16(4, 1, true)
  view.setUint8(6, 48)
  view.setUint8(7, 48)
  view.setUint16(10, 1, true)
  view.setUint16(12, 32, true)
  view.setUint32(14, pngBytes.length, true)
  view.setUint32(18, 22, true)
  new Uint8Array(ico, 22).set(pngBytes)
  return new Blob([ico], { type: 'image/x-icon' })
}

function formatBytes(bytes) {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`
}

function App() {
  const [file, setFile] = useState(null)
  const [sourceUrl, setSourceUrl] = useState('')
  const [assets, setAssets] = useState([])
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')

  function chooseFile(nextFile) {
    if (!nextFile) return
    if (!nextFile.type.startsWith('image/')) {
      setError('Choose an image file to continue.')
      return
    }
    if (nextFile.size > 20 * 1024 * 1024) {
      setError('This image is over 20 MB. Choose a smaller file.')
      return
    }

    setError('')
    setFile(nextFile)
    setAssets([])
    setStatus('idle')
    setSourceUrl((previousUrl) => {
      if (previousUrl) URL.revokeObjectURL(previousUrl)
      return URL.createObjectURL(nextFile)
    })
  }

  async function generateAssets() {
    if (!file) return
    setError('')
    setStatus('generating')

    try {
      const image = await loadImage(file)
      const generated = await Promise.all(iconSpecs.map(async (spec) => {
        const { blob, preview } = await renderIcon(image, spec)
        return { ...spec, blob, preview }
      }))
      const favicon = await renderIcon(image, { size: 48, padding: 0.05 })
      generated.push({ name: 'favicon.ico', kind: 'Favicon', blob: await createFaviconIco(favicon.blob), preview: favicon.preview })
      const hasSvgSource = file.type === 'image/svg+xml'
      if (hasSvgSource) {
        generated.push({ name: 'favicon.svg', kind: 'SVG favicon', blob: file.slice(0, file.size, 'image/svg+xml') })
      }

      const appName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'My PWA'
      const manifestIcons = generated
        .filter((asset) => asset.purpose && asset.purpose !== 'apple')
        .map(({ name, size, purpose }) => ({
          src: `/${name}`,
          sizes: `${size}x${size}`,
          type: 'image/png',
          ...(purpose === 'maskable' ? { purpose: 'maskable' } : purpose === 'any' ? { purpose: 'any' } : {}),
        }))
      const manifest = {
        name: appName,
        short_name: appName.slice(0, 12),
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#153b35',
        icons: manifestIcons,
      }
      generated.push({
        name: 'manifest.webmanifest',
        kind: 'Manifest',
        blob: new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/manifest+json' }),
      })
      generated.push({
        name: 'head.html',
        kind: 'HTML links',
        blob: new Blob([
          (hasSvgSource ? '<link rel="icon" href="/favicon.svg" sizes="any" type="image/svg+xml">\n' : '') +
          '<link rel="icon" href="/favicon.ico" sizes="48x48">\n' +
          '<link rel="apple-touch-icon" href="/apple-touch-icon-180x180.png">\n' +
          '<link rel="manifest" href="/manifest.webmanifest">\n',
        ], { type: 'text/html' }),
      })

      setAssets(generated)
      setStatus('ready')
    } catch (generationError) {
      setStatus('idle')
      setError(generationError.message || 'Asset generation failed. Please try another image.')
    }
  }

  async function downloadAssets() {
    const zip = new JSZip()
    assets.forEach(({ name, blob }) => zip.file(name, blob))
    const archive = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
    const downloadUrl = URL.createObjectURL(archive)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = 'pwa-assets.zip'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="#top" aria-label="PWA Forge home">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span>pwa<span className="wordmark-light">forge</span></span>
        </a>
        <span className="topbar-note">A tidy icon kit, from one image</span>
      </header>

      <section className="workspace" id="top">
        <div className="intro">
          <p className="eyebrow"><span className="eyebrow-dot" /> ASSET WORKSHOP <span className="eyebrow-version">PWA KIT</span></p>
          <h1>PWA icon <span>studio.</span></h1>
          <p className="intro-copy">Turn one source image into install-ready icons, a favicon, manifest, and app head links.</p>
        </div>

        <div className="work-area">
          <section className="source-panel" aria-labelledby="source-title">
            <div className="panel-heading">
              <span className="step-number">01</span>
              <div>
                <h2 id="source-title">Choose a source image</h2>
                <p>SVG recommended · PNG, JPG, WebP also work</p>
              </div>
            </div>

            <div className={`upload-zone${sourceUrl ? ' has-image' : ''}`}>
              {sourceUrl && <span className="source-preview"><img src={sourceUrl} alt="Selected source" /></span>}
              <FileUpload
                className="tavix-upload"
                accept="image/*"
                multiple={false}
                aria-label="Choose one source image"
                title={file ? (
                  <span className="upload-copy">
                    <strong>{file.name}</strong>
                    <span>{formatBytes(file.size)} · Click to replace</span>
                  </span>
                ) : (
                  <span className="upload-copy">
                    <strong>Choose an image</strong>
                    <span>Click to browse · up to 20 MB</span>
                  </span>
                )}
                onChange={(event) => {
                  chooseFile(event.target.files?.[0])
                  if (event.target.value) event.target.value = ''
                }}
              />
              {!sourceUrl && <span className="file-type">ONE FILE</span>}
              {sourceUrl && <span className="replace-mark" aria-hidden="true">↗</span>}
            </div>

            {error && <p className="error-message" role="alert">{error}</p>}

            <button className="generate-button" type="button" onClick={generateAssets} disabled={!file || status === 'generating'}>
              {status === 'generating' ? <><span className="spinner" /> Building your kit</> : <>Generate assets <span aria-hidden="true">↗</span></>}
            </button>
            <p className="privacy-note"><span aria-hidden="true">◉</span> Images stay in your browser. Nothing is uploaded.</p>
          </section>

          <section className="output-panel" aria-labelledby="output-title">
            <div className="output-toolbar">
              <div className="panel-heading output-heading">
                <span className="step-number">02</span>
                <div>
                  <h2 id="output-title">Your asset kit</h2>
                  <p>{status === 'ready' ? `${assets.length} files ready to download` : 'Ready for your source image'}</p>
                </div>
              </div>
              {status === 'ready' && <button className="download-button" type="button" onClick={downloadAssets} aria-label="Download all assets as ZIP"><span aria-hidden="true">↓</span><span>Download ZIP</span></button>}
            </div>

            <div className={`asset-grid${status === 'ready' ? ' is-ready' : ''}`}>
              {iconSpecs.map((spec) => {
                const asset = assets.find((item) => item.name === spec.name)
                return (
                  <article className={`asset-card${asset ? ' is-ready' : ''}`} key={spec.name}>
                    <div className={`asset-preview${spec.kind === 'Maskable' ? ' preview-maskable' : ''}`}>
                      {asset ? <img src={asset.preview} alt="" /> : <span className="preview-placeholder" />}
                    </div>
                    <div className="asset-details">
                      <strong>{spec.kind}</strong>
                      <span>{spec.size} × {spec.size}</span>
                    </div>
                    <span className="asset-state">{asset ? formatBytes(asset.blob.size) : 'PNG'}</span>
                  </article>
                )
              })}
              <article className="asset-card">
                <div className="asset-preview favicon-preview">ico</div>
                <div className="asset-details"><strong>Browser favicon</strong><span>48 × 48</span></div>
                <span className="asset-state">{assets.find((asset) => asset.name === 'favicon.ico') ? 'ICO' : 'Ready'}</span>
              </article>
              {file?.type === 'image/svg+xml' && (
                <article className="asset-card">
                  <div className="asset-preview text-preview">SVG</div>
                  <div className="asset-details"><strong>Scalable favicon</strong><span>Source SVG</span></div>
                  <span className="asset-state">Included</span>
                </article>
              )}
              <article className="asset-card text-asset">
                <div className="asset-preview text-preview">&lt;/&gt;</div>
                <div className="asset-details"><strong>Manifest &amp; links</strong><span>Install metadata</span></div>
                <span className="asset-state">Included</span>
              </article>
            </div>
            {status !== 'ready' && <div className="output-hint"><span className="hint-line" /> Generate to preview every asset</div>}
            {status === 'ready' && <p className="ready-note"><span aria-hidden="true">✓</span> Ready to add to your public folder</p>}
          </section>
        </div>

      </section>
    </main>
  )
}

export default App
