export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly payload: unknown,
  ) {
    super(message);
  }
}

interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}

/**
 * Browser-side fetch wrapper. Identity is the HttpOnly session cookie the browser sends automatically;
 * a 401 (expired session) sends the user back to the login page. API error messages are surfaced.
 */
export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const response = await fetch(path, {
    method: options.method ?? "GET",
    headers: options.body === undefined ? undefined : { "content-type": "application/json" },
    credentials: "same-origin",
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  });
  const payload: unknown = await response.json().catch(() => null);
  // Only a missing or expired session sends the user to the login page. A 401 for a wrong password stays on the page.
  const sessionLost = typeof payload === "object" && payload !== null && (payload as { error?: unknown }).error === "Sign in to continue.";
  if (response.status === 401 && sessionLost && typeof window !== "undefined") {
    window.dispatchEvent(new Event("sm-auth-change"));
    // A full reload on purpose: it drops every client-side cache of the previous account.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }
  if (!response.ok) {
    const message =
      typeof payload === "object" && payload !== null && "error" in payload
        ? String((payload as { error: unknown }).error)
        : `Request failed (${response.status})`;
    throw new ApiError(message, response.status, payload);
  }
  return payload as T;
}
