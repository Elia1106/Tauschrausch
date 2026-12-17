import { createClient } from "@supabase/supabase-js";
export const demo = import.meta.env.MODE === "demo";
// Public browser configuration for the school deployment only.
// Keep local tests and other deployments isolated from real accounts.
const configuredUrl = import.meta.env.VITE_SUPABASE_URL;
const configuredKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const useZurich =
  import.meta.env.PROD &&
  window.location.origin === "https://tauschrausch-production.up.railway.app" &&
  !configuredUrl &&
  !configuredKey;
const url = useZurich ? "https://nufndpkelbpgeofqpmiy.supabase.co" : configuredUrl;
const key = useZurich
  ? "sb_publishable_kfhuQdHioc8smIRjDG1pGA_xvMzTEwr"
  : configuredKey;
export const sb = !demo && url && key ? createClient(url, key) : null;
export type Item = {
  id: string;
  owner: string;
  title: string;
  body: string;
  pics: string[];
  category: string;
  town: string;
  gift: boolean;
  quality: string;
  delivery: string;
  wish: string;
  state: string;
  rev: number;
};
export type Person = {
  id: string;
  name: string;
  town: string;
  bio: string;
  interests: string;
  total: number;
  avatar: string;
};
export type Deal = {
  id: string;
  item: string;
  title: string;
  a: string;
  b: string;
  gift: boolean;
  state: string;
  v: number;
  bundle: string[];
  first_by: string;
  changed: string;
  meet?: { ok: boolean; by: string; time: string; place: string };
};
export type Filter = {
  q: string;
  cat: string;
  mode: string;
  town: string;
  radius: string;
  quality: string;
};
export type Data = {
  me: string;
  result: string;
  people: Person[];
  items: Item[];
  deals: Deal[];
  messages: {
    deal: string;
    author: string;
    body: string;
    stamp: string;
    id: number;
  }[];
  reviews: {
    key: string;
    target: string;
    stars: number;
    body: string;
    own: string;
  }[];
  alerts: { id: number; link: string; body: string; seen: boolean }[];
  prefs: {
    kind: string;
    key: string;
    val: Filter & Item & { paused: boolean };
  }[];
  media: Record<string, string>;
};
export const cats = [
  "Sport & Outdoor",
  "Baby & Kind",
  "Haushalt & Küche",
  "Spielzeug",
  "Bücher",
  "Kleidung",
  "Hobby & Kreatives",
  "Elektronik",
  "Wohnen",
  "Sonstiges",
];
export const towns = [
  "6003 Luzern",
  "6010 Kriens",
  "6030 Ebikon",
  "6020 Emmenbrücke",
  "6048 Horw",
  "6210 Sursee",
];
const coords = [
  [47.05, 8.31],
  [47.034, 8.281],
  [47.081, 8.34],
  [47.075, 8.28],
  [47.018, 8.31],
  [47.17, 8.108],
];
export function distance(a: string, b: string) {
  const x = coords[towns.indexOf(a)],
    y = coords[towns.indexOf(b)];
  return x && y
    ? Math.hypot((x[0] - y[0]) * 111, (x[1] - y[1]) * 76)
    : Infinity;
}
export async function local(op: string, p: object) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, p }),
  });
  const value = await r.json();
  if (!r.ok) throw Error(value.error);
  return value;
}
const cache = new Map<string, { url: string; expires: number }>();
export async function call(op = "read", p: object = {}): Promise<Data> {
  let data: Data;
  if (demo) data = await local(op, p);
  else if (sb) {
    const response = await sb.rpc("market_action", { op, p });
    if (response.error)
      throw Error(
        response.error.code === "P0001"
          ? response.error.message
          : "Bitte Eingaben und Anmeldung prüfen.",
      );
    data = response.data;
    data.media = {};
    const paths = new Set(
      [
        ...(data.items || []).flatMap((i) => i.pics),
        ...(data.people || []).map((i) => i.avatar),
        ...(data.prefs || [])
          .filter((i) => i.kind === "draft")
          .flatMap((i) => i.val.pics || []),
      ].filter(Boolean),
    );
    const missing = [...paths].filter(
      (x) => (cache.get(x)?.expires || 0) < Date.now(),
    );
    if (missing.length) {
      const res = await sb.storage
        .from("photos")
        .createSignedUrls(missing, 120);
      for (const x of res.data || [])
        if (x.path && x.signedUrl)
          cache.set(x.path, { url: x.signedUrl, expires: Date.now() + 90000 });
    }
    for (const path of paths) data.media[path] = cache.get(path)?.url || "";
  } else
    throw Error("Supabase fehlt. Für die lokale Demo npm run demo starten.");
  for (const k of [
    "items",
    "people",
    "deals",
    "messages",
    "reviews",
    "alerts",
    "prefs",
  ] as const)
    data[k] ??= [];
  return data;
}
export async function remove(path: string) {
  if (!path || path.startsWith("#")) return;
  if (demo) return local("remove", { path });
  const r = await sb?.storage.from("photos").remove([path]);
  if (r?.error) throw Error("Fotobereinigung fehlgeschlagen");
}
export async function upload(file: File, me: string) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 12000000
  )
    throw Error("JPG, PNG oder WebP bis 12 MB wählen.");
  const img = await createImageBitmap(file);
  const c = document.createElement("canvas"),
    scale = Math.min(1, 1440 / Math.max(img.width, img.height));
  c.width = img.width * scale;
  c.height = img.height * scale;
  c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const raw = c.toDataURL("image/webp", 0.83);
  if (raw.length > 2796200 || !raw.startsWith("data:image/webp"))
    throw Error("Bitte kleineres Foto wählen.");
  if (demo) return String(await local("upload", { data: raw }));
  const path = me + "/" + crypto.randomUUID() + ".webp";
  const res = await sb!.storage
    .from("photos")
    .upload(path, await (await fetch(raw)).blob());
  if (res.error) throw Error("Upload fehlgeschlagen. Bitte erneut versuchen.");
  return path;
}
