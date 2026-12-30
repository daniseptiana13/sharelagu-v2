// ===========================
// SHARELAGU V2 — CREATOR PROFILE
// ===========================
async function initUser() {
    const params = new URLSearchParams(location.hash.split("?")[1] || "");
    const username = params.get("username") || "";
    const contentEl = document.getElementById("userProfileContent");
    const followBtn = document.getElementById("followUserBtn");
    const tabsEl = document.getElementById("userProfileTabs");
    if (!username || !contentEl) return;

    let activeTab = "uploads";
    let uploads = [];
    let playlists = [];

    function renderTab() {
        if (activeTab === "uploads") {
            contentEl.innerHTML = window.renderTrackTable(uploads, "userUploadsCache", `@${username}`, {
                emptyText: "Kreator ini belum mengunggah lagu."
            });
        } else {
            if (!playlists.length) {
                contentEl.innerHTML = `<div class="empty-state"><span class="material-symbols-outlined">queue_music</span><h3>Belum ada playlist publik</h3></div>`;
                return;
            }
            contentEl.innerHTML = `<div class="card-grid">${playlists.map(p => `
                <article class="media-card" onclick="navigate('playlist?id=${encodeURIComponent(p.id)}')">
                    <div class="media-cover-wrap"><img src="${esc(p.cover || '/uploads/covers/default.png')}" alt=""></div>
                    <h4>${esc(p.name)}</h4>
                    <p>${p.totalSongs || 0} lagu</p>
                </article>
            `).join("")}</div>`;
        }
    }

    try {
        const [user, upRes, plRes] = await Promise.all([
            api("/users/" + encodeURIComponent(username)),
            api("/users/" + encodeURIComponent(username) + "/uploads"),
            api("/users/" + encodeURIComponent(username) + "/playlists")
        ]);
        uploads = upRes || [];
        playlists = plRes || [];

        document.title = `${user.displayName} (@${user.username}) | ShareLagu`;
        document.getElementById("userAvatar").src = user.avatar || "/uploads/avatar/default.png";
        document.getElementById("userBannerImg").src = user.banner || "/uploads/banner/default.jpg";
        document.getElementById("userDisplayName").innerHTML = `${esc(user.displayName)} ${user.verified ? '<span class="material-symbols-outlined filled" style="color:var(--accent);font-size:24px;">verified</span>' : ''}`;
        document.getElementById("userUsername").textContent = "@" + user.username;
        document.getElementById("userBio").textContent = user.bio || "Belum ada bio.";
        document.getElementById("uploadCount").textContent = user.totalUploads || uploads.length;
        document.getElementById("playCount").textContent = formatNumber(user.totalPlays || 0);
        document.getElementById("likeCount").textContent = formatNumber(user.totalLikes || 0);
        document.getElementById("followerCount").textContent = user.followers || 0;
        document.getElementById("followingCount").textContent = user.following || 0;

        const badge = document.getElementById("userBadge");
        if (user.role === "admin") badge.innerHTML = `<span class="badge admin">Administrator</span>`;
        else if (user.role === "artist") badge.innerHTML = `<span class="badge artist">${user.verified ? '✔ Verified Artist' : 'Kreator Musik'}</span>`;
        else badge.innerHTML = `<span class="badge">Community Uploader</span>`;

        const isSelf = window.currentAuthUser && Number(window.currentAuthUser.id) === Number(user.id);
        if (followBtn) {
            if (isSelf) {
                followBtn.textContent = "Edit Profil";
                followBtn.className = "btn btn-secondary btn-sm";
                followBtn.onclick = () => navigate("profile");
            } else {
                const syncFollow = following => {
                    followBtn.textContent = following ? "Mengikuti" : "Ikuti";
                    followBtn.className = following ? "btn btn-outline btn-sm" : "btn btn-primary btn-sm";
                };
                syncFollow(user.isFollowing);
                followBtn.onclick = async () => {
                    if (!window.currentAuthUser) {
                        showToast("Masuk dulu untuk mengikuti kreator!", "error");
                        return navigate("login");
                    }
                    try {
                        const r = await api(`/users/${encodeURIComponent(user.username)}/follow`, { method: "POST" });
                        syncFollow(r.isFollowing);
                        document.getElementById("followerCount").textContent = r.followers;
                        showToast(r.message, r.isFollowing ? "success" : "default");
                    } catch (err) {
                        showToast(err.message, "error");
                    }
                };
            }
        }

        if (tabsEl) {
            tabsEl.querySelectorAll(".chip").forEach(btn => {
                btn.onclick = () => {
                    tabsEl.querySelectorAll(".chip").forEach(b => b.classList.remove("active"));
                    btn.classList.add("active");
                    activeTab = btn.dataset.tab;
                    renderTab();
                };
            });
        }

        renderTab();
    } catch (err) {
        contentEl.innerHTML = `<div class="empty-state"><h3>Kreator tidak ditemukan</h3><p>${esc(err.message)}</p></div>`;
    }
}
window.initUser = initUser;
