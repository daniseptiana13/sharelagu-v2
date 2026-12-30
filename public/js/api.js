// ===========================
// SHARELAGU V2 — SHARED API & UI HELPERS
// ===========================

window.esc = function (str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
};

window.formatDuration = function (seconds) {
    const s = Math.max(0, Math.floor(Number(seconds) || 0));
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min}:${String(sec).padStart(2, "0")}`;
};

window.formatNumber = function (num) {
    const n = Number(num) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
    return String(n);
};

window.timeAgo = function (iso) {
    if (!iso) return "";
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 60) return "baru saja";
    if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
    if (diff < 2592000) return `${Math.floor(diff / 86400)} hari lalu`;
    return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};

window.api = async function (url, options = {}) {
    const opts = {
        credentials: "same-origin",
        headers: { ...(options.headers || {}) },
        ...options
    };
    if (opts.body && !(opts.body instanceof FormData) && typeof opts.body === "object") {
        opts.headers["Content-Type"] = "application/json";
        opts.body = JSON.stringify(opts.body);
    }
    const res = await fetch(url, opts);
    let data = null;
    try {
        data = await res.json();
    } catch {
        data = null;
    }
    if (!res.ok) {
        const err = new Error(data?.message || `Request gagal (${res.status})`);
        err.status = res.status;
        err.data = data;
        throw err;
    }
    return data;
};

window.showToast = function (message, type = "default") {
    const box = document.getElementById("toastContainer");
    if (!box) return;
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = message;
    box.appendChild(el);
    setTimeout(() => {
        el.style.opacity = "0";
        el.style.transform = "translateY(8px)";
        setTimeout(() => el.remove(), 220);
    }, 2800);
};

window.copyShareLink = function (url) {
    const target = url || location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(target)
            .then(() => showToast("Tautan disalin ke clipboard!", "success"))
            .catch(() => showToast("Salin tautan secara manual: " + target));
    } else {
        showToast("Tautan siap dibagikan!");
    }
};

// ===========================
// MODAL HELPERS
// ===========================
window.closeModal = function () {
    const root = document.getElementById("modalRoot");
    if (root) root.innerHTML = "";
};

window.openModal = function ({ title, bodyHtml }) {
    const root = document.getElementById("modalRoot");
    if (!root) return null;
    root.innerHTML = `
        <div class="modal-backdrop" id="activeModalBackdrop">
            <div class="modal-card" role="dialog" aria-modal="true">
                <div class="modal-header">
                    <h3>${esc(title)}</h3>
                    <button class="icon-btn" id="activeModalClose" aria-label="Tutup">
                        <span class="material-symbols-outlined">close</span>
                    </button>
                </div>
                <div id="activeModalBody">${bodyHtml}</div>
            </div>
        </div>
    `;
    document.getElementById("activeModalClose").onclick = closeModal;
    document.getElementById("activeModalBackdrop").addEventListener("click", e => {
        if (e.target.id === "activeModalBackdrop") closeModal();
    });
    return document.getElementById("activeModalBody");
};

// ===========================
// SONG INTERACTIONS (LIKE, COMMENT, PLAYLIST)
// ===========================
window.toggleLikeSong = async function (songId, onDone) {
    if (!window.currentAuthUser) {
        showToast("Masuk dulu untuk menyukai lagu!", "error");
        navigate("login");
        return null;
    }
    try {
        const res = await api(`/songs/${songId}/like`, { method: "POST" });
        showToast(res.message, res.isLiked ? "success" : "default");
        if (window.updatePlayerLikeState) {
            window.updatePlayerLikeState(songId, res.isLiked, res.likes);
        }
        if (typeof onDone === "function") onDone(res);
        return res;
    } catch (err) {
        showToast(err.message, "error");
        return null;
    }
};

window.openCommentsModal = async function (songId, songTitle = "Komentar Lagu") {
    const body = openModal({
        title: `Komentar — ${songTitle}`,
        bodyHtml: `
            <form id="modalCommentForm" style="display:flex;gap:8px;margin-bottom:16px;">
                <input class="input" id="modalCommentInput" placeholder="Tulis tanggapan atau apresiasi..." maxlength="500" required>
                <button class="btn btn-primary btn-sm" type="submit">Kirim</button>
            </form>
            <div id="modalCommentList" style="display:flex;flex-direction:column;gap:12px;">
                <p style="color:var(--text-muted);font-size:13px;">Memuat komentar...</p>
            </div>
        `
    });
    if (!body) return;

    async function load() {
        const listEl = document.getElementById("modalCommentList");
        if (!listEl) return;
        try {
            const items = await api(`/songs/${songId}/comments`);
            if (!items.length) {
                listEl.innerHTML = `<p style="color:var(--text-muted);font-size:13px;text-align:center;padding:18px 0;">Belum ada komentar. Jadilah yang pertama!</p>`;
                return;
            }
            const me = window.currentAuthUser;
            listEl.innerHTML = items.map(c => {
                const canDel = me && (me.role === "admin" || Number(me.id) === Number(c.userId));
                return `
                    <div style="display:flex;gap:10px;align-items:flex-start;padding:10px;border-radius:12px;background:rgba(255,255,255,.04);">
                        <img src="${esc(c.user?.avatar || '/uploads/avatar/default.png')}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;flex-shrink:0;" alt="">
                        <div style="flex:1;min-width:0;">
                            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                                <strong style="font-size:13.5px;cursor:pointer;" onclick="closeModal();navigate('user?username=${encodeURIComponent(c.user?.username || '')}')">${esc(c.user?.displayName || 'Pengguna')}</strong>
                                <small style="color:var(--text-muted);font-size:11.5px;">${esc(timeAgo(c.createdAt))}</small>
                            </div>
                            <p style="font-size:13.5px;color:#e5e5e5;margin-top:4px;line-height:1.45;">${esc(c.text)}</p>
                        </div>
                        ${canDel ? `<button class="icon-btn" title="Hapus" onclick="window.deleteSongComment(${songId}, ${c.id}, this)"><span class="material-symbols-outlined" style="font-size:18px;">delete</span></button>` : ""}
                    </div>
                `;
            }).join("");
        } catch (err) {
            listEl.innerHTML = `<p style="color:var(--danger);font-size:13px;">${esc(err.message)}</p>`;
        }
    }

    document.getElementById("modalCommentForm").onsubmit = async e => {
        e.preventDefault();
        if (!window.currentAuthUser) {
            closeModal();
            showToast("Masuk dulu untuk berkomentar!", "error");
            navigate("login");
            return;
        }
        const input = document.getElementById("modalCommentInput");
        const text = input.value.trim();
        if (!text) return;
        try {
            await api(`/songs/${songId}/comments`, { method: "POST", body: { text } });
            input.value = "";
            showToast("Komentar terkirim!", "success");
            load();
        } catch (err) {
            showToast(err.message, "error");
        }
    };

    window.deleteSongComment = async (sid, cid) => {
        try {
            await api(`/songs/${sid}/comments/${cid}`, { method: "DELETE" });
            showToast("Komentar dihapus");
            load();
        } catch (err) {
            showToast(err.message, "error");
        }
    };

    load();
};

window.openCreatePlaylistModal = function (onCreated) {
    if (!window.currentAuthUser) {
        showToast("Masuk dulu untuk membuat playlist!", "error");
        navigate("login");
        return;
    }
    openModal({
        title: "Buat Playlist Baru",
        bodyHtml: `
            <form id="createPlaylistForm">
                <div class="field">
                    <label for="plName">Nama Playlist *</label>
                    <input class="input" id="plName" name="name" placeholder="Contoh: Chill Sore Hari" required maxlength="80">
                </div>
                <div class="field">
                    <label for="plDesc">Deskripsi</label>
                    <textarea class="textarea" id="plDesc" name="description" placeholder="Suasana atau cerita di balik playlist ini..."></textarea>
                </div>
                <div class="field">
                    <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                        <input type="checkbox" id="plPublic" checked>
                        <span>Jadikan playlist publik (dapat dilihat pengguna lain)</span>
                    </label>
                </div>
                <button type="submit" class="btn btn-primary" style="width:100%;">Buat Playlist</button>
            </form>
        `
    });
    document.getElementById("createPlaylistForm").onsubmit = async e => {
        e.preventDefault();
        try {
            const pl = await api("/playlists", {
                method: "POST",
                body: {
                    name: document.getElementById("plName").value.trim(),
                    description: document.getElementById("plDesc").value.trim(),
                    isPublic: document.getElementById("plPublic").checked
                }
            });
            closeModal();
            showToast(`Playlist "${pl.name}" dibuat!`, "success");
            if (window.refreshSidebarLibrary) window.refreshSidebarLibrary();
            if (typeof onCreated === "function") onCreated(pl);
            else navigate(`playlist?id=${pl.id}`);
        } catch (err) {
            showToast(err.message, "error");
        }
    };
};

window.openAddToPlaylistModal = async function (songId, songTitle = "") {
    if (!window.currentAuthUser) {
        showToast("Masuk dulu untuk menambahkan ke playlist!", "error");
        navigate("login");
        return;
    }
    const body = openModal({
        title: `Simpan "${songTitle || 'Lagu'}" ke Playlist`,
        bodyHtml: `<div id="atpList" style="display:flex;flex-direction:column;gap:8px;"><p style="color:var(--text-muted);font-size:13px;">Memuat playlist...</p></div>`
    });
    if (!body) return;

    try {
        const pls = await api("/playlists/mine");
        const listEl = document.getElementById("atpList");
        listEl.innerHTML = `
            <button class="btn btn-secondary" style="width:100%;justify-content:flex-start;margin-bottom:6px;" id="atpNewBtn">
                <span class="material-symbols-outlined">add</span>
                <span>Buat Playlist Baru</span>
            </button>
        ` + (pls.length ? pls.map(p => {
            const has = (p.songIds || []).map(Number).includes(Number(songId));
            return `
                <button class="lib-mini-item" style="background:rgba(255,255,255,.04);" data-pl-id="${p.id}">
                    <img class="lib-mini-thumb" src="${esc(p.coverUrl || '/uploads/covers/default.png')}" alt="">
                    <div class="lib-mini-info" style="flex:1;">
                        <strong>${esc(p.name)}</strong>
                        <span>${p.totalSongs || 0} Lagu</span>
                    </div>
                    <span class="material-symbols-outlined" style="color:${has ? 'var(--accent)' : 'var(--text-muted)'};">${has ? 'check_circle' : 'add_circle'}</span>
                </button>
            `;
        }).join("") : `<p style="color:var(--text-muted);font-size:13px;text-align:center;padding:10px 0;">Kamu belum punya playlist.</p>`);

        document.getElementById("atpNewBtn").onclick = () => {
            openCreatePlaylistModal(async newPl => {
                await api(`/playlists/${newPl.id}/songs`, { method: "POST", body: { songId } });
                showToast(`Ditambahkan ke "${newPl.name}"`, "success");
            });
        };

        listEl.querySelectorAll("[data-pl-id]").forEach(btn => {
            btn.onclick = async () => {
                const plId = btn.dataset.plId;
                try {
                    const res = await api(`/playlists/${plId}/songs`, { method: "POST", body: { songId } });
                    closeModal();
                    showToast(res.message, "success");
                    if (window.refreshSidebarLibrary) window.refreshSidebarLibrary();
                } catch (err) {
                    showToast(err.message, "error");
                }
            };
        });
    } catch (err) {
        body.innerHTML = `<p style="color:var(--danger);font-size:13px;">${esc(err.message)}</p>`;
    }
};

window.openEditSongModal = function (song, onSaved) {
    openModal({
        title: "Edit Lagu",
        bodyHtml: `
            <form id="editSongForm">
                <div class="field"><label>Judul</label><input class="input" name="title" value="${esc(song.title)}" required></div>
                <div class="field"><label>Artis</label><input class="input" name="artist" value="${esc(song.artist)}" required></div>
                <div class="form-row-2">
                    <div class="field"><label>Album</label><input class="input" name="album" value="${esc(song.album || 'Single')}"></div>
                    <div class="field"><label>Genre</label><input class="input" name="genre" value="${esc(song.genre || 'Pop')}"></div>
                </div>
                <div class="field"><label>Deskripsi</label><textarea class="textarea" name="description">${esc(song.description || '')}</textarea></div>
                <div class="field"><label>Lirik</label><textarea class="textarea" name="lyrics">${esc(song.lyrics || '')}</textarea></div>
                <div class="field"><label>Ganti Cover (opsional)</label><input class="input" type="file" name="cover" accept="image/*"></div>
                <button type="submit" class="btn btn-primary" style="width:100%;">Simpan Perubahan</button>
            </form>
        `
    });
    document.getElementById("editSongForm").onsubmit = async e => {
        e.preventDefault();
        try {
            const fd = new FormData(e.target);
            const updated = await api(`/songs/${song.id}`, { method: "PATCH", body: fd });
            closeModal();
            showToast("Lagu berhasil diperbarui!", "success");
            if (typeof onSaved === "function") onSaved(updated);
        } catch (err) {
            showToast(err.message, "error");
        }
    };
};

// Reusable track card renderer
window.buildSongCard = function (song, listVarKey, index, contextLabel = "ShareLagu") {
    return `
        <article class="media-card" data-song-id="${song.id}" onclick="window.playFromCache('${listVarKey}', ${index}, '${esc(contextLabel).replace(/'/g, "\\'")}')">
            <div class="media-cover-wrap">
                <img src="${esc(song.coverUrl || '/uploads/covers/default.png')}" alt="${esc(song.title)}" loading="lazy">
                <button class="play-fab sm card-play" aria-label="Putar ${esc(song.title)}" onclick="event.stopPropagation();window.playFromCache('${listVarKey}', ${index}, '${esc(contextLabel).replace(/'/g, "\\'")}')">
                    <span class="material-symbols-outlined filled">play_arrow</span>
                </button>
            </div>
            <h4>${esc(song.title)}</h4>
            <p>${esc(song.artist)}</p>
            <div class="media-card-meta">
                <span>${formatNumber(song.plays || 0)} putar</span>
                <span>♥ ${formatNumber(song.likes || 0)}</span>
            </div>
        </article>
    `;
};

window.__songListsCache = {};
window.cacheSongList = function (key, songs) {
    window.__songListsCache[key] = songs || [];
};
window.playFromCache = function (key, index, contextLabel) {
    const songs = window.__songListsCache[key] || [];
    if (!songs.length) return;
    setContext(contextLabel || "ShareLagu");
    setPlaylist(songs, index);
    playSongFromPlaylist(index);
};

// Reusable track table HTML builder
window.renderTrackTable = function (songs, key, contextLabel, options = {}) {
    window.cacheSongList(key, songs);
    if (!songs.length) {
        return `<div class="empty-state"><span class="material-symbols-outlined">music_off</span><h3>Belum ada lagu</h3><p>${esc(options.emptyText || "Belum ada lagu di daftar ini.")}</p></div>`;
    }
    const rows = songs.map((song, idx) => `
        <div class="track-row" data-track-id="${song.id}" onclick="window.playFromCache('${key}', ${idx}, '${esc(contextLabel).replace(/'/g, "\\'")}')">
            <span class="track-idx">${song.trackNumber && options.useTrackNumber ? song.trackNumber : idx + 1}</span>
            <div class="track-main">
                <img src="${esc(song.coverUrl || '/uploads/covers/default.png')}" alt="${esc(song.title)}" loading="lazy">
                <div class="track-meta">
                    <div class="track-title">${esc(song.title)}</div>
                    <div class="track-sub">${esc(song.artist)}</div>
                </div>
            </div>
            <div class="track-album">${esc(song.album || "Single")}</div>
            <div class="track-plays">${formatNumber(song.plays || 0)}</div>
            <div class="track-actions-cell">
                <button class="icon-btn ${song.isLiked ? 'liked' : ''}" title="Sukai" onclick="event.stopPropagation();window.toggleLikeSong(${song.id}, r => { this.classList.toggle('liked', r.isLiked); this.querySelector('span').classList.toggle('filled', r.isLiked); })">
                    <span class="material-symbols-outlined ${song.isLiked ? 'filled' : ''}" style="font-size:18px;">favorite</span>
                </button>
                <button class="icon-btn" title="Tambah ke Playlist" onclick="event.stopPropagation();window.openAddToPlaylistModal(${song.id}, '${esc(song.title).replace(/'/g, "\\'")}')">
                    <span class="material-symbols-outlined" style="font-size:18px;">playlist_add</span>
                </button>
                ${options.onRemovePlaylistId ? `
                    <button class="icon-btn" title="Hapus dari Playlist" onclick="event.stopPropagation();window.removeFromPlaylist(${options.onRemovePlaylistId}, ${song.id})">
                        <span class="material-symbols-outlined" style="font-size:18px;">remove_circle_outline</span>
                    </button>
                ` : `<span style="min-width:34px;text-align:right;">${formatDuration(song.duration || 0)}</span>`}
            </div>
        </div>
    `).join("");

    return `
        <div class="track-table-head">
            <span style="text-align:center;">#</span>
            <span>Judul</span>
            <span class="col-album">Album</span>
            <span class="col-plays" style="text-align:right;">Putar</span>
            <span style="text-align:right;">Aksi</span>
        </div>
        <div>${rows}</div>
    `;
};

window.toggleNotifications = async function () {
    const panel = document.getElementById("notifPanel");
    if (!panel) return;
    if (!panel.classList.contains("hidden")) {
        panel.classList.add("hidden");
        return;
    }
    panel.classList.remove("hidden");
    panel.innerHTML = `<p style="color:var(--text-muted);font-size:13px;padding:12px;">Memuat notifikasi...</p>`;
    try {
        const items = await api("/users/me/notifications");
        if (!items.length) {
            panel.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>Notifikasi</strong></div><p style="color:var(--text-muted);font-size:13px;padding:16px 6px;text-align:center;">Belum ada aktivitas baru.</p>`;
            return;
        }
        panel.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 6px 10px;">
                <strong>Notifikasi</strong>
                <button class="btn btn-secondary btn-sm" id="markNotifReadBtn" style="padding:4px 10px;font-size:11.5px;">Tandai dibaca</button>
            </div>
            ${items.map(n => `
                <div class="notif-item ${n.read ? '' : 'unread'}" onclick="window.handleNotifClick('${esc(n.targetType || '')}', '${esc(n.targetId || '')}')">
                    <img src="${esc(n.actor?.avatar || '/uploads/avatar/default.png')}" alt="">
                    <div>
                        <p>${esc(n.message)}</p>
                        <small>${esc(timeAgo(n.createdAt))}</small>
                    </div>
                </div>
            `).join("")}
        `;
        const readBtn = document.getElementById("markNotifReadBtn");
        if (readBtn) {
            readBtn.onclick = async () => {
                await api("/users/me/notifications/read", { method: "POST" });
                const dot = document.getElementById("notifDot");
                if (dot) dot.classList.add("hidden");
                panel.querySelectorAll(".notif-item").forEach(el => el.classList.remove("unread"));
                showToast("Semua notifikasi ditandai sudah dibaca");
            };
        }
    } catch (err) {
        panel.innerHTML = `<p style="color:var(--danger);font-size:13px;padding:12px;">${esc(err.message)}</p>`;
    }
};

window.handleNotifClick = function (targetType, targetId) {
    document.getElementById("notifPanel")?.classList.add("hidden");
    if (targetType === "user" && targetId) navigate(`user?username=${encodeURIComponent(targetId)}`);
    else if (targetType === "song" && targetId) navigate("feed");
};

document.addEventListener("click", e => {
    const panel = document.getElementById("notifPanel");
    if (!panel || panel.classList.contains("hidden")) return;
    if (!e.target.closest("#notifPanel") && !e.target.closest("#notifBellBtn")) {
        panel.classList.add("hidden");
    }
});

window.submitGlobalSearch = function () {
    const input = document.getElementById("topbarSearchInput");
    const q = (input?.value || "").trim();
    navigate(q ? `search?q=${encodeURIComponent(q)}` : "search");
};
