// ===========================
// SHARELAGU V2 — SPA ROUTER
// ===========================
async function loadComponent(target, file) {
    const el = document.getElementById(target);
    if (!el) return;
    const res = await fetch(file);
    if (res.ok) el.innerHTML = await res.text();
}

function setActiveNav(pageName) {
    document.querySelectorAll("[data-nav]").forEach(el => {
        el.classList.toggle("active", el.dataset.nav === pageName);
    });
}
window.setActiveNav = setActiveNav;

function updatePageTitle(page) {
    const titles = {
        home: "ShareLagu — Platform Musik Sosial",
        feed: "Feed Kreator | ShareLagu",
        search: "Cari Musik | ShareLagu",
        library: "Koleksi Kamu | ShareLagu",
        favorite: "Lagu Disukai | ShareLagu",
        playlist: "Playlist | ShareLagu",
        album: "Album | ShareLagu",
        artist: "Artis | ShareLagu",
        user: "Profil Kreator | ShareLagu",
        profile: "Profil Saya | ShareLagu",
        upload: "Upload Studio | ShareLagu",
        login: "Masuk / Daftar | ShareLagu"
    };
    document.title = titles[page] || "ShareLagu";
}

let isNavigating = false;

async function navigate(page) {
    const raw = (page || "home").replace(/^#/, "");
    const [pageName, query] = raw.split("?");
    const safePage = pageName || "home";
    const targetHash = query ? `${safePage}?${query}` : safePage;

    if (location.hash.replace(/^#/, "") !== targetHash) {
        location.hash = targetHash;
        return; // hashchange listener will call navigate again cleanly
    }

    if (isNavigating) return;
    isNavigating = true;

    try {
        updatePageTitle(safePage);
        setActiveNav(safePage);

        const appEl = document.getElementById("app");
        const res = await fetch(`/pages/${safePage}.html`);
        if (!res.ok) {
            appEl.innerHTML = `<div class="page-wrap"><div class="empty-state"><span class="material-symbols-outlined">explore_off</span><h3>404 — Halaman tidak ditemukan</h3><a href="#home" class="btn btn-primary btn-sm">Kembali ke Beranda</a></div></div>`;
            return;
        }

        appEl.innerHTML = await res.text();
        appEl.scrollTop = 0;

        await new Promise(resolve => requestAnimationFrame(resolve));

        switch (safePage) {
            case "home":     if (typeof initHome === "function") await initHome(); break;
            case "feed":     if (typeof initFeed === "function") await initFeed(); break;
            case "search":   if (typeof initSearch === "function") initSearch(); break;
            case "library":  if (typeof initLibrary === "function") await initLibrary(); break;
            case "favorite": if (typeof initFavorite === "function") await initFavorite(); break;
            case "playlist": if (typeof initPlaylist === "function") await initPlaylist(); break;
            case "album":    if (typeof initAlbum === "function") await initAlbum(); break;
            case "artist":   if (typeof initArtist === "function") await initArtist(); break;
            case "user":     if (typeof initUser === "function") await initUser(); break;
            case "profile":  if (typeof initProfile === "function") await initProfile(); break;
            case "upload":   if (typeof initUpload === "function") await initUpload(); break;
            case "login":    if (typeof initLogin === "function") initLogin(); break;
        }

        if (typeof window.highlightActiveTrackRow === "function") {
            window.highlightActiveTrackRow();
        }
    } finally {
        isNavigating = false;
    }
}
window.navigate = navigate;

window.addEventListener("hashchange", () => {
    navigate(location.hash.replace(/^#/, "") || "home");
});

async function bootstrap() {
    await Promise.all([
        loadComponent("header-container", "/components/header.html"),
        loadComponent("footer-container", "/components/footer.html")
    ]);

    const addBtn = document.getElementById("sidebarCreatePlaylistBtn");
    if (addBtn) addBtn.onclick = () => window.openCreatePlaylistModal();

    await window.fetchCurrentUser();
    await navigate(location.hash.replace(/^#/, "") || "home");
}

bootstrap();