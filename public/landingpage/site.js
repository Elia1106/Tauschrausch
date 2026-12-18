// A downloaded copy has no local app server.
if (location.protocol === "file:") {
  for (const link of document.querySelectorAll('a[href="/#/"]')) {
    link.href = "https://tauschrausch-production.up.railway.app/#/";
  }
}

// URL des konkreten Instagram-Beitrags hier eintragen, sobald er veröffentlicht ist.
const instagramPost = "";
const instagram = document.querySelector("#insta");
if (
  /^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel)\/[A-Za-z0-9_-]+\/?(?:\?.*)?$/.test(
    instagramPost,
  )
) {
  instagram.href = instagramPost;
  instagram.textContent = "Auf Instagram ansehen ↗";
}
const scenes = [
  [
    "01-feed",
    "Lukas stöbert ohne Anmeldung durch den Marktplatz. Er filtert nach Ort und Kategorie und entdeckt Elenas Rucksack.",
  ],
  [
    "02-rucksack",
    "Für die Anfrage meldet sich Lukas an. Er prüft den Zustand von Elenas Rucksack und fragt ihn zum Tausch an.",
  ],
  [
    "03-auswahl",
    "Elena sieht, was Lukas anbietet. Für ihren Rucksack wählt sie eine Holzeisenbahn und drei Kinderbücher aus. Sie schickt ihm ihren Vorschlag.",
  ],
  [
    "04-bestaetigen",
    "Lukas prüft alle vier Artikel. Er kann eine Änderung anfragen oder ablehnen. Erst als beide zustimmen, steht der Tausch.",
  ],
  [
    "05-match-chat",
    "Im privaten Chat vereinbaren sie Zeit und Treffpunkt. Nach der Übergabe bestätigen beide den Tausch und können einander bewerten.",
  ],
];
const shot = document.querySelector("#appshot");
const steps = [...document.querySelectorAll(".steps a")];
function select(n) {
  if (!scenes[n]) return;
  steps.forEach((el, i) =>
    i === n
      ? el.setAttribute("aria-current", "step")
      : el.removeAttribute("aria-current"),
  );
  shot.src = "assets/" + scenes[n][0] + ".png";
  shot.alt = "App-Ansicht " + steps[n].textContent;
  document.querySelector("#story").textContent = scenes[n][1];
}
steps.forEach((el, i) =>
  el.addEventListener("click", (e) => {
    e.preventDefault();
    select(i);
    history.replaceState(null, "", el.hash);
  }),
);
const fromHash = steps.findIndex((s) => s.hash === location.hash);
select(Math.max(0, fromHash));
if (fromHash >= 0) document.querySelector("#ablauf").scrollIntoView();
const film = document.querySelector("#film");
const reel = document.querySelector("#reel");
document.querySelector("#play").addEventListener("click", () => {
  film.scrollIntoView({ block: "center" });
  film.focus({ preventScroll: true });
  film.play().catch(() => film.focus());
});
for (const v of [film, reel])
  v.addEventListener("play", () => (v === film ? reel : film).pause());

// Keep the video and its return button together, even in browser fullscreen.
const viewer = document.querySelector("#viewer");
const screenPanel = viewer.querySelector(".screen-panel");
const player = viewer.querySelector("video");
const backButton = viewer.querySelector(".video-back");
const expandButton = viewer.querySelector(".video-expand");
let originVideo;

function expandViewer() {
  screenPanel.requestFullscreen?.().catch(() => {
    // The dialog already fills the viewport when fullscreen is unavailable.
    expandButton.hidden = true;
  });
}

function openViewer(link, source, fullscreen = false) {
  film.pause();
  reel.pause();
  originVideo = source;
  player.src = link.href;
  player.setAttribute("aria-label", source?.getAttribute("aria-label") || "Kurzfassung");
  if (source) {
    player.currentTime = source.ended ? 0 : source.currentTime;
    player.muted = source.muted;
    player.volume = source.volume;
    player.playbackRate = source.playbackRate;
  } else {
    player.muted = false;
    player.playbackRate = 1;
  }
  expandButton.hidden = !document.fullscreenEnabled;
  viewer.showModal();
  if (fullscreen && document.fullscreenEnabled) expandViewer();
  player.play().catch(() => { /* Native controls remain available. */ });
}

function closeViewer() {
  if (document.fullscreenElement === screenPanel) {
    document.exitFullscreen().catch(() => {});
  }
  player.pause();
  if (originVideo && player.readyState) {
    originVideo.currentTime = player.currentTime;
    originVideo.muted = player.muted;
    originVideo.volume = player.volume;
    originVideo.playbackRate = player.playbackRate;
  }
  player.removeAttribute("src");
  player.load();
  viewer.close();
}

if (viewer.showModal) {
  for (const link of document.querySelectorAll(".movies a.textlink")) {
    const video = link.closest("article").querySelector("video");
    const source = video.querySelector("source").src === link.href ? video : null;
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openViewer(link, source);
    });
    if (!source) continue;
    const frame = document.createElement("div");
    frame.className = "video-frame";
    const expand = expandButton.cloneNode(true);
    expand.addEventListener("click", () => openViewer(link, video, true));
    video.setAttribute("controlslist", "nofullscreen");
    video.before(frame);
    frame.append(video, expand);
  }
  expandButton.addEventListener("click", expandViewer);
  backButton.addEventListener("click", closeViewer);
  viewer.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeViewer();
  });
  document.addEventListener("fullscreenchange", () => {
    expandButton.hidden = !document.fullscreenEnabled || !!document.fullscreenElement;
  });
}
