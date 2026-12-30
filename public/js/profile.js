// ===========================
// SHARELAGU V2 — PROFILE, LIBRARY, FAVORITE & PLAYLIST
// ===========================

window.initProfile = async function () {
    const view = document.getElementById("myProfileView");
    if (!view) return;

    const user = window.currentAuthUser || await window.fetchCurrentUser();
    if (!user) {
        view.innerHTML = `
            <div class="page-wrap">
                <div class="empty-state" style="padding:70px 24px;">
                    <span class="material-symbols-outlined">account_circle</span>
                    <h3>Belum masuk ke akun</h3>
                    <p>Masuk atau daftar akun gratis untuk mengelola profil, mengunggah lagu, dan membuat playlist.</p>
                    <a href="#login" class="btn btn-primary">Masuk / Daftar</a>
                </div>
            </div>
        `;
        return;
    }

    const [mySongs, myPlaylists] = await Promise.all([
        api(`/users/${encodeURIComponent(user.username)}/uploads`),
        api("/playlists/mine")
    ]);

    view.innerHTML = `
        <div>
            <div class="user-banner">
                <img src="${esc(user.banner || '/uploads/banner/default.jpg')}" alt="Banner">
            </div>
            <div class="profile-head">
                <div class="profile-identity">
                    <img class="profile-avatar" src="${esc(user.avatar || '/uploads/avatar/default.png')}" alt="${esc(user.displayName)}">
                    <div class="profile-name-wrap">
                        <h1>${esc(user.displayName)} ${user.verified ? '<span class="material-symbols-outlined filled" style="color:var(--accent);font-size:24px;">verified</span>' : ''}</h1>
                        <p class="profile-handle">@${esc(user.username)} • ${esc(user.role || 'user')}</p>
                        <span class="badge ${user.role === 'admin' ? 'admin' : 'artist'}">${user.role === 'admin' ? 'Administrator' : 'Kreator ShareLagu'}</span>
                    </div>
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;">
                    <button class="btn btn-secondary btn-sm" id="editProfileBtn">Edit Profil</button>
                    <a href="#upload" class="btn btn-primary btn-sm">Upload Lagu</a>
                    <button class="btn btn-danger btn-sm" onclick="window.logoutUser()">Keluar</button>
                </div>
            </div>

            <p class="profile-bio">${esc(user.bio || "Belum ada bio. Klik Edit Profil untuk menambahkan deskripsi singkatmu.")}</p>

            <div class="profile-stats">
                <div class="stat-box"><strong>${mySongs.length}</strong><span>Upload</span></div>
                <div class="stat-box"><strong>${formatNumber(user.stats?.totalPlays || 0)}</strong><span>Pemutaran</span></div>
                <div class="stat-box"><strong>${formatNumber(user.stats?.totalLikes || 0)}</strong><span>Likes</span></div>
                <div class="stat-box"><strong>${user.stats?.followers || 0}</strong><span>Pengikut</span></div>
                <div class="stat-box"><strong>${myPlaylists.length}</strong><span>Playlist</span></div>
            </div>

            <div class="profile-content">
                <div class="section-head">
                    <h2>Kelola Lagu Saya (${mySongs.length})</h2>
                </div>
                <div id="mySongsManageList" style="display:flex;flex-direction:column;gap:10px;margin-bottom:32px;">
                    ${mySongs.length ? mySongs.map((s, idx) => `
                        <div class="feed-card" style="padding:12px 16px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
                            <img src="${esc(s.coverUrl || '/uploads/covers/default.png')}" style="width:54px;height:54px;border-radius:8px;object-fit:cover;" alt="">
                            <div style="flex:1;min-width:160px;cursor:pointer;" onclick="window.playFromCache('myUploadsManage', ${idx}, 'Upload Saya')">
                                <strong style="font-size:15px;">${esc(s.title)}</strong>
                                <div style="font-size:12.5px;color:var(--text-secondary);margin-top:2px;">${esc(s.artist)} • ${esc(s.genre || 'Pop')} • ${formatNumber(s.plays || 0)} putar • ♥ ${s.likes || 0}</div>
                            </div>
                            <div style="display:flex;gap:8px;">
                                <button class="btn btn-secondary btn-sm" data-edit-song="${s.id}">Edit</button>
                                <button class="btn btn-danger btn-sm" data-del-song="${s.id}">Hapus</button>
                            </div>
                        </div>
                    `).join("") : `<div class="empty-state"><span class="material-symbols-outlined">cloud_upload</span><h3>Belum ada lagu yang diunggah</h3><a href="#upload" class="btn btn-primary btn-sm">Upload Sekarang</a></div>`}
                </div>

                <div class="section-head">
                    <h2>Playlist Saya (${myPlaylists.length})</h2>
                    <button class="btn btn-secondary btn-sm" onclick="window.openCreatePlaylistModal(() => initProfile())">+ Buat Playlist</button>
                </div>
                <div class="card-grid">
                    ${myPlaylists.map(p => `
                        <article class="media-card" onclick="navigate('playlist?id=${encodeURIComponent(p.id)}')">
                            <div class="media-cover-wrap"><img src="${esc(p.coverUrl || '/uploads/covers/default.png')}" alt=""></div>
                            <h4>${esc(p.name)}</h4>
                            <p>${p.totalSongs || 0} Lagu • ${p.isPublic === false ? 'Privat' : 'Publik'}</p>
                        </article>
                    `).join("")}
                </div>
            </div>
        </div>
    `;

    window.cacheSongList("myUploadsManage", mySongs);

    document.getElementById("editProfileBtn").onclick = () => {
        openModal({
            title: "Edit Profil",
            bodyHtml: `
                <form id="editProfileForm">
                    <div class="field"><label>Nama Tampilan</label><input class="input" id="epName" value="${esc(user.displayName)}" required></div>
                    <div class="field"><label>Bio</label><textarea class="textarea" id="epBio" maxlength="280">${esc(user.bio || '')}</textarea></div>
                    <div class="field"><label>Email</label><input class="input" id="epEmail" type="email" value="${esc(user.email || '')}"></div>
                    <div class="field"><label>Ganti Foto Avatar (opsional)</label><input class="input" id="epAvatar" type="file" accept="image/*"></div>
                    <div class="field"><label>Ganti Banner (opsional)</label><input class="input" id="epBanner" type="file" accept="image/*"></div>
                    <button type="submit" class="btn btn-primary" style="width:100%;">Simpan Profil</button>
                </form>
            `
        });
        document.getElementById("editProfileForm").onsubmit = async e => {
            e.preventDefault();
            try {
                await api("/users/me", {
                    method: "PATCH",
                    body: {
                        displayName: document.getElementById("epName").value.trim(),
                        bio: document.getElementById("epBio").value.trim(),
                        email: document.getElementById("epEmail").value.trim()
                    }
                });
                const avFile = document.getElementById("epAvatar").files[0];
                if (avFile) {
                    const fd = new FormData();
                    fd.append("avatar", avFile);
                    await api("/users/me/avatar", { method: "POST", body: fd });
                }
                const bnFile = document.getElementById("epBanner").files[0];
                if (bnFile) {
                    const fd = new FormData();
                    fd.append("banner", bnFile);
                    await api("/users/me/banner", { method: "POST", body: fd });
                }
                await window.fetchCurrentUser();
                closeModal();
                showToast("Profil berhasil diperbarui!", "success");
                initProfile();
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    };

    view.querySelectorAll("[data-edit-song]").forEach(btn => {
        btn.onclick = () => {
            const song = mySongs.find(s => Number(s.id) === Number(btn.dataset.editSong));
            if (song) window.openEditSongModal(song, () => initProfile());
        };
    });

    view.querySelectorAll("[data-del-song]").forEach(btn => {
        btn.onclick = async () => {
            const id = btn.dataset.delSong;
            if (!confirm("Yakin ingin menghapus lagu ini secara permanen?")) return;
            try {
                await api(`/songs/${id}`, { method: "DELETE" });
                showToast("Lagu dihapus");
                initProfile();
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    });
};

// ===========================
// LIBRARY PAGE
// ===========================
window.initLibrary = async function () {
    const content = document.getElementById("libraryContent");
    const tabs = document.getElementById("libraryTabs");
    const createBtn = document.getElementById("libraryCreatePlaylistBtn");
    if (!content || !tabs) return;

    if (createBtn) createBtn.onclick = () => window.openCreatePlaylistModal(() => loadTab("playlists"));

    let currentTab = "playlists";

    async function loadTab(tab) {
        currentTab = tab;
        tabs.querySelectorAll(".chip").forEach(c => c.classList.toggle("active", c.dataset.tab === tab));
        content.innerHTML = `<div class="skeleton" style="height:140px;"></div>`;

        try {
            if (tab === "playlists") {
                const [mine, pub, mixes] = await Promise.all([
                    window.currentAuthUser ? api("/playlists/mine") : Promise.resolve([]),
                    api("/playlists"),
                    api("/songs/playlists/list")
                ]);
                const mySection = window.currentAuthUser ? `
                    <h3 class="search-section-title" style="margin-top:0;">Playlist Saya</h3>
                    ${mine.length ? `<div class="card-grid">${mine.map(p => `
                        <article class="media-card" onclick="navigate('playlist?id=${encodeURIComponent(p.id)}')">
                            <div class="media-cover-wrap"><img src="${esc(p.coverUrl || '/uploads/covers/default.png')}" alt=""></div>
                            <h4>${esc(p.name)}</h4>
                            <p>${p.totalSongs || 0} Lagu</p>
                        </article>
                    `).join("")}</div>` : `<p style="color:var(--text-muted);font-size:14px;margin-bottom:20px;">Belum ada playlist pribadi. Klik "Buat Playlist" di atas.</p>`}
                ` : "";
                content.innerHTML = `
                    ${mySection}
                    <h3 class="search-section-title">Playlist Komunitas</h3>
                    <div class="card-grid">${pub.map(p => `
                        <article class="media-card" onclick="navigate('playlist?id=${encodeURIComponent(p.id)}')">
                            <div class="media-cover-wrap"><img src="${esc(p.coverUrl || '/uploads/covers/default.png')}" alt=""></div>
                            <h4>${esc(p.name)}</h4>
                            <p>Oleh ${esc(p.owner?.displayName || 'Kreator')} • ${p.totalSongs || 0} lagu</p>
                        </article>
                    `).join("")}</div>
                    <h3 class="search-section-title">Mix Berdasarkan Genre</h3>
                    <div class="card-grid">${mixes.map(m => `
                        <article class="media-card" onclick="navigate('playlist?id=${encodeURIComponent(m.id)}')">
                            <div class="media-cover-wrap"><img src="${esc(m.cover || '/uploads/covers/default.png')}" alt=""></div>
                            <h4>${esc(m.name)}</h4>
                            <p>${m.total} lagu kurasi</p>
                        </article>
                    `).join("")}</div>
                `;
            } else if (tab === "liked") {
                if (!window.currentAuthUser) {
                    content.innerHTML = `<div class="empty-state"><h3>Masuk untuk melihat Lagu Disukai</h3><a href="#login" class="btn btn-primary btn-sm">Masuk</a></div>`;
                    return;
                }
                const songs = await api("/songs/liked");
                content.innerHTML = window.renderTrackTable(songs, "libLiked", "Lagu Disukai", {
                    emptyText: "Tekan ikon hati pada lagu mana saja untuk menyimpannya di sini."
                });
            } else if (tab === "following") {
                if (!window.currentAuthUser) {
                    content.innerHTML = `<div class="empty-state"><h3>Masuk untuk melihat kreator yang diikuti</h3><a href="#login" class="btn btn-primary btn-sm">Masuk</a></div>`;
                    return;
                }
                const list = await api("/users/me/following");
                content.innerHTML = list.length ? `<div class="card-grid">${list.map(u => `
                    <article class="media-card" onclick="navigate('user?username=${encodeURIComponent(u.username)}')">
                        <div class="media-cover-wrap round"><img src="${esc(u.avatar || '/uploads/avatar/default.png')}" alt=""></div>
                        <h4 style="text-align:center;">${esc(u.displayName)}</h4>
                        <p style="text-align:center;">@${esc(u.username)} • ${u.totalUploads || 0} lagu</p>
                    </article>
                `).join("")}</div>` : `<div class="empty-state"><span class="material-symbols-outlined">group</span><h3>Belum mengikuti siapapun</h3><a href="#feed" class="btn btn-primary btn-sm">Jelajahi Kreator</a></div>`;
            } else if (tab === "uploads") {
                if (!window.currentAuthUser) {
                    content.innerHTML = `<div class="empty-state"><h3>Masuk untuk melihat lagu unggahanmu</h3><a href="#login" class="btn btn-primary btn-sm">Masuk</a></div>`;
                    return;
                }
                const songs = await api(`/users/${encodeURIComponent(window.currentAuthUser.username)}/uploads`);
                content.innerHTML = window.renderTrackTable(songs, "libUploads", "Upload Saya", {
                    emptyText: "Kamu belum mengunggah lagu."
                });
            }
        } catch (err) {
            content.innerHTML = `<div class="empty-state"><h3>Gagal memuat koleksi</h3><p>${esc(err.message)}</p></div>`;
        }
    }

    tabs.querySelectorAll(".chip").forEach(btn => {
        btn.onclick = () => loadTab(btn.dataset.tab);
    });

    loadTab(currentTab);
};

// ===========================
// FAVORITE PAGE
// ===========================
window.initFavorite = async function () {
    const container = document.getElementById("favoriteListContainer");
    const meta = document.getElementById("favoriteMeta");
    if (!container) return;

    if (!window.currentAuthUser) {
        if (meta) meta.textContent = "Masuk untuk melihat lagu favoritmu";
        container.innerHTML = `<div class="empty-state"><span class="material-symbols-outlined">favorite</span><h3>Masuk dulu yuk</h3><p>Simpan lagu favoritmu dengan masuk ke akun ShareLagu.</p><a href="#login" class="btn btn-primary btn-sm">Masuk / Daftar</a></div>`;
        return;
    }

    try {
        const songs = await api("/songs/liked");
        if (meta) meta.textContent = `${songs.length} Lagu`;
        container.innerHTML = window.renderTrackTable(songs, "favPageSongs", "Lagu Disukai", {
            emptyText: "Belum ada lagu disukai. Klik ikon hati pada lagu favoritmu!"
        });
        const playBtn = document.getElementById("playFavoritesBtn");
        const shufBtn = document.getElementById("shuffleFavoritesBtn");
        if (playBtn) playBtn.onclick = () => window.playFromCache("favPageSongs", 0, "Lagu Disukai");
        if (shufBtn) shufBtn.onclick = () => window.playFromCache("favPageSongs", Math.floor(Math.random() * songs.length), "Lagu Disukai");
    } catch (err) {
        container.innerHTML = `<p style="color:var(--danger);">${esc(err.message)}</p>`;
    }
};

// ===========================
// PLAYLIST DETAIL PAGE
// ===========================
window.initPlaylist = async function () {
    const params = new URLSearchParams(location.hash.split("?")[1] || "");
    const id = params.get("id");
    const tracksEl = document.getElementById("playlistTracksContainer");
    if (!id || !tracksEl) return;

    try {
        const pl = await api(`/playlists/${encodeURIComponent(id)}`);
        document.title = `${pl.name} | ShareLagu`;
        document.getElementById("playlistCover").src = pl.coverUrl || "/uploads/covers/default.png";
        document.getElementById("playlistBadge").textContent = pl.virtual ? "Mix Otomatis Genre" : (pl.isPublic === false ? "Playlist Privat" : "Playlist Publik");
        document.getElementById("playlistTitle").textContent = pl.name;
        document.getElementById("playlistDesc").textContent = pl.description || "";
        document.getElementById("playlistMeta").textContent = `Oleh ${pl.owner?.displayName || "ShareLagu"} • ${pl.songs?.length || 0} Lagu`;

        const canEdit = !pl.virtual && window.currentAuthUser && (window.currentAuthUser.role === "admin" || Number(window.currentAuthUser.id) === Number(pl.userId));
        tracksEl.innerHTML = window.renderTrackTable(pl.songs || [], "playlistDetail", pl.name, {
            emptyText: "Playlist ini masih kosong. Tambahkan lagu dari menu mana saja!",
            onRemovePlaylistId: canEdit ? pl.id : null
        });

        document.getElementById("playPlaylistBtn").onclick = () => window.playFromCache("playlistDetail", 0, pl.name);
        document.getElementById("shufflePlaylistBtn").onclick = () => window.playFromCache("playlistDetail", Math.floor(Math.random() * (pl.songs?.length || 1)), pl.name);
        document.getElementById("sharePlaylistBtn").onclick = () => copyShareLink(location.href);

        const editBtn = document.getElementById("editPlaylistBtn");
        const delBtn = document.getElementById("deletePlaylistBtn");
        if (canEdit) {
            editBtn.classList.remove("hidden");
            delBtn.classList.remove("hidden");
            editBtn.onclick = () => {
                openModal({
                    title: "Edit Playlist",
                    bodyHtml: `
                        <form id="editPlForm">
                            <div class="field"><label>Nama Playlist</label><input class="input" id="eplName" value="${esc(pl.name)}" required></div>
                            <div class="field"><label>Deskripsi</label><textarea class="textarea" id="eplDesc">${esc(pl.description || '')}</textarea></div>
                            <div class="field"><label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" id="eplPublic" ${pl.isPublic !== false ? 'checked' : ''}><span>Playlist publik</span></label></div>
                            <button type="submit" class="btn btn-primary" style="width:100%;">Simpan</button>
                        </form>
                    `
                });
                document.getElementById("editPlForm").onsubmit = async e => {
                    e.preventDefault();
                    await api(`/playlists/${pl.id}`, {
                        method: "PATCH",
                        body: {
                            name: document.getElementById("eplName").value.trim(),
                            description: document.getElementById("eplDesc").value.trim(),
                            isPublic: document.getElementById("eplPublic").checked
                        }
                    });
                    closeModal();
                    showToast("Playlist diperbarui", "success");
                    if (window.refreshSidebarLibrary) window.refreshSidebarLibrary();
                    initPlaylist();
                };
            };
            delBtn.onclick = async () => {
                if (!confirm(`Hapus playlist "${pl.name}"?`)) return;
                await api(`/playlists/${pl.id}`, { method: "DELETE" });
                showToast("Playlist dihapus");
                if (window.refreshSidebarLibrary) window.refreshSidebarLibrary();
                navigate("library");
            };
        }
    } catch (err) {
        tracksEl.innerHTML = `<div class="empty-state"><h3>Playlist tidak ditemukan</h3><p>${esc(err.message)}</p></div>`;
    }
};

window.removeFromPlaylist = async function (playlistId, songId) {
    try {
        await api(`/playlists/${playlistId}/songs/${songId}`, { method: "DELETE" });
        showToast("Lagu dihapus dari playlist");
        initPlaylist();
    } catch (err) {
        showToast(err.message, "error");
    }
};
