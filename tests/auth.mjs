import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
const url = process.env.VITE_SUPABASE_URL;
if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname))
  throw Error("Nur lokale Supabase-Testinstanz verwenden");
const client = createClient(url, process.env.VITE_SUPABASE_PUBLISHABLE_KEY);
for (const password of [
  "Ab1",
  "nurganzkleinezeichen",
  "TestOhneZiffer",
  "1234567890aA" + crypto.randomUUID(),
]) {
  const { data, error } = await client.auth.signUp({
    email: crypto.randomUUID() + "@example.com",
    password,
    options: { data: { terms: "v1", name: "Test" } },
  });
  if (password.startsWith("1234")) assert.ok(data.user);
  else assert.equal(error?.code, "weak_password");
}
console.log("Auth-Regeln bestätigt");
