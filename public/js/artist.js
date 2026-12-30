// ===========================
// SHARELAGU V2 — ARTIST PAGE
// ===========================
async function initArtist() {
    const params = new URLSearchParams(location.hash.split("?")[1] || "");
    const name = params.get("name") || "";
    const songsEl = document.getElementById("artistSongs");
    const albumsEl = document.getElementById("artistAlbums");
    if (!name) return;

    try {
        const [info, songs] = await Promise.all([
            api("/songs/artist-info/" + encodeURIComponent(name)),
            api("/songs/artist/" + encodeURIComponent(name))
        ]);
        document.title = `${info.name} | ShareLagu`;
        document.getElementById("artistCover").src = info.cover || "/uploads/covers/default.png";
        document.getElementById("artistName").textContent = info.name;
        document.getElementById("artistStats").textContent = `${info.totalSongs} Lagu • ${formatNumber(info.totalPlays)} Pemutaran • ${formatNumber(info.totalLikes)} Likes`;

        window.cacheSongList("artistSongs", songs);
        if (songsEl) songsEl.innerHTML = window.renderTrackTable(songs, "artistSongs", info.name);

        const playBtn = document.getElementById("playArtistBtn");
        const shufBtn = document.getElementById("shuffleArtistBtn");
        if (playBtn) playBtn.onclick = () => window.playFromCache("artistSongs", 0, info.name);
        if (shufBtn) shufBtn.onclick = () => window.playFromCache("artistSongs", Math.floor(Math.random() * songs.length), info.name);

        // Discography
        if (albumsEl) {
            const albumMap = {};
            songs.forEach(s => {
                const key = s.album || "Single";
                if (!albumMap[key]) albumMap[key] = { album: key, cover: s.coverUrl, year: s.year, count: 0 };
                albumMap[key].count++;
            });
            albumsEl.innerHTML = Object.values(albumMap).map(a => `
                <article class="media-card" onclick="navigate('album?id=${encodeURIComponent(a.album)}')">
                    <div class="media-cover-wrap"><img src="${esc(a.cover || '/uploads/covers/default.png')}" alt=""></div>
                    <h4>${esc(a.album)}</h4>
                    <p>${a.year || "-"} • ${a.count} lagu</p>
                </article>
            `).join("");
        }
    } catch (err) {
        if (songsEl) songsEl.innerHTML = `<div class="empty-state"><h3>Artis tidak ditemukan</h3><p>${esc(err.message)}</p></div>`;
    }
}
window.initArtist = initArtist;