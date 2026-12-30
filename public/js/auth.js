// ===========================
// SHARELAGU V2 — AUTH STATE
// ===========================
window.currentAuthUser = null;

window.fetchCurrentUser = async function () {
    try {
        const res = await api("/api/auth/me");
        window.currentAuthUser = res.user || null;
    } catch {
        window.currentAuthUser = null;
    }
    window.renderHeaderAuth();
    window.refreshSidebarLibrary();
    return window.currentAuthUser;
};

window.renderHeaderAuth = function () {
    const area = document.getElementById("headerAuthArea");
    const bell = document.getElementById("notifBellBtn");
    const dot = document.getElementById("notifDot");
    const user = window.currentAuthUser;

    if (area) {
        if (user) {
            area.innerHTML = `
                <a href="#profile" class="user-pill" title="${esc(user.displayName)}">
                    <img src="${esc(user.avatar || '/uploads/avatar/default.png')}" alt="${esc(user.displayName)}">
                    <span>${esc(user.displayName)}</span>
                </a>
            `;
        } else {
            area.innerHTML = `<a href="#login" class="btn btn-white btn-sm">Masuk</a>`;
        }
    }

    if (bell && dot) {
        if (user) {
            bell.classList.remove("hidden");
            const unread = user.stats?.unreadNotifications || 0;
            if (unread > 0) {
                dot.textContent = unread > 9 ? "9+" : unread;
                dot.classList.remove("hidden");
            } else {
                dot.classList.add("hidden");
            }
        } else {
            bell.classList.add("hidden");
        }
    }
};

window.refreshSidebarLibrary = async function () {
    const list = document.getElementById("sidebarLibraryList");
    if (!list) return;

    const likedHtml = `
        <a href="#favorite" class="lib-mini-item">
            <div class="lib-mini-thumb liked-box">
                <span class="material-symbols-outlined filled">favorite</span>
            </div>
            <div class="lib-mini-info">
                <strong>Lagu Disukai</strong>
                <span>Koleksi favoritmu</span>
            </div>
        </a>
    `;

    try {
        const pls = window.currentAuthUser
            ? await api("/playlists/mine")
            : await api("/playlists");
        const plHtml = (pls || []).slice(0, 12).map(p => `
            <a href="#playlist?id=${encodeURIComponent(p.id)}" class="lib-mini-item">
                <img class="lib-mini-thumb" src="${esc(p.coverUrl || '/uploads/covers/default.png')}" alt="">
                <div class="lib-mini-info">
                    <strong>${esc(p.name)}</strong>
                    <span>Playlist • ${p.totalSongs || 0} lagu</span>
                </div>
            </a>
        `).join("");
        list.innerHTML = likedHtml + plHtml;
    } catch {
        list.innerHTML = likedHtml;
    }
};

window.logoutUser = async function () {
    try {
        await api("/api/auth/logout", { method: "POST" });
        window.currentAuthUser = null;
        window.renderHeaderAuth();
        window.refreshSidebarLibrary();
        showToast("Berhasil keluar dari akun");
        navigate("home");
    } catch (err) {
        showToast(err.message, "error");
    }
};

window.initLogin = function () {
    const tabLogin = document.getElementById("tabLogin");
    const tabRegister = document.getElementById("tabRegister");
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const errorBox = document.getElementById("authError");
    const fillDemoBtn = document.getElementById("fillDemoBtn");

    if (!loginForm || !registerForm) return;

    const showErr = msg => {
        if (!errorBox) return;
        errorBox.textContent = msg;
        errorBox.classList.toggle("hidden", !msg);
    };

    const switchTab = mode => {
        showErr("");
        const isLogin = mode === "login";
        tabLogin.classList.toggle("active", isLogin);
        tabRegister.classList.toggle("active", !isLogin);
        loginForm.classList.toggle("hidden", !isLogin);
        registerForm.classList.toggle("hidden", isLogin);
    };

    tabLogin.onclick = () => switchTab("login");
    tabRegister.onclick = () => switchTab("register");

    if (fillDemoBtn) {
        fillDemoBtn.onclick = () => {
            switchTab("login");
            document.getElementById("loginIdentifier").value = "dani";
            document.getElementById("loginPassword").value = "sharelagu123";
        };
    }

    loginForm.onsubmit = async e => {
        e.preventDefault();
        showErr("");
        try {
            const res = await api("/api/auth/login", {
                method: "POST",
                body: {
                    username: document.getElementById("loginIdentifier").value.trim(),
                    password: document.getElementById("loginPassword").value
                }
            });
            window.currentAuthUser = res.user;
            window.renderHeaderAuth();
            window.refreshSidebarLibrary();
            showToast(`Selamat datang kembali, ${res.user.displayName}!`, "success");
            navigate("home");
        } catch (err) {
            showErr(err.message);
        }
    };

    registerForm.onsubmit = async e => {
        e.preventDefault();
        showErr("");
        try {
            const res = await api("/api/auth/register", {
                method: "POST",
                body: {
                    displayName: document.getElementById("regDisplayName").value.trim(),
                    username: document.getElementById("regUsername").value.trim(),
                    email: document.getElementById("regEmail").value.trim(),
                    password: document.getElementById("regPassword").value,
                    role: document.getElementById("regRole").value
                }
            });
            window.currentAuthUser = res.user;
            window.renderHeaderAuth();
            window.refreshSidebarLibrary();
            showToast("Akun berhasil dibuat! Selamat berkarya.", "success");
            navigate("profile");
        } catch (err) {
            showErr(err.message);
        }
    };
};
