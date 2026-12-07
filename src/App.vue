<script setup>
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <div class="app-shell">
    <header class="site-header">
      <div class="container header-inner">
        <div class="site-title">
          <span class="title-main">Demo Identitas Perangkat &amp; Geolocation</span>
          <span class="title-sub">Perbandingan pengambilan data dengan izin browser dan tanpa izin</span>
        </div>

        <nav class="site-nav" aria-label="Navigasi Halaman Demo">
          <RouterLink to="/dengan-izin" class="nav-link" active-class="is-active">
            Dengan Izin Browser
          </RouterLink>
          <RouterLink to="/tanpa-izin" class="nav-link" active-class="is-active">
            Tanpa Izin (Apa Adanya)
          </RouterLink>
        </nav>
      </div>
    </header>

    <main class="container main-body">
      <RouterView />
    </main>

    <footer class="site-footer">
      <div class="container">Demo Client-Side</div>
    </footer>
  </div>
</template>
