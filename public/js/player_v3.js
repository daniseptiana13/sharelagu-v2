// ===========================================
// SHARELAGU V2 — UPGRADED PLAYER V3 ENGINE
// ===========================================
const audio = document.getElementById("audioPlayer");

const titleEl = document.getElementById("current-title");
const artistEl = document.getElementById("current-artist");
const playBtn = document.getElementById("playBtn");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const miniPlayer = document.getElementById("miniPlayer");
const miniProgressBar = document.getElementById("miniProgressBar");
const miniCurrentTime = document.getElementById("miniCurrentTime");
const miniDuration = document.getElementById("miniDuration");
const miniLikeBtn = document.getElementById("miniLikeBtn");
const miniCommentsBtn = document.getElementById("miniCommentsBtn");
const miniPlaylistBtn = document.getElementById("miniPlaylistBtn");
const miniQueueBtn = document.getElementById("miniQueueBtn");
const shuffleBtnMini = document.getElementById("shuffleBtnMini");
const repeatBtnMini = document.getElementById("repeatBtnMini");
const volumeBar = document.getElementById("volumeBar");
const muteBtn = document.getElementById("muteBtn");
const expandPlayerBtn = document.getElementById("expandPlayerBtn");
const openFullscreenCoverBtn = document.getElementById("openFullscreenCoverBtn");
const miniPlayerMeta = document.getElementById("miniPlayerMeta");

const fullscreenPlayer = document.getElementById("fullscreenPlayer");
const closePlayer = document.getElementById("closePlayer");
const progressBar = document.getElementById("progressBar");
const currentTimeEl = document.getElementById("currentTime");
const durationEl = document.getElementById("duration");
const fsPlay = document.getElementById("fs-play");
const fsNext = document.getElementById("fs-next");
const fsPrev = document.getElementById("fs-prev");
const fsTitle = document.getElementById("fs-title");
const fsArtist = document.getElementById("fs-artist");
const fsLikeBtn = document.getElementById("fsLikeBtn");
const fsCommentsBtn = document.getElementById("fsCommentsBtn");
const fsPlaylistBtn = document.getElementById("fsPlaylistBtn");
const fsLyricsToggleBtn = document.getElementById("fsLyricsToggleBtn");
const fsLyricsBox = document.getElementById("fsLyricsBox");
const repeatBtn = document.getElementById("repeatBtn");
const shuffleBtn = document.getElementById("shuffleBtn");
const shareBtn = document.getElementById("shareBtn");
const fsMoreBtn = document.getElementById("fsMoreBtn");

const playerCover = document.getElementById("player-cover");
const fullscreenCover = document.getElementById("fullscreen-cover-img");

const queueSheet = document.getElementById("queueSheet");
const queueButton = document.getElementById("queueButton");
const closeQueueBtn = document.getElementById("closeQueueBtn");
const queueCurrentCover = document.getElementById("queueCurrentCover");
const queueCurrentTitle = document.getElementById("queueCurrentTitle");
const queueCurrentArtist = document.getElementById("queueCurrentArtist");
const queuePause = document.getElementById("queuePause");

let repeatMode = false;
let shuffleMode = false;
let currentSongObj = null;
let currentPlaylist = [];
let currentIndex = -1;
let currentContext = "ShareLagu";
let playCountedForId = null;

// Restore saved volume
const savedVol = parseFloat(localStorage.getItem("sharelagu_volume"));
if (!isNaN(savedVol) && audio) {
    audio.volume = Math.max(0, Math.min(1, savedVol));
    if (volumeBar) volumeBar.value = audio.volume;
}

function formatTime(seconds) {
    if (!isFinite(seconds) || isNaN(seconds)) return "0:00";
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min}:${String(sec).padStart(2, "0")}`;
}

function setContext(text) {
    currentContext = text || "ShareLagu";
    const playerContext = document.getElementById("player-context");
    const queueContext = document.getElementById("queueContext");
    if (playerContext) playerContext.textContent = currentContext;
    if (queueContext) queueContext.textContent = currentContext;
}
window.setContext = setContext;

function setPlaylist(songs, startIndex = 0) {
    currentPlaylist = Array.isArray(songs) ? songs : [];
    currentIndex = startIndex;
}
window.setPlaylist = setPlaylist;

function syncPlayButtons() {
    const iconName = audio.paused ? "play_arrow" : "pause";
    [playBtn, fsPlay, queuePause].forEach(btn => {
        if (!btn) return;
        const sp = btn.querySelector(".material-symbols-outlined");
        if (sp) sp.textContent = iconName;
        else btn.textContent = iconName;
    });
}

function syncModeButtons() {
    [shuffleBtn, shuffleBtnMini].forEach(btn => btn && btn.classList.toggle("active", shuffleMode));
    [repeatBtn, repeatBtnMini].forEach(btn => btn && btn.classList.toggle("active", repeatMode));
}

function syncLikeButtons(isLiked) {
    [miniLikeBtn, fsLikeBtn].forEach(btn => {
        if (!btn) return;
        btn.classList.toggle("liked", !!isLiked);
        const sp = btn.querySelector(".material-symbols-outlined");
        if (sp) sp.classList.toggle("filled", !!isLiked);
    });
}

window.updatePlayerLikeState = function (songId, isLiked, likes) {
    if (currentSongObj && Number(currentSongObj.id) === Number(songId)) {
        currentSongObj.isLiked = isLiked;
        currentSongObj.likes = likes;
        syncLikeButtons(isLiked);
    }
    currentPlaylist.forEach(s => {
        if (Number(s.id) === Number(songId)) {
            s.isLiked = isLiked;
            s.likes = likes;
        }
    });
};

function highlightActiveTrackRow() {
    document.querySelectorAll(".track-row").forEach(row => {
        const isPlaying = currentSongObj && Number(row.dataset.trackId) === Number(currentSongObj.id);
        row.classList.toggle("playing", !!isPlaying);
    });
}
window.highlightActiveTrackRow = highlightActiveTrackRow;

function playSongFromPlaylist(index) {
    if (!currentPlaylist.length) return;
    currentIndex = ((index % currentPlaylist.length) + currentPlaylist.length) % currentPlaylist.length;
    const song = currentPlaylist[currentIndex];
    if (!song) return;
    currentSongObj = song;
    playSong(
        song.url,
        song.title,
        song.artist,
        currentIndex,
        song.coverUrl || "/uploads/covers/default.png",
        song
    );
    renderQueue();
}
window.playSongFromPlaylist = playSongFromPlaylist;

function playSong(url, songTitle, songArtist, index = -1, coverUrl = "/uploads/covers/default.png", songObj = null) {
    currentIndex = index;
    if (songObj) currentSongObj = songObj;
    const isSameTrack = audio.getAttribute("data-src") === url;

    if (!isSameTrack) {
        audio.src = url;
        audio.setAttribute("data-src", url);
        playCountedForId = null;
    }

    audio.play().catch(err => {
        console.warn("Playback memerlukan interaksi:", err.message);
    });

    // Update UI metadata
    if (titleEl) titleEl.textContent = songTitle || "Tanpa Judul";
    if (artistEl) artistEl.textContent = songArtist || "-";
    if (playerCover) playerCover.src = coverUrl;
    if (fsTitle) fsTitle.textContent = songTitle || "Tanpa Judul";
    if (fsArtist) fsArtist.textContent = songArtist || "-";
    if (fullscreenCover) fullscreenCover.src = coverUrl;
    if (queueCurrentCover) queueCurrentCover.src = coverUrl;
    if (queueCurrentTitle) queueCurrentTitle.textContent = songTitle || "Tanpa Judul";
    if (queueCurrentArtist) queueCurrentArtist.textContent = songArtist || "-";

    syncLikeButtons(currentSongObj?.isLiked);
    syncPlayButtons();
    highlightActiveTrackRow();

    // Update lyrics view
    if (fsLyricsBox) {
        const lyrics = (currentSongObj?.lyrics || "").trim();
        fsLyricsBox.textContent = lyrics || "Belum ada lirik untuk lagu ini.";
    }

    // Update Media Session
    updateMediaSession({ title: songTitle, artist: songArtist, coverUrl });

    // Record play count once per song playback
    if (currentSongObj && currentSongObj.id && playCountedForId !== currentSongObj.id) {
        playCountedForId = currentSongObj.id;
        fetch(`/songs/play/${currentSongObj.id}`, { method: "POST" }).catch(() => {});
    }

    // Persist last song
    try {
        localStorage.setItem("sharelagu_last_song", JSON.stringify(currentSongObj || { url, title: songTitle, artist: songArtist, coverUrl }));
    } catch {}
}
window.playSong = playSong;

function togglePlayPause() {
    if (!audio.src) {
        showToast("Pilih lagu terlebih dahulu untuk diputar!");
        return;
    }
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    syncPlayButtons();
}

function playNextSong() {
    if (!currentPlaylist.length) return;
    let nextIdx;
    if (shuffleMode && currentPlaylist.length > 1) {
        do {
            nextIdx = Math.floor(Math.random() * currentPlaylist.length);
        } while (nextIdx === currentIndex);
    } else {
        nextIdx = (currentIndex + 1) % currentPlaylist.length;
    }
    playSongFromPlaylist(nextIdx);
}

function playPrevSong() {
    if (!currentPlaylist.length) return;
    if (audio.currentTime > 4) {
        audio.currentTime = 0;
        return;
    }
    const prevIdx = currentIndex - 1 < 0 ? currentPlaylist.length - 1 : currentIndex - 1;
    playSongFromPlaylist(prevIdx);
}

function renderQueue() {
    const list = document.getElementById("queueList");
    if (!list) return;
    const upcoming = currentPlaylist.slice(currentIndex + 1);
    if (!upcoming.length) {
        list.innerHTML = `<p style="color:var(--text-muted);font-size:13px;padding:18px;text-align:center;">Antrean berikutnya kosong.</p>`;
        return;
    }
    list.innerHTML = upcoming.map((song, i) => {
        const realIdx = currentIndex + 1 + i;
        return `
            <div class="queue-item" data-idx="${realIdx}">
                <img src="${esc(song.coverUrl || '/uploads/covers/default.png')}" alt="">
                <div class="queue-item-info">
                    <h4>${esc(song.title)}</h4>
                    <p>${esc(song.artist)}</p>
                </div>
                <small style="color:var(--text-muted);font-size:12px;">${formatTime(song.duration || 0)}</small>
            </div>
        `;
    }).join("");
    list.querySelectorAll(".queue-item").forEach(item => {
        item.onclick = () => {
            playSongFromPlaylist(Number(item.dataset.idx));
        };
    });
}

function toggleQueue() {
    if (!queueSheet) return;
    renderQueue();
    queueSheet.classList.toggle("hidden");
}

function openFullscreen() {
    if (!fullscreenPlayer) return;
    fullscreenPlayer.classList.remove("hidden");
}

function closeFullscreen() {
    if (!fullscreenPlayer) return;
    fullscreenPlayer.classList.add("hidden");
}

// Button listeners
if (playBtn) playBtn.onclick = e => { e.stopPropagation(); togglePlayPause(); };
if (fsPlay) fsPlay.onclick = togglePlayPause;
if (queuePause) queuePause.onclick = togglePlayPause;
if (nextBtn) nextBtn.onclick = e => { e.stopPropagation(); playNextSong(); };
if (prevBtn) prevBtn.onclick = e => { e.stopPropagation(); playPrevSong(); };
if (fsNext) fsNext.onclick = playNextSong;
if (fsPrev) fsPrev.onclick = playPrevSong;

[shuffleBtn, shuffleBtnMini].forEach(btn => {
    if (btn) btn.onclick = e => {
        e.stopPropagation();
        shuffleMode = !shuffleMode;
        syncModeButtons();
        showToast(shuffleMode ? "Mode acak aktif" : "Mode acak dimatikan");
    };
});

[repeatBtn, repeatBtnMini].forEach(btn => {
    if (btn) btn.onclick = e => {
        e.stopPropagation();
        repeatMode = !repeatMode;
        syncModeButtons();
        showToast(repeatMode ? "Ulangi lagu aktif" : "Ulangi lagu dimatikan");
    };
});

// Open/close fullscreen & queue
if (openFullscreenCoverBtn) openFullscreenCoverBtn.onclick = openFullscreen;
if (expandPlayerBtn) expandPlayerBtn.onclick = openFullscreen;
if (miniPlayerMeta) miniPlayerMeta.onclick = () => { if (currentSongObj) openFullscreen(); };
if (closePlayer) closePlayer.onclick = closeFullscreen;
if (queueButton) queueButton.onclick = toggleQueue;
if (miniQueueBtn) miniQueueBtn.onclick = toggleQueue;
if (closeQueueBtn) closeQueueBtn.onclick = () => queueSheet.classList.add("hidden");

if (fsArtist) {
    fsArtist.onclick = () => {
        if (!currentSongObj?.artist) return;
        closeFullscreen();
        navigate(`artist?name=${encodeURIComponent(currentSongObj.artist)}`);
    };
}

// Like, Comment, Playlist, Share triggers
[miniLikeBtn, fsLikeBtn].forEach(btn => {
    if (btn) btn.onclick = e => {
        e.stopPropagation();
        if (!currentSongObj?.id) return showToast("Belum ada lagu diputar");
        window.toggleLikeSong(currentSongObj.id);
    };
});

[miniCommentsBtn, fsCommentsBtn].forEach(btn => {
    if (btn) btn.onclick = e => {
        e.stopPropagation();
        if (!currentSongObj?.id) return showToast("Belum ada lagu diputar");
        window.openCommentsModal(currentSongObj.id, currentSongObj.title);
    };
});

[miniPlaylistBtn, fsPlaylistBtn].forEach(btn => {
    if (btn) btn.onclick = e => {
        e.stopPropagation();
        if (!currentSongObj?.id) return showToast("Belum ada lagu diputar");
        window.openAddToPlaylistModal(currentSongObj.id, currentSongObj.title);
    };
});

if (fsLyricsToggleBtn && fsLyricsBox) {
    fsLyricsToggleBtn.onclick = () => {
        fsLyricsBox.classList.toggle("hidden");
        fsLyricsToggleBtn.classList.toggle("active", !fsLyricsBox.classList.contains("hidden"));
    };
}

[shareBtn, fsMoreBtn].forEach(btn => {
    if (btn) btn.onclick = () => {
        if (!currentSongObj) return showToast("Belum ada lagu diputar");
        copyShareLink(`${location.origin}/#album?id=${encodeURIComponent(currentSongObj.album || "Single")}`);
    };
});

// Audio events
audio.addEventListener("play", syncPlayButtons);
audio.addEventListener("pause", syncPlayButtons);
audio.addEventListener("ended", () => {
    if (repeatMode) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
    }
    playNextSong();
});
audio.addEventListener("error", () => {
    syncPlayButtons();
    if (audio.getAttribute("data-src")) {
        showToast("Gagal memutar file audio ini.", "error");
    }
});

audio.addEventListener("timeupdate", () => {
    if (!audio.duration || !isFinite(audio.duration)) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    if (progressBar) progressBar.value = pct;
    if (miniProgressBar) miniProgressBar.value = pct;
    const curStr = formatTime(audio.currentTime);
    const durStr = formatTime(audio.duration);
    if (currentTimeEl) currentTimeEl.textContent = curStr;
    if (durationEl) durationEl.textContent = durStr;
    if (miniCurrentTime) miniCurrentTime.textContent = curStr;
    if (miniDuration) miniDuration.textContent = durStr;

    if ("mediaSession" in navigator && isFinite(audio.duration)) {
        try {
            navigator.mediaSession.setPositionState({
                duration: audio.duration,
                playbackRate: audio.playbackRate,
                position: audio.currentTime
            });
        } catch {}
    }
});

[progressBar, miniProgressBar].forEach(bar => {
    if (bar) bar.addEventListener("input", () => {
        if (audio.duration && isFinite(audio.duration)) {
            audio.currentTime = (bar.value / 100) * audio.duration;
        }
    });
});

// Volume & mute
if (volumeBar) {
    volumeBar.addEventListener("input", () => {
        audio.volume = Number(volumeBar.value);
        audio.muted = audio.volume === 0;
        localStorage.setItem("sharelagu_volume", String(audio.volume));
        if (muteBtn) muteBtn.querySelector("span").textContent = audio.volume === 0 ? "volume_off" : audio.volume < 0.5 ? "volume_down" : "volume_up";
    });
}
if (muteBtn) {
    muteBtn.onclick = () => {
        audio.muted = !audio.muted;
        muteBtn.querySelector("span").textContent = audio.muted ? "volume_off" : "volume_up";
    };
}

// Swipe down gesture on mobile queue sheet
if (queueSheet) {
    let startY = 0;
    let currentY = 0;
    let dragging = false;
    queueSheet.addEventListener("touchstart", e => {
        dragging = true;
        startY = e.touches[0].clientY;
        currentY = startY;
    }, { passive: true });
    queueSheet.addEventListener("touchmove", e => {
        if (!dragging) return;
        currentY = e.touches[0].clientY;
        const diff = currentY - startY;
        if (diff > 0) queueSheet.style.transform = `translateY(${diff}px)`;
    }, { passive: true });
    queueSheet.addEventListener("touchend", () => {
        dragging = false;
        if (currentY - startY > 110) queueSheet.classList.add("hidden");
        queueSheet.style.transform = "";
    });
}

// Keyboard shortcuts (ignored when typing inside inputs)
document.addEventListener("keydown", e => {
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    if (["input", "textarea", "select"].includes(tag)) return;
    if (e.code === "Space") {
        e.preventDefault();
        togglePlayPause();
    } else if (e.code === "ArrowRight" && audio.duration) {
        audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
    } else if (e.code === "ArrowLeft" && audio.duration) {
        audio.currentTime = Math.max(0, audio.currentTime - 5);
    } else if (e.key.toLowerCase() === "m") {
        audio.muted = !audio.muted;
        if (muteBtn) muteBtn.querySelector("span").textContent = audio.muted ? "volume_off" : "volume_up";
    } else if (e.key === "Escape") {
        closeModal();
        closeFullscreen();
        queueSheet?.classList.add("hidden");
    }
});

// MediaSession API
function updateMediaSession(song) {
    if (!("mediaSession" in navigator)) return;
    try {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: song.title || "ShareLagu",
            artist: song.artist || "",
            album: "ShareLagu",
            artwork: [{ src: song.coverUrl || "/uploads/covers/default.png", sizes: "512x512", type: "image/png" }]
        });
        navigator.mediaSession.setActionHandler("play", () => audio.play());
        navigator.mediaSession.setActionHandler("pause", () => audio.pause());
        navigator.mediaSession.setActionHandler("nexttrack", playNextSong);
        navigator.mediaSession.setActionHandler("previoustrack", playPrevSong);
    } catch {}
}

// Restore last track metadata visually without autoplaying
try {
    const saved = JSON.parse(localStorage.getItem("sharelagu_last_song") || "null");
    if (saved && saved.title) {
        if (titleEl) titleEl.textContent = saved.title;
        if (artistEl) artistEl.textContent = saved.artist || "-";
        if (playerCover) playerCover.src = saved.coverUrl || "/uploads/covers/default.png";
    }
} catch {}