import client from "prom-client";
import { register } from "./prometheusExporter";

export type LogoutSessionStoreFlow = "offline" | "admin" | "desk";

export const logoutSessionStoreFailures = new client.Counter({
  name: "aisrm_logout_session_store_failures_total",
  help: "Total logout failures caused by session store removal errors",
  labelNames: ["flow"] as const,
  registers: [register],
});

export function recordLogoutSessionStoreFailure(
  flow: LogoutSessionStoreFlow,
  error: unknown,
): void {
  logoutSessionStoreFailures.inc({ flow });

  console.error(
    "[monitoring]",
    JSON.stringify({
      event: "logout_session_store_failure",
      severity: "error",
      flow,
      operation: "session_destroy",
      errorType: error instanceof Error ? error.name : "UnknownError",
    }),
  );
}