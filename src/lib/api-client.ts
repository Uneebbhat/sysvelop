import type { FieldErrors } from "./careers-schema";

// Browser side of src/lib/api.ts: one call, one result in the shape the admin forms already use.

export type ApiResult<T = unknown> = { ok: true; data: T } | { ok: false; status: number; message: string; errors?: FieldErrors };

export async function callApi<T = unknown>(url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: json as T };
    const error = json?.error as { message?: string; fields?: FieldErrors } | undefined;
    return { ok: false, status: res.status, message: error?.message ?? "That didn't work. Try again.", errors: error?.fields };
  } catch {
    return { ok: false, status: 0, message: "Could not reach the server. Try again." };
  }
}
