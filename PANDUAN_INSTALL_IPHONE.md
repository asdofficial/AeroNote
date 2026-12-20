# Panduan Build & Install AeroNote di iPhone 13 (Gratis, Tanpa Mac)

AeroNote dirancang agar bisa di-build gratis lewat **GitHub Actions** (tanpa perlu punya Mac dan tanpa bayar akun Apple Developer \$99/tahun).

---

## 1. Build File `.ipa` (iOS) & `.apk` (Android) di GitHub
1. Buat repository baru di GitHub (boleh **Private**).
2. Push folder `AeroNote` ke repository tersebut:
   ```powershell
   cd c:\Users\diori\Downloads\Coding\AeroNote
   git init
   git add .
   git commit -m "Initial commit AeroNote"
   git branch -M main
   git remote add origin https://github.com/USERNAME_KAMU/AeroNote.git
   git push -u origin main
   ```
3. Buka repository di browser → masuk ke tab **Actions**.
4. Pilih workflow **Build AeroNote (iOS & Android)** → klik **Run workflow**.
5. Tunggu sekitar 8–12 menit sampai kedua job selesai, lalu download artifact:
   - **`AeroNote-iOS-unsigned`** (berisi `AeroNote-iOS-unsigned.ipa`)
   - **`AeroNote-Android-APK`** (berisi `AeroNote-Android.apk`)

---

## 2. Install ke iPhone 13 dari Windows (Gratis)

### Opsi A: Sideloadly (Paling Cepat)
1. Download & install **Sideloadly** di Windows (dari situs resmi `sideloadly.io`).
2. Hubungkan iPhone 13 ke PC dengan kabel USB (klik *Trust This Computer* di iPhone).
3. Buka Sideloadly, drag-and-drop file `AeroNote-iOS-unsigned.ipa`.
4. Masukkan **Apple ID** kamu (pakai Apple ID biasa/gratis) → klik **Start**.
5. Setelah terinstall, di iPhone buka **Settings → General → VPN & Device Management** → pilih email Apple ID kamu → **Trust**.
6. *(Catatan: aplikasi gratis Apple berlaku 7 hari. Setelah 7 hari, cukup colok sebentar dan klik Start lagi—data catatan di HP tidak hilang.)*

### Opsi B: SideStore (Auto-Refresh 7 Hari Tanpa PC)
Kalau tidak mau colok PC tiap minggu, install **SideStore** sekali saja dari Windows, lalu install `AeroNote-iOS-unsigned.ipa` lewat SideStore di iPhone. SideStore bisa memperpanjang masa aktif 7 hari otomatis lewat Wi-Fi.

---

## 3. Cara Dapat API Key Gratis
- **Gemini API (Rekomendasi — 1 langkah langsung transkrip + ringkasan):**
  1. Buka `aistudio.google.com` → login Google.
  2. Klik **Get API key → Create API key**.
  3. Paste di menu **Setelan → Gemini API Key** di AeroNote.
- **Groq API (Super cepat dengan Whisper Large v3 Turbo):**
  1. Buka `console.groq.com` → login.
  2. Masuk ke **API Keys → Create API Key**.
  3. Paste di menu **Setelan → Groq API Key** di AeroNote.

---

## 4. Preview Cepat UI dari PC (Opsional)
Untuk menguji tampilan dan alur UI langsung dari Windows ke iPhone:
```powershell
cd c:\Users\diori\Downloads\Coding\AeroNote
npx expo start
```
Scan QR code dengan aplikasi **Expo Go** di iPhone.
*(Catatan: fitur rekam latar belakang saat layar mati/masuk kantong baru aktif penuh di build native `.ipa` / `.apk`, bukan di Expo Go.)*
