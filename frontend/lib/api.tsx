export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";
//process.env.NEXT_PUBLIC_API_BASE_URL is the environment variable for the API base URL

export async function apiGet<T>(path: string): Promise<T> {
  const base = API_BASE_URL.replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${base}${normalizedPath}`;
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch (err) {
    const error: any = new Error("Network error while calling API");
    error.cause = err;
    error.url = url;
    throw error;
  }
  if (!res.ok) {
    let detail: any = null;
    try {
      detail = await res.json();
    } catch {}
    const err: any = new Error("Request failed");
    err.status = res.status;
    err.detail = detail;
    throw err;
  }
  return res.json();
}
