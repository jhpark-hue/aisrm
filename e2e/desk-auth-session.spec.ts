import {
  expect,
  request,
  test,
  type APIRequestContext,
} from "@playwright/test";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import type { Request, Response } from "express";
import { LOGOUT_SESSION_FAILURE_MESSAGE } from "../server/offlineAuth";
import { db } from "../server/db";
import { logoutSessionStoreFailures } from "../server/monitoring";
import { deskLogoutHandler } from "../server/routes";
import { storage } from "../server/storage";
import { deskUsers } from "../shared/schema";

const runId = `${process.pid}${Date.now()}`.slice(-12);
const testDeskUser = {
  employeeId: runId,
  password: `Desk-${runId}-password`,
};

function getSessionCookie(response: Awaited<ReturnType<APIRequestContext["post"]>>) {
  const setCookie = response.headers()["set-cookie"];
  const match = setCookie?.match(/connect\.sid=([^;]+)/);
  expect(match, "login response should issue a session cookie").not.toBeNull();
  return `connect.sid=${match![1]}`;
}

test("desk logout records session-store failure without logging sensitive details", async () => {
  const storeError = new Error(
    "injected desk failure with connect.sid=secret-desk-cookie",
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
    beforeMetric.values.find((value) => value.labels.flow === "desk")?.value
    ?? 0;
  const req = {
    session: {
      deskUser: { employeeId: "1234" },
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
    deskLogoutHandler(req, res, () => undefined);
  } finally {
    console.error = originalConsoleError;
  }

  expect(statusCode).toBe(503);
  expect(responseBody).toEqual({ message: LOGOUT_SESSION_FAILURE_MESSAGE });
  const afterMetric = await logoutSessionStoreFailures.get();
  expect(
    afterMetric.values.find((value) => value.labels.flow === "desk")?.value,
  ).toBe(beforeFailures + 1);
  expect(loggedLines).toHaveLength(1);
  expect(loggedLines[0]).toContain('"event":"logout_session_store_failure"');
  expect(loggedLines[0]).toContain('"flow":"desk"');
  expect(loggedLines[0]).not.toContain(storeError.message);
  expect(loggedLines[0]).not.toContain("secret-desk-cookie");
  expect(loggedLines[0]).not.toContain("connect.sid");
});

test.describe("real desk user session", () => {
  test.beforeAll(async () => {
    await storage.upsertDeskUser(
      testDeskUser.employeeId,
      "E2E 현장 사용자",
      await bcrypt.hash(testDeskUser.password, 4),
    );
  });

  test.afterAll(async () => {
    await db.delete(deskUsers).where(eq(deskUsers.employeeId, testDeskUser.employeeId));
  });

  test("login replaces the existing session and invalidates its old cookie", async ({
    baseURL,
  }) => {
    const client = await request.newContext({ baseURL });
    const credentials = {
      employeeId: testDeskUser.employeeId,
      password: testDeskUser.password,
    };

    try {
      const firstLogin = await client.post("/api/desk/login", { data: credentials });
      expect(firstLogin.status()).toBe(200);
      const oldCookie = getSessionCookie(firstLogin);

      const secondLogin = await client.post("/api/desk/login", { data: credentials });
      expect(secondLogin.status()).toBe(200);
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
        expect((await oldSession.get("/api/desk/user")).status()).toBe(401);
        const authenticatedResponse = await newSession.get("/api/desk/user");
        expect(authenticatedResponse.status()).toBe(200);
        expect((await authenticatedResponse.json()).employeeId).toBe(
          testDeskUser.employeeId,
        );
      } finally {
        await oldSession.dispose();
        await newSession.dispose();
      }
    } finally {
      await client.dispose();
    }
  });
});