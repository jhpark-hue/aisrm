import {
  expect,
  request,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import bcrypt from "bcrypt";
import type { Request, Response } from "express";
import {
  LOGOUT_SESSION_FAILURE_MESSAGE,
  offlineLogoutHandler,
} from "../server/offlineAuth";
import { logoutSessionStoreFailures } from "../server/monitoring";
import { adminLogoutHandler } from "../server/routes";
import { storage } from "../server/storage";
import { eq } from "drizzle-orm";
import { db } from "../server/db";
import { deskUsers } from "../shared/schema";

const runId = `${process.pid}-${Date.now()}`;
const E2E_AUTH_USER_MAX_AGE_SECONDS = 60 * 60;
const testUser = {
  id: `e2e-auth-${runId}`,
  username: `e2e-auth-${runId}`,
  password: `E2e-${runId}-password`,
};

const testDeskUser = {
  employeeId: `${process.pid.toString().slice(-5).padStart(5, "0")}${Date.now().toString().slice(-7)}`,
  password: `Desk-${runId}-password`,
};
const interruptedTestUserId = `e2e-auth-interrupted-${runId}`;
const protectedUserIds = {
  matchingIdOnly: `e2e-auth-real-id-${runId}`,
  matchingUsernameOnly: `real-user-${runId}`,
};

async function installStableAdminData(page: Page) {
  await page.route("**/api/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (
      pathname === "/api/auth/login"
      || pathname === "/api/auth/logout"
      || pathname === "/api/auth/user"
      || pathname === "/api/admin/users"
    ) {
      await route.continue();
      return;
    }

    let body: unknown = {};
    if (pathname === "/api/settings/systems") body = { value: ["테스트"] };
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

function getSessionCookie(response: Awaited<ReturnType<APIRequestContext["post"]>>) {
  const setCookie = response.headers()["set-cookie"];
  const match = setCookie?.match(/connect\.sid=([^;]+)/);
  expect(match, "login response should issue a session cookie").not.toBeNull();
  return `connect.sid=${match![1]}`;
}

test("offline logout exposes session-store failure without pretending the session ended", async () => {
  const storeError = new Error(
    "injected failure with connect.sid=secret-session-cookie",
  );
  let statusCode: number | undefined;
  let responseBody: unknown;
  let cookieCleared = false;
  let redirectTarget: string | undefined;
  const loggedLines: string[] = [];
  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    loggedLines.push(args.map(String).join(" "));
  };
  const beforeMetric = await logoutSessionStoreFailures.get();
  const beforeFailures =
    beforeMetric.values.find((value) => value.labels.flow === "offline")?.value
    ?? 0;

  const req = {
    session: {
      destroy(callback: (error?: unknown) => void) {
        callback(storeError);
      },
    },
  } as unknown as Request;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      responseBody = body;
      return this;
    },
    clearCookie() {
      cookieCleared = true;
      return this;
    },
    redirect(target: string) {
      redirectTarget = target;
      return this;
    },
  } as unknown as Response;

  try {
    offlineLogoutHandler(req, res, () => undefined);
  } finally {
    console.error = originalConsoleError;
  }

  expect(statusCode).toBe(503);
  expect(responseBody).toEqual({
    message:
      "세션 저장소 오류로 로그아웃을 완료하지 못했습니다. 기존 세션이 아직 유효할 수 있으므로 다시 시도해 주세요.",
  });
  expect(cookieCleared).toBe(false);
  expect(redirectTarget).toBeUndefined();
  const afterMetric = await logoutSessionStoreFailures.get();
  expect(
    afterMetric.values.find((value) => value.labels.flow === "offline")?.value,
  ).toBe(beforeFailures + 1);
  expect(loggedLines).toHaveLength(1);
  expect(loggedLines[0]).toContain('"event":"logout_session_store_failure"');
  expect(loggedLines[0]).toContain('"flow":"offline"');
  expect(loggedLines[0]).not.toContain("secret-session-cookie");
  expect(loggedLines[0]).not.toContain("connect.sid");
});

test("admin logout records session-store failure without logging sensitive details", async () => {
  const storeError = new Error(
    "injected admin failure with connect.sid=secret-admin-cookie",
  );
  let statusCode: number | undefined;
  let responseBody: unknown;
  const loggedLines: string[] = [];
  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    loggedLines.push(args.map(String).join(" "));
  };
  const beforeMetric = await logoutSessionStoreFailures.get();
  const beforeFailures =
    beforeMetric.values.find((value) => value.labels.flow === "admin")?.value
    ?? 0;
  const req = {
    session: {
      user: { id: "admin" },
      destroy(callback: (error?: unknown) => void) {
        callback(storeError);
      },
    },
  } as unknown as Request;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      responseBody = body;
      return this;
    },
  } as unknown as Response;

  try {
    adminLogoutHandler(req, res, () => undefined);
  } finally {
    console.error = originalConsoleError;
  }

  expect(statusCode).toBe(503);
  expect(responseBody).toEqual({ message: LOGOUT_SESSION_FAILURE_MESSAGE });
  const afterMetric = await logoutSessionStoreFailures.get();
  expect(
    afterMetric.values.find((value) => value.labels.flow === "admin")?.value,
  ).toBe(beforeFailures + 1);
  expect(loggedLines).toHaveLength(1);
  expect(loggedLines[0]).toContain('"event":"logout_session_store_failure"');
  expect(loggedLines[0]).toContain('"flow":"admin"');
  expect(loggedLines[0]).not.toContain(storeError.message);
  expect(loggedLines[0]).not.toContain("secret-admin-cookie");
  expect(loggedLines[0]).not.toContain("connect.sid");
});

test("Passport logout exposes session-store failure without pretending the session ended", async () => {
  const storeError = new Error("injected Passport session logout failure");
  let statusCode: number | undefined;
  let responseBody: unknown;
  let successResponseSent = false;

  const req = {
    session: {},
    logout(callback: (error?: unknown) => void) {
      callback(storeError);
    },
  } as unknown as Request;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      responseBody = body;
      successResponseSent =
        (body as { message?: string }).message === "로그아웃되었습니다.";
      return this;
    },
  } as unknown as Response;

  adminLogoutHandler(req, res, () => undefined);

  expect(statusCode).toBe(503);
  expect(responseBody).toEqual({
    message: LOGOUT_SESSION_FAILURE_MESSAGE,
  });
  expect(successResponseSent).toBe(false);
});

test.describe("real administrator session", () => {
  test.beforeAll(async () => {
    const now = Math.floor(Date.now() / 1000);
    const expiredCreatedAt = now - E2E_AUTH_USER_MAX_AGE_SECONDS - 1;

    await storage.upsertUser({
      id: interruptedTestUserId,
      username: interruptedTestUserId,
      role: "admin",
      createdAt: expiredCreatedAt,
    });
    await storage.upsertUser({
      id: protectedUserIds.matchingIdOnly,
      username: `real-user-${runId}`,
      role: "user",
      createdAt: expiredCreatedAt,
    });
    await storage.upsertUser({
      id: protectedUserIds.matchingUsernameOnly,
      username: `e2e-auth-real-username-${runId}`,
      role: "user",
      createdAt: expiredCreatedAt,
    });

    await storage.deleteExpiredE2EAuthUsers(
      now - E2E_AUTH_USER_MAX_AGE_SECONDS,
    );

    await storage.upsertUser({
      id: testUser.id,
      username: testUser.username,
      password: await bcrypt.hash(testUser.password, 4),
      firstName: "E2E",
      lastName: "관리자",
      email: null,
      profileImageUrl: null,
      role: "admin",
      system: null,
      createdAt: now,
      updatedAt: now,
    });
    await storage.upsertDeskUser(
      testDeskUser.employeeId,
      "E2E 교차 역할 현장 사용자",
      await bcrypt.hash(testDeskUser.password, 4),
    );
  });

  test.afterAll(async () => {
    const deletionResults = await Promise.all([
      storage.deleteUser(testUser.id),
      storage.deleteUser(interruptedTestUserId),
      storage.deleteUser(protectedUserIds.matchingIdOnly),
      storage.deleteUser(protectedUserIds.matchingUsernameOnly),
      db.delete(deskUsers).where(eq(deskUsers.employeeId, testDeskUser.employeeId)),
    ]);
    expect(deletionResults.slice(0, 4)).toEqual([true, false, true, true]);
  });

  test("next run removes only expired interrupted E2E accounts", async () => {
    expect(await storage.getUser(interruptedTestUserId)).toBeUndefined();
    expect(await storage.getUser(protectedUserIds.matchingIdOnly)).toBeDefined();
    expect(await storage.getUser(protectedUserIds.matchingUsernameOnly)).toBeDefined();
    expect(await storage.getUser(testUser.id)).toBeDefined();
  });

  test("login cookie opens admin routes and logout protects them again", async ({ page }) => {
    await installStableAdminData(page);
    await page.goto("/login");

    await page.getByTestId("input-username").fill(testUser.username);
    await page.getByTestId("input-password").fill(testUser.password);

    const loginResponsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/auth/login")
        && response.request().method() === "POST",
    );
    await page.getByTestId("button-login").click();
    const loginResponse = await loginResponsePromise;

    expect(loginResponse.status()).toBe(200);
    expect((await loginResponse.allHeaders())["set-cookie"]).toContain("connect.sid=");
    await expect(page).toHaveURL(/\/errors$/);

    const protectedResponse = await page.request.get("/api/admin/users");
    expect(protectedResponse.status()).toBe(200);

    await page.goto("/admin-dashboard", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "관리자 대시보드" })).toBeVisible();

    const logoutResponse = await page.request.post("/api/auth/logout");
    expect(logoutResponse.status()).toBe(200);

    await page.goto("/admin-dashboard");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId("button-login")).toBeVisible();

    const rejectedResponse = await page.request.get("/api/admin/users");
    expect(rejectedResponse.status()).toBe(401);
  });

  test("login replaces the existing session and invalidates its old cookie", async ({
    baseURL,
  }) => {
    const client = await request.newContext({ baseURL });
    const credentials = {
      username: testUser.username,
      password: testUser.password,
    };

    try {
      const firstLogin = await client.post("/api/offline/login", {
        form: credentials,
        maxRedirects: 0,
      });
      expect(firstLogin.status()).toBe(302);
      const oldCookie = getSessionCookie(firstLogin);

      const secondLogin = await client.post("/api/offline/login", {
        form: credentials,
        maxRedirects: 0,
      });
      expect(secondLogin.status()).toBe(302);
      const newCookie = getSessionCookie(secondLogin);
      expect(newCookie).not.toBe(oldCookie);

      const oldSession = await request.newContext({
        baseURL,
        extraHTTPHeaders: { cookie: oldCookie },
      });
      const newSession = await request.newContext({
        baseURL,
        extraHTTPHeaders: { cookie: newCookie },
      });

      try {
        expect((await oldSession.get("/api/auth/user")).status()).toBe(401);
        const authenticatedResponse = await newSession.get("/api/auth/user");
        expect(authenticatedResponse.status()).toBe(200);
        expect((await authenticatedResponse.json()).id).toBe(testUser.id);
      } finally {
        await oldSession.dispose();
        await newSession.dispose();
      }
    } finally {
      await client.dispose();
    }
  });

  test("offline logout expires and invalidates the existing session cookie", async ({
    baseURL,
  }) => {
    const client = await request.newContext({ baseURL });

    try {
      const loginResponse = await client.post("/api/offline/login", {
        form: {
          username: testUser.username,
          password: testUser.password,
        },
        maxRedirects: 0,
      });
      expect(loginResponse.status()).toBe(302);
      const sessionCookie = getSessionCookie(loginResponse);

      const authenticatedSession = await request.newContext({
        baseURL,
        extraHTTPHeaders: { cookie: sessionCookie },
      });

      try {
        const authenticatedResponse = await authenticatedSession.get("/api/auth/user");
        expect(authenticatedResponse.status()).toBe(200);
        expect((await authenticatedResponse.json()).id).toBe(testUser.id);

        const logoutResponse = await authenticatedSession.post("/api/offline/logout", {
          maxRedirects: 0,
        });
        expect(logoutResponse.status()).toBe(302);
        expect(logoutResponse.headers()["set-cookie"]).toMatch(
          /connect\.sid=; Path=\/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly/,
        );
      } finally {
        await authenticatedSession.dispose();
      }

      const reusedSession = await request.newContext({
        baseURL,
        extraHTTPHeaders: { cookie: sessionCookie },
      });

      try {
        expect((await reusedSession.get("/api/auth/user")).status()).toBe(401);
      } finally {
        await reusedSession.dispose();
      }
    } finally {
      await client.dispose();
    }
  });

  test("switching between admin and desk roles invalidates old cookies and isolates new access", async ({
    baseURL,
  }) => {
    const adminCredentials = {
      username: testUser.username,
      password: testUser.password,
    };
    const deskCredentials = {
      employeeId: testDeskUser.employeeId,
      password: testDeskUser.password,
    };

    const assertRejectedByBothRoles = async (cookie: string) => {
      const session = await request.newContext({
        baseURL,
        extraHTTPHeaders: { cookie },
      });
      try {
        expect((await session.get("/api/admin/users")).status()).toBe(401);
        expect((await session.get("/api/desk/user")).status()).toBe(401);
      } finally {
        await session.dispose();
      }
    };

    const adminToDesk = await request.newContext({ baseURL });
    const deskToAdmin = await request.newContext({ baseURL });

    try {
      const adminLogin = await adminToDesk.post("/api/auth/login", {
        data: adminCredentials,
      });
      expect(adminLogin.status()).toBe(200);
      const oldAdminCookie = getSessionCookie(adminLogin);

      const deskLogin = await adminToDesk.post("/api/desk/login", {
        data: deskCredentials,
      });
      expect(deskLogin.status()).toBe(200);
      const newDeskCookie = getSessionCookie(deskLogin);
      expect(newDeskCookie).not.toBe(oldAdminCookie);

      await assertRejectedByBothRoles(oldAdminCookie);
      expect((await adminToDesk.get("/api/admin/users")).status()).toBe(401);
      expect((await adminToDesk.get("/api/desk/user")).status()).toBe(200);

      const initialDeskLogin = await deskToAdmin.post("/api/desk/login", {
        data: deskCredentials,
      });
      expect(initialDeskLogin.status()).toBe(200);
      const oldDeskCookie = getSessionCookie(initialDeskLogin);

      const newAdminLogin = await deskToAdmin.post("/api/auth/login", {
        data: adminCredentials,
      });
      expect(newAdminLogin.status()).toBe(200);
      const newAdminCookie = getSessionCookie(newAdminLogin);
      expect(newAdminCookie).not.toBe(oldDeskCookie);

      await assertRejectedByBothRoles(oldDeskCookie);
      expect((await deskToAdmin.get("/api/admin/users")).status()).toBe(200);
      expect((await deskToAdmin.get("/api/desk/user")).status()).toBe(401);
    } finally {
      await adminToDesk.dispose();
      await deskToAdmin.dispose();
    }
  });
});
