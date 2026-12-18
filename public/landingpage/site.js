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
