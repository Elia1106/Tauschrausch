import { createServer } from "vite";
import { randomBytes, scryptSync } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { setup, names } from "./database.mjs";
import { DemoSessions, sessionSeconds } from "./sessions.mjs";
const { db, users, act, add } = await setup();
// Isolated warning for the optional presentation. No scheduler, no real accounts.
if (process.argv.includes("--inactivity")) {
  await db.query(
    "update market.members set active=now()-interval '60 days' where id=$1",
    [users[3]],
  );
  await db.exec(
    "update market.retention set inactive_days=50,grace_days=10,project_ref=repeat('x',20),approved_at=now(); select market.process_inactivity();",
  );
}
const sessions = new DemoSessions(),
  accounts = new Map();
setInterval(() => sessions.prune(), 60_000).unref();
const port = Number(process.env.DEMO_PORT || 5174);
const random = () => randomBytes(18).toString("hex");
const pass = "Tr9" + random().slice(0, 12);
const hash = (mail, pw) => scryptSync(pw, mail, 32).toString("hex");
names.forEach((n, i) => {
  const mail = n.toLowerCase() + "@demo.test";
  accounts.set(mail, [users[i], hash(mail, pass)]);
});
mkdirSync(".local", { recursive: true });
writeFileSync(".local/" + port + ".txt", pass);
const vite = await createServer({
  mode: "demo",
  plugins: [
    {
      name: "local-api",
      configureServer(server) {
        server.middlewares.use("/api", api);
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    fs: { deny: ["**/.local/**", "**/.env*", "**/.git/**", "**/*.{crt,pem}"] },
  },
});
async function api(req, res) {
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  try {
    if (
      req.method !== "POST" ||
      req.headers.origin !== "http://127.0.0.1:" + port ||
      req.headers["content-type"] !== "application/json"
    )
      throw Error("Nur lokal");
    let raw = "";
    req.setEncoding("utf8");
    for await (const part of req) {
      raw += part;
      if (raw.length > 3000000) throw Error("Datei zu gross");
    }
    const { op, p } = JSON.parse(raw);
    const sid = req.headers.cookie?.match(
      new RegExp("tr" + port + "=([a-f0-9]+)"),
    )?.[1];
    let uid = sessions.get(sid);
    if (op === "logout") {
      sessions.delete(sid);
      res.setHeader(
        "Set-Cookie",
        `tr${port}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`,
      );
      uid = null;
    }
    if (op === "login" || op === "signup") {
      const { email, password, name, terms } = p;
      if (op === "signup") {
        if (
          !terms ||
          !email.includes("@") ||
          accounts.has(email) ||
          password.length < 10 ||
          !/[A-Z]/.test(password) ||
          !/[a-z]/.test(password) ||
          !/[0-9]/.test(password)
        )
          throw Error("Registrierung prüfen");
        accounts.set(email, [await add(name), hash(email, password)]);
      }
      const row = accounts.get(email);
      if (!row || row[1] !== hash(email, password))
        throw Error("Anmeldung prüfen");
      uid = row[0];
      const token = random();
      sessions.delete(sid);
      sessions.set(token, uid);
      res.setHeader(
        "Set-Cookie",
        "tr" +
          port +
          "=" +
          token +
          "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
          sessionSeconds,
      );
    }
    if (op === "upload" && uid) {
      const prefix = "data:image/webp;base64,";
      if (typeof p.data !== "string" || !p.data.startsWith(prefix))
        throw Error("Nur optimierte WebP-Fotos sind erlaubt.");
      const bytes = Buffer.from(p.data.slice(prefix.length), "base64");
      if (bytes.length > 2 * 1024 * 1024)
        throw Error("Das optimierte Foto ist zu gross.");
      if (
        bytes.toString("ascii", 0, 4) !== "RIFF" ||
        bytes.toString("ascii", 8, 12) !== "WEBP" ||
        bytes.readUInt32LE(4) + 8 !== bytes.length
      )
        throw Error("Das WebP-Foto ist ungültig.");
      const path = uid + "/" + random();
      await db.query("insert into storage.objects values ('photos',$1,$2)", [
        path,
        p.data,
      ]);
      res.end(JSON.stringify(path));
      return;
    }
    if (op === "remove" && uid) {
      await db.query(
        "delete from storage.objects where name=$1 and split_part(name,'/',1)=$2 and not exists(select from market.items where $1=any(pics) and state<>'Gelöscht')",
        [p.path, uid],
      );
      res.end("true");
      return;
    }
    const data = await act(
      uid,
      ["login", "signup", "logout"].includes(op) ? "read" : op,
      p,
    );
    const paths = [
      ...(data.items || []).flatMap((i) => i.pics),
      ...(data.people || []).map((i) => i.avatar),
      ...(data.prefs || [])
        .filter((i) => i.kind === "draft")
        .flatMap((i) => i.val.pics || []),
    ];
    data.media = Object.fromEntries(
      (
        await db.query(
          "select name,data from storage.objects where name=any($1::text[])",
          [paths],
        )
      ).rows.map((r) => [r.name, r.data]),
    );
    res.end(JSON.stringify(data));
  } catch (e) {
    res.statusCode = 400;
    res.end(
      JSON.stringify({
        error:
          e.code === "P0001" || !e.code
            ? e.message
            : "Eingaben prüfen. Vielleicht gibt es diesen Eintrag schon.",
      }),
    );
  }
}
await vite.listen();
vite.printUrls();
