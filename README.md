# Demo Identitas Perangkat & Geolocation (Vue 3)

Aplikasi demo client-side sederhana menggunakan **Vue 3 + Vite**, kompatibel dengan **Node.js v24.20.0 (64-bit)**.

## Cara Menjalankan

```bash
npm install
npm run dev
```

Lalu buka `http://localhost:5173` di browser.

> **Catatan Pengujian di HP:** Browser membatasi izin Geolocation GPS dan UA Client Hints bila diakses lewat HTTP selain `localhost`. Untuk uji penuh di perangkat mobile, gunakan `https://` atau `localhost`.

## 2 Halaman Demo

1. **Dengan Izin Browser (`/dengan-izin`)**
   - Meminta izin **Geolocation (GPS)** browser beserta peta OpenStreetMap, koordinat, akurasi (meter), ketinggian, alamat hasil reverse geocoding, dan tautan Google Maps.
   - Menyediakan opsi izin **Hardware Media (Kamera/Mikrofon)** untuk membaca nama perangkat hardware (stream otomatis langsung dimatikan).
   - Menampilkan **Device Fingerprint ID** (Hardware Core Hash & FingerprintJS Visitor ID), alamat IP & perkiraan geolocation IP, serta detail perangkat (Tipe, Model, OS, Browser, Layar, CPU/RAM, GPU).

2. **Tanpa Izin / Apa Adanya (`/tanpa-izin`)**
   - Berjalan tanpa popup izin browser.
   - Menampilkan **Geolocation Berbasis IP** (koordinat perkiraan IP + peta OpenStreetMap, kota, provinsi, kode pos, negara, ISP, zona waktu), **Device Fingerprint ID** yang identik, serta identitas perangkat pasif yang dapat diakses langsung oleh browser.
