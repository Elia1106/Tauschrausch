import { defineConfig, loadEnv } from "vite";
export default defineConfig({
  server: {
    fs: { deny: ["**/.local/**", "**/.env*", "**/.git/**", "**/*.{crt,pem}"] },
  },
  plugins: [
    {
      name: "check-supabase-config",
      apply: "build",
      config(_, { mode }) {
        const env = loadEnv(mode, process.cwd(), "VITE_SUPABASE_");
        const url = env.VITE_SUPABASE_URL?.trim();
        const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
        if (!url || !key) {
          const message =
            "VITE_SUPABASE_URL und VITE_SUPABASE_PUBLISHABLE_KEY vor dem Deployment gemeinsam setzen.";
          if (url || key || process.env.RAILWAY_PROJECT_ID)
            throw new Error(message);
          console.warn(message);
        } else if (
          !URL.canParse(url) ||
          !/^https?:\/\//.test(url) ||
          !key.startsWith("sb_publishable_")
        ) {
          throw new Error(
            "Supabase-URL und öffentlichen Publishable Key prüfen.",
          );
        }
      },
    },
    {
      name: "woff-only",
      enforce: "pre",
      transform(code, id) {
        if (id.includes("phosphor-icons") && id.endsWith("style.css"))
          return code.replace(/,\s*url\(".+?\.svg#[^;]+;/g, ";");
      },
    },
  ],
});
