import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { cleanup } from "./cleanup.mjs";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  let job;
  try {
    job = (await req.json()).job;
  } catch {
    return new Response(null, { status: 400 });
  }
  if (typeof job !== "string") return new Response(null, { status: 400 });
  try {
    const client = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      {
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
    return new Response(null, { status: await cleanup(client, job) });
  } catch {
    return new Response(null, { status: 503 });
  }
});
