<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  buildOsmEmbedUrl,
  collectDeviceFingerprint,
  collectDeviceInfo,
  fetchIpAndLocation
} from '../utils/identityCollector'

const loading = ref(true)
const copiedKey = ref('')

const ipData = ref(null)
const deviceData = ref(null)
const fpData = ref(null)

const ipMapUrl = computed(() => {
  if (typeof ipData.value?.latitude === 'number' && typeof ipData.value?.longitude === 'number') {
    return buildOsmEmbedUrl(ipData.value.latitude, ipData.value.longitude, 0.08)
  }
  return ''
})

const ipGoogleMapsUrl = computed(() => {
  if (typeof ipData.value?.latitude === 'number' && typeof ipData.value?.longitude === 'number') {
    return `https://www.google.com/maps?q=${ipData.value.latitude},${ipData.value.longitude}`
  }
  return ''
})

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

async function loadSilentData() {
  loading.value = true
  // Tidak memicu popup izin browser apa pun
  const [ip, device, fp] = await Promise.all([
    fetchIpAndLocation(),
    collectDeviceInfo(),
    collectDeviceFingerprint()
  ])
  ipData.value = ip
  deviceData.value = device
  fpData.value = fp
  loading.value = false
}

onMounted(loadSilentData)
</script>

<template>
  <div class="page-stack">
    <section class="page-intro">
      <div class="intro-copy">
        <p class="eyebrow">Halaman 2 · Mode Tanpa Izin</p>
        <h1>Pengambilan Data Pasif Apa Adanya</h1>
        <p class="lead">
          Halaman ini berjalan tanpa memunculkan permintaan izin browser apa pun. Seluruh informasi yang ditampilkan
          diambil langsung dari data jaringan, perkiraan geolocation IP, informasi perangkat pasif, dan Device Fingerprint.
        </p>
      </div>
      <div class="action-group">
        <button class="btn btn-secondary" :disabled="loading" @click="loadSilentData">
          Muat Ulang Data
        </button>
      </div>
    </section>

    <div v-if="loading" class="panel empty-state">
      Mengambil data perangkat, jaringan, geolocation IP, dan fingerprint...
    </div>

    <template v-else>
      <!-- 1. GEOLOCATION BERBASIS IP & PETA -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Geolocation Berbasis IP (Tanpa Izin GPS)</h2>
            <p class="panel-desc">Perkiraan lokasi geografis berdasarkan alamat IP publik tanpa meminta izin GPS browser.</p>
          </div>
          <span class="status-text">Sumber: <strong>{{ ipData?.source || '-' }}</strong></span>
        </div>

        <div class="geo-layout">
          <div class="geo-details">
            <table class="spec-table">
              <tbody>
                <tr>
                  <th>Alamat IP Publik</th>
                  <td><strong>{{ ipData?.ip }}</strong></td>
                </tr>
                <tr>
                  <th>Latitude (Perkiraan IP)</th>
                  <td>{{ ipData?.latitude ?? '-' }}</td>
                </tr>
                <tr>
                  <th>Longitude (Perkiraan IP)</th>
                  <td>{{ ipData?.longitude ?? '-' }}</td>
                </tr>
                <tr>
                  <th>Kota</th>
                  <td>{{ ipData?.city }}</td>
                </tr>
                <tr>
                  <th>Provinsi / Region</th>
                  <td>{{ ipData?.region }}</td>
                </tr>
                <tr>
                  <th>Negara &amp; Kode Pos</th>
                  <td>{{ ipData?.country }} {{ ipData?.countryCode ? `(${ipData.countryCode})` : '' }} · {{ ipData?.postal }}</td>
                </tr>
                <tr>
                  <th>ISP / Provider</th>
                  <td>{{ ipData?.isp }}</td>
                </tr>
                <tr>
                  <th>Zona Waktu</th>
                  <td>{{ ipData?.timezone }} ({{ ipData?.utcOffset }})</td>
                </tr>
                <tr>
                  <th>Geolocation GPS</th>
                  <td>Tidak diminta pada mode tanpa izin</td>
                </tr>
                <tr v-if="ipGoogleMapsUrl">
                  <th>Tautan Peta</th>
                  <td>
                    <a :href="ipGoogleMapsUrl" target="_blank" rel="noopener noreferrer" class="text-link">
                      Buka Perkiraan Lokasi di Google Maps
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="geo-map-wrap">
            <div v-if="ipMapUrl" class="map-container">
              <div class="map-caption">Titik Perkiraan Geolocation IP (Tingkat Kota / ISP)</div>
              <iframe
                :src="ipMapUrl"
                class="map-frame"
                title="Peta Geolocation IP"
                loading="lazy"
                referrerpolicy="no-referrer-when-downgrade"
              ></iframe>
            </div>
            <div v-else class="map-placeholder">
              Peta perkiraan lokasi tidak tersedia karena koordinat IP tidak dapat dimuat.
            </div>
          </div>
        </div>
      </section>

      <!-- 2. DEVICE FINGERPRINT -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Device Fingerprint (Tetap Aktif Tanpa Izin)</h2>
            <p class="panel-desc">
              Menghasilkan ID perangkat yang sama dengan Halaman 1 tanpa memerlukan popup izin, cookie, maupun penyimpanan lokal.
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
          </tbody>
        </table>
      </section>

      <!-- 3. IDENTITAS PERANGKAT APA ADANYA -->
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Identitas Perangkat yang Dapat Diakses Langsung</h2>
            <p class="panel-desc">Informasi perangkat, sistem operasi, dan browser yang terbuka secara default.</p>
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
          <h3>Catatan Cakupan Mode Tanpa Izin</h3>
          <ul class="plain-list">
            <li>Data terekam otomatis tanpa mengganggu pelapor dengan dialog izin browser.</li>
            <li>Geolocation terbatas pada perkiraan kota/wilayah ISP; koordinat presisi GPS dan alamat jalan memerlukan izin pengguna.</li>
            <li>Alamat MAC fisik tidak dapat diakses oleh browser publik dan digantikan oleh Device Fingerprint ID.</li>
          </ul>
        </div>
      </section>
    </template>
  </div>
</template>
