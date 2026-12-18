import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
export const names = ["Elena", "Lukas", "Sarah", "Mia"];
export const towns = [
  "6003 Luzern",
  "6010 Kriens",
  "6030 Ebikon",
  "6020 Emmenbrücke",
  "6048 Horw",
  "6210 Sursee",
];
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
const titles = [
  "Camping-Rucksack 45 l",
  "Babykleider-Paket Grösse 56–68",
  "Eismaschine",
  "Laufrad aus Holz",
  "Holzspielzeug",
  "Der kleine Wal",
  "Fuchs im Herbst",
  "Bär im Wald",
  "Merinowolle",
  "Outdoor-Weste",
  "Analogkamera",
  "Vase aus Ton",
  "Sneakers 38",
  "Eichenhocker",
  "Keramiktassen",
  "Tennisschläger",
  "Kopfhörer",
  "Leselampe",
  "Flechtkorb",
  "Romane im Paket",
];
export async function setup() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
 create table storage.objects(bucket_id text,name text primary key,data text);
 create table auth.users(last_sign_in_at timestamptz,id uuid primary key default gen_random_uuid(),raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('app.uid',true),'')::uuid $$;`);
  const dir = "supabase/migrations/";
  await db.exec(
    readFileSync(
      dir + readdirSync(dir).find((n) => n.endsWith("_market.sql")),
      "utf8",
    ).split("-- Supabase services")[0],
  );
  await db.exec(
    readFileSync(
      dir + readdirSync(dir).find((n) => n.endsWith("_swiss_localities.sql")),
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      dir + readdirSync(dir).find((n) => n.endsWith("_inactive_accounts.sql")),
      "utf8",
    ).split("-- Hosted services")[0],
  );
  await db.exec(
    readFileSync(
      dir +
        readdirSync(dir).find((n) => n.endsWith("_scoped_market_reads.sql")),
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(dir + "20261218081000_listing_conversations.sql", "utf8"),
  );
  await db.exec(
    readFileSync(dir + "20261218083000_direct_messages.sql", "utf8"),
  );
  await db.exec(readFileSync(dir + "20261218084000_change_reason.sql", "utf8"));
  await db.exec(
    readFileSync(dir + "20261218090000_member_conversations.sql", "utf8"),
  );
  const add = async (name) =>
    (
      await db.query(
        "insert into auth.users(raw_user_meta_data) values ($1) returning id",
        [JSON.stringify({ terms: "v1", name })],
      )
    ).rows[0].id;
  const users = [];
  for (const name of names) users.push(await add(name));
  for (let j = 0; j < 20; j++) {
    let a = [0, 2, 0, 1, 1, 1, 1, 1, 0, 1, 2, 0, 2, 2, 0, 2, 0, 2, 0, 2][j];
    await db.query(
      "insert into market.items(owner,title,body,town,category,quality,gift,pics,wish,created) values($1,$2,$3,$4,$5,$6,$7,array[$8::text],$9,now()-$10*interval '1 minute')",
      [
        users[a],
        titles[j],
        j
          ? titles[j] +
            " aus meinem Haushalt. Du kannst den Artikel gerne vor Ort anschauen."
          : "Ein grosser Wanderrucksack mit gepolstertem Hüftgurt und Regenhülle. Ideal für Wochenendtouren.",
        towns[j % 6],
        cats[[0, 1, 2, 3, 3, 4, 4, 4, 6, 5, 7, 8, 5, 8, 2, 0, 7, 8, 8, 4][j]],
        j % 3 ? "Wie neu" : "Gut",
        [1, 8, 12, 14, 18].includes(j),
        "#" + j,
        a === 0 && j !== 8 ? "Romane oder Balkondeko" : "",
        j,
      ],
    );
  }
  async function act(user, op = "read", p = {}) {
    return db.transaction(async (tx) => {
      await tx.query("select set_config('app.uid',$1,true)", [user || ""]);
      await tx.exec(
        user ? "set local role authenticated" : "set local role anon",
      );
      return (
        await tx.query("select public.market_action($1,$2) as data", [
          op,
          JSON.stringify(p),
        ])
      ).rows[0].data;
    });
  }
  return { db, act, users, add };
}
