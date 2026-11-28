import { defineConfig, devices } from "@playwright/test";

const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();

if (!testDatabaseUrl) {
  throw new Error(
    "Set TEST_DATABASE_URL to a dedicated disposable database before running browser tests. DATABASE_URL is never used as a fallback.",
  );
}

if (process.env.TENDO_E2E_CONFIRM_DISPOSABLE_DB !== "1") {
  throw new Error(
    "Set TENDO_E2E_CONFIRM_DISPOSABLE_DB=1 only after confirming TEST_DATABASE_URL is disposable.",
  );
}

if (!/^postgres(?:ql)?:\/\//.test(testDatabaseUrl)) {
  throw new Error("TEST_DATABASE_URL must be a PostgreSQL connection URL.");
}

process.env.DATABASE_URL = testDatabaseUrl;

const baseURL = "http://127.0.0.1:3100";
const testAuthSecret =
  "tendo-playwright-test-only-secret-never-use-in-production";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL,
    browserName: "chromium",
    locale: "en-US",
    timezoneId: "UTC",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
        timezoneId: "UTC",
      },
    },
    {
      name: "mobile-chromium",
      use: {
        ...devices["iPhone 13"],
        viewport: { width: 390, height: 844 },
        timezoneId: "UTC",
      },
    },
  ],
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: testDatabaseUrl,
      AUTH_SECRET: testAuthSecret,
      NEXT_PUBLIC_APP_URL: baseURL,
      NEXT_DIST_DIR: ".next-e2e",
    },
  },
});
