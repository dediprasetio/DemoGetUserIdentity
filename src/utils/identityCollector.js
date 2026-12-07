import FingerprintJS from '@fingerprintjs/fingerprintjs'
import { UAParser } from 'ua-parser-js'

let fpAgentPromise = null

/**
 * Fallback hash sederhana (FNV-1a 128-bit style) jika crypto.subtle tidak tersedia
 * (misalnya saat demo dibuka lewat HTTP non-localhost di jaringan LAN/HP).
 */
function fallbackHashHex(input) {
  let h1 = 0xdeadbeef ^ input.length
  let h2 = 0x41c6ce57 ^ input.length
  let h3 = 0x9e3779b9 ^ input.length
  let h4 = 0x85ebca6b ^ input.length

  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
    h3 = Math.imul(h3 ^ ch, 2246822519)
    h4 = Math.imul(h4 ^ ch, 3266489917)
  }

  return [h1, h2, h3, h4]
    .map((n) => (n >>> 0).toString(16).padStart(8, '0'))
    .join('')
}

/**
 * Menghasilkan hash SHA-256 hex (32 karakter pertama) untuk Fingerprint ID.
 */
async function sha256Hex(message) {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const data = new TextEncoder().encode(message)
      const hashBuffer = await crypto.subtle.digest('SHA-256', data)
      const hashArray = Array.from(new Uint8Array(hashBuffer))
      return hashArray
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 32)
    } catch {
      return fallbackHashHex(message)
    }
  }
  return fallbackHashHex(message)
}

/**
 * Mengambil informasi GPU (Vendor & Renderer) lewat WebGL.
 * Sangat stabil antara mode Normal, Incognito, dan setelah Clear Cache.
 */
function getWebGLInfo() {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
    if (!gl) {
      return { vendor: 'Tidak didukung', renderer: 'Tidak didukung' }
    }

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
    const vendor = debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL)
      : gl.getParameter(gl.VENDOR)
    const renderer = debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER)

    return {
      vendor: String(vendor || 'Tidak diketahui'),
      renderer: String(renderer || 'Tidak diketahui'),
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE)
    }
  } catch {
    return { vendor: 'Error', renderer: 'Error', maxTextureSize: null }
  }
}

/**
 * Membuat signature grafis dari Canvas 2D (unik per kombinasi GPU + OS + Font engine).
 */
function getCanvasSignature() {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 240
    canvas.height = 60
    const ctx = canvas.getContext('2d')
    if (!ctx) return 'unsupported'

    ctx.textBaseline = 'top'
    ctx.font = '14px Arial, sans-serif'
    ctx.fillStyle = '#f60'
    ctx.fillRect(10, 10, 100, 30)
    ctx.fillStyle = '#069'
    ctx.fillText('DemoIdentity-FP-2026!', 14, 18)
    ctx.fillStyle = 'rgba(102, 204, 0, 0.7)'
    ctx.fillText('DemoIdentity-FP-2026!', 16, 20)

    return canvas.toDataURL().slice(-64)
  } catch {
    return 'blocked'
  }
}

/**
 * Membuat signature AudioContext offline (stabil di Incognito, tanpa memutar suara).
 */
async function getAudioSignature() {
  try {
    const OfflineAudioCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext
    if (!OfflineAudioCtx) return 'unsupported'

    const context = new OfflineAudioCtx(1, 44100, 44100)
    const oscillator = context.createOscillator()
    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(10000, context.currentTime)

    const compressor = context.createDynamicsCompressor()
    compressor.threshold.setValueAtTime(-50, context.currentTime)
    compressor.knee.setValueAtTime(40, context.currentTime)
    compressor.ratio.setValueAtTime(12, context.currentTime)
    compressor.attack.setValueAtTime(0, context.currentTime)
    compressor.release.setValueAtTime(0.25, context.currentTime)

    oscillator.connect(compressor)
    compressor.connect(context.destination)
    oscillator.start(0)

    const buffer = await context.startRendering()
    const samples = buffer.getChannelData(0).slice(4500, 5000)
    let sum = 0
    for (let i = 0; i < samples.length; i++) {
      sum += Math.abs(samples[i])
    }
    return sum.toFixed(6)
  } catch {
    return 'unavailable'
  }
}

/**
 * 1. Deteksi IP Publik & Perkiraan Lokasi Geografis berdasarkan IP.
 * Menggunakan layanan publik gratis client-side (tanpa backend API / DB sendiri).
 */
export async function fetchIpAndLocation() {
  const providers = [
    {
      name: 'ipwho.is',
      url: 'https://ipwho.is/',
      parse: (d) => {
        if (!d || d.success === false) return null
        return {
          ip: d.ip || '-',
          city: d.city || '-',
          region: d.region || '-',
          country: d.country || '-',
          countryCode: d.country_code || '',
          postal: d.postal || '-',
          continent: d.continent || '-',
          isp: d.connection?.isp || d.connection?.org || '-',
          latitude: d.latitude ?? null,
          longitude: d.longitude ?? null,
          timezone: d.timezone?.id || Intl.DateTimeFormat().resolvedOptions().timeZone,
          utcOffset: d.timezone?.utc || '-',
          source: 'ipwho.is'
        }
      }
    },
    {
      name: 'ipapi.co',
      url: 'https://ipapi.co/json/',
      parse: (d) => {
        if (!d || d.error) return null
        return {
          ip: d.ip || '-',
          city: d.city || '-',
          region: d.region || '-',
          country: d.country_name || '-',
          countryCode: d.country_code || '',
          postal: d.postal || '-',
          continent: d.continent_code || '-',
          isp: d.org || '-',
          latitude: d.latitude ?? null,
          longitude: d.longitude ?? null,
          timezone: d.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
          utcOffset: d.utc_offset || '-',
          source: 'ipapi.co'
        }
      }
    },
    {
      name: 'ipify',
      url: 'https://api.ipify.org?format=json',
      parse: (d) => {
        if (!d || !d.ip) return null
        return {
          ip: d.ip,
          city: 'Tidak tersedia (hanya IP)',
          region: '-',
          country: '-',
          countryCode: '',
          postal: '-',
          continent: '-',
          isp: '-',
          latitude: null,
          longitude: null,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          utcOffset: '-',
          source: 'api.ipify.org'
        }
      }
    }
  ]

  for (const provider of providers) {
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 5000)
      const res = await fetch(provider.url, { signal: controller.signal })
      clearTimeout(timer)
      if (!res.ok) continue
      const json = await res.json()
      const parsed = provider.parse(json)
      if (parsed) {
        return { ...parsed, status: 'ok' }
      }
    } catch {
      // Lanjut ke provider cadangan
    }
  }

  return {
    ip: 'Gagal mengambil IP publik (cek koneksi internet / adblocker)',
    city: '-',
    region: '-',
    country: '-',
    countryCode: '',
    postal: '-',
    continent: '-',
    isp: '-',
    latitude: null,
    longitude: null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    utcOffset: '-',
    source: 'Offline / Diblokir',
    status: 'error'
  }
}

/**
 * 2. Deteksi Identitas Perangkat: Tipe (Desktop/Mobile/Tablet), Model (misal Vivo V70), OS, dan Browser.
 * Memanfaatkan UA-Parser + User-Agent Client Hints (High-Entropy) untuk akurasi model perangkat maksimal.
 */
export async function collectDeviceInfo() {
  const ua = navigator.userAgent
  const parser = new UAParser(ua)
  const parsed = parser.getResult()

  let highEntropy = null
  const supportsClientHints = Boolean(navigator.userAgentData?.getHighEntropyValues)

  if (supportsClientHints) {
    try {
      highEntropy = await navigator.userAgentData.getHighEntropyValues([
        'model',
        'platform',
        'platformVersion',
        'architecture',
        'bitness',
        'fullVersionList',
        'formFactors'
      ])
    } catch {
      highEntropy = null
    }
  }

  // Deteksi iPadOS yang menyamar sebagai Mac desktop
  const isIPadOS =
    /Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1

  // Tipe Perangkat: Mobile / Tablet / Desktop
  let deviceType = 'Desktop'
  if (isIPadOS || parsed.device.type === 'tablet') {
    deviceType = 'Tablet'
  } else if (parsed.device.type === 'mobile' || navigator.userAgentData?.mobile) {
    deviceType = 'Mobile'
  } else if (highEntropy?.formFactors?.length) {
    const ff = highEntropy.formFactors.join(', ').toLowerCase()
    if (ff.includes('tablet')) deviceType = 'Tablet'
    else if (ff.includes('mobile') || ff.includes('handheld')) deviceType = 'Mobile'
  }

  // Sistem Operasi (termasuk membedakan Windows 10 vs Windows 11 via Client Hints)
  let osName = highEntropy?.platform || parsed.os.name || 'Tidak diketahui'
  let osVersion = parsed.os.version || ''

  if (osName === 'Windows' && highEntropy?.platformVersion) {
    const major = parseInt(highEntropy.platformVersion.split('.')[0], 10)
    if (!Number.isNaN(major)) {
      osVersion = major >= 13 ? '11' : major >= 1 ? '10' : osVersion
    }
  } else if (osName === 'Android' && highEntropy?.platformVersion) {
    osVersion = highEntropy.platformVersion
  } else if (isIPadOS) {
    osName = 'iPadOS'
  }

  // Browser & Versi Akurat
  let browserName = parsed.browser.name || 'Tidak diketahui'
  let browserVersion = parsed.browser.version || ''
  if (highEntropy?.fullVersionList?.length) {
    const realBrand = highEntropy.fullVersionList.find(
      (b) => !/Not.*Brand|Chromium/i.test(b.brand)
    ) || highEntropy.fullVersionList.find((b) => /Chromium/i.test(b.brand))

    if (realBrand) {
      browserName = realBrand.brand
      browserVersion = realBrand.version
    }
  }

  // Model & Vendor Perangkat (Client Hints model sangat krusial di Android Chrome modern)
  const chModel = highEntropy?.model?.trim() || ''
  const uaVendor = parsed.device.vendor || ''
  const uaModel = parsed.device.model && parsed.device.model !== 'K' ? parsed.device.model : ''

  let deviceModel = ''
  let modelSource = 'User-Agent'

  if (chModel) {
    deviceModel = uaVendor && !chModel.toLowerCase().includes(uaVendor.toLowerCase())
      ? `${uaVendor} ${chModel}`
      : chModel
    modelSource = 'UA Client Hints (High-Entropy)'
  } else if (uaModel) {
    deviceModel = uaVendor && !uaModel.toLowerCase().includes(uaVendor.toLowerCase())
      ? `${uaVendor} ${uaModel}`
      : uaModel
    modelSource = 'User-Agent String'
  } else if (isIPadOS) {
    deviceModel = 'Apple iPad'
    modelSource = 'Touch + Platform Detection'
  } else if (deviceType === 'Desktop') {
    const arch = highEntropy?.architecture
      ? `${highEntropy.architecture.toUpperCase()} ${highEntropy.bitness || ''}-bit`.trim()
      : navigator.platform || 'PC'
    deviceModel = `Desktop / Laptop (${arch})`
    modelSource = 'Platform / Arsitektur (Browser Desktop menyembunyikan merk laptop)'
  } else {
    deviceModel = 'Perangkat Mobile (Model disembunyikan oleh browser)'
    modelSource = 'Terbatas oleh privasi browser (misal iOS Safari / Firefox)'
  }

  const webgl = getWebGLInfo()
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection

  return {
    deviceType,
    deviceModel,
    modelSource,
    rawClientHintsModel: chModel || '-',
    os: `${osName} ${osVersion}`.trim(),
    browser: `${browserName} ${browserVersion}`.trim(),
    userAgent: ua,
    platform: navigator.platform || highEntropy?.platform || '-',
    architecture: highEntropy?.architecture
      ? `${highEntropy.architecture} (${highEntropy.bitness || '-'}-bit)`
      : '-',
    screen: `${window.screen.width} x ${window.screen.height} (DPR ${window.devicePixelRatio || 1}, ${window.screen.colorDepth}-bit)`,
    cpuCores: navigator.hardwareConcurrency || 'Tidak tersedia',
    deviceMemory: navigator.deviceMemory ? `${navigator.deviceMemory} GB (perkiraan)` : 'Tidak tersedia',
    touchPoints: navigator.maxTouchPoints ?? 0,
    language: navigator.language || '-',
    languages: (navigator.languages || []).join(', ') || '-',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '-',
    gpuVendor: webgl.vendor,
    gpuRenderer: webgl.renderer,
    networkType: connection?.effectiveType ? `${connection.effectiveType.toUpperCase()} (${connection.downlink || '?'} Mbps)` : 'Tidak didukung browser',
    isSecureContext: window.isSecureContext
  }
}

/**
 * 3. Generate Device Fingerprint ID (Pengganti MAC Address).
 * Menggabungkan FingerprintJS (Visitor ID) + Hardware Core Hash (SHA-256)
 * agar tetap mengenali perangkat sama di Incognito & setelah hapus cache.
 */
export async function collectDeviceFingerprint() {
  if (!fpAgentPromise) {
    fpAgentPromise = FingerprintJS.load()
  }

  const [fpAgent, audioSig] = await Promise.all([fpAgentPromise, getAudioSignature()])
  const fpResult = await fpAgent.get()
  const webgl = getWebGLInfo()
  const canvasSig = getCanvasSignature()

  // Sinyal murni perangkat keras & rendering (tidak memakai cookie/localStorage)
  // sehingga 100% identik antara mode Normal, Incognito, dan setelah Clear Cache
  const hardwareSignals = {
    gpuVendor: webgl.vendor,
    gpuRenderer: webgl.renderer,
    maxTextureSize: webgl.maxTextureSize,
    canvasSignature: canvasSig,
    audioSignature: audioSig,
    screen: `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`,
    pixelRatio: window.devicePixelRatio || 1,
    cpuCores: navigator.hardwareConcurrency || 0,
    maxTouchPoints: navigator.maxTouchPoints || 0,
    platform: navigator.platform || '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    language: navigator.language || ''
  }

  const hardwareHash = await sha256Hex(JSON.stringify(hardwareSignals))

  // Format agar mudah dibaca manusia saat demo (contoh: FP-A1B2-C3D4-E5F6-7890)
  const formattedId = `FP-${hardwareHash
    .slice(0, 16)
    .toUpperCase()
    .match(/.{1,4}/g)
    .join('-')}`

  return {
    fingerprintId: formattedId,
    hardwareHash,
    visitorId: fpResult.visitorId,
    confidenceScore: fpResult.confidence?.score ?? null,
    signals: hardwareSignals
  }
}

/**
 * Membuat URL embed peta OpenStreetMap (tanpa API key) berdasarkan koordinat.
 */
export function buildOsmEmbedUrl(lat, lon, delta = 0.05) {
  if (typeof lat !== 'number' || typeof lon !== 'number') return ''
  const left = (lon - delta).toFixed(6)
  const bottom = (lat - delta).toFixed(6)
  const right = (lon + delta).toFixed(6)
  const top = (lat + delta).toFixed(6)
  return `https://www.openstreetmap.org/export/embed.html?bbox=${left},${bottom},${right},${top}&layer=mapnik&marker=${lat},${lon}`
}

/**
 * 4. Reverse Geocoding koordinat GPS menjadi alamat lengkap (OpenStreetMap Nominatim - gratis, tanpa API key).
 */
async function reverseGeocode(lat, lon) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=id`
    const res = await fetch(url)
    if (!res.ok) return null
    const data = await res.json()
    return {
      displayName: data.display_name || '-',
      road: data.address?.road || '-',
      district: data.address?.suburb || data.address?.city_district || data.address?.village || '-',
      city: data.address?.city || data.address?.town || data.address?.county || data.address?.village || '-',
      state: data.address?.state || '-',
      country: data.address?.country || '-',
      postcode: data.address?.postcode || '-'
    }
  } catch {
    return null
  }
}

/**
 * 5. Meminta Izin Lokasi Presisi (GPS / Geolocation API) — Khusus Halaman 1 (Dengan Izin).
 */
export function requestPreciseLocation() {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) {
      resolve({
        status: 'unsupported',
        message: 'Browser tidak mendukung Geolocation API.'
      })
      return
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy, altitude, speed } = pos.coords
        const address = await reverseGeocode(latitude, longitude)
        resolve({
          status: 'granted',
          latitude: Number(latitude.toFixed(6)),
          longitude: Number(longitude.toFixed(6)),
          accuracyMeters: Math.round(accuracy),
          altitude: altitude !== null ? `${Math.round(altitude)} m` : '-',
          speed: speed !== null ? `${(speed * 3.6).toFixed(1)} km/jam` : '-',
          address,
          timestamp: new Date(pos.timestamp).toLocaleString('id-ID'),
          mapsUrl: `https://www.google.com/maps?q=${latitude},${longitude}`,
          embedUrl: buildOsmEmbedUrl(latitude, longitude, 0.005)
        })
      },
      (err) => {
        const reasonMap = {
          1: 'Izin lokasi ditolak oleh pengguna (Permission Denied).',
          2: 'Posisi GPS tidak tersedia saat ini (Position Unavailable).',
          3: 'Permintaan lokasi melebihi batas waktu (Timeout).'
        }
        resolve({
          status: err.code === 1 ? 'denied' : 'error',
          message: reasonMap[err.code] || err.message
        })
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    )
  })
}

/**
 * 6. Meminta Izin Perangkat Media (Kamera/Mikrofon) hanya untuk membaca nama hardware (label),
 * lalu langsung menghentikan stream kamera/mikrofon — Khusus Halaman 1 (opsional).
 */
export async function requestMediaHardwareInfo() {
  if (!navigator.mediaDevices?.getUserMedia || !navigator.mediaDevices?.enumerateDevices) {
    return {
      status: 'unsupported',
      message: 'MediaDevices API tidak tersedia (pastikan menggunakan HTTPS atau localhost).',
      devices: []
    }
  }

  let stream = null
  try {
    // Coba minta izin audio (atau video jika audio gagal) untuk membuka label hardware asli
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true })
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    }

    const devices = await navigator.mediaDevices.enumerateDevices()
    const mapped = devices.map((d) => ({
      kind:
        d.kind === 'videoinput'
          ? 'Kamera'
          : d.kind === 'audioinput'
            ? 'Mikrofon'
            : 'Speaker / Output',
      label: d.label || 'Nama perangkat disembunyikan',
      deviceIdShort: d.deviceId ? `${d.deviceId.slice(0, 12)}...` : '-'
    }))

    return {
      status: 'granted',
      message: `Berhasil membaca ${mapped.length} perangkat hardware media.`,
      devices: mapped
    }
  } catch (err) {
    return {
      status: 'denied',
      message: `Izin media ditolak atau perangkat tidak ditemukan (${err.name}).`,
      devices: []
    }
  } finally {
    // Langsung matikan stream kamera/mikrofon agar tidak aktif di latar belakang
    if (stream) {
      stream.getTracks().forEach((track) => track.stop())
    }
  }
}

/**
 * 7. Cek status izin browser secara pasif (tanpa memicu popup).
 */
export async function checkPermissionStatuses() {
  const names = ['geolocation', 'notifications', 'camera', 'microphone']
  const result = {}
  if (!navigator.permissions?.query) {
    names.forEach((n) => (result[n] = 'tidak didukung'))
    return result
  }

  for (const name of names) {
    try {
      const status = await navigator.permissions.query({ name })
      result[name] = status.state // 'granted' | 'denied' | 'prompt'
    } catch {
      result[name] = 'tidak didukung'
    }
  }
  return result
}
