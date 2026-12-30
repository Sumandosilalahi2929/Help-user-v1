# Remote Bantu (Windows)

Pasang Node.js LTS, lalu di folder ini:

    npm install
    npm run server     (jendela 1)
    npm start          (jendela 2)

Uji dengan dua komputer di jaringan yang sama: jalankan server di laptop Anda,
isi alamat server di kedua aplikasi dengan ws://IP-LAPTOP:8080 (izinkan di firewall).

Klien: tekan "Buat kode", berikan kodenya, lalu setujui permintaan.
Teknisi: masukkan kode, tekan "Hubungkan".

Membuat installer: npm run build (hasil di folder dist).

## Sebelum dipakai lewat internet
- Jalankan server di VPS di belakang HTTPS, pakai wss://
- Pasang TURN (coturn) dan tambahkan ke ICE di renderer.js

## Batasan versi ini
- Hanya layar utama.
- Jendela UAC/Administrator tidak bisa dikendalikan.
- Belum ada transfer file, chat, atau riwayat sesi.
