// ===========================
// SHARELAGU V2 — HOME & FEED
// ===========================
async function initHome() {
    try {
        const [trending, latest, albums, artists, genreMixes, userPlaylists, creators, recent, genres, favorites] = await Promise.all([
            api("/songs/trending/list"),
            api("/songs/latest/list"),
            api("/songs/albums/list"),
            api("/songs/artists/list"),
            api("/songs/playlists/list"),
            api("/playlists"),
            api("/users"),
            api("/songs/recent/list"),
            api("/songs/genres/list"),
            api("/songs/favorites/list")
        ]);

        // Dynamic greeting
        const hour = new Date().getHours();
        const greet = hour < 11 ? "Selamat Pagi" : hour < 15 ? "Selamat Siang" : hour < 18 ? "Selamat Sore" : "Selamat Malam";
        const greetingEl = document.getElementById("heroGreeting");
        if (greetingEl) {
            const me = window.currentAuthUser;
            greetingEl.textContent = me ? `${greet}, ${me.displayName}` : `${greet} — ShareLagu Komunitas`;
        }

        // Hero spotlight uses top trending song
        const heroSong = trending[0] || latest[0];
        if (heroSong) {
            const hc = document.getElementById("heroCover");
            const ht = document.getElementById("heroTitle");
            const hs = document.getElementById("heroSubtitle");
            const hb = document.getElementById("heroPlayBtn");
            if (hc) hc.src = heroSong.coverUrl || "/uploads/covers/default.png";
            if (ht) ht.textContent = heroSong.title;
            if (hs) hs.textContent = `${heroSong.artist} • ${heroSong.album || "Single"} • ${formatNumber(heroSong.plays || 0)} pemutaran. ${heroSong.description || ""}`;
            if (hb) {
                window.cacheSongList("homeHero", trending);
                hb.onclick = () => window.playFromCache("homeHero", 0, "Trending di Komunitas");
            }
        }

        // Quick-play 6 cards
        const quickGrid = document.getElementById("quickGrid");
        if (quickGrid) {
            const quick = trending.slice(0, 6);
            window.cacheSongList("homeQuick", quick);
            quickGrid.innerHTML = quick.map((s, i) => `
                <div class="quick-card" onclick="window.playFromCache('homeQuick', ${i}, 'Pilihan Cepat')">
                    <img src="${esc(s.coverUrl || '/uploads/covers/default.png')}" alt="${esc(s.title)}">
                    <div class="quick-card-info">
                        <strong>${esc(s.title)}</strong>
                        <span>${esc(s.artist)}</span>
                    </div>
                    <button class="play-fab sm" aria-label="Putar" onclick="event.stopPropagation();window.playFromCache('homeQuick', ${i}, 'Pilihan Cepat')">
                        <span class="material-symbols-outlined filled" style="font-size:20px;">play_arrow</span>
                    </button>
                </div>
            `).join("");
        }

        // Trending
        const trendEl = document.getElementById("trendingSongs");
        if (trendEl) {
            window.cacheSongList("homeTrending", trending);
            trendEl.innerHTML = trending.map((s, i) => window.buildSongCard(s, "homeTrending", i, "Trending Music")).join("");
        }

        // Latest
        const latestEl = document.getElementById("latestSongs");
        if (latestEl) {
            window.cacheSongList("homeLatest", latest);
            latestEl.innerHTML = latest.map((s, i) => window.buildSongCard(s, "homeLatest", i, "Rilis Terbaru")).join("");
        }

        // Albums
        const albumEl = document.getElementById("albumContainer");
        if (albumEl) {
            albumEl.innerHTML = albums.map(a => `
                <article class="media-card" onclick="navigate('album?id=${encodeURIComponent(a.album)}')">
                    <div class="media-cover-wrap">
                        <img src="${esc(a.coverUrl || '/uploads/covers/default.png')}" alt="${esc(a.album)}" loading="lazy">
                    </div>
                    <h4>${esc(a.album)}</h4>
                    <p>${esc(a.artist)}</p>
                    <div class="media-card-meta">
                        <span>${esc((a.albumType || 'single').toUpperCase())}</span>
                        <span>${a.totalTracks} lagu</span>
                    </div>
                </article>
            `).join("");
        }

        // Artists
        const artistEl = document.getElementById("artistList");
        if (artistEl) {
            artistEl.innerHTML = artists.map(a => `
                <article class="media-card" onclick="navigate('artist?name=${encodeURIComponent(a.name)}')">
                    <div class="media-cover-wrap round">
                        <img src="${esc(a.cover || '/uploads/covers/default.png')}" alt="${esc(a.name)}" loading="lazy">
                    </div>
                    <h4 style="text-align:center;">${esc(a.name)}</h4>
                    <p style="text-align:center;">${a.totalSongs} Lagu • ${formatNumber(a.totalPlays)} putar</p>
                </article>
            `).join("");
        }

        // Playlists (User playlists + Genre mixes)
        const plEl = document.getElementById("playlistList");
        if (plEl) {
            const combined = [
                ...userPlaylists.map(p => ({ id: p.id, name: p.name, sub: `Oleh ${p.owner?.displayName || 'Kreator'} • ${p.totalSongs} lagu`, cover: p.coverUrl })),
                ...genreMixes.map(m => ({ id: m.id, name: m.name, sub: `${m.total} lagu kurasi`, cover: m.cover }))
            ];
            plEl.innerHTML = combined.map(p => `
                <article class="media-card" onclick="navigate('playlist?id=${encodeURIComponent(p.id)}')">
                    <div class="media-cover-wrap">
                        <img src="${esc(p.cover || '/uploads/covers/default.png')}" alt="${esc(p.name)}" loading="lazy">
                    </div>
                    <h4>${esc(p.name)}</h4>
                    <p>${esc(p.sub)}</p>
                </article>
            `).join("");
        }

        // Community creators
        const creatorEl = document.getElementById("creatorList");
        if (creatorEl) {
            creatorEl.innerHTML = creators.map(u => `
                <article class="media-card" onclick="navigate('user?username=${encodeURIComponent(u.username)}')">
                    <div class="media-cover-wrap round">
                        <img src="${esc(u.avatar || '/uploads/avatar/default.png')}" alt="${esc(u.displayName)}" loading="lazy">
                    </div>
                    <h4 style="text-align:center;">${esc(u.displayName)} ${u.verified ? '✓' : ''}</h4>
                    <p style="text-align:center;">@${esc(u.username)} • ${u.followers || 0} pengikut</p>
                </article>
            `).join("");
        }

        // Recently played
        const recentEl = document.getElementById("recentSongs");
        if (recentEl) {
            window.cacheSongList("homeRecent", recent);
            recentEl.innerHTML = recent.length
                ? recent.map((s, i) => window.buildSongCard(s, "homeRecent", i, "Terakhir Diputar")).join("")
                : `<p style="color:var(--text-muted);font-size:14px;">Belum ada lagu yang baru diputar.</p>`;
        }

        // Genres
        const genreEl = document.getElementById("genreList");
        if (genreEl) {
            genreEl.innerHTML = genres.map(g => `
                <div class="genre-tile" onclick="navigate('playlist?id=${encodeURIComponent('genre-' + encodeURIComponent(g.toLowerCase()))}')">${esc(g)}</div>
            `).join("");
        }

        // Most liked
        const favEl = document.getElementById("favoriteSongs");
        if (favEl) {
            window.cacheSongList("homeFavs", favorites);
            favEl.innerHTML = favorites.map((s, i) => window.buildSongCard(s, "homeFavs", i, "Paling Disukai")).join("");
        }
    } catch (err) {
        console.error("Home load error:", err);
        showToast("Gagal memuat beranda: " + err.message, "error");
    }
}
window.initHome = initHome;

// ===========================
// SOCIAL FEED PAGE
// ===========================
async function initFeed() {
    const listEl = document.getElementById("feedList");
    const tabAll = document.getElementById("feedTabAll");
    const tabFollow = document.getElementById("feedTabFollowing");
    if (!listEl) return;

    let scope = "all";

    async function load() {
        listEl.innerHTML = `<div class="skeleton" style="height:180px;"></div><div class="skeleton" style="height:180px;"></div>`;
        try {
            const data = await api(`/songs/feed?scope=${scope}`);
            const items = data.items || [];
            window.cacheSongList("feedSongs", items);

            if (!items.length) {
                listEl.innerHTML = `
                    <div class="empty-state">
                        <span class="material-symbols-outlined">group_add</span>
                        <h3>${scope === "following" ? "Belum ada rilisan dari yang kamu ikuti" : "Belum ada karya di feed"}</h3>
                        <p>${scope === "following" ? "Ikuti kreator di komunitas atau lihat tab Semua Komunitas." : "Jadilah yang pertama mengunggah karya musikmu!"}</p>
                        <a href="#upload" class="btn btn-primary btn-sm">Upload Lagu</a>
                    </div>
                `;
                return;
            }

            listEl.innerHTML = items.map((song, idx) => {
                const up = song.uploader;
                const isSelf = window.currentAuthUser && up && Number(window.currentAuthUser.id) === Number(up.id);
                const roleBadge = up?.verified ? `<span class="material-symbols-outlined filled" style="font-size:15px;color:var(--accent);" title="Kreator Terverifikasi">verified</span>` : "";
                return `
                    <article class="feed-card" data-feed-song="${song.id}">
                        <div class="feed-card-head">
                            <div class="feed-author" onclick="navigate('user?username=${encodeURIComponent(up?.username || 'dani')}')">
                                <img src="${esc(up?.avatar || '/uploads/avatar/default.png')}" alt="">
                                <div class="feed-author-info">
                                    <strong>${esc(up?.displayName || song.artist)} ${roleBadge}</strong>
                                    <small>@${esc(up?.username || 'komunitas')} • ${esc(timeAgo(song.createdAt))}</small>
                                </div>
                            </div>
                            ${up && !isSelf ? `
                                <button class="btn ${song.isFollowingUploader ? 'btn-outline' : 'btn-white'} btn-sm feed-follow-btn" data-username="${esc(up.username)}">
                                    ${song.isFollowingUploader ? 'Mengikuti' : 'Ikuti'}
                                </button>
                            ` : `<span class="badge">${esc(song.genre || 'Musik')}</span>`}
                        </div>

                        <div class="feed-track" onclick="window.playFromCache('feedSongs', ${idx}, 'Feed Kreator')">
                            <img src="${esc(song.coverUrl || '/uploads/covers/default.png')}" alt="${esc(song.title)}">
                            <div class="feed-track-info">
                                <h3>${esc(song.title)}</h3>
                                <p>${esc(song.artist)} • ${esc(song.album || 'Single')}</p>
                                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                                    <span class="badge artist">${esc(song.genre || 'Pop')}</span>
                                    <span style="font-size:12px;color:var(--text-muted);">${formatDuration(song.duration || 0)} • ${formatNumber(song.plays || 0)} putar</span>
                                </div>
                            </div>
                            <button class="play-fab" aria-label="Putar ${esc(song.title)}" onclick="event.stopPropagation();window.playFromCache('feedSongs', ${idx}, 'Feed Kreator')">
                                <span class="material-symbols-outlined filled">play_arrow</span>
                            </button>
                        </div>

                        ${song.description ? `<p class="feed-desc">${esc(song.description)}</p>` : ""}

                        <div class="feed-actions">
                            <button class="feed-action-btn ${song.isLiked ? 'liked' : ''}" data-like-id="${song.id}">
                                <span class="material-symbols-outlined ${song.isLiked ? 'filled' : ''}" style="font-size:19px;">favorite</span>
                                <span class="like-num">${song.likes || 0}</span>
                            </button>
                            <button class="feed-action-btn" onclick="window.openCommentsModal(${song.id}, '${esc(song.title).replace(/'/g, "\\'")}')">
                                <span class="material-symbols-outlined" style="font-size:19px;">chat_bubble</span>
                                <span>${song.commentsCount || 0}</span>
                            </button>
                            <button class="feed-action-btn" onclick="window.openAddToPlaylistModal(${song.id}, '${esc(song.title).replace(/'/g, "\\'")}')">
                                <span class="material-symbols-outlined" style="font-size:19px;">playlist_add</span>
                                <span>Simpan</span>
                            </button>
                            <button class="feed-action-btn" style="margin-left:auto;" onclick="copyShareLink('${location.origin}/#album?id=${encodeURIComponent(song.album || 'Single')}')">
                                <span class="material-symbols-outlined" style="font-size:19px;">share</span>
                            </button>
                        </div>

                        ${song.recentComments && song.recentComments.length ? `
                            <div class="feed-comments-preview">
                                ${song.recentComments.map(c => `
                                    <div class="feed-comment-line">
                                        <strong>${esc(c.user?.displayName || 'Pengguna')}</strong>
                                        <span>${esc(c.text)}</span>
                                    </div>
                                `).join("")}
                                <button style="text-align:left;font-size:12px;color:var(--text-muted);margin-top:2px;" onclick="window.openCommentsModal(${song.id}, '${esc(song.title).replace(/'/g, "\\'")}')">Lihat semua komentar...</button>
                            </div>
                        ` : ""}
                    </article>
                `;
            }).join("");

            listEl.querySelectorAll("[data-like-id]").forEach(btn => {
                btn.onclick = () => {
                    const id = Number(btn.dataset.likeId);
                    window.toggleLikeSong(id, r => {
                        btn.classList.toggle("liked", r.isLiked);
                        btn.querySelector(".material-symbols-outlined").classList.toggle("filled", r.isLiked);
                        btn.querySelector(".like-num").textContent = r.likes;
                    });
                };
            });

            listEl.querySelectorAll(".feed-follow-btn").forEach(btn => {
                btn.onclick = async () => {
                    if (!window.currentAuthUser) {
                        showToast("Masuk dulu untuk mengikuti kreator!", "error");
                        return navigate("login");
                    }
                    try {
                        const r = await api(`/users/${encodeURIComponent(btn.dataset.username)}/follow`, { method: "POST" });
                        showToast(r.message, r.isFollowing ? "success" : "default");
                        load();
                    } catch (err) {
                        showToast(err.message, "error");
                    }
                };
            });
        } catch (err) {
            listEl.innerHTML = `<div class="empty-state"><h3>Gagal memuat feed</h3><p>${esc(err.message)}</p></div>`;
        }
    }

    tabAll.onclick = () => {
        scope = "all";
        tabAll.classList.add("active");
        tabFollow.classList.remove("active");
        load();
    };

    tabFollow.onclick = () => {
        if (!window.currentAuthUser) {
            showToast("Masuk dulu untuk melihat feed kreator yang kamu ikuti!", "error");
            return navigate("login");
        }
        scope = "following";
        tabFollow.classList.add("active");
        tabAll.classList.remove("active");
        load();
    };

    load();
}
window.initFeed = initFeed;