import { ApiError, type ApiErrorPayload } from "@/lib/api/errors";

/**
 * The single place the frontend talks to the backend.
 *
 * Every response, success or failure, goes through here, so error handling
 * is defined once rather than at each call site.
 */

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { signal?: AbortSignal },
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
  } catch (cause) {
    // fetch only rejects when the request never completed — the server is
    // down, DNS failed, the user went offline. A 500 is a *resolved*
    // promise, so it is handled below, not here.
    if (cause instanceof DOMException && cause.name === "AbortError") {
      throw cause;
    }
    throw new ApiError(
      {
        code: "NETWORK_ERROR",
        message: "Could not reach the server. Is the API running?",
      },
      0,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    // The API returns every expected failure as
    // { error: { code, message, details } }. Anything else — a proxy error
    // page, a crash before the handlers run — is normalised into the same
    // shape so callers only ever handle one thing.
    const payload = (body as { error?: ApiErrorPayload } | null)?.error;

    throw new ApiError(
      payload ?? {
        code: "INTERNAL_ERROR",
        message: `Request failed with status ${response.status}.`,
      },
      response.status,
    );
  }

  return body as T;
}

/**
 * Builds a query string, skipping anything empty.
 *
 * Array values are repeated (`?category=A&category=B`) rather than joined,
 * which is the shape FastAPI expects for a repeatable parameter.
 *
 * Omitting empty values matters: `?search=` is not the same as no search,
 * and sending it would filter on an empty string.
 */
export function buildQuery(
  params: Record<string, string | number | boolean | string[] | null | undefined>,
): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== "") search.append(key, item);
      }
    } else {
      search.append(key, String(value));
    }
  }

  const query = search.toString();
  return query ? `?${query}` : "";
}
