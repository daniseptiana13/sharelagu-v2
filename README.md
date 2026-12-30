# 🎵 ShareLagu v2

**ShareLagu v2** adalah platform musik sosial ala Spotify tempat siapa saja bisa mendengarkan musik, membuat playlist, berinteraksi dengan kreator lain (like, komentar, follow), dan mengunggah karya musik sendiri secara terbuka.

> Pengembangan penuh dari **ShareLagu v1** — melengkapi seluruh route, middleware, halaman SPA, autentikasi aman, fitur sosial, dan meningkatkan **`player_v3.js`**.

---

## ✨ Fitur Utama

- **Tema & Layout ala Spotify** — Sidebar navigasi, Koleksi Kamu, Topbar glassmorphic, Responsive desktop & mobile bottom bar.
- **Upgraded Player (`player_v3.js`)**:
  - Persistent desktop player bar + floating mobile mini player.
  - Fullscreen *Now Playing* dengan lirik, progress seek (HTTP `206 Partial Content` Range streaming), volume/mute, shuffle, repeat, dan antrean interaktif (swipeable di mobile).
  - Keyboard shortcuts (`Space` play/pause, `←/→` seek ±5s, `M` mute, `Esc` tutup modal) & **MediaSession API**.
  - Play counter akurat via `POST /songs/play/:id` (tidak naik saat seek/buffering).
- **Sosial Musik**:
  - **Feed Kreator** (`#feed`) — lihat rilis terbaru dari komunitas atau kreator yang diikuti.
  - **Like / Unlike per user**, **Komentar lagu**, **Follow / Unfollow kreator**, dan **Notifikasi aktivitas**.
  - **Profil Kreator** (`#user?username=...`) dengan statistik lagu, pemutaran, likes, pengikut, & tab playlist.
- **Upload Studio (`#upload`)** — Drag-and-drop file audio (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.flac`, maks 50 MB) & cover artwork (otomatis dioptimasi dengan `sharp`), pratinjau kartu live, ekstraksi durasi otomatis (`music-metadata`), dan progress bar real-time.
- **Playlist CRUD** — Buat, edit, hapus playlist publik/privat, tambah/hapus lagu, plus Mix otomatis per genre.
- **Pencarian Multi-Kategori (`#search`)** — Filter langsung untuk `Semua`, `Lagu`, `Artis`, `Album`, `Playlist`, dan `Kreator`, serta jelajahi genre.
- **Keamanan & Autentikasi** — Session cookie `HttpOnly` (`express-session`), hashing password dengan `bcryptjs`, validasi file upload, kontrol kepemilikan edit/hapus, dan sanitasi XSS di seluruh tampilan.

---

## 🚀 Cara Menjalankan di Lokal / VS Code

```bash
git clone https://github.com/daniseptiana13/sharelagu-v2.git
cd sharelagu-v2
npm install
npm start
```

Lalu buka: **`http://localhost:3000`**

### Akun Demo Siap Pakai
- **Username:** `dani`
- **Password:** `sharelagu123`

*(Kamu juga bisa langsung mendaftarkan akun baru melalui halaman **Masuk / Daftar**.)*

---

## 📁 Struktur Proyek

```text
sharelagu-v2/
├── app.js                 # Express 5 server & session setup
├── db.js                  # LowDB init, sanitizers, notification helper
├── db.json                # Database JSON siap pakai (termasuk 6 lagu demo)
├── database/
│   └── v1-backup-db.json  # Backup metadata asli dari ShareLagu v1
├── middleware/
│   ├── auth.js            # requireAuth & optionalAuth
│   ├── creator.js         # requireCreator & isOwnerOrAdmin
│   ├── admin.js           # requireAdmin
│   └── upload.js          # Multer storage, MIME filter & size limits
├── routes/
│   ├── auth.js            # Register, Login, Logout, Me, Change Password
│   ├── songs.js           # CRUD, Range streaming, Feed, Like, Comments, Search
│   ├── users.js           # Profiles, Follow, Avatar/Banner, Notifications
│   ├── playlists.js       # Playlist CRUD & Virtual Genre Mixes
│   ├── upload.js          # Upload config & validation
│   └── admin.js           # Stats, Reports & Creator Verification
├── uploads/               # File audio, cover artwork, avatar, banner
└── public/
    ├── index.html         # SPA shell + upgraded player_v3 markup
    ├── components/        # header.html & footer.html (mobile nav)
    ├── css/               # Modular Spotify-style design system
    ├── js/                # api, auth, player_v3, home, search, album, artist, user, profile, upload, router
    └── pages/             # home, feed, search, library, favorite, playlist, album, artist, user, profile, upload, login
```

---

## 📝 Catatan Migrasi dari v1
- Metadata asli v1 tersimpan aman di `database/v1-backup-db.json`.
- Karena arsip v1 tidak menyertakan file `.mp3/.flac` lokal, v2 sudah dilengkapi **6 lagu demo audio asli (playable)** beserta cover artwork agar seluruh fitur pemutaran dan sosial langsung bisa diuji.
- Kamu bisa langsung mengganti atau mengunggah lagu asli melalui **Upload Studio (`/#upload`)**.
