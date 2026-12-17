import { defineConfig } from "@playwright/test";
export default defineConfig({
  workers: 1,
  timeout: 60000,
  expect: { timeout: 8000 },
  testMatch: "**/*.spec.mjs",
  use: { actionTimeout: 9000, screenshot: "only-on-failure" },
  webServer: {
    command: "node demo/server.mjs --inactivity",
    env: { DEMO_PORT: "5187" },
    url: "http://127.0.0.1:5187",
    timeout: 40000,
  },
});
