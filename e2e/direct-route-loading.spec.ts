import { expect, test, type Page } from "@playwright/test";

const adminUser = {
  id: "e2e-admin",
  username: "e2e-admin",
  firstName: "E2E",
  lastName: "Admin",
  role: "admin",
  system: null,
};

const deskUser = {
  id: 7,
  username: "e2e-desk",
  name: "E2E Desk",
  department: "QA",
};

const errorRecord = {
  id: 42,
  title: "E2E route parameter check",
  content: "The parameterized route received the expected error identifier.",
  reporterName: "E2E",
  employeeId: "E2E-42",
  system: "테스트",
  status: "신청",
  priority: "보통",
  attachments: "[]",
  processingImages: "[]",
  createdAt: 1_700_000_000,
  updatedAt: 1_700_000_000,
  completedAt: null,
  assignedTo: null,
  processingNote: null,
  defectTypeId: null,
  defectGradeId: null,
};

async function installStableApi(page: Page) {
  await page.route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let body: unknown = {};

    if (pathname === "/api/auth/user") body = adminUser;
    else if (pathname === "/api/desk/user") body = deskUser;
    else if (/^\/api\/(?:desk\/)?errors\/42$/.test(pathname)) body = errorRecord;
    else if (pathname === "/api/errors/42/sla/status") {
      body = {
        status: {
          responseStatus: "on_track",
          resolutionStatus: "on_track",
          responseProgress: 10,
          resolutionProgress: 5,
          responseRemainingMinutes: 60,
          resolutionRemainingMinutes: 240,
          isResponseWarning: false,
          isResolutionWarning: false,
        },
      };
    }
    else if (pathname === "/api/settings/systems") body = { value: ["테스트"] };
    else if (pathname === "/api/settings/departments") body = { value: ["QA"] };
    else if (pathname === "/api/settings/enabledAdminTabs") {
      body = { value: ["errors", "analytics", "settings"] };
    }
    else if (pathname.includes("weekly-schedule")) body = [];
    else if (pathname.includes("/stats/") || pathname.includes("/analytics/")) body = [];
    else if (pathname.includes("/announcements/")) body = [];
    else if (pathname.includes("/settings/")) body = [];
    else if (pathname.endsWith("/errors")) body = [];

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

async function expectDirectRoute(
  page: Page,
  path: string,
  readySelector: string,
) {
  const failures: string[] = [];

  page.on("pageerror", (error) => failures.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`console.error: ${message.text()}`);
  });
  page.on("requestfailed", (request) => {
    if (["document", "script", "stylesheet"].includes(request.resourceType())) {
      failures.push(
        `${request.resourceType()} request failed: ${request.url()} (${request.failure()?.errorText})`,
      );
    }
  });
  page.on("response", (response) => {
    const type = response.request().resourceType();
    if (["document", "script", "stylesheet"].includes(type) && response.status() >= 400) {
      failures.push(`${type} returned ${response.status()}: ${response.url()}`);
    }
  });

  await page.goto(path, { waitUntil: "networkidle" });
  await expect(page.locator(readySelector)).toBeVisible();
  await expect(page.getByText("로딩 중...", { exact: true })).toHaveCount(0);
  expect(failures, failures.join("\n")).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await installStableApi(page);
});

test.describe("direct visits load split route chunks", () => {
  test("public error report", async ({ page }) => {
    await expectDirectRoute(page, "/report", '[data-testid="textarea-content"]');
  });

  test("login", async ({ page }) => {
    await expectDirectRoute(page, "/login", '[data-testid="button-login"]');
  });

  test("desk home", async ({ page }) => {
    await expectDirectRoute(page, "/desk", '[data-testid="card-error-submit"]');
  });

  test("authenticated administrator dashboard", async ({ page }) => {
    await expectDirectRoute(
      page,
      "/admin-dashboard",
      'h1:has-text("관리자 대시보드")',
    );
  });

  test("administrator parameter route passes the error id", async ({ page }) => {
    await expectDirectRoute(page, "/admin/process/42", '[data-testid="text-title"]');
    await expect(page.locator('[data-testid="text-title"]')).toContainText(
      errorRecord.title,
    );
  });

  test("desk parameter route passes the error id", async ({ page }) => {
    await expectDirectRoute(page, "/desk/errors/42", `h1:has-text("오류 상세")`);
    await expect(page.getByText(errorRecord.title)).toBeVisible();
  });
});