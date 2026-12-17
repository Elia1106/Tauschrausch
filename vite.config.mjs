import { defineConfig } from "vite";
export default defineConfig({
  server: {
    fs: { deny: ["**/.local/**", "**/.env*", "**/.git/**", "**/*.{crt,pem}"] },
  },
  plugins: [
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
