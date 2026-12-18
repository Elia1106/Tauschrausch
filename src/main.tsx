import {
  photoDataURL,
  photoTypes,
  photoHint,
  type PhotoProgress,
} from "./photo";
import {
  useEffectEvent,
  useCallback,
  useState,
  useEffect,
  createContext,
  useContext,
  useRef,
} from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Link, useLocation, useNavigate } from "react-router-dom";
import {
  call,
  local,
  demo,
  sb,
  cats,
  upload,
  remove,
  type Data,
  type Item,
  type Deal,
  type Filter,
} from "./api";
import "@fontsource-variable/outfit";
import "@phosphor-icons/web/regular";
import { Town, distance } from "./Town";
import "./style.css";
import "./brand.css";
import { MemberProfile } from "./MemberProfile";
const qualities = ["Neu", "Wie neu", "Gut", "Gebraucht", "Reparaturbedürftig"];
const clear = { q: "", cat: "", mode: "", town: "", radius: "", quality: "" };
const zone = "Europe/Zurich";
const date = (v: string) =>
  new Date(v).toLocaleString("de-CH", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: zone,
  });
type Run = (op: string, p?: object, after?: (d: Data) => void) => Promise<void>;
const Context = createContext(
  {} as {
    data: Data;
    run: Run;
    fail: (s: string) => void;
    go: (s: string) => void;
    login: () => void;
    expandFeed: () => void;
  },
);
function useApp() {
  const app = useContext(Context),
    { me, people, items, prefs } = app.data;
  return {
    ...app,
    me,
    person: (id: string) => people.find((x) => x.id === id),
    item: (id: string) => items.find((x) => x.id === id),
    pref: (kind: string, key: string) =>
      prefs.find((x) => x.kind === kind && x.key === key),
  };
}
function icon(name: string) {
  if (name === "heart")
    return <i aria-hidden="true" className="ph basic-heart" />;
  return <i aria-hidden="true" className={"ph ph-" + name} />;
}
function Photo({
  path,
  title,
  preview,
}: {
  path: string;
  title: string;
  preview?: string;
}) {
  const { data } = useApp(),
    src = preview || data.media[path],
    n = Number(path?.slice(1));
  return path?.startsWith("#") ? (
    <span
      role="img"
      aria-label={title}
      className="photo"
      style={{
        backgroundPosition:
          ((n % 4) * 100) / 3 + "% " + Math.floor(n / 4) * 25 + "%",
      }}
    />
  ) : src ? (
    <img className="photo" src={src} alt={title} loading="lazy" />
  ) : (
    <span className="photo missing">{icon("image")} Foto fehlt</span>
  );
}
function options(list: string[]) {
  return list.map((x) => <option key={x}>{x}</option>);
}
function Heart({ id }: { id: string }) {
  const { me, pref, login, run } = useApp(),
    [saving, save] = useState(false),
    on = pref("heart", id);
  return (
    <button
      type="button"
      aria-label={on ? "Entfernen" : "Merken"}
      className={"heart " + (on ? "on" : "")}
      aria-pressed={!!on}
      disabled={saving}
      aria-busy={saving}
      onClick={async () => {
        if (!me) return login();
        save(true);
        try {
          await run("pref", {
            kind: "heart",
            _compact: true,
            key: id,
            val: on ? undefined : true,
          });
        } finally {
          save(false);
        }
      }}
    >
      {icon("heart")}
    </button>
  );
}
function Grid({
  list,
  town = "",
  hint = "",
}: {
  list: Item[];
  town?: string;
  hint?: string;
}) {
  return list.length ? (
    <div className="grid">
      {list.map((i) => (
        <article key={i.id}>
          <Link to={"/item/" + i.id}>
            <div className="card-photo">
              <Photo path={i.pics[0]} title={i.title} />
              <span className={"tag " + (i.gift ? "gift" : "")}>
                {icon(i.gift ? "gift" : "repeat")}
                {i.gift ? "Gratis" : "Tauschen"}
              </span>
            </div>
            <strong>{i.title}</strong>
            <small>
              {icon("map-pin")}
              {i.town.slice(5)} ·{" "}
              {i.state === "Verfügbar" ? i.quality : i.state}
              {town && Number.isFinite(distance(town, i.town))
                ? " · ca. " + distance(town, i.town).toFixed(1) + " km"
                : ""}
            </small>
            {hint && score(i, hint) > 0 && (
              <small>Passt zu deinem Interesse an {match(i, hint)}</small>
            )}
          </Link>
          <Heart id={i.id} />
        </article>
      ))}
    </div>
  ) : (
    <p>
      Noch keine Artikel. <Link to="/">Zum Marktplatz</Link>
    </p>
  );
}
function match(i: Item, h: string) {
  return h
    .split(/[, ]+/)
    .find(
      (w) =>
        w.length > 2 &&
        !["und", "oder"].includes(w) &&
        (i.title + " " + i.body + " " + i.category)
          .toLowerCase()
          .includes(w.toLowerCase()),
    );
}
function score(i: Item, h: string) {
  return Number(!!match(i, h));
}
function jumpToMarket() {
  const section = document.getElementById("angebote");
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({
    block: "start",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
}
const showHero = import.meta.env.VITE_SHOW_HERO !== "false";
function Hero({ browse }: { browse: (gift: boolean) => void }) {
  const { data } = useApp();
  const [gift, mode] = useState(false),
    [slide, move] = useState(0);
  const examples = gift
    ? [
        ["#1", "Babykleider"],
        ["#4", "Holzspielzeug"],
        ["#14", "Keramiktassen"],
      ]
    : [
        ["#0", "Wanderrucksack"],
        ["#10", "Analogkamera"],
        ["#3", "Laufrad"],
      ];
  const [image, caption] = examples[slide];
  const hasGifts = data.items.some((i) => i.state === "Verfügbar" && i.gift);
  const benefits = gift
    ? [
        "Gib weiter, was du nicht mehr brauchst",
        "Verschenke ohne Gegenleistung",
        "Wähle selbst, wer deinen Artikel bekommt",
      ]
    : [
        "Finde Angebote in deiner Nähe",
        "Tausche einen oder mehrere Artikel auf einmal",
        "Vereinbare die Übergabe direkt im Chat",
      ];
  return (
    <div className="intro">
      <div className="pitch">
        <div className="modes">
          {["Tauschen", "Verschenken"].map((label, j) => (
            <button
              key={label}
              type="button"
              aria-pressed={gift === (j === 1)}
              onClick={() => {
                mode(j === 1);
                move(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <h1>
          {gift ? (
            <>
              Mach anderen
              <br />
              <em>eine Freude.</em>
            </>
          ) : (
            <>
              Gib Dingen ein
              <br />
              <em>zweites Leben.</em>
            </>
          )}
        </h1>
        <ul>
          {benefits.map((point) => (
            <li key={point}>
              {icon("check")}
              {point}
            </li>
          ))}
        </ul>
        {!gift || hasGifts ? (
          <button type="button" className="action" onClick={() => browse(gift)}>
            {icon("sparkle")}
            {gift ? "Gratisangebote ansehen" : "Angebote entdecken"}
          </button>
        ) : (
          <Link className="action" to="/edit">
            {icon("plus")}Artikel einstellen
          </Link>
        )}
      </div>
      <div className="spotlight">
        <Link
          className="feature-link"
          to="/help"
          aria-label={"So funktioniert’s · Beispiel " + caption}
        >
          <Photo path={image} title={"Beispielbild · " + caption} />
          <span className="byline">
            <span className="avatar">{icon(gift ? "gift" : "repeat")}</span>
            <span>So geht’s</span>
          </span>
        </Link>
        <div className="slide-controls">
          {[-1, 1].map((dir) => (
            <button
              type="button"
              aria-label={
                dir === 1 ? "Nächstes Beispiel" : "Vorheriges Beispiel"
              }
              key={dir}
              onClick={() =>
                move((slide + dir + examples.length) % examples.length)
              }
            >
              {icon(dir === 1 ? "arrow-right" : "arrow-left")}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
function Feed({ filter, set }: { filter: Filter; set: (v: Filter) => void }) {
  const { data, me, person, run, login, expandFeed } = useApp(),
    [open, toggle] = useState(false),
    [sort, order] = useState("Neueste"),
    [limit, more] = useState(Number(sessionStorage.limit) || 12);
  const h = [
    person(me)?.interests,
    ...data.items.filter((i) => i.owner === me).map((i) => i.wish),
  ].join(",");
  const f = filter;
  const extra = cats.filter((_, j) => ![0, 1, 8, 4].includes(j));
  const list = data.items.filter(
    (i) =>
      i.owner !== me &&
      i.state === "Verfügbar" &&
      (!f.cat || f.cat === i.category) &&
      (!f.mode || f.mode === (i.gift ? "Gratis" : "Tauschen")) &&
      (!f.quality || f.quality === i.quality) &&
      (!f.town || distance(i.town, f.town) <= Number(f.radius)) &&
      (i.title + " " + i.body).toLowerCase().includes(f.q.toLowerCase()),
  );
  if (sort === "Für dich") list.sort((a, b) => score(b, h) - score(a, h));
  if (sort === "In der Nähe" && f.town)
    list.sort((a, b) => distance(a.town, f.town) - distance(b.town, f.town));
  const field = (k: keyof Filter, label: string, values: string[]) => (
    <label>
      {label}
      <select
        value={f[k]}
        onChange={(e) =>
          set({
            ...f,
            [k]: e.target.value,
          })
        }
      >
        <option value="">{k === "radius" ? "Nur dieser Ort" : "Alle"}</option>
        {options(values)}
      </select>
    </label>
  );
  return (
    <>
      {showHero && (
        <Hero
          browse={(gift) => {
            set({ ...clear, mode: gift ? "Gratis" : "" });
            requestAnimationFrame(jumpToMarket);
          }}
        />
      )}
      <div className="discovery" id="angebote" tabIndex={-1}>
        {showHero ? <h2>Entdecken</h2> : <h1>Entdecken</h1>}
        <div className="tools">
          <label className="search">
            {icon("magnifying-glass")}
            <input
              type="search"
              aria-label="Suche"
              placeholder="Was suchst du?"
              value={f.q}
              onChange={(e) => set({ ...f, q: e.target.value })}
            />
          </label>
          <button
            className="location"
            type="button"
            aria-expanded={open}
            onClick={() => {
              toggle(true);
              requestAnimationFrame(() =>
                document
                  .querySelector<HTMLInputElement>(".panel .town input")
                  ?.focus(),
              );
            }}
          >
            {icon("map-pin")}
            <span>
              {f.town
                ? f.town.slice(5) + (f.radius ? " · " + f.radius + " km" : "")
                : "Alle Orte"}
            </span>
            {icon("caret-down")}
          </button>
          <button
            type="button"
            className="filter-toggle"
            aria-expanded={open}
            aria-label="Filter"
            onClick={() => toggle(!open)}
          >
            {icon("sliders-horizontal")}Filter
          </button>
        </div>
        <fieldset className="cats" aria-label="Kategorien">
          {["", cats[0], cats[1], cats[8], cats[4]].map((c) => (
            <button
              type="button"
              key={c}
              aria-pressed={c === f.cat}
              className={c === f.cat ? "active" : ""}
              onClick={() => set({ ...f, cat: c })}
            >
              {c || "Alle"}
            </button>
          ))}
          <select
            aria-label="Weitere Kategorien"
            value={extra.includes(f.cat) ? f.cat : ""}
            className={extra.includes(f.cat) ? "active" : ""}
            onChange={(e) => set({ ...f, cat: e.target.value })}
          >
            <option value="">Weitere</option>
            {options(extra)}
          </select>
        </fieldset>
      </div>
      {Object.values(f).some(Boolean) && (
        <small className="result-count" role="status">
          {list.length} {list.length === 1 ? "Angebot" : "Angebote"}
        </small>
      )}
      {open && (
        <div className="panel row">
          <label>
            Sortierung{" "}
            <select
              aria-label="Sortierung"
              value={sort}
              onChange={(e) => {
                order(e.target.value);
                expandFeed();
              }}
            >
              {options([
                "Neueste",
                ...(f.town ? ["In der Nähe"] : []),
                ...(h.replaceAll(",", "") ? ["Für dich"] : []),
              ])}
            </select>
          </label>
          {field("mode", "Angebotsart", ["Gratis", "Tauschen"])}
          {field("quality", "Zustand", qualities)}
          <Town
            filter
            value={f.town}
            onSelect={(town) =>
              set({ ...f, town, radius: town ? f.radius : "" })
            }
          />
          {f.town && field("radius", "Umkreis in km", ["5", "10", "25", "50"])}
          <button
            type="button"
            onClick={() => {
              if (!me) return login();
              const key = prompt("Name des Suchauftrags");
              if (key) run("pref", { kind: "search", key, val: f });
            }}
          >
            Suche speichern
          </button>
        </div>
      )}
      {Object.values(f).some(Boolean) && (
        <div className="row chips">
          {Object.entries(f).map(
            ([k, v]) =>
              v && (
                <button
                  type="button"
                  key={k}
                  onClick={() =>
                    set({
                      ...f,
                      [k]: "",
                      ...(k === "town" ? { radius: "" } : {}),
                    })
                  }
                >
                  {v}
                  {k === "radius" ? " km" : ""} ×
                </button>
              ),
          )}
          <button type="button" onClick={() => set(clear)}>
            Alle zurücksetzen
          </button>
        </div>
      )}
      {list.length ? (
        <Grid
          list={list.slice(0, limit)}
          town={f.town}
          hint={sort === "Für dich" ? h : ""}
        />
      ) : data.more ? null : (
        <h3>
          Keine Treffer. Erweitere den Umkreis oder entferne einen Filter.
        </h3>
      )}
      {(limit < list.length || data.more) && (
        <button
          type="button"
          className="primary"
          onClick={() => {
            sessionStorage.limit = limit + 12;
            if (limit + 12 > list.length && data.more) expandFeed();
            more(limit + 12);
          }}
        >
          Mehr laden
        </button>
      )}
    </>
  );
}
function shareProfile(id: string) {
  shareUrl("#/user/" + id);
}
function share() {
  shareUrl(location.hash);
}
function shareUrl(hash: string) {
  const url = location.origin + location.pathname + hash;
  if (navigator.share) navigator.share({ url }).catch(() => {});
  else
    navigator.clipboard.writeText(url).then(
      () => alert("Link kopiert"),
      () => prompt("Link kopieren", url),
    );
}
function Report({ subject }: { subject: string }) {
  const { me, run, login } = useApp();
  return (
    <button
      type="button"
      onClick={() => {
        if (!me) return login();
        const body = prompt("Was ist passiert?");
        if (body)
          run("report", { subject, body }, () => alert("Meldung gespeichert"));
      }}
    >
      {icon("flag")}Melden
    </button>
  );
}
function rating(data: Data, id: string) {
  const r = data.reviews.filter((x) => x.target === id);
  return r.length
    ? "★ " +
        (r.reduce((a, b) => a + b.stars, 0) / r.length).toFixed(1) +
        " (" +
        r.length +
        ")"
    : "Noch keine Bewertungen";
}
function Gallery({ item, zoom }: { item: Item; zoom: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  function move(step: number) {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const count = item.pics.length;
    const current = Math.round(el.scrollLeft / el.clientWidth);
    const index = (current + step + count) % count;
    el.scrollTo({
      left: index * el.clientWidth,
      behavior: Math.abs(index - current) > 1 ? "instant" : "auto",
    });
  }
  return (
    <div
      className="gallery-frame"
      role="group"
      aria-label="Angebotsbilder"
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          move(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <div className="gallery" ref={track}>
        {item.pics.map((p, index) => (
          <button
            type="button"
            key={p}
            aria-label={
              item.pics.length > 1
                ? "Foto " +
                  (index + 1) +
                  " von " +
                  item.pics.length +
                  " vergrössern"
                : "Foto vergrössern"
            }
            onClick={zoom}
          >
            <Photo path={p} title={item.title} />
          </button>
        ))}
      </div>
      {item.pics.length > 1 &&
        [-1, 1].map((step) => (
          <button
            type="button"
            key={step}
            className="gallery-arrow"
            aria-label={step === 1 ? "Nächstes Bild" : "Vorheriges Bild"}
            onClick={() => move(step)}
          >
            {icon(step === 1 ? "caret-right" : "caret-left")}
          </button>
        ))}
    </div>
  );
}
function Detail({ i }: { i: Item }) {
  const { me, data, person, run, go, login } = useApp(),
    [ask, set] = useState(false),
    [question, write] = useState(false),
    dialog = useRef<HTMLDialogElement>(null);
  const mine = i.owner === me,
    active = data.deals.filter((x) => x.item === i.id && x.a === me),
    q = chatWith(data, i.owner),
    deal = active.find((d) =>
      [
        "Offen",
        "Änderung",
        "Vorschlag",
        "Match bestätigt",
        "Übergabe ausstehend",
      ].includes(d.state),
    ),
    can =
      i.gift ||
      data.items.some(
        (x) => x.owner === me && !x.gift && x.state === "Verfügbar",
      );
  return (
    <div className="detail">
      <Gallery key={i.id} item={i} zoom={() => dialog.current?.showModal()} />
      <dialog ref={dialog}>
        <button type="button" onClick={() => dialog.current?.close()}>
          Schliessen
        </button>
        {i.pics.map((p) => (
          <Photo key={p} path={p} title={i.title} />
        ))}
      </dialog>
      <section>
        <div className="row">
          <b className="pill">{i.gift ? "Gratis" : "Tauschen"}</b>
          <small>{i.state}</small>
          <span className="space" />
          <button type="button" aria-label="Teilen" onClick={share}>
            {icon("share-fat")}
          </button>
          <Heart id={i.id} />
        </div>
        <h1>{i.title}</h1>
        <small>
          {i.quality} · {i.town} · {i.delivery}
        </small>
        <Link className="person" to={"/user/" + i.owner}>
          <Avatar id={i.owner} />
          <div>
            <b>{person(i.owner)?.name}</b>
            <small>{rating(data, i.owner)}</small>
          </div>
          {icon("caret-right")}
        </Link>
        {mine ? (
          <Manage i={i} />
        ) : deal ? (
          <Link className="primary" to={"/deal/" + deal.id}>
            {deal.state} · Öffnen
          </Link>
        ) : (
          i.state === "Verfügbar" && (
            <button
              type="button"
              className="primary"
              onClick={() => (me ? set(!ask) : login())}
            >
              {i.gift ? "Gratis anfragen" : "Tausch anfragen"}
              {icon("arrow-right")}
            </button>
          )
        )}
        {ask && (
          <div className="panel">
            {i.gift
              ? "Du sagst die Übernahme bei Auswahl verbindlich zu. Bis dahin kannst du zurückziehen."
              : person(i.owner)?.name +
                " wählt aus deinen Tauschartikeln. Du bestätigst das Paket erst danach."}
            {can ? (
              <button
                type="button"
                className="primary"
                onClick={() =>
                  run("ask", { id: i.id, rev: i.rev }, (d) =>
                    go("/deal/" + d.result),
                  )
                }
              >
                Anfrage senden
              </button>
            ) : (
              <Link className="primary" to={"/edit/back/" + i.id}>
                Ersten Artikel einstellen
              </Link>
            )}
          </div>
        )}
        {!mine && i.state === "Verfügbar" && (
          <button
            type="button"
            className="wide"
            onClick={() =>
              !me
                ? login()
                : q
                  ? go("/deal/" + q.id + "?item=" + encodeURIComponent(i.id))
                  : write(!question)
            }
          >
            {icon("chat-circle")}Nachricht senden
          </button>
        )}
        {question && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(
                "question",
                {
                  id: i.id,
                  rev: i.rev,
                  body: new FormData(e.currentTarget).get("body"),
                },
                (d) => go("/deal/" + d.result),
              );
            }}
          >
            <textarea
              aria-label="Rückfrage"
              name="body"
              required
              maxLength={1200}
            />
            <button type="submit">Senden</button>
          </form>
        )}
        <h3>{i.category}</h3>
        <p>{i.body}</p>
        {i.wish && <p>Tauschwunsch · {i.wish}</p>}
        <Report subject={i.id} />
      </section>
    </div>
  );
}
function Manage({ i }: { i: Item }) {
  const { run, go } = useApp();
  const [changing, setChanging] = useState(false);
  return ["Verfügbar", "Pausiert"].includes(i.state) ? (
    <div className="row">
      <Link to={"/edit/" + i.id}>Bearbeiten</Link>
      <button
        type="button"
        disabled={changing}
        onClick={async () => {
          setChanging(true);
          try {
            await run(i.state === "Pausiert" ? "resume" : "pause", i);
          } finally {
            setChanging(false);
          }
        }}
      >
        {i.state === "Pausiert" ? "Veröffentlichen" : "Pausieren"}
      </button>
      <button
        type="button"
        disabled={changing}
        onClick={() =>
          confirm("Inserat löschen?") &&
          run("delete", i, () => {
            go("/profile");
            i.pics.forEach(remove);
          })
        }
      >
        Löschen
      </button>
    </div>
  ) : (
    <Link to="/chats">Zum Chat</Link>
  );
}
function Avatar({ id }: { id: string }) {
  const { person } = useApp(),
    p = person(id);
  return (
    <span className="avatar">
      {p?.avatar ? <Photo path={p.avatar} title={p.name} /> : p?.name[0]}
    </span>
  );
}
// A question starts a chat. Other trade events belong to the bell.
function splitNotifications(data: Data) {
  const questions = new Set(
    data.deals
      .filter((d) => d.state === "Rückfrage")
      .map((d) => "/deal/" + d.id),
  );
  const unreadChats = new Map<string, number>();
  const inbox = data.alerts.filter((alert) => {
    if (!alert.link.startsWith("/deal/")) return false;
    if (
      !questions.has(alert.link) &&
      !alert.body.startsWith("Neue Nachricht · ")
    )
      return true;
    if (!alert.seen)
      unreadChats.set(alert.link, (unreadChats.get(alert.link) ?? 0) + 1);
    return false;
  });
  return { inbox, unreadChats };
}

// Keep transaction actions tied to their original deal. Only group the chat.
function conversations(deals: Data["deals"]) {
  const byPair = new Map<string, Data["deals"][number]>();
  const ids = new Map<string, string>();
  const priority = (state: string) => {
    if (["Match bestätigt", "Übergabe ausstehend"].includes(state)) return 3;
    if (state === "Rückfrage") return 2;
    if (["Storniert", "Abgeschlossen"].includes(state)) return 1;
    return 0;
  };
  const key = (d: Data["deals"][number]) => [d.a, d.b].sort().join("/");
  for (const d of deals) {
    if (!priority(d.state)) continue;
    const prev = byPair.get(key(d));
    if (!prev || priority(d.state) > priority(prev.state))
      byPair.set(key(d), d);
  }
  for (const d of deals) {
    if (priority(d.state)) ids.set(d.id, byPair.get(key(d))?.id ?? d.id);
  }
  return ids;
}

function normalLink(deals: Deal[], anchor: Deal) {
  const direct = deals.find(
    (t) =>
      !t.item &&
      t.state === "Rückfrage" &&
      ((t.a === anchor.a && t.b === anchor.b) ||
        (t.b === anchor.a && t.a === anchor.b)),
  );
  return direct ? "/deal/" + direct.id : "/deal/" + anchor.id + "?normal";
}

function chatWith(data: Data, member: string) {
  const ids = conversations(data.deals);
  return data.deals.find(
    (d) => ids.get(d.id) === d.id && (d.a === member || d.b === member),
  );
}

function Chats({
  unread,
  remove,
  hiddenIds,
}: {
  hiddenIds: Set<string>;
  unread: Map<string, number>;
  remove: (id: string) => void;
}) {
  const { data, me, person } = useApp();
  const start = useRef<{ x: number; y: number; id: string } | null>(null);
  const [drag, setDrag] = useState({ id: "", distance: 0 });
  function resetSwipe() {
    start.current = null;
    setDrag({ id: "", distance: 0 });
  }
  const latest = new Map<string, Deal>();
  const incoming = new Map<string, Deal>();
  const { unreadChats } = splitNotifications(data);
  const representatives = conversations(data.deals);
  for (const deal of data.deals) {
    const key = representatives.get(deal.id);
    if (key && !incoming.has(key) && unreadChats.has("/deal/" + deal.id))
      incoming.set(key, deal);
    if (key && !latest.has(key)) latest.set(key, deal);
  }
  const chats = data.deals
    .filter(
      (d) =>
        !hiddenIds.has(d.id) &&
        [
          "Match bestätigt",
          "Übergabe ausstehend",
          "Abgeschlossen",
          "Storniert",
          "Rückfrage",
        ].includes(d.state),
    )
    .sort(
      (a, b) =>
        Date.parse(latest.get(b.id)?.changed ?? b.changed) -
        Date.parse(latest.get(a.id)?.changed ?? a.changed),
    );
  return (
    <section className="mail">
      <h1>Chats</h1>
      {!chats.length && (
        <p>
          Noch keine Chats. Öffne ein Inserat und wähle «Nachricht senden». Nach
          einem bestätigten Tausch findest du hier auch den Chat zur Übergabe.
        </p>
      )}
      {!!chats.length && (
        <small className="swipe-tip">Zum Löschen nach links wischen.</small>
      )}
      {chats.map((d) => {
        const other = me === d.a ? d.b : d.a;
        const link = "/deal/" + d.id;
        const count = unread.get(link);
        const recent =
          (count ? incoming.get(d.id) : undefined) ?? latest.get(d.id) ?? d;
        function confirmRemoval() {
          if (
            window.confirm(
              "Gesamten Chat mit «" +
                (person(other)?.name ?? "dieser Person") +
                "» in diesem Browser löschen? Vereinbarungen und Bewertungen bleiben erhalten. Die andere Person sieht den Verlauf weiterhin. Bei einer neuen Nachricht erscheint der Chat wieder.",
            )
          )
            remove(d.id);
        }
        return (
          <div
            className="chat-row"
            key={d.id}
            onTouchStart={(e) => {
              if (e.touches.length !== 1) return resetSwipe();
              const t = e.touches[0];
              start.current = { x: t.clientX, y: t.clientY, id: d.id };
            }}
            onTouchMove={(e) => {
              const origin = start.current;
              if (!origin || origin.id !== d.id) return;
              const t = e.touches[0];
              const dx = origin.x - t.clientX;
              if (Math.abs(t.clientY - origin.y) > Math.max(10, dx * 0.65))
                return resetSwipe();
              setDrag({ id: d.id, distance: Math.min(110, Math.max(0, dx)) });
            }}
            onTouchCancel={resetSwipe}
            onTouchEnd={(e) => {
              const origin = start.current;
              resetSwipe();
              if (!origin || origin.id !== d.id) return;
              const t = e.changedTouches[0];
              const dx = origin.x - t.clientX;
              if (dx >= 72 && Math.abs(t.clientY - origin.y) < dx * 0.65) {
                e.preventDefault();
                confirmRemoval();
              }
            }}
          >
            <Link
              className="person"
              to={"/deal/" + recent.id}
              style={
                drag.id === d.id
                  ? { transform: "translateX(-" + drag.distance + "px)" }
                  : undefined
              }
            >
              <Avatar id={other} />
              <div>
                <b>{person(other)?.name}</b>
                <span>{recent.title}</span>
                <small>
                  {recent.item && recent.state + " · "}
                  {date(recent.changed)}
                </small>
              </div>
              {!!count && (
                <strong className="chat-count" title={count + " ungelesen"}>
                  {count}
                </strong>
              )}
              {icon("caret-right")}
            </Link>

            <button
              type="button"
              className="delete-chat"
              aria-label={"Chat löschen – " + d.title}
              title="Chat löschen"
              onClick={confirmRemoval}
            >
              {icon("trash")}
            </button>
          </div>
        );
      })}
    </section>
  );
}

function Inbox({ alerts }: { alerts: Data["alerts"] }) {
  const { data, me, person, run } = useApp();
  const trades = new Map(data.deals.map((d) => ["/deal/" + d.id, d]));
  return (
    <section className="mail">
      <h1>Postfach</h1>
      {!alerts.length && (
        <p>
          Noch keine Anfragen. Wenn jemand deinen Artikel möchte oder dir einen
          Tausch vorschlägt, erscheint die Anfrage hier.
        </p>
      )}
      {alerts.map((alert) => {
        const deal = trades.get(alert.link);
        const other = deal && (me === deal.a ? deal.b : deal.a);
        const sender = other && person(other)?.name;
        const event =
          deal && alert.body.endsWith(" · " + deal.title)
            ? alert.body.slice(0, -deal.title.length - 3)
            : "";
        const revision =
          event === "Änderung" && deal?.state === "Änderung" && deal.b === me;
        const description = revision
          ? "Änderungswunsch von " + (sender || "einem Mitglied")
          : event
            ? (event === "Vorschlag" ? "Tauschvorschlag" : event) +
              (sender ? " · " + sender : "")
            : deal &&
                alert.body.endsWith(" interessiert sich für " + deal.title)
              ? (deal.gift ? "Gratisanfrage" : "Tauschanfrage") +
                " von " +
                (sender || "einem Mitglied")
              : alert.body;
        return (
          <Link
            className="person"
            key={alert.id}
            to={alert.link}
            onClick={() => {
              if (!alert.seen && !deal) run("seen", { link: alert.link });
            }}
          >
            {other ? (
              <Avatar id={other} />
            ) : (
              <span className="avatar">{icon("bell")}</span>
            )}
            <div>
              {deal && <b>{deal.title}</b>}
              <span>{description}</span>
              {revision && deal.change_reason && (
                <small className="reason-note">{deal.change_reason}</small>
              )}
            </div>
            {!alert.seen && (
              <span className="unread-dot" role="img" aria-label="Ungelesen" />
            )}
            {icon("caret-right")}
          </Link>
        );
      })}
    </section>
  );
}
function RequestStatus({ d, withdraw }: { d: Deal; withdraw: () => void }) {
  const { item, person } = useApp();
  const listing = d.item ? item(d.item) : undefined;
  const name = person(d.b)?.name || "Das Mitglied";
  const revision = d.state === "Änderung";
  return (
    <section className="trade request-status">
      <h1>{d.gift ? "Gratisanfrage" : "Tauschanfrage"}</h1>
      <div className="request-item">
        {listing && <Photo path={listing.pics[0]} title={listing.title} />}
        <div>
          <strong>{d.title}</strong>
          <span>
            <Link to={"/user/" + d.b}>{name}</Link>
            {listing?.town && " · " + listing.town}
          </span>
        </div>
      </div>
      <ol className="request-steps">
        <li>
          <span>{icon("check")}</span>
          <div>
            <b>{revision ? "Änderung angefragt" : "Anfrage gesendet"}</b>
            <small>{date(d.changed)}</small>
          </div>
        </li>
        <li aria-current="step">
          <span>{icon("clock")}</span>
          <div>
            <b>Antwort ausstehend</b>
            <small>
              {name} prüft{" "}
              {revision ? "deinen Änderungswunsch" : "deine Anfrage"}.
            </small>
            {revision && d.change_reason && (
              <p className="reason-note">{d.change_reason}</p>
            )}
          </div>
        </li>
        <li>
          <span />
          <b>Übergabe planen</b>
        </li>
      </ol>
      <button type="button" className="withdraw-request" onClick={withdraw}>
        Anfrage zurückziehen
      </button>
      <Report subject={d.id} />
    </section>
  );
}
function ChangeRequest({ submit }: { submit: (reason: string) => void }) {
  const [reason, setReason] = useState<string | null>(null);
  if (reason === null)
    return (
      <button type="button" onClick={() => setReason("")}>
        Änderung erbitten
      </button>
    );
  return (
    <form
      className="change-request"
      onSubmit={(e) => {
        e.preventDefault();
        submit(reason.trim());
      }}
    >
      <label>
        Was möchtest du ändern? (optional)
        <textarea
          maxLength={500}
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Zum Beispiel: Könntest du statt des Buchs die Lampe auswählen?"
        />
      </label>
      <small>{reason.length}/500</small>
      <button type="submit" className="primary">
        Änderungswunsch senden
      </button>
      <button type="button" onClick={() => setReason(null)}>
        Abbrechen
      </button>
    </form>
  );
}
function MeetingMap({ place }: { place: string }) {
  const pin = (
    <div className="meeting-map" aria-hidden="true">
      {icon("map-pin")}
    </div>
  );
  return place.trim() ? (
    <a
      className="map-link"
      href={
        "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(place.trim())
      }
      target="_blank"
      rel="noreferrer"
      aria-label={"In Google Maps öffnen: " + place}
    >
      {pin}
      <span>Google Maps öffnen {icon("arrow-up-right")}</span>
    </a>
  ) : (
    pin
  );
}

function Trade({ d }: { d: Deal }) {
  const { me, data, item, person, run, go } = useApp(),
    [editingRevision, editRevision] = useState(false),
    [chosen, choose] = useState<string[]>([]),
    [body, type] = useState(""),
    [planning, plan] = useState(false),
    [place, setPlace] = useState("");
  const groups = conversations(data.deals);
  const params = new URLSearchParams(useLocation().search);
  const requested = params.get("item");
  const a = me === d.a,
    other = a ? d.b : d.a,
    context = requested ? item(requested) : undefined,
    question =
      context && context.owner === other && context.state === "Verfügbar"
        ? context
        : null,
    normal =
      d.state === "Rückfrage" ||
      ((params.has("normal") || !!question) && groups.has(d.id)),
    s = normal ? "Rückfrage" : d.state,
    pending = ["Offen", "Änderung"].includes(s),
    pick = !a && pending && !d.gift,
    revision = pick && s === "Änderung",
    match = ["Match bestätigt", "Übergabe ausstehend"].includes(s),
    chat =
      match || s === "Rückfrage" || s === "Abgeschlossen" || s === "Storniert",
    m = normal ? null : d.meet;
  const available = data.items
    .filter((x) => x.owner === d.a && !x.gift && x.state === "Verfügbar")
    .sort(
      (x, y) =>
        Number(!["Bücher", "Spielzeug"].includes(x.category)) -
        Number(!["Bücher", "Spielzeug"].includes(y.category)),
    );
  const send = (op: string, p: object = {}) =>
    run(op, { id: d.id, v: d.v, ...p }, () => {
      if (op === "send") type("");
      if (op === "plan") plan(false);
    });
  function row(id: string, select = false) {
    const i = item(id),
      on = chosen.includes(id);
    const inner = (
      <>
        {i && <Photo path={i.pics[0]} title={i.title} />}
        <b>{i?.title || "Artikel nicht mehr verfügbar"}</b>
        {select && <span className="check">{on ? "✓" : "+"}</span>}
      </>
    );
    return select ? (
      <button
        type="button"
        key={id}
        aria-pressed={on}
        className={"mini " + (on ? "checked" : "")}
        onClick={() =>
          choose(on ? chosen.filter((x) => x !== id) : [...chosen, id])
        }
      >
        {inner}
      </button>
    ) : (
      <div key={id} className="mini">
        {inner}
      </div>
    );
  }
  const primary = groups.get(d.id);
  const related = data.deals.filter(
    (t) => primary && groups.get(t.id) === primary,
  );
  const topics = related.filter((t) => t.item && t.state !== "Rückfrage");
  const listing = question || (!normal && d.item ? item(d.item) : null);
  const subjects = new Map(
    related.filter((t) => t.state === "Rückfrage").map((t) => [t.id, t]),
  );
  const msgs = data.messages.filter((x) =>
      normal
        ? subjects.has(x.deal)
        : x.deal === d.id ||
          (!!d.item && subjects.get(x.deal)?.item === d.item),
    ),
    log = useRef<HTMLDivElement>(null);
  const last = msgs.at(-1)?.id;
  const unseen = splitNotifications(data).unreadChats;
  const normalUnread = [...subjects.keys()].some((id) =>
    unseen.has("/deal/" + id),
  );
  useEffect(() => {
    if (last && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [last]);
  if (pending && a)
    return <RequestStatus d={d} withdraw={() => send("withdraw")} />;
  return (
    <section className={chat ? "trade conversation" : "trade"}>
      {chat ? (
        <>
          <div className="chat-head">
            <Link to={"/user/" + other}>
              <Avatar id={other} />
            </Link>
            <div>
              <Link to={"/user/" + other}>{person(other)?.name}</Link>
              <h1>{normal ? "Normaler Chat" : s}</h1>
            </div>
          </div>
          <label className="deal-switch">
            Chatverlauf
            <select
              value={normal ? "" : d.id}
              onChange={(e) =>
                go(
                  e.target.value
                    ? "/deal/" + e.target.value
                    : normalLink(related, d),
                )
              }
            >
              <option value="">
                Normaler Chat{normalUnread ? " · ungelesen" : ""}
              </option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {unseen.has("/deal/" + t.id) ? "Neu · " : ""}
                  {t.title} · {t.state} · {date(t.changed)}
                </option>
              ))}
            </select>
          </label>
          {listing && (
            <div className="swap-strip">
              <div>
                <Photo path={listing.pics[0]} title={listing.title} />
                <b>{listing.title}</b>
              </div>
              {!question && d.bundle.length > 0 && (
                <>
                  {icon("arrows-left-right")}
                  <div>
                    {d.bundle.map((id) => {
                      const product = item(id);
                      return product ? (
                        <Photo
                          key={id}
                          path={product.pics[0]}
                          title={product.title}
                        />
                      ) : null;
                    })}
                    <b>
                      {d.bundle
                        .map((id) => item(id)?.title)
                        .filter(Boolean)
                        .join(", ")}
                    </b>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <small>
            <Link to={"/user/" + other}>{person(other)?.name}</Link> ·{" "}
            {d.item ? (d.gift ? "Gratis" : "Tausch") : "Direktchat"} ·{" "}
            {date(d.changed)}
          </small>
          <h1>
            {!d.item
              ? person(other)?.name
              : revision
                ? "Änderungswunsch von " + person(other)?.name
                : pick
                  ? "Anfrage von " + person(other)?.name
                  : s === "Vorschlag"
                    ? "Tauschvorschlag"
                    : s}
          </h1>
        </>
      )}
      {chat ? null : pick ? (
        <>
          {revision && (
            <div className="revision-message" role="status">
              <b>{d.title}</b>
              <p className="reason-note">
                {d.change_reason ||
                  "Bitte stelle einen neuen Vorschlag zusammen."}
              </p>
            </div>
          )}
          {revision && !editingRevision ? (
            <button
              type="button"
              className="primary"
              onClick={() => editRevision(true)}
            >
              Vorschlag anpassen
            </button>
          ) : (
            <>
              <b>Du gibst 1 Artikel</b>
              {d.item && row(d.item)}
              <h3>Du bekommst {chosen.length} Artikel</h3>
              <div className="choices">
                {available.map((i) => row(i.id, true))}
              </div>
              <button
                type="button"
                className="primary"
                disabled={!chosen.length}
                onClick={() =>
                  send("offer", {
                    bundle: chosen,
                    versions: Object.fromEntries(
                      available.map((x) => [x.id, x.rev]),
                    ),
                  })
                }
              >
                {revision
                  ? "Neuen Vorschlag senden"
                  : "Verbindlichen Vorschlag senden"}
              </button>
            </>
          )}
        </>
      ) : s === "Vorschlag" ? (
        <>
          <h3>{a ? "Du bekommst" : "Du gibst"}</h3>
          {d.item && row(d.item)}
          <h3>
            {a ? "Du gibst" : "Du bekommst"} · {d.bundle.length} Artikel
          </h3>
          {d.bundle.map((x) => row(x))}
          {a ? (
            <>
              <button
                type="button"
                className="primary"
                onClick={() => send("accept")}
              >
                Tausch bestätigen
              </button>
              <ChangeRequest
                key={d.id}
                submit={(reason) => send("change", { reason })}
              />
            </>
          ) : (
            <p>Warte auf Bestätigung.</p>
          )}
        </>
      ) : (
        <>
          {d.item && <b>{d.title}</b>}
          {d.bundle.length > 0 && (
            <details>
              <summary>Gegen {d.bundle.length} Artikel</summary>
              {d.bundle.map((x) => row(x))}
            </details>
          )}
        </>
      )}

      {pending && !a && d.gift && (
        <button
          type="button"
          className="primary"
          onClick={() => send("accept")}
        >
          Person auswählen und verschenken
        </button>
      )}
      {(pending || s === "Vorschlag") && (
        <div className="row">
          {a && (
            <button type="button" onClick={() => send("withdraw")}>
              Zurückziehen
            </button>
          )}
          {(!a || s === "Vorschlag") && (
            <button type="button" onClick={() => send("reject")}>
              Ablehnen
            </button>
          )}
        </div>
      )}
      {(chat || msgs.length > 0) && (
        <div className="log" ref={log}>
          {msgs.map((x, j) => (
            <div key={x.id}>
              {date(x.stamp).split(",")[0] !==
                date(msgs[j - 1]?.stamp).split(",")[0] && (
                <center>{date(x.stamp).split(",")[0]}</center>
              )}
              {subjects.get(x.deal)?.item &&
                subjects.get(msgs[j - 1]?.deal)?.item !==
                  subjects.get(x.deal)?.item && (
                  <small className="chat-topic">
                    {subjects.get(x.deal)?.title}
                  </small>
                )}
              <p className={x.author === me ? "my" : ""}>
                {x.body}
                <small>{date(x.stamp).slice(-5)}</small>
              </p>
            </div>
          ))}
        </div>
      )}
      {m && !question && !planning && (
        <aside className="meeting">
          <MeetingMap place={m.place} />
          <b>
            {icon(m.ok ? "check-circle" : "clock")}
            {m.ok ? "Termin bestätigt" : "Terminvorschlag"}
          </b>
          <div>
            {icon("map-pin")}
            {m.place}
          </div>
          <div>
            {icon("calendar")}
            {new Date(m.time).toLocaleString("de-CH", {
              weekday: "short",
              day: "numeric",
              month: "numeric",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: zone,
            })}{" "}
            Uhr
          </div>
          {m.ok && match && (
            <button
              type="button"
              className="primary calendar-export"
              onClick={() => calendar(d.id, m.time, m.place)}
            >
              {icon("calendar")}In Kalender eintragen
            </button>
          )}
          {!m.ok && m.by !== me && s === "Match bestätigt" && (
            <button
              className="primary"
              type="button"
              onClick={() => send("agree")}
            >
              Termin bestätigen
            </button>
          )}
        </aside>
      )}
      {s === "Match bestätigt" && !question && (
        <>
          <button
            className="plan-toggle"
            type="button"
            onClick={() => {
              setPlace(m?.place ?? "");
              plan(!planning);
            }}
          >
            {icon("calendar")}
            {planning
              ? "Abbrechen"
              : m
                ? "Alternative vorschlagen"
                : "Treffpunkt vorschlagen"}
          </button>
          {planning && (
            <form
              className="meeting"
              onSubmit={(e) => {
                e.preventDefault();
                send("plan", Object.fromEntries(new FormData(e.currentTarget)));
              }}
            >
              <MeetingMap place={place} />
              <label>
                Treffpunkt
                <input
                  required
                  name="place"
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                  maxLength={120}
                  minLength={2}
                  placeholder="Wochenmarkt, Bahnhof oder Bibliothek"
                />
              </label>
              <label>
                Termin (Schweiz)
                <input required type="datetime-local" name="time" />
              </label>
              <button type="submit" className="primary">
                {icon("calendar")}Termin vorschlagen
              </button>
            </form>
          )}
        </>
      )}
      {chat && !normal && !match && (
        <button type="button" onClick={() => go(normalLink(related, d))}>
          Im normalen Chat schreiben
        </button>
      )}
      {(normal || match) && (
        <form
          className="compose"
          onSubmit={(e) => {
            e.preventDefault();
            if (!body.trim()) return;
            if (question) {
              const prior = related.find(
                (t) => t.item === question.id && t.state === "Rückfrage",
              );
              const done = (response: Data) => {
                type("");
                go("/deal/" + (prior?.id || response.result));
              };
              if (prior) run("send", { id: prior.id, body }, done);
              else
                run(
                  "question",
                  { id: question.id, rev: question.rev, body },
                  done,
                );
            } else if (
              normal &&
              (d.state !== "Rückfrage" || params.has("normal"))
            ) {
              run("direct", { id: other, body }, () => type(""));
            } else send("send", { body });
          }}
        >
          <input
            required
            placeholder="Nachricht schreiben"
            aria-label="Nachricht"
            value={body}
            maxLength={1200}
            onChange={(e) => type(e.target.value)}
          />
          <button type="submit" aria-label="Senden" className="active">
            {icon("paper-plane-tilt")}
          </button>
        </form>
      )}
      {match &&
        !question &&
        (d.first_by === me ? (
          <p>{person(other)?.name} muss noch bestätigen.</p>
        ) : (
          <button
            type="button"
            className="handover"
            onClick={() =>
              confirm("Artikel wirklich übergeben?") && send("done")
            }
          >
            Bestätige die Übergabe
          </button>
        ))}
      {s === "Match bestätigt" && !question && (
        <button
          type="button"
          onClick={() =>
            confirm("Match stornieren und alle Artikel freigeben?") &&
            send("cancel")
          }
        >
          Stornieren
        </button>
      )}
      {!question &&
        s === "Abgeschlossen" &&
        !data.reviews.some((x) => x.own === d.id) && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send("review", Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <label>
              Sterne
              <select name="stars">{options(["5", "4", "3", "2", "1"])}</select>
            </label>
            <textarea aria-label="Kommentar" name="body" maxLength={300} />
            <button type="submit">Bewerten</button>
          </form>
        )}
      <Report
        subject={normal ? related.find((t) => !t.item)?.id || other : d.id}
      />
    </section>
  );
}
function UploadStatus({ state }: { state: PhotoProgress | null }) {
  if (!state) return null;
  return (
    <div className="row" role="status">
      {state.preview && (
        <img
          className="photo"
          style={{ width: 76 }}
          src={state.preview}
          alt="Fotovorschau"
        />
      )}
      <div className="space">
        <div>
          {state.phase} · {state.percent} %
        </div>
        <progress
          style={{ width: "100%", accentColor: "var(--ink)" }}
          value={state.percent}
          max={100}
          aria-label="Fortschritt des Bilduploads"
        />
      </div>
    </div>
  );
}
function Editor({ id, back }: { id: string; back: string }) {
  const { me, item, pref, run, go, fail, person } = useApp(),
    old = item(id),
    draft = pref("draft", "current")?.val;
  const [x, set] = useState<Item>(
      old ||
        draft ||
        ({
          title: "",
          body: "",
          gift: false,
          town: person(me)?.town || "",
          quality: "Gut",
          category: cats[0],
          delivery: "Treffen",
          wish: "",
          pics: [] as string[],
        } as Item),
    ),
    [preview, show] = useState<{ src?: string } | null>(null),
    [previews, setPreviews] = useState<
      Record<string, { preview: string; blob: Blob }>
    >({}),
    [busy, status] = useState<PhotoProgress | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<number | null>(null);
  function movePhoto(from: number, to: number) {
    if (busy || from === to || !x.pics[from]) return;
    const pics = [...x.pics];
    const [photo] = pics.splice(from, 1);
    pics.splice(to, 0, photo);
    change({ pics });
  }
  const change = (p: Partial<Item>) => set({ ...x, ...p });
  const saveDraft = (v?: Item) =>
    run("pref", { kind: "draft", key: "current", val: v }, () =>
      go("/profile"),
    );
  if (id && id !== "back" && (!old || old.owner !== me))
    return <p>Inserat nicht verfügbar.</p>;
  return (
    <section>
      <h1>
        {preview
          ? "Vorschau"
          : old
            ? "Inserat bearbeiten"
            : "Artikel einstellen"}
      </h1>
      {preview ? (
        <>
          <Photo preview={preview.src} path={x.pics[0]} title={x.title} />
          <h2>{x.title}</h2>
          <p>
            {x.gift ? "Gratis" : "Tauschen"} · {x.town} · {x.quality}
          </p>
          <p>{x.body}</p>
          <p>
            {x.category} · {x.delivery} · {!x.gift && x.wish}
          </p>
          <button
            type="button"
            className="primary"
            onClick={() =>
              run("save", x, (d) => {
                const path = back ? "/item/" + back : "/item/" + d.result;
                old?.pics.filter((p) => !x.pics.includes(p)).forEach(remove);
                if (!old && draft)
                  setTimeout(
                    () =>
                      run("pref", { kind: "draft", key: "current" }, () =>
                        go(path),
                      ),
                    50,
                  );
                else go(path);
              })
            }
          >
            Veröffentlichen
          </button>
          <button type="button" onClick={() => show(null)}>
            Zurück
          </button>
        </>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            if (!x.pics.length) return fail("Wähle ein Foto.");
            const cover = previews[x.pics[0]];
            try {
              show({ src: cover ? await photoDataURL(cover.blob) : undefined });
            } catch {
              return fail("Die Fotovorschau konnte nicht geladen werden.");
            }
            window.scrollTo(0, 0);
          }}
        >
          <div className="photo-picker" role="group" aria-label="Fotos">
            <div className="photo-heading">
              <b>Fotos</b>
              <span aria-live="polite">{x.pics.length}/6</span>
            </div>
            <input
              hidden
              ref={picker}
              aria-label="Fotos auswählen"
              type="file"
              multiple
              accept={photoTypes}
              aria-describedby="photo-hint"
              disabled={!!busy || x.pics.length >= 6}
              onChange={async (e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                if (files.length + x.pics.length > 6)
                  return fail("Maximal sechs Fotos");
                fail("");
                const errors: string[] = [];
                try {
                  for (const [index, file] of files.entries()) {
                    try {
                      const { path, preview, blob } = await upload(
                        file,
                        me,
                        (s) =>
                          status({
                            ...s,
                            phase:
                              "Bild " +
                              (index + 1) +
                              " von " +
                              files.length +
                              " · " +
                              s.phase,
                          }),
                      );
                      setPreviews((prev) => ({
                        ...prev,
                        [path]: { preview, blob },
                      }));
                      set((prev) => ({ ...prev, pics: [...prev.pics, path] }));
                    } catch (err) {
                      errors.push(
                        "Bild " +
                          (index + 1) +
                          ": " +
                          (err instanceof Error
                            ? err.message
                            : "Upload fehlgeschlagen."),
                      );
                    }
                  }
                } finally {
                  status(null);
                }
                if (errors.length) fail(errors.join(" "));
              }}
            />
            <div className="photo-slots">
              {x.pics.map((p, j) => (
                <div
                  key={p}
                  className="thumb"
                  data-target={target === j}
                  draggable={!busy}
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      "application/x-tauschrausch-photo",
                      p,
                    );
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    if (
                      e.dataTransfer.types.includes(
                        "application/x-tauschrausch-photo",
                      )
                    ) {
                      e.preventDefault();
                      setTarget(j);
                    }
                  }}
                  onDragEnd={() => setTarget(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setTarget(null);
                    movePhoto(
                      x.pics.indexOf(
                        e.dataTransfer.getData(
                          "application/x-tauschrausch-photo",
                        ),
                      ),
                      j,
                    );
                  }}
                >
                  <Photo
                    preview={previews[p]?.preview}
                    path={p}
                    title={"Bild " + (j + 1)}
                  />
                  {j === 0 ? (
                    <span className="cover-tag">Titelbild</span>
                  ) : (
                    <button
                      type="button"
                      className="make-cover"
                      disabled={!!busy}
                      onClick={() => movePhoto(j, 0)}
                      title="Als Titelbild verwenden"
                    >
                      Nach vorn
                    </button>
                  )}
                  <button
                    className="remove-photo"
                    aria-label={"Bild " + (j + 1) + " entfernen"}
                    type="button"
                    disabled={!!busy}
                    onClick={() => {
                      setPreviews((prev) => {
                        const copy = { ...prev };
                        delete copy[p];
                        return copy;
                      });
                      change({ pics: x.pics.filter((a) => a !== p) });
                      if (!old?.pics.includes(p) && !draft?.pics.includes(p))
                        remove(p);
                    }}
                  >
                    {icon("x")}
                  </button>
                </div>
              ))}
              {Array.from(
                { length: Math.max(0, 6 - x.pics.length) },
                (_, offset) => {
                  const slot = x.pics.length + offset;
                  return (
                    <button
                      type="button"
                      key={slot}
                      className="photo-add"
                      disabled={!!busy}
                      aria-label={
                        slot === 0
                          ? "Titelbild auswählen"
                          : "Foto hinzufügen, Platz " + (slot + 1)
                      }
                      aria-describedby="photo-hint"
                      onClick={() => picker.current?.click()}
                    >
                      {icon("plus")}
                      {slot === 0 && <span>Titelbild</span>}
                    </button>
                  );
                },
              )}
            </div>
            <small id="photo-hint">{photoHint}</small>
            <UploadStatus state={busy} />
          </div>
          <label>
            Titel
            <input
              placeholder="z. B. Wanderrucksack"
              required
              minLength={2}
              maxLength={80}
              value={x.title}
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          <label>
            Beschreibung
            <textarea
              required
              minLength={5}
              maxLength={1500}
              value={x.body}
              onChange={(e) => change({ body: e.target.value })}
            />
          </label>
          <label>
            Angebotsart
            <select
              value={x.gift ? "Gratis" : "Tauschen"}
              onChange={(e) => change({ gift: e.target.value === "Gratis" })}
            >
              {options(["Tauschen", "Gratis"])}
            </select>
          </label>
          {!x.gift && (
            <label>
              Tauschwünsche
              <input
                maxLength={250}
                value={x.wish}
                onChange={(e) => change({ wish: e.target.value })}
              />
            </label>
          )}
          <Town required value={x.town} onSelect={(town) => change({ town })} />
          {(["category", "quality", "delivery"] as const).map((k, j) => (
            <label key={k}>
              {["Kategorie", "Zustand", "Übergabe"][j]}
              <select
                value={x[k]}
                onChange={(e) => change({ [k]: e.target.value })}
              >
                {options(
                  [
                    cats,
                    qualities,
                    ["Treffen", "Abholung", "Privater Versand"],
                  ][j],
                )}
              </select>
            </label>
          ))}
          <button type="submit" disabled={!!busy} className="primary">
            Vorschau
          </button>
          {!old && (
            <button
              type="button"
              disabled={!!busy}
              onClick={() => saveDraft(x)}
            >
              Entwurf speichern
            </button>
          )}
        </form>
      )}
    </section>
  );
}
function DirectMessage({
  id,
  name,
  blocked,
}: {
  id: string;
  name: string;
  blocked: boolean;
}) {
  const { data, me, go, run, login } = useApp();
  const [writing, setWriting] = useState(false);
  const existing = chatWith(data, id);
  if (blocked) return <p>Für Nachrichten zuerst die Blockierung aufheben.</p>;
  if (!writing)
    return (
      <button
        type="button"
        className="action direct-button"
        onClick={() => {
          if (!me) return login();
          if (existing) return go(normalLink(data.deals, existing));
          setWriting(true);
        }}
      >
        {icon("chat-circle")}
        {existing ? "Chat öffnen" : "Nachricht schreiben"}
      </button>
    );
  return (
    <form
      className="direct-form"
      onSubmit={(e) => {
        e.preventDefault();
        const body = String(
          new FormData(e.currentTarget).get("message") ?? "",
        ).trim();
        if (body) run("direct", { id, body }, (d) => go("/deal/" + d.result));
      }}
    >
      <label>
        Nachricht an {name}
        <textarea
          name="message"
          placeholder="Nachricht schreiben"
          required
          maxLength={1200}
          rows={3}
        />
      </label>
      <div>
        <button type="button" onClick={() => setWriting(false)}>
          Abbrechen
        </button>
        <button className="action" type="submit">
          Senden
        </button>
      </div>
    </form>
  );
}

function Profile({ id, apply }: { id: string; apply: (x: Filter) => void }) {
  const { me, person, data, run, go, fail, pref, login } = useApp(),
    p = person(id),
    mine = me === id,
    [edit, set] = useState(false),
    [photoStatus, setPhotoStatus] = useState<PhotoProgress | null>(null),
    block = pref("block", id),
    draft = pref("draft", "current"),
    done = data.deals.filter((d) => d.state === "Abgeschlossen");
  if (!p)
    return (
      <p>
        Dieses Profil ist momentan nicht verfügbar.{" "}
        <Link to="/">Angebote entdecken</Link>
      </p>
    );
  const owned = data.items.filter(
    (i) => i.owner === id && i.state === "Verfügbar",
  );
  if (!mine)
    return (
      <MemberProfile
        key={id}
        person={p}
        avatar={data.media[p.avatar]}
        count={owned.length}
        reviews={data.reviews.filter((x) => x.target === id)}
        share={() => shareProfile(id)}
        message={<DirectMessage id={id} name={p.name} blocked={!!block} />}
        actions={
          <>
            <Report subject={id} />
            <button
              type="button"
              onClick={() =>
                me
                  ? run("pref", {
                      kind: "block",
                      key: id,
                      val: block ? undefined : true,
                    })
                  : login()
              }
            >
              {icon(block ? "lock-open" : "prohibit")}
              {block ? "Freigeben" : "Blockieren"}
            </button>
          </>
        }
      >
        <Grid list={owned} />
      </MemberProfile>
    );
  const paused = data.items.filter(
    (i) => i.owner === id && i.state === "Pausiert",
  );
  const reserved = data.items.filter(
    (i) => i.owner === id && i.state === "Reserviert",
  );
  const swaps = done.filter((x) => !x.gift),
    gifts = done.filter((x) => x.gift && x.b === me).length,
    exchanged = swaps.reduce((n, d) => n + 1 + d.bundle.length, 0),
    pending = data.deals.filter((x) =>
      x.a === me
        ? x.state === "Vorschlag"
        : ["Offen", "Änderung"].includes(x.state),
    ),
    next = data.deals
      .filter((x) =>
        ["Match bestätigt", "Übergabe ausstehend"].includes(x.state),
      )
      .sort((a, b) =>
        (a.meet?.time || "z").localeCompare(b.meet?.time || "z"),
      )[0],
    cover = next ? data.items.find((i) => i.id === next.item) : owned[0];
  return (
    <div className="workspace">
      <div className="dash-rail">
        <Avatar id={id} />
        <Link to="/profile" title="Übersicht" aria-label="Übersicht">
          {icon("squares-four")}
        </Link>
        <Link
          to="/edit"
          title="Artikel einstellen"
          aria-label="Artikel einstellen"
        >
          {icon("plus")}
        </Link>
        <Link to="/chats" title="Chats" aria-label="Chats">
          {icon("chat-circle")}
        </Link>
        <Link to="/saved" title="Zur Merkliste" aria-label="Zur Merkliste">
          {icon("heart")}
        </Link>
        <Link to="/postfach" title="Postfach" aria-label="Postfach">
          {icon("bell")}
        </Link>
        <button
          type="button"
          title="Teilen"
          aria-label="Teilen"
          onClick={() => shareProfile(id)}
        >
          {icon("share-fat")}
        </button>
      </div>
      <div className="dash-body">
        <div className="dash-heading">
          <Avatar id={id} />
          <div className="greeting">
            <h1>{p.name}</h1>
            <small>
              {p.town ? p.town + " · " : ""}
              {p.total} Abschlüsse · {rating(data, id)}
            </small>
          </div>
          <button
            type="button"
            className="action"
            aria-expanded={edit}
            onClick={() => set(!edit)}
          >
            {icon("pencil-simple")}
            {edit ? "Schliessen" : "Profil bearbeiten"}
          </button>
          <button
            type="button"
            className="mobile-share"
            onClick={() => shareProfile(id)}
            aria-label="Profil teilen"
          >
            {icon("share-fat")}
          </button>
          <button
            type="button"
            className="logout"
            onClick={() => run("logout", {}, () => go("/"))}
          >
            {icon("sign-out")}Abmelden
          </button>
        </div>
        {(p.bio || p.interests) && (
          <p className="bio">
            {p.bio} {p.interests}
          </p>
        )}
        {edit && (
          <section className="edit-card">
            <h2>Profil bearbeiten</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (photoStatus) return;
                const obj = Object.fromEntries(new FormData(e.currentTarget)),
                  file = obj.file as File;
                delete obj.file;
                try {
                  await run(
                    "profile",
                    {
                      ...obj,
                      avatar: file.size
                        ? (await upload(file, me, setPhotoStatus)).path
                        : p.avatar,
                    },
                    () => set(false),
                  );
                } catch (err) {
                  fail(
                    err instanceof Error
                      ? err.message
                      : "Upload fehlgeschlagen.",
                  );
                } finally {
                  setPhotoStatus(null);
                }
              }}
            >
              <label>
                Anzeigename
                <input
                  required
                  name="name"
                  defaultValue={p.name}
                  maxLength={45}
                />
              </label>
              <label>
                Foto
                <input
                  type="file"
                  name="file"
                  accept={photoTypes}
                  disabled={!!photoStatus}
                  aria-describedby="avatar-hint"
                />
              </label>
              <small id="avatar-hint">{photoHint}</small>
              <UploadStatus state={photoStatus} />
              <Town value={p.town || ""} />
              <label>
                Über mich
                <textarea
                  name="bio"
                  defaultValue={p.bio || ""}
                  maxLength={400}
                />
              </label>
              <label>
                Interessen und Lieblingskategorien
                <input
                  name="interests"
                  maxLength={200}
                  defaultValue={p.interests || ""}
                />
              </label>
              <button type="submit" disabled={!!photoStatus}>
                Speichern
              </button>
            </form>
          </section>
        )}
        <div className="dashboard-hero">
          <div className="dash-feature">
            {cover && <Photo path={cover.pics[0]} title={cover.title} />}
            <div>
              <small>
                {draft
                  ? "Entwurf"
                  : next
                    ? "Nächste Übergabe"
                    : "Dein Marktplatz"}
              </small>
              <h2>
                {draft
                  ? draft.val.title || "Angebot fertigstellen"
                  : next
                    ? next.title
                    : "Bereit für den nächsten Tausch?"}
              </h2>
              {next && !draft && (
                <p>
                  {next.meet?.ok
                    ? date(next.meet.time) + " · " + next.meet.place
                    : next.state}
                </p>
              )}
              <div className="row">
                <Link
                  className="action"
                  to={draft ? "/edit" : next ? "/deal/" + next.id : "/edit"}
                >
                  {draft
                    ? "Entwurf fortsetzen"
                    : next
                      ? "Zum Tausch"
                      : "Artikel einstellen"}
                  {icon("arrow-right")}
                </Link>
                {draft && (
                  <button
                    type="button"
                    onClick={() =>
                      run("pref", { kind: "draft", key: "current" }, () =>
                        draft.val.pics.forEach(remove),
                      )
                    }
                  >
                    Verwerfen
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="summary-card">
            <div>
              <h2>Meine Bilanz</h2>
              <p>
                {swaps.length} getauscht · {gifts} verschenkt
              </p>
            </div>
            <div className="activity-blocks" aria-hidden="true">
              {Array.from({ length: 24 }, (_, i) => (
                <span
                  key={"unit-" + String(24 - i)}
                  className={i < Math.min(24, exchanged) ? "filled" : ""}
                />
              ))}
            </div>
            <div className="balance">
              <strong>{exchanged}</strong> Artikel getauscht
            </div>
          </div>
        </div>
        <div className="metrics">
          {[
            ["Aktive Inserate", "storefront", owned.length],
            ["Anfragen", "bell", pending.length],
            [
              "Auf der Merkliste",
              "heart",
              data.prefs.filter((x) => x.kind === "heart").length,
            ],
          ].map(([label, symbol, value], i) => (
            <Link
              key={label}
              to={["/profile", "/postfach", "/saved"][i]}
              onClick={
                i === 0
                  ? (e) => {
                      e.preventDefault();
                      document
                        .getElementById("my-items")
                        ?.scrollIntoView({ block: "start" });
                    }
                  : undefined
              }
            >
              <span>
                {icon(String(symbol))}
                {label}
              </span>
              <strong>{value}</strong>
              {icon("arrow-up-right")}
            </Link>
          ))}
        </div>
        {data.alerts.some((x) => x.link.startsWith("/item/")) && (
          <div className="dash-card">
            <h2>Treffer deiner Suchaufträge</h2>
            {data.alerts
              .filter((x) => x.link.startsWith("/item/"))
              .map((x) => (
                <Link
                  className="person"
                  to={x.link}
                  key={x.id}
                  onClick={() => {
                    if (!x.seen) run("seen", { link: x.link });
                  }}
                >
                  {!x.seen && (
                    <span
                      role="img"
                      aria-label="Ungelesen"
                      className="unread-dot"
                    />
                  )}
                  {x.body}
                  {icon("caret-right")}
                </Link>
              ))}
          </div>
        )}
        {data.prefs.some((x) => x.kind === "search") && (
          <div className="dash-card">
            <h2>Suchaufträge</h2>
            {data.prefs
              .filter((x) => x.kind === "search")
              .map((x) => (
                <div className="row" key={x.key}>
                  <button
                    type="button"
                    onClick={() => {
                      apply(x.val);
                      go("/");
                    }}
                  >
                    {x.key}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      run("pref", {
                        ...x,
                        val: { ...x.val, paused: !x.val.paused },
                      })
                    }
                  >
                    {x.val.paused ? "Aktivieren" : "Pausieren"}
                  </button>
                  <button
                    type="button"
                    onClick={() => run("pref", { kind: x.kind, key: x.key })}
                  >
                    Löschen
                  </button>
                </div>
              ))}
          </div>
        )}
        <h2 id="my-items">Meine aktiven Inserate</h2>
        {owned.length ? (
          <Grid list={owned} />
        ) : (
          <div className="dash-card">
            Du hast aktuell keine aktiven Inserate.{" "}
            <Link to="/edit">Artikel einstellen</Link>
          </div>
        )}
        {paused.length > 0 && (
          <details className="dash-card">
            <summary>Pausierte Inserate ({paused.length})</summary>
            <Grid list={paused} />
          </details>
        )}
        {reserved.length > 0 && (
          <details className="dash-card">
            <summary>Reservierte Inserate ({reserved.length})</summary>
            <Grid list={reserved} />
          </details>
        )}
        {data.reviews.some((x) => x.target === id) && (
          <div className="dash-card">
            <h2>Bewertungen</h2>
            {data.reviews
              .filter((x) => x.target === id)
              .map((x) => (
                <p key={x.key}>
                  <span className="stars">{"★".repeat(x.stars)}</span> {x.body}
                </p>
              ))}
          </div>
        )}
        <details className="policy">
          <summary>Inaktivität und Kontolöschung</summary>
          <p>
            {data.inactivity?.enabled
              ? `Nach ${data.inactivity.days} Tagen ohne Aktivität erhältst du beim Öffnen der App eine Vorwarnung. Du hast dann ${data.inactivity.grace} Tage Zeit, dein Konto über „Konto behalten“ oder eine erneute Anmeldung zu reaktivieren. Offene Vereinbarungen und ungeklärte Meldungen schützen dein Konto. Bei der Löschung werden dein Zugang, deine Bilder und persönlichen Angaben entfernt. Abgeschlossene Geschäfte bleiben ohne deinen Namen im Verlauf.`
              : "Die automatische Löschung inaktiver Konten ist ausgeschaltet."}
          </p>
        </details>
      </div>
    </div>
  );
}
function Login({ refresh }: { refresh: () => void }) {
  const { go, fail } = useApp(),
    [mode, set] = useState(
      location.hash.includes("reset")
        ? "Neu"
        : location.hash.includes("register")
          ? "Registrieren"
          : "Anmelden",
    ),
    [pw, change] = useState(""),
    [show, toggle] = useState(false),
    [busy, lock] = useState(false),
    [wait, cool] = useState(false);
  const signup = mode === "Registrieren",
    fresh = mode === "Neu",
    forgot = mode === "Link senden",
    rules = [
      pw.length >= 10,
      /[A-Z]/.test(pw),
      /[a-z]/.test(pw),
      /\d/.test(pw),
    ];
  return (
    <section>
      <h1>{fresh ? "Neues Passwort" : mode}</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            email = String(f.get("email")).toLowerCase().trim(),
            name = String(f.get("name")),
            password = pw;
          if (
            (signup || fresh) &&
            (!rules.every(Boolean) || f.get("repeat") !== pw)
          )
            return fail("Passwort und Bestätigung prüfen.");
          lock(true);
          try {
            if (demo)
              await local(signup ? "signup" : "login", {
                name,
                email,
                password,
                terms: f.has("terms"),
              });
            else if (sb) {
              const r = signup
                ? await sb.auth.signUp({
                    email,
                    password,
                    options: {
                      data: { name, terms: "v1" },
                      emailRedirectTo: location.origin,
                    },
                  })
                : forgot
                  ? await sb.auth.resetPasswordForEmail(email, {
                      redirectTo: location.origin,
                    })
                  : fresh
                    ? await sb.auth.updateUser({ password })
                    : await sb.auth.signInWithPassword({ email, password });
              if (r.error)
                throw Error(
                  "Anmeldung oder Link ungültig. Bitte Eingaben prüfen oder neuen Link anfordern.",
                );
              if (
                forgot ||
                (signup && !(await sb.auth.getSession()).data.session)
              ) {
                fail("Bitte prüfe dein E-Mail-Postfach.");
                return;
              }
            }
            refresh();
            go(
              sessionStorage.next ||
                (needsLoginPath(location.hash) ? location.hash.slice(1) : "/"),
            );
            sessionStorage.removeItem("next");
          } catch (err) {
            fail(String(err));
          } finally {
            lock(false);
          }
        }}
      >
        {signup && (
          <label>
            Anzeigename
            <input required name="name" maxLength={45} />
          </label>
        )}
        {!fresh && (
          <label>
            E-Mail
            <input name="email" type="email" required id="email" />
          </label>
        )}
        {!forgot && (
          <>
            <label>
              Passwort
              <input
                type={show ? "text" : "password"}
                required
                value={pw}
                onChange={(e) => change(e.target.value)}
              />
            </label>
            <button type="button" onClick={() => toggle(!show)}>
              {show ? "Passwort verbergen" : "Passwort anzeigen"}
            </button>
          </>
        )}
        {(signup || fresh) && (
          <>
            <small>
              {rules.map((x, j) => (
                <span key={["len", "cap", "min", "num"][j]}>
                  {x ? "✓ " : "○ "}
                  {
                    [
                      "10 Zeichen",
                      "Grossbuchstabe",
                      "Kleinbuchstabe",
                      "Ziffer",
                    ][j]
                  }{" "}
                </span>
              ))}
            </small>
            <label>
              Passwort bestätigen
              <input type="password" required name="repeat" />
            </label>
          </>
        )}
        {signup && (
          <label>
            <input type="checkbox" name="terms" required /> Ich akzeptiere die{" "}
            <a href="#/terms" target="_blank" rel="noreferrer">
              Nutzungsbedingungen
            </a>
            .{" "}
            <a href="#/privacy" target="_blank" rel="noreferrer">
              Datenschutz
            </a>
          </label>
        )}
        <button type="submit" className="primary" disabled={busy}>
          {fresh ? "Speichern" : mode}
        </button>
      </form>
      <button
        type="button"
        onClick={() => set(mode === "Anmelden" ? "Registrieren" : "Anmelden")}
      >
        {mode === "Anmelden" ? "Registrieren" : "Anmelden"}
      </button>
      {!demo && (
        <>
          <button type="button" onClick={() => set("Link senden")}>
            Passwort vergessen
          </button>
          <button
            type="button"
            disabled={wait}
            onClick={async () => {
              cool(true);
              setTimeout(() => cool(false), 60000);
              const r = await sb?.auth.resend({
                type: "signup",
                email:
                  (document.querySelector("#email") as HTMLInputElement)
                    ?.value || "",
              });
              fail(
                r?.error
                  ? "E-Mail prüfen oder später versuchen."
                  : "Bitte Postfach prüfen.",
              );
            }}
          >
            Bestätigung erneut senden
          </button>
        </>
      )}
    </section>
  );
}
const swapSteps = [
  [
    "Eigene Artikel einstellen",
    "Melde dich an und tippe auf «Einstellen». Veröffentliche mindestens einen verfügbaren Artikel zum Tauschen. Gratisangebote zählen dafür nicht.",
  ],
  [
    "Anfrage senden",
    "Öffne das Inserat, das dich interessiert. Wähle «Tausch anfragen» und dann «Anfrage senden». Für eine Frage vorab reicht «Nachricht senden».",
  ],
  [
    "Die andere Person wählt aus",
    "Sie öffnet deine Anfrage über die Glocke und wählt einen oder mehrere deiner Artikel aus. Mit «Verbindlichen Vorschlag senden» sagt sie diesem Paket zu.",
  ],
  [
    "Vorschlag prüfen",
    "Tippe auf die Glocke und öffne den Vorschlag. Prüfe, was du gibst und bekommst. Du kannst eine Änderung erbitten oder ablehnen. Erst mit «Tausch bestätigen» sind alle Artikel für euch reserviert.",
  ],
  [
    "Übergabe vereinbaren",
    "Öffne den Chat über die Sprechblase. Vereinbart Ort und Zeit. Sobald ihr die Artikel ausgetauscht habt, tippt ihr beide auf «Bestätige die Übergabe». Danach könnt ihr euch bewerten.",
  ],
];
const giftSteps = [
  [
    "Etwas verschenken",
    "Tippe auf «Einstellen» und wähle «Gratis». So ist klar, dass du nichts dafür haben möchtest.",
  ],
  [
    "Ein Geschenk anfragen",
    "Melde dich an und öffne ein Gratisangebot. Wähle «Gratis anfragen» und dann «Anfrage senden». Du brauchst kein eigenes Inserat. Mit deiner Anfrage sagst du verbindlich zu, das Geschenk zu übernehmen, falls du ausgewählt wirst.",
  ],
  [
    "Eine Person auswählen",
    "Wer den Artikel verschenkt, öffnet die Anfragen über die Glocke und tippt bei der gewünschten Person auf «Person auswählen und verschenken». Bis zur Auswahl kannst du deine Anfrage zurückziehen.",
  ],
  [
    "Übergabe vereinbaren",
    "Öffnet den Chat über die Sprechblase und macht einen Treffpunkt aus. Sobald das Geschenk übergeben ist, tippt ihr beide auf «Bestätige die Übergabe».",
  ],
];
function Guide() {
  const [gift, setGift] = useState(false);
  return (
    <section className="guide">
      <h1>So funktioniert’s</h1>
      <fieldset className="modes" aria-label="Ablauf wählen">
        {["Tauschen", "Verschenken"].map((label, index) => (
          <button
            type="button"
            key={label}
            aria-pressed={gift === (index === 1)}
            onClick={() => setGift(index === 1)}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <p className="example">
        {gift
          ? "Du verschenkst eine Lampe. Wenn mehrere Personen sie möchten, entscheidest du, wer sie bekommt."
          : "Du möchtest Leas Rucksack. Lea sucht sich dafür zwei deiner Bücher aus. Du entscheidest, ob du beide Bücher für den Rucksack geben möchtest."}
      </p>
      <ol>
        {(gift ? giftSteps : swapSteps).map(([title, body]) => (
          <li key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </li>
        ))}
      </ol>
      <Link to="/" className="primary">
        Angebote entdecken
      </Link>
    </section>
  );
}
const info: Record<string, string[]> = {
  help: ["So funktioniert’s"],
  safety: [
    "Sicherheit",
    "Triff dich an einem öffentlichen Ort. Prüfe den Artikel vor der Übergabe. Teile keine Passwörter oder Zahlungsdaten. Melde Probleme direkt im Vorgang.",
  ],
  terms: [
    "Nutzungsbedingungen",
    "Entwurf v1 · Mit der Zustimmung bei der Registrierung akzeptierst du diese Regeln. Tauschrausch vermittelt kostenlos zwischen Privatpersonen. Du bist für Beschreibung, Zustand, Qualität und Funktion deiner Artikel verantwortlich. Ihr organisiert Treffen, Abholung und Versand selbst. Soweit gesetzlich zulässig schliessen wir die Haftung für Mängel, Transport, Versand, Schäden, verlorene Sendungen und Streitigkeiten aus.",
  ],
  privacy: [
    "Datenschutz",
    "Entwurf · E-Mail und Anmeldung dienen dem Kontozugang. Inserate mit Ortsangabe, Bilder und Bewertungen sind öffentlich. Gäste sehen bei verfügbaren Inseraten den Namen, das Profilbild und die Anzahl Abschlüsse. Profilort, Biografie und Interessen sind nur für angemeldete Mitglieder sichtbar. Anfragen, Termine und Chats sehen nur Beteiligte. Wir speichern den Zeitpunkt deiner letzten Aktivität zur Prüfung inaktiver Konten. Im Profil siehst du, ob eine automatische Löschung aktiv ist und welche Fristen gelten. Wir speichern Zustimmung, Meldungen, Favoriten, Benachrichtigungen und Suchaufträge für die jeweiligen Funktionen. Im Betrieb verarbeitet Supabase diese Daten. Die lokale Demo läuft separat. Du kannst eigene freie Inserate löschen. Für Kontolöschung und Auskunft fehlt noch die Kontaktstelle.",
  ],
  contact: [
    "Kontakt und Impressum",
    "Schulprojekt im Basislehrjahr. Betreiberangaben und Kontaktadresse stehen noch aus.",
  ],
};
function Footer() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open)
      document
        .getElementById("footer-links")
        ?.scrollIntoView({ block: "nearest" });
  }, [open]);
  return (
    <footer className="wrap">
      <a href="https://www.swisstopo.admin.ch/de/amtliches-ortschaftenverzeichnis">
        Ortschaften © swisstopo
      </a>
      {demo && <b>Lokale Demo</b>}
      <button
        type="button"
        className="footer-toggle"
        aria-controls="footer-links"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Hilfe & Infos {icon(open ? "caret-up" : "caret-down")}
      </button>
      <div id="footer-links">
        {Object.entries(info).map(([k, v]) => (
          <Link key={k} to={"/" + k}>
            {v[0]}
          </Link>
        ))}
      </div>
    </footer>
  );
}
function App() {
  const [raw, update] = useState<Data>(),
    [, refreshChats] = useState(0),
    [error, fail] = useState(""),
    [f, set] = useState<Filter>(clear),
    [offline, off] = useState(!navigator.onLine);
  const chatKey = (id: string) => "tauschrausch:hidden:" + raw?.me + ":" + id;
  const groups = conversations(raw?.deals ?? []);
  const groupId = (id: string) => groups.get(id) ?? id;
  const hidden = new Set<string>();
  const cutoffs = new Map<string, number>();
  try {
    for (const deal of raw?.deals ?? []) {
      const saved = localStorage.getItem(chatKey(deal.id));
      if (!saved) continue;
      // Older releases only hid permanently closed chats.
      const cutoff = saved === "1" ? Infinity : Number(saved.slice(3));
      if (
        saved !== "1" &&
        (!saved.startsWith("id:") || !Number.isSafeInteger(cutoff))
      )
        continue;
      cutoffs.set(deal.id, cutoff);
      if ((deal.last_message ?? 0) <= cutoff) hidden.add(deal.id);
    }
  } catch {
    /* Storage disabled. Keep chats visible. */
  }
  const data =
    raw && cutoffs.size
      ? {
          ...raw,
          messages: raw.messages.filter((m) => {
            const cutoff = cutoffs.get(m.deal);
            if (cutoff === undefined) return true;
            if (m.id <= cutoff) return false;
            hidden.delete(m.deal);
            return true;
          }),
        }
      : raw;
  function removeChat(id: string) {
    try {
      for (const deal of raw?.deals ?? []) {
        if (groupId(deal.id) !== id) continue;
        localStorage.setItem(
          chatKey(deal.id),
          "id:" + (deal.last_message ?? 0),
        );
      }
      refreshChats((n) => n + 1);
    } catch {
      window.alert(
        "Chat konnte nicht gelöscht werden. Bitte erlaube das Speichern im Browser.",
      );
    }
  }
  const go = useNavigate(),
    { pathname: path, search } = useLocation(),
    [, route, id, back] = path.split("/"),
    page = route === "box" ? "chats" : route === "alerts" ? "postfach" : route,
    [expanded, expand] = useState(Number(sessionStorage.limit) > 48),
    queue = useRef(Promise.resolve()),
    pending = useRef(new Map<string, Promise<void>>()),
    resync = useRef(false),
    seq = useRef(0);
  const thread =
    page === "deal" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
      ? id
      : "";
  const complete = !!page || expanded || Object.values(f).some(Boolean);
  const login = () => {
    sessionStorage.next = path;
    go("/login");
  };
  const refresh = useCallback(async () => {
    if (pending.current.size) {
      resync.current = true;
      return;
    }
    const n = ++seq.current;
    try {
      const d = await call("read", {}, thread, complete);
      if (n === seq.current) update(d);
    } catch (e) {
      if (n === seq.current) fail(String(e));
    }
  }, [thread, complete]);
  const run: Run = (op, p = {}, after) => {
    const actor = data?.me;
    const key = JSON.stringify([actor, op, p]);
    const previous = pending.current.get(key);
    if (previous) return previous;
    if (!pending.current.size) fail("");
    seq.current++;
    const task = queue.current.then(async () => {
      try {
        if (op === "logout") {
          if (demo) await local("logout", {});
          else await sb?.auth.signOut();
          update(undefined);
        }
        const d =
          op === "logout"
            ? await call()
            : await call(op, { ...p, _actor: actor }, thread, complete);
        if (d.heart) {
          update((current) =>
            current && current.me === d.me
              ? {
                  ...current,
                  inactivity: d.inactivity,
                  prefs: [
                    ...current.prefs.filter(
                      (x) => x.kind !== "heart" || x.key !== d.heart,
                    ),
                    ...d.prefs,
                  ],
                }
              : current,
          );
        } else {
          update(d);
          after?.(d);
        }
      } catch (e) {
        fail(String(e));
        resync.current = true;
      } finally {
        pending.current.delete(key);
        if (!pending.current.size && resync.current) {
          resync.current = false;
          retry.current();
        }
      }
    });
    pending.current.set(key, task);
    queue.current = task;
    return task;
  };
  // Use the current route after a write finishes, even if the user navigated.
  const retry = useRef(refresh);
  useEffect(() => {
    retry.current = refresh;
    refresh();
  }, [refresh]);
  const sync = useEffectEvent(refresh),
    navigate = useEffectEvent((path: string) => go(path)),
    read = useEffectEvent(() => {
      if (page === "deal") {
        const params = new URLSearchParams(search);
        const normal =
          params.has("normal") ||
          params.has("item") ||
          data?.deals.some((t) => t.id === id && t.state === "Rückfrage");
        const links = new Set(
          unread
            .filter((x) =>
              normal
                ? data?.deals.some(
                    (t) =>
                      t.state === "Rückfrage" &&
                      groupId(t.id) === groupId(id) &&
                      x.link === "/deal/" + t.id,
                  )
                : x.link === path,
            )
            .map((x) => x.link),
        );
        for (const link of links) run("seen", { link });
      }
    });
  useEffect(() => {
    const check = () => {
      off(!navigator.onLine);
      if (navigator.onLine && !document.hidden) sync();
    };
    const t = setInterval(check, demo ? 1400 : 60000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    const sub = sb?.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") navigate("/reset");
      if (event === "SIGNED_OUT") {
        seq.current++;
        update(undefined);
      }
      if (event !== "INITIAL_SESSION") setTimeout(sync, 0);
    });
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  const me = data?.me;
  // Polling and background tabs must never extend a user's lifetime.
  const trackVisits = !!data?.inactivity?.enabled && !data.inactivity.due;
  useEffect(() => {
    if (!me || !trackVisits) return;
    let last = 0;
    const visit = () => {
      if (document.hidden || !navigator.onLine || Date.now() - last < 3600000)
        return;
      last = Date.now();
      call("visit", { _compact: true, _actor: me }).catch(() => {
        last = 0;
      });
    };
    visit();
    window.addEventListener("pointerdown", visit);
    window.addEventListener("keydown", visit);
    document.addEventListener("visibilitychange", visit);
    return () => {
      window.removeEventListener("pointerdown", visit);
      window.removeEventListener("keydown", visit);
      document.removeEventListener("visibilitychange", visit);
    };
  }, [me, trackVisits]);
  useEffect(() => {
    if (!sb || !me) return;
    const channel = sb
      .channel("inbox")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "alerts",
          filter: "recipient=eq." + me,
        },
        () => {
          if (!document.hidden && navigator.onLine) sync();
        },
      )
      .subscribe();
    return () => {
      sb?.removeChannel(channel);
    };
  }, [me]);
  const unread = data?.alerts.filter((a) => !a.seen) || [];
  useEffect(() => {
    if (path && unread.length) read();
  }, [path, search, unread.length]);
  useEffect(() => {
    window.scrollTo(0, path !== "/" ? 0 : Number(sessionStorage.scroll || 0));
    if (!page) {
      const save = () => {
        sessionStorage.scroll = window.scrollY;
      };
      window.addEventListener("scroll", save);
      return () => window.removeEventListener("scroll", save);
    }
  }, [page, path]);
  if (!data)
    return (
      <section>
        {error || "Marktplatz wird geladen…"}
        <button type="button" onClick={refresh}>
          Erneut versuchen
        </button>
      </section>
    );
  const { inbox, unreadChats: rawUnread } = splitNotifications(data);
  const unreadChats = new Map<string, number>();
  const omitted = new Set<string>();
  const visibleGroups = new Set<string>();
  for (const [id, primary] of groups) {
    if (!hidden.has(id)) visibleGroups.add(primary);
    if (id !== primary) omitted.add(id);
    const link = "/deal/" + id;
    const target = "/deal/" + primary;
    const count = rawUnread.get(link);
    if (count && !hidden.has(id))
      unreadChats.set(target, (unreadChats.get(target) ?? 0) + count);
  }
  for (const primary of groups.values())
    if (!visibleGroups.has(primary)) omitted.add(primary);
  const mailCount = inbox.filter((x) => !x.seen).length;
  const i = data.items.find((x) => x.id === id),
    d = data.deals.find((x) => x.id === id),
    needs =
      !me &&
      ["edit", "profile", "chats", "saved", "postfach", "deal"].includes(page);
  const content =
    needs || page === "login" || page === "register" || page === "reset" ? (
      <Login refresh={refresh} />
    ) : !page ? (
      <Feed filter={f} set={set} />
    ) : page === "item" && i ? (
      <Detail i={i} />
    ) : page === "edit" ? (
      <Editor id={id} back={back} />
    ) : page === "profile" || page === "user" ? (
      <Profile
        id={id || data.me}
        apply={(v) =>
          set(
            Object.fromEntries(
              Object.keys(clear).map((k) => [k, v[k as keyof Filter]]),
            ) as Filter,
          )
        }
      />
    ) : page === "chats" ? (
      <Chats unread={unreadChats} remove={removeChat} hiddenIds={omitted} />
    ) : page === "deal" && d ? (
      <Trade
        key={d.id + search + (d.state === "Änderung" ? ":" + d.v : "")}
        d={d}
      />
    ) : page === "saved" ? (
      <>
        <h1>Merkliste</h1>
        <Grid
          list={data.items.filter((i) =>
            data.prefs.some((p) => p.kind === "heart" && p.key === i.id),
          )}
        />
        {data.prefs
          .filter(
            (p) =>
              p.kind === "heart" && !data.items.some((i) => i.id === p.key),
          )
          .map((p) => (
            <div className="row" key={p.key}>
              Nicht mehr verfügbar <Heart id={p.key} />
            </div>
          ))}
      </>
    ) : page === "postfach" ? (
      <Inbox alerts={inbox} />
    ) : page === "help" ? (
      <Guide />
    ) : info[page] ? (
      <section>
        <h1>{info[page][0]}</h1>
        {info[page].slice(1).map((t) => (
          <p key={t}>{t}</p>
        ))}
        <Link to="/" className="primary">
          Entdecken
        </Link>
      </section>
    ) : (
      <p>
        Nicht mehr verfügbar. <Link to="/">Neue Angebote entdecken</Link>
      </p>
    );
  return (
    <Context.Provider
      value={{ data, run, go, login, fail, expandFeed: () => expand(true) }}
    >
      <header>
        <div className={"wrap top" + (!me ? " logged-out" : "")}>
          <Link to="/" className="brand">
            <em>{icon("repeat")}</em>Tauschrausch
          </Link>
          <div className="desktop-links">
            <Link
              to="/"
              onClick={(e) => {
                if (!page) {
                  e.preventDefault();
                  jumpToMarket();
                }
              }}
            >
              Entdecken
            </Link>
            <Link to="/help">So funktioniert’s</Link>
            <Link to="/safety">Sicherheit</Link>
          </div>
          {!me && page !== "login" && page !== "register" && !needs && (
            <div className="access">
              <Link to="/register">Registrieren</Link>
              <Link className="action" to="/login">
                Anmelden
              </Link>
            </div>
          )}
          <nav aria-label="Hauptnavigation" className={me ? "signed" : "guest"}>
            {["", "saved", "edit", "chats", "profile"].map((to, j) => {
              const label = [
                "Entdecken",
                "Merkliste",
                "Einstellen",
                "Chats",
                me ? "Profil" : "Anmelden",
              ][j];
              return (
                <Link
                  key={to}
                  title={label}
                  aria-label={label}
                  aria-current={page === to ? "page" : undefined}
                  className={
                    (page === to ? "current " : "") +
                    "nav-" +
                    (to || "home") +
                    (j === 2 ? " create" : "")
                  }
                  to={"/" + to}
                >
                  {icon(["house", "heart", "plus", "chat-circle", "user"][j])}
                  {j === 4 && me && <Avatar id={me} />}
                  <span className="nav-label">{label}</span>
                  {j === 3 && unreadChats.size > 0 && (
                    <sup>{unreadChats.size}</sup>
                  )}
                </Link>
              );
            })}
          </nav>
          <Link
            className="bell"
            aria-label="Postfach"
            title="Postfach"
            aria-current={page === "postfach" ? "page" : undefined}
            to="/postfach"
          >
            {icon("bell")}
            {mailCount > 0 && <sup>{mailCount}</sup>}
          </Link>
        </div>
      </header>
      <main
        className={
          "wrap" +
          (page === "profile" || page === "user" ? " dashboard-page" : "")
        }
      >
        {me && data.inactivity?.due && (
          <aside className="retention" role="alert">
            <div>
              <strong>
                {demo ? "Probelauf · " : ""}Dein Konto ist inaktiv
              </strong>
              <p>
                Reaktiviere dein Konto vor dem {date(data.inactivity.due)} Uhr,
                damit es erhalten bleibt.{" "}
                {demo
                  ? "In der Demo wird nichts gelöscht."
                  : "Danach ist die Löschung vorgesehen."}
              </p>
            </div>
            <button
              className="primary"
              type="button"
              onClick={() =>
                run("reactivate", {}, () =>
                  alert("Dein Konto ist wieder aktiv."),
                )
              }
            >
              Konto behalten
            </button>
          </aside>
        )}
        {page && page !== "profile" && (
          <button
            type="button"
            className="back"
            onClick={() => (history.state?.idx ? go(-1) : go("/"))}
          >
            {icon("arrow-left")}Zurück
          </button>
        )}
        {(offline || error) && (
          <button
            type="button"
            aria-live="polite"
            className="error"
            onClick={() => fail("")}
          >
            {offline ? "Offline · Verbindung prüfen" : error + " ×"}
          </button>
        )}
        <div key={path}>{content}</div>
      </main>
      <Footer key={path} />
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <App />
  </HashRouter>,
);

function needsLoginPath(hash: string) {
  return [
    "#/edit",
    "#/profile",
    "#/box",
    "#/chats",
    "#/saved",
    "#/alerts",
    "#/postfach",
  ].some((x) => hash.startsWith(x));
}
import { calendar } from "./calendar";
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => console.warn("Offline-Seite nicht verfügbar"));
