// ===========================
// SHARELAGU V2 — ALBUM PAGE
// ===========================
let currentAlbumSongs = [];

function getAlbumId() {
    const query = location.hash.split("?")[1] || "";
    const params = new URLSearchParams(query);
    return params.get("id") || "";
}

async function initAlbum() {
    const albumId = getAlbumId();
    currentAlbumSongs = [];
    const listEl = document.getElementById("albumTracks");
    if (!albumId) return;

    try {
        const albumSongs = await api("/songs/album/" + encodeURIComponent(albumId));
        if (!albumSongs || !albumSongs.length) {
            if (listEl) listEl.innerHTML = `<div class="empty-state"><h3>Album tidak ditemukan</h3><a href="#home" class="btn btn-primary btn-sm">Kembali ke Beranda</a></div>`;
            return;
        }
        currentAlbumSongs = albumSongs;
        const info = albumSongs[0];
        document.title = `${info.album} — ${info.artist} | ShareLagu`;

        const totalDuration = albumSongs.reduce((t, s) => t + (s.duration || 0), 0);
        const totalPlays = albumSongs.reduce((t, s) => t + (s.plays || 0), 0);

        document.getElementById("albumTypeBadge").textContent = (info.albumType || "Album").toUpperCase();
        document.getElementById("albumTitle").textContent = info.album;
        const artistLink = document.getElementById("albumArtist");
        artistLink.textContent = info.artist;
        artistLink.href = `#artist?name=${encodeURIComponent(info.artist)}`;
        document.getElementById("albumCover").src = info.coverUrl || "/uploads/covers/default.png";
        document.getElementById("albumMeta").textContent = `${info.year || "-"} • ${albumSongs.length} Lagu • ${formatDuration(totalDuration)} • ${formatNumber(totalPlays)} pemutaran`;

        if (listEl) {
            listEl.innerHTML = window.renderTrackTable(albumSongs, "albumSongs", info.album, { useTrackNumber: true });
        }
    } catch (err) {
        if (listEl) listEl.innerHTML = `<div class="empty-state"><h3>Gagal memuat album</h3><p>${esc(err.message)}</p></div>`;
    }
}

window.playAlbum = () => {
    if (!currentAlbumSongs.length) return;
    window.cacheSongList("albumSongs", currentAlbumSongs);
    window.playFromCache("albumSongs", 0, currentAlbumSongs[0].album);
};

window.shuffleAlbum = () => {
    if (!currentAlbumSongs.length) return;
    const rand = Math.floor(Math.random() * currentAlbumSongs.length);
    window.cacheSongList("albumSongs", currentAlbumSongs);
    window.playFromCache("albumSongs", rand, currentAlbumSongs[0].album);
};

window.initAlbum = initAlbum;