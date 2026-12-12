type ApiOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  token?: string;
  body?: unknown;
};

export async function api<T>(
  path: string,
  { method = "GET", token, body }: ApiOptions = {},
): Promise<T> {
  const headers = new Headers();

  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (body !== undefined) headers.set("Content-Type", "application/json");

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = typeof data?.message === "string"
      ? data.message
      : `Request failed (${response.status}). Check that Express is running.`;

    throw new Error(message);
  }

  return data as T;
}