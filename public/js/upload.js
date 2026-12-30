// ===========================
// SHARELAGU V2 — UPLOAD STUDIO
// ===========================
window.initUpload = async function () {
    const form = document.getElementById("uploadForm");
    const notice = document.getElementById("uploadAuthNotice");
    const coverInput = document.getElementById("coverInput");
    const songInput = document.getElementById("songInput");
    const coverPreview = document.getElementById("coverPreview");
    const songName = document.getElementById("songName");
    const songDropText = document.getElementById("songDropText");
    const coverDropText = document.getElementById("coverDropText");
    const previewTitle = document.getElementById("previewTitle");
    const previewArtist = document.getElementById("previewArtist");
    const upTitle = document.getElementById("upTitle");
    const upArtist = document.getElementById("upArtist");
    const albumType = document.getElementById("albumType");
    const trackDiscRow = document.getElementById("trackDiscRow");
    const recentEl = document.getElementById("uploadRecentTable");
    const progressWrap = document.getElementById("uploadProgressWrap");
    const progressText = document.getElementById("progressText");
    const progressPct = document.getElementById("progressPct");
    const progressFill = document.getElementById("progressFill");
    const submitBtn = document.getElementById("uploadSubmitBtn");

    if (!form) return;

    const user = window.currentAuthUser || await window.fetchCurrentUser();
    if (!user && notice) {
        notice.innerHTML = `
            <div style="background:rgba(29,185,84,.12);border:1px solid rgba(29,185,84,.3);padding:14px 18px;border-radius:14px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                <span style="font-size:14px;">Masuk terlebih dahulu agar lagu yang kamu unggah terhubung ke profil kreator milikmu.</span>
                <a href="#login" class="btn btn-primary btn-sm">Masuk / Daftar</a>
            </div>
        `;
    } else if (user && upArtist && !upArtist.value) {
        upArtist.value = user.displayName;
        if (previewArtist) previewArtist.textContent = user.displayName;
    }

    const syncTrackRow = () => {
        if (!trackDiscRow || !albumType) return;
        trackDiscRow.classList.toggle("hidden", albumType.value === "single");
    };
    albumType?.addEventListener("change", syncTrackRow);
    syncTrackRow();

    upTitle?.addEventListener("input", () => {
        previewTitle.textContent = upTitle.value.trim() || "Judul Lagu";
    });
    upArtist?.addEventListener("input", () => {
        previewArtist.textContent = upArtist.value.trim() || "Nama Artis";
    });

    coverInput?.addEventListener("change", () => {
        const f = coverInput.files[0];
        if (!f) return;
        coverPreview.src = URL.createObjectURL(f);
        if (coverDropText) coverDropText.textContent = f.name;
    });

    songInput?.addEventListener("change", () => {
        const f = songInput.files[0];
        if (!f) return;
        const sizeMB = (f.size / (1024 * 1024)).toFixed(2);
        songName.textContent = `${f.name} (${sizeMB} MB)`;
        if (songDropText) songDropText.textContent = f.name;
        if (upTitle && !upTitle.value) {
            const guessed = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
            upTitle.value = guessed;
            previewTitle.textContent = guessed;
        }
    });

    // Drag & drop visual cues
    [["songDropzone", songInput], ["coverDropzone", coverInput]].forEach(([id, inp]) => {
        const dz = document.getElementById(id);
        if (!dz || !inp) return;
        ["dragenter", "dragover"].forEach(evt => dz.addEventListener(evt, e => {
            e.preventDefault();
            dz.classList.add("dragover");
        }));
        ["dragleave", "drop"].forEach(evt => dz.addEventListener(evt, e => {
            e.preventDefault();
            dz.classList.remove("dragover");
        }));
        dz.addEventListener("drop", e => {
            if (e.dataTransfer?.files?.length) {
                inp.files = e.dataTransfer.files;
                inp.dispatchEvent(new Event("change"));
            }
        });
    });

    async function loadRecent() {
        if (!recentEl) return;
        try {
            const songs = await api("/songs/latest/list");
            recentEl.innerHTML = window.renderTrackTable(songs.slice(0, 8), "uploadRecent", "Rilis Terbaru");
        } catch {}
    }

    form.onsubmit = e => {
        e.preventDefault();
        if (!window.currentAuthUser) {
            showToast("Silakan masuk terlebih dahulu untuk mengunggah lagu.", "error");
            return navigate("login");
        }
        if (!songInput.files[0]) {
            return showToast("Pilih file audio terlebih dahulu!", "error");
        }

        const fd = new FormData(form);
        progressWrap.classList.remove("hidden");
        progressText.textContent = "Mengunggah karya...";
        progressPct.textContent = "0%";
        progressFill.style.width = "0%";
        submitBtn.disabled = true;

        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/songs/upload", true);
        xhr.withCredentials = true;

        xhr.upload.onprogress = evt => {
            if (evt.lengthComputable) {
                const pct = Math.round((evt.loaded / evt.total) * 100);
                progressFill.style.width = pct + "%";
                progressPct.textContent = pct + "%";
                if (pct === 100) progressText.textContent = "Memproses metadata & cover...";
            }
        };

        xhr.onload = () => {
            submitBtn.disabled = false;
            if (xhr.status >= 200 && xhr.status < 300) {
                const created = JSON.parse(xhr.responseText);
                progressText.textContent = "✅ Upload berhasil dipublikasikan!";
                showToast(`"${created.title}" berhasil diunggah!`, "success");
                form.reset();
                coverPreview.src = "/uploads/covers/default.png";
                previewTitle.textContent = "Judul Lagu";
                songName.textContent = "Belum ada file audio dipilih";
                songDropText.textContent = "Klik atau seret file audio (.mp3, .wav, .m4a, .flac)";
                coverDropText.textContent = "Klik atau seret gambar cover (1:1 disarankan)";
                loadRecent();
                setTimeout(() => {
                    progressWrap.classList.add("hidden");
                }, 2500);
            } else {
                let msg = "Upload gagal.";
                try { msg = JSON.parse(xhr.responseText).message || msg; } catch {}
                progressText.textContent = "❌ " + msg;
                showToast(msg, "error");
            }
        };

        xhr.onerror = () => {
            submitBtn.disabled = false;
            progressText.textContent = "❌ Gagal terhubung ke server.";
            showToast("Gagal terhubung ke server.", "error");
        };

        xhr.send(fd);
    };

    loadRecent();
};