# BACOT (`bacot.arfaa.biz.id`)

**Live Subtitle Reaktif — Makin ngegas, makin gede.**

Aplikasi web 100% client-side buat livestreamer Indonesia (TikTok LIVE Studio / OBS). Menampilkan subtitle Speech-to-Text Bahasa Indonesia (`id-ID`) secara real-time yang otomatis membesar, berubah warna, dan bergetar mengikuti volume mikrofon tanpa backend dan tanpa delay.

## Fitur Utama

- **Real-Time Indonesian STT (`id-ID`)**: Menggunakan Web Speech API dengan auto-restart resilient saat Chrome berhenti setelah ~10 detik hening, rolling window maksimal `N` kata (default 7 kata, maks 2 baris), dan auto-fade saat hening.
- **Volume-Reactive Typography**: Menggunakan Web Audio API (`AnalyserNode` + smoothing RMS) dengan 3 tier reaktif:
  - **Santai** (`0–55`): Putih `#FFFFFF`, `scale(1)`
  - **Ngegas** (`56–80`): Neon Yellow `#FACC15`, `scale(1.12)`
  - **Teriak** (`>80`): Bright Red `#EF4444`, `scale(1.28)` + animasi getar (`shake`)
- **Kamus Gaming & Sensor Kata Kasar**: Auto-fix slang gaming (`lor -> Lord`, `multi -> Ulti`, `geng -> Gank`, `tret -> Turret`, `baf -> Buff`, `sevej -> Savage`, `minyon -> Minion`) serta sensor kata kasar ke `***` yang bisa ditambah/hapus dan disimpan di `localStorage`.
- **Clean Capture Mode**: Tekan `H` atau klik **Sembunyikan Panel** untuk menyembunyikan seluruh UI kontrol, menyisakan background chroma/gelap/transparan dan subtitle murni untuk Window Capture + Chroma Key.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` menggunakan **Google Chrome** untuk dukungan penuh Web Speech API (`id-ID`).

## Verifikasi

```bash
npm run typecheck
npm run test
npm run lint
npm run build
```
