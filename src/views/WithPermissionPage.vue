<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  buildOsmEmbedUrl,
  checkPermissionStatuses,
  collectDeviceFingerprint,
  collectDeviceInfo,
  fetchIpAndLocation,
  requestMediaHardwareInfo,
  requestPreciseLocation
} from '../utils/identityCollector'

const loading = ref(true)
const gpsLoading = ref(false)
const mediaLoading = ref(false)
const copiedKey = ref('')

const ipData = ref(null)
const deviceData = ref(null)
const fpData = ref(null)
const gpsData = ref({ status: 'idle', message: 'Menunggu permintaan izin lokasi.' })
const mediaData = ref({
  status: 'idle',
  message: 'Opsional — tekan tombol di atas bila ingin membaca nama hardware kamera dan mikrofon.',
  devices: []
})
const permStatus = ref({})

const activeMapUrl = computed(() => {
  if (gpsData.value?.status === 'granted' && gpsData.value.embedUrl) {
    return gpsData.value.embedUrl
  }
  if (typeof ipData.value?.latitude === 'number' && typeof ipData.value?.longitude === 'number') {
    return buildOsmEmbedUrl(ipData.value.latitude, ipData.value.longitude, 0.08)
  }
  return ''
})

const activeMapLabel = computed(() => {
  if (gpsData.value?.status === 'granted') {
    return `Titik GPS Presisi (±${gpsData.value.accuracyMeters} m)`
  }
  if (typeof ipData.value?.latitude === 'number') {
    return 'Titik Perkiraan IP (GPS belum diizinkan)'
  }
  return ''
})

async function handleRequestGps() {
  gpsLoading.value = true
  gpsData.value = await requestPreciseLocation()
  permStatus.value = await checkPermissionStatuses()
  gpsLoading.value = false
}

async function handleRequestMedia() {
  mediaLoading.value = true
  mediaData.value = await requestMediaHardwareInfo()
  permStatus.value = await checkPermissionStatuses()
  mediaLoading.value = false
}

async function copyValue(key, val) {
  if (!val) return
  try {
    await navigator.clipboard.writeText(val)
    copiedKey.value = key
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = ''
    }, 2000)
  } catch {
    // Abaikan jika clipboard diblokir browser
  }
}

async function loadAllData() {
  loading.value = true
  const [ip, device, fp, perms] = await Promise.all([
    fetchIpAndLocation(),
    collectDeviceInfo(),
    collectDeviceFingerprint(),
    checkPermissionStatuses()
  ])
  ipData.value = ip
  deviceData.value = device
  fpData.value = fp
  permStatus.value = perms
  loading.value = false

  // Meminta izin Geolocation GPS otomatis saat halaman dibuka
  await handleRequestGps()
}

onMounted(loadAllData)
</script>

<template>
  <div class="page-stack">
    <section class="page-intro">
      <div class="intro-copy">
        <p class="eyebrow">Halaman 1 · Mode Dengan Izin</p>
        <h1>Pengambilan Identitas Lengkap &amp; Geolocation Presisi</h1>
        <p class="lead">
          Halaman ini meminta izin browser untuk membaca koordinat Geolocation (GPS), alamat lengkap,
          serta akses opsional metadata perangkat media guna melengkapi profil perangkat dan Device Fingerprint.
        </p>
      </div>
      <div class="action-group">
        <button class="btn btn-primary" :disabled="gpsLoading" @click="handleRequestGps">
          {{ gpsLoading ? 'Meminta Izin Lokasi...' : 'Minta Ulang Geolocation (GPS)' }}
        </button>
        <button class="btn btn-secondary" :disabled="mediaLoading" @click="handleRequestMedia">
          {{ mediaLoading ? 'Membaca Perangkat...' : 'Minta Izin Hardware Media' }}
        </button>
      </div>
    </section>

    <div v-if="deviceData && !deviceData.isSecureContext" class="notice">
      Halaman diakses melalui koneksi non-HTTPS. Browser membatasi Geolocation GPS dan UA Client Hints selain pada
      <code>localhost</code> atau <code>https://</code>.
    </div>

    <div v-if="loading" class="panel empty-state">
      Memuat informasi perangkat, jaringan, geolocation, dan fingerprint...
    </div>

    <template v-else>
      <!-- 1. GEOLOCATION PRESISI & PETA -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Geolocation (GPS Browser)</h2>
            <p class="panel-desc">Koordinat langsung dari sensor lokasi browser setelah izin diberikan.</p>
          </div>
          <span class="status-text">
            Status:
            <strong>
              {{
                gpsData.status === 'granted'
                  ? 'Diizinkan'
                  : gpsData.status === 'denied'
                    ? 'Ditolak'
                    : gpsLoading
                      ? 'Meminta izin...'
                      : 'Belum aktif'
              }}
            </strong>
          </span>
        </div>

        <div class="geo-layout">
          <div class="geo-details">
            <template v-if="gpsData.status === 'granted'">
              <table class="spec-table">
                <tbody>
                  <tr>
                    <th>Latitude</th>
                    <td>{{ gpsData.latitude }}</td>
                  </tr>
                  <tr>
                    <th>Longitude</th>
                    <td>{{ gpsData.longitude }}</td>
                  </tr>
                  <tr>
                    <th>Akurasi</th>
                    <td>± {{ gpsData.accuracyMeters }} meter</td>
                  </tr>
                  <tr>
                    <th>Ketinggian (Altitude)</th>
                    <td>{{ gpsData.altitude }}</td>
                  </tr>
                  <tr>
                    <th>Jalan / Area</th>
                    <td>{{ gpsData.address?.road || '-' }} / {{ gpsData.address?.district || '-' }}</td>
                  </tr>
                  <tr>
                    <th>Kota &amp; Provinsi</th>
                    <td>{{ gpsData.address?.city || '-' }}, {{ gpsData.address?.state || '-' }}</td>
                  </tr>
                  <tr>
                    <th>Negara &amp; Kode Pos</th>
                    <td>{{ gpsData.address?.country || '-' }} ({{ gpsData.address?.postcode || '-' }})</td>
                  </tr>
                  <tr>
                    <th>Alamat Lengkap</th>
                    <td>{{ gpsData.address?.displayName || '-' }}</td>
                  </tr>
                  <tr>
                    <th>Waktu Pengambilan</th>
                    <td>{{ gpsData.timestamp }}</td>
                  </tr>
                  <tr>
                    <th>Tautan Peta</th>
                    <td>
                      <a :href="gpsData.mapsUrl" target="_blank" rel="noopener noreferrer" class="text-link">
                        Buka di Google Maps
                      </a>
                    </td>
                  </tr>
                </tbody>
              </table>
            </template>

            <div v-else class="notice">
              <p style="margin: 0 0 6px;"><strong>{{ gpsData.message }}</strong></p>
              <p style="margin: 0;">
                Jika izin GPS ditolak atau belum diberikan, sistem menggunakan perkiraan geolocation berbasis alamat IP di bagian bawah.
              </p>
            </div>
          </div>

          <div class="geo-map-wrap">
            <div v-if="activeMapUrl" class="map-container">
              <div class="map-caption">{{ activeMapLabel }}</div>
              <iframe
                :src="activeMapUrl"
                class="map-frame"
                title="Peta Geolocation"
                loading="lazy"
                referrerpolicy="no-referrer-when-downgrade"
              ></iframe>
            </div>
            <div v-else class="map-placeholder">
              Peta geolocation belum tersedia karena koordinat GPS maupun IP tidak ditemukan.
            </div>
          </div>
        </div>
      </section>

      <!-- 2. DEVICE FINGERPRINT -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Device Fingerprint (Pengganti MAC Address)</h2>
            <p class="panel-desc">
              Identitas unik berbasis karakter perangkat keras dan rendering browser. Tetap konsisten saat mode Incognito atau setelah cache dihapus.
            </p>
          </div>
        </div>

        <table class="spec-table">
          <tbody>
            <tr>
              <th>Hardware Core Fingerprint ID</th>
              <td>
                <div class="inline-copy">
                  <span class="mono-id">{{ fpData?.fingerprintId }}</span>
                  <button class="btn btn-sm" @click="copyValue('hw', fpData?.fingerprintId)">
                    {{ copiedKey === 'hw' ? 'Tersalin' : 'Salin' }}
                  </button>
                </div>
              </td>
            </tr>
            <tr>
              <th>FingerprintJS Visitor ID</th>
              <td>
                <div class="inline-copy">
                  <span class="mono-id">{{ fpData?.visitorId }}</span>
                  <button class="btn btn-sm" @click="copyValue('fp', fpData?.visitorId)">
                    {{ copiedKey === 'fp' ? 'Tersalin' : 'Salin' }}
                  </button>
                </div>
              </td>
            </tr>
            <tr>
              <th>GPU Vendor &amp; Renderer</th>
              <td>{{ fpData?.signals.gpuVendor }} — {{ fpData?.signals.gpuRenderer }}</td>
            </tr>
            <tr>
              <th>Signature Layar &amp; Hardware</th>
              <td>
                {{ fpData?.signals.screen }} (DPR {{ fpData?.signals.pixelRatio }}) ·
                {{ fpData?.signals.cpuCores }} Core · {{ fpData?.signals.maxTouchPoints }} Touch Points
              </td>
            </tr>
            <tr>
              <th>Audio DSP &amp; Canvas Hash</th>
              <td>
                <span class="muted-mono">Audio: {{ fpData?.signals.audioSignature }}</span><br />
                <span class="muted-mono">Canvas: {{ fpData?.signals.canvasSignature }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- 3. IP & PERKIRAAN LOKASI IP -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Alamat IP &amp; Geolocation Berbasis IP</h2>
            <p class="panel-desc">Rekam jejak jaringan publik dan perkiraan lokasi dari penyedia layanan internet.</p>
          </div>
          <span class="status-text">Sumber: <strong>{{ ipData?.source || '-' }}</strong></span>
        </div>

        <table class="spec-table two-pair">
          <tbody>
            <tr>
              <th>Alamat IP Publik</th>
              <td><strong>{{ ipData?.ip }}</strong></td>
              <th>ISP / Provider</th>
              <td>{{ ipData?.isp }}</td>
            </tr>
            <tr>
              <th>Kota (Perkiraan IP)</th>
              <td>{{ ipData?.city }}</td>
              <th>Provinsi / Region</th>
              <td>{{ ipData?.region }}</td>
            </tr>
            <tr>
              <th>Negara</th>
              <td>{{ ipData?.country }} {{ ipData?.countryCode ? `(${ipData.countryCode})` : '' }}</td>
              <th>Kode Pos / Benua</th>
              <td>{{ ipData?.postal }} / {{ ipData?.continent }}</td>
            </tr>
            <tr>
              <th>Koordinat IP</th>
              <td>{{ ipData?.latitude != null ? `${ipData.latitude}, ${ipData.longitude}` : '-' }}</td>
              <th>Zona Waktu</th>
              <td>{{ ipData?.timezone }} ({{ ipData?.utcOffset }})</td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- 4. IDENTITAS PERANGKAT & STATUS IZIN -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Identitas Perangkat, OS &amp; Browser</h2>
            <p class="panel-desc">Detail perangkat hasil pembacaan User-Agent dan UA Client Hints.</p>
          </div>
          <span class="status-text">Kategori: <strong>{{ deviceData?.deviceType }}</strong></span>
        </div>

        <table class="spec-table two-pair">
          <tbody>
            <tr>
              <th>Tipe Perangkat</th>
              <td>{{ deviceData?.deviceType }}</td>
              <th>Model / Merk</th>
              <td>
                {{ deviceData?.deviceModel }}
                <div class="sub-note">{{ deviceData?.modelSource }}</div>
              </td>
            </tr>
            <tr>
              <th>Sistem Operasi</th>
              <td>{{ deviceData?.os }}</td>
              <th>Browser &amp; Versi</th>
              <td>{{ deviceData?.browser }}</td>
            </tr>
            <tr>
              <th>Platform &amp; Arsitektur</th>
              <td>{{ deviceData?.platform }} · {{ deviceData?.architecture }}</td>
              <th>Resolusi Layar</th>
              <td>{{ deviceData?.screen }}</td>
            </tr>
            <tr>
              <th>CPU &amp; Memori</th>
              <td>{{ deviceData?.cpuCores }} Core · RAM {{ deviceData?.deviceMemory }}</td>
              <th>Koneksi Jaringan</th>
              <td>{{ deviceData?.networkType }}</td>
            </tr>
            <tr>
              <th>Bahasa Browser</th>
              <td>{{ deviceData?.languages }}</td>
              <th>GPU Renderer</th>
              <td>{{ deviceData?.gpuRenderer }}</td>
            </tr>
            <tr>
              <th>User-Agent</th>
              <td colspan="3" class="muted-mono">{{ deviceData?.userAgent }}</td>
            </tr>
          </tbody>
        </table>

        <div class="sub-section">
          <h3>Status Izin Browser &amp; Daftar Hardware Media</h3>
          <div class="perm-row">
            <span v-for="(state, name) in permStatus" :key="name" class="perm-item">
              {{ name }}: <strong>{{ state }}</strong>
            </span>
          </div>

          <div v-if="mediaData.status === 'granted'" class="media-table-wrap">
            <p class="sub-note">{{ mediaData.message }} (Stream kamera dan mikrofon otomatis langsung dimatikan).</p>
            <table class="spec-table">
              <tbody>
                <tr v-for="(d, idx) in mediaData.devices" :key="idx">
                  <th>{{ d.kind }}</th>
                  <td>{{ d.label }} <span class="sub-note">({{ d.deviceIdShort }})</span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="sub-note" style="margin-top: 10px;">
            {{ mediaData.message }}
          </p>
        </div>
      </section>
    </template>
  </div>
</template>
