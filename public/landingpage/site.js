// Resolve media relative to the landing page even when the address is /.
const landingBase = new URL("./", document.currentScript.src);
if (location.protocol === "file:") {
  for (const link of document.querySelectorAll('a[href="/swaply"]')) {
    link.href = "https://swaply.up.railway.app/swaply";
  }
} else if (location.pathname.startsWith("/landingpage/")) {
  for (const attr of ["src", "poster", "href"]) {
    for (const element of document.querySelectorAll("[" + attr + '^="assets/"]')) {
      element.setAttribute(attr, new URL(element.getAttribute(attr), landingBase).href);
    }
  }
  history.replaceState(history.state, "", "/" + location.search + location.hash);
  // An old /#/ link opened on this document only triggers a hash change.
  window.addEventListener("hashchange", () => {
    if (location.hash.startsWith("#/")) {
      location.replace("/swaply" + location.search + (location.hash === "#/" ? "" : location.hash));
    }
  });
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
  shot.src = new URL("assets/" + scenes[n][0] + ".png", landingBase).href;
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
const videos = [film, reel, document.querySelector("#instagram-video")];
for (const video of videos) {
  video.addEventListener("play", () => {
    for (const other of videos) if (other !== video) other.pause();
  });
}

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

function openViewer(source, fullscreen = false) {
  for (const video of videos) video.pause();
  originVideo = source;
  player.src = source.currentSrc || source.querySelector("source").src;
  player.setAttribute("aria-label", source.getAttribute("aria-label"));
  player.currentTime = source.ended ? 0 : source.currentTime;
  player.muted = source.muted;
  player.volume = source.volume;
  player.playbackRate = source.playbackRate;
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
  for (const source of videos) {
    const frame = document.createElement("div");
    frame.className = "video-frame";
    const expand = expandButton.cloneNode(true);
    expand.addEventListener("click", () => openViewer(source, true));
    source.setAttribute("controlslist", "nofullscreen");
    source.before(frame);
    frame.append(source, expand);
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
