import androidChrome192 from './assets/favicon_io/android-chrome-192x192.png'
import androidChrome512 from './assets/favicon_io/android-chrome-512x512.png'
import manifestSource from './assets/favicon_io/site.webmanifest?raw'

const manifest = JSON.parse(manifestSource) as {
  icons: Array<{ src: string; sizes: string; type: string }>
}

manifest.icons = manifest.icons.map((icon) => ({
  ...icon,
  src: icon.sizes === '192x192' ? androidChrome192 : androidChrome512,
}))

const manifestUrl = URL.createObjectURL(
  new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' }),
)

const manifestLink = document.createElement('link')
manifestLink.rel = 'manifest'
manifestLink.href = manifestUrl
document.head.appendChild(manifestLink)
