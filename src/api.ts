import { createClient } from "@supabase/supabase-js";
export const demo = import.meta.env.MODE === "demo";
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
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
  town?: string;
  bio?: string;
  interests?: string;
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
  more?: boolean;
  fullPreferences?: boolean;
  heart?: string;
  inactivity?: {
    enabled: boolean;
    due: string | null;
    days: number | null;
    grace: number | null;
  };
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
async function fetchPage(op: string, p: object): Promise<Data> {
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
  } else
    throw Error(
      "Supabase ist nicht konfiguriert. VITE_SUPABASE_URL und VITE_SUPABASE_PUBLISHABLE_KEY vor dem Build setzen oder lokal npm run demo starten.",
    );
  for (const key of [
    "items",
    "people",
    "deals",
    "messages",
    "reviews",
    "alerts",
    "prefs",
  ] as const)
    data[key] ??= [];
  return data;
}

function unique<T>(rows: T[], key: (row: T) => string | number) {
  return [...new Map(rows.map((row) => [key(row), row])).values()];
}

export async function call(
  op = "read",
  p: object = {},
  thread = "",
  complete = true,
): Promise<Data> {
  const data = await fetchPage(op, { ...p, _thread: thread });
  // Mutate only once. Older messages arrive newest page first.
  if (data.more && (complete || data.fullPreferences)) {
    for (let offset = 48; data.more; offset += 48) {
      const page = await fetchPage("read", {
        _thread: thread,
        _offset: offset,
        _actor: data.me,
      });
      if (page.me !== data.me) throw Error("Anmeldung geändert.");
      for (const group of [
        "items",
        "people",
        "deals",
        "messages",
        "reviews",
        "alerts",
        "prefs",
      ] as const)
        (data[group] as unknown[]).push(...page[group]);
      Object.assign(data.media, page.media);
      data.more = page.more;
    }
    data.items = unique(data.items, (x) => x.id);
    data.people = unique(data.people, (x) => x.id);
    data.deals = unique(data.deals, (x) => x.id);
    data.messages = unique(data.messages, (x) => x.id).sort(
      (a, b) => a.id - b.id,
    );
    data.reviews = unique(data.reviews, (x) => x.key);
    data.alerts = unique(data.alerts, (x) => x.id);
    data.prefs = unique(data.prefs, (x) => x.kind + ":" + x.key);
  }
  if (sb) {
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
    for (let i = 0; i < missing.length; i += 100) {
      const res = await sb.storage
        .from("photos")
        .createSignedUrls(missing.slice(i, i + 100), 180);
      for (const x of res.data || [])
        if (x.path && x.signedUrl)
          cache.set(x.path, { url: x.signedUrl, expires: Date.now() + 105000 });
    }
    for (const path of paths) data.media[path] = cache.get(path)?.url || "";
  }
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
  if (demo) return { path: String(await local("upload", { data: raw })), raw };
  const path = me + "/" + crypto.randomUUID() + ".webp";
  const res = await sb!.storage
    .from("photos")
    .upload(path, await (await fetch(raw)).blob());
  if (res.error) throw Error("Upload fehlgeschlagen. Bitte erneut versuchen.");
  return { path, raw };
}
