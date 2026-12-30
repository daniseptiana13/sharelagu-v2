// ===========================
// SHARELAGU V2 — SEARCH
// ===========================
function initSearch() {
    const input = document.getElementById("searchInput");
    const clearBtn = document.getElementById("searchClearBtn");
    const results = document.getElementById("searchResults");
    const filters = document.getElementById("searchFilters");
    if (!input || !results || !filters) return;

    let activeType = "all";
    let debounceTimer = null;

    // Pre-fill query from hash URL (?q=...)
    const params = new URLSearchParams(location.hash.split("?")[1] || "");
    const initialQ = params.get("q") || "";
    if (initialQ) {
        input.value = initialQ;
        const topInput = document.getElementById("topbarSearchInput");
        if (topInput) topInput.value = initialQ;
    }

    async function renderBrowse() {
        try {
            const genres = await api("/songs/genres/list");
            const fallback = ["Pop", "Indie Pop", "Akustik", "Lo-Fi", "Electronic", "Rock", "Dangdut", "Pop Jawa"];
            const list = genres.length ? genres : fallback;
            results.innerHTML = `
                <h2 class="search-section-title">Jelajahi Semua Genre</h2>
                <div class="genre-grid">
                    ${list.map(g => `
                        <div class="genre-tile" onclick="navigate('playlist?id=${encodeURIComponent('genre-' + encodeURIComponent(g.toLowerCase()))}')">${esc(g)}</div>
                    `).join("")}
                </div>
            `;
        } catch {
            results.innerHTML = "";
        }
    }

    async function runSearch() {
        const q = input.value.trim();
        if (clearBtn) clearBtn.classList.toggle("hidden", !q);
        if (!q) {
            return renderBrowse();
        }
        results.innerHTML = `<p style="color:var(--text-muted);font-size:14px;">Mencari "${esc(q)}"...</p>`;
        try {
            const data = await api(`/songs/search?q=${encodeURIComponent(q)}&type=all`);
            const { songs = [], artists = [], albums = [], playlists = [], users = [] } = data;
            let html = "";

            if ((activeType === "all" || activeType === "song") && songs.length) {
                html += `<h2 class="search-section-title">Lagu (${songs.length})</h2>` +
                    window.renderTrackTable(songs, "searchSongs", `Pencarian: ${q}`);
            }

            if ((activeType === "all" || activeType === "artist") && artists.length) {
                html += `<h2 class="search-section-title">Artis (${artists.length})</h2>
                    <div class="card-grid">${artists.map(a => `
                        <article class="media-card" onclick="navigate('artist?name=${encodeURIComponent(a.name)}')">
                            <div class="media-cover-wrap round"><img src="${esc(a.cover || '/uploads/covers/default.png')}" alt=""></div>
                            <h4 style="text-align:center;">${esc(a.name)}</h4>
                            <p style="text-align:center;">${a.totalSongs} Lagu</p>
                        </article>
                    `).join("")}</div>`;
            }

            if ((activeType === "all" || activeType === "album") && albums.length) {
                html += `<h2 class="search-section-title">Album (${albums.length})</h2>
                    <div class="card-grid">${albums.map(a => `
                        <article class="media-card" onclick="navigate('album?id=${encodeURIComponent(a.album)}')">
                            <div class="media-cover-wrap"><img src="${esc(a.coverUrl || '/uploads/covers/default.png')}" alt=""></div>
                            <h4>${esc(a.album)}</h4>
                            <p>${esc(a.artist)}</p>
                        </article>
                    `).join("")}</div>`;
            }

            if ((activeType === "all" || activeType === "playlist") && playlists.length) {
                html += `<h2 class="search-section-title">Playlist (${playlists.length})</h2>
                    <div class="card-grid">${playlists.map(p => `
                        <article class="media-card" onclick="navigate('playlist?id=${encodeURIComponent(p.id)}')">
                            <div class="media-cover-wrap"><img src="${esc(p.coverUrl || '/uploads/covers/default.png')}" alt=""></div>
                            <h4>${esc(p.name)}</h4>
                            <p>${p.totalSongs || 0} Lagu</p>
                        </article>
                    `).join("")}</div>`;
            }

            if ((activeType === "all" || activeType === "user") && users.length) {
                html += `<h2 class="search-section-title">Kreator (${users.length})</h2>
                    <div class="card-grid">${users.map(u => `
                        <article class="media-card" onclick="navigate('user?username=${encodeURIComponent(u.username)}')">
                            <div class="media-cover-wrap round"><img src="${esc(u.avatar || '/uploads/avatar/default.png')}" alt=""></div>
                            <h4 style="text-align:center;">${esc(u.displayName)}</h4>
                            <p style="text-align:center;">@${esc(u.username)}</p>
                        </article>
                    `).join("")}</div>`;
            }

            if (!html) {
                html = `<div class="empty-state"><span class="material-symbols-outlined">search_off</span><h3>Tidak ada hasil untuk "${esc(q)}"</h3><p>Coba kata kunci lain atau jelajahi genre yang tersedia.</p></div>`;
            }
            results.innerHTML = html;
        } catch (err) {
            results.innerHTML = `<p style="color:var(--danger);">${esc(err.message)}</p>`;
        }
    }

    input.addEventListener("input", () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(runSearch, 180);
    });

    if (clearBtn) {
        clearBtn.onclick = () => {
            input.value = "";
            runSearch();
            input.focus();
        };
    }

    filters.querySelectorAll(".chip").forEach(btn => {
        btn.onclick = () => {
            filters.querySelectorAll(".chip").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            activeType = btn.dataset.type || "all";
            runSearch();
        };
    });

    runSearch();
}
window.initSearch = initSearch;