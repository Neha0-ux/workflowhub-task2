import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run the real stack: the Django API on port 8000 and the
// Vite dev server on port 5173. Playwright starts both before the tests run.
const PYTHON = process.env.PYTHON || "python";

export default defineConfig({
  testDir: "./e2e",
  // The API uses SQLite, so run tests one at a time to avoid write locks.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"], ["html"]],
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `${PYTHON} manage.py migrate --noinput && ${PYTHON} manage.py runserver 8000 --noreload`,
      cwd: "../backend",
      url: "http://localhost:8000/api/health/",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        DJANGO_SECRET_KEY: process.env.DJANGO_SECRET_KEY || "e2e-only-secret-key",
        DJANGO_DEBUG: "True",
        DJANGO_DB_PATH: "e2e.sqlite3",
        CORS_ALLOWED_ORIGINS: "http://localhost:5173",
      },
    },
    {
      command: "npm run dev -- --port 5173 --strictPort",
      url: "http://localhost:5173",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { VITE_API_URL: "http://localhost:8000/api" },
    },
  ],
});
