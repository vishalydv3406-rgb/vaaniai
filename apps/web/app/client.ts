import { create } from "zustand";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
export const langs: Record<string, string> = {
  auto: "Auto detect",
  en: "English",
  hi: "Hindi",
  ta: "Tamil",
  te: "Telugu",
  bn: "Bengali",
  mr: "Marathi",
  gu: "Gujarati",
  kn: "Kannada",
  ml: "Malayalam",
  pa: "Punjabi",
  ur: "Urdu",
  or: "Odia",
  as: "Assamese",
  sa: "Sanskrit",
  ne: "Nepali",
  kok: "Konkani",
  mai: "Maithili",
  sd: "Sindhi",
  ks: "Kashmiri",
  doi: "Dogri",
  brx: "Bodo",
  mni: "Manipuri",
  sat: "Santali",
};
export const modes = [
  "Assistant",
  "Translate",
  "Documents",
  "Study",
  "Lecture",
  "Meeting",
  "Research",
  "Government",
  "Tasks",
  "Memory",
  "History",
  "Analytics",
  "Settings",
  "Account",
  "Privacy",
  "About",
];
export const useUI = create<{ page: string; go: (page: string) => void }>(
  (set) => ({ page: "Home", go: (page) => set({ page }) }),
);
export const api =
  (process.env.NEXT_PUBLIC_API ||
    (process.env.NODE_ENV === "production"
      ? "https://vaaniai-api.onrender.com"
      : "http://localhost:8000")) + "/api/v1";
export let auth: SupabaseClient | undefined;
export async function health() {
  const r = await fetch(api + "/health", {
    signal: AbortSignal.timeout(75000),
  });
  if (!r.ok) throw Error("Service unavailable");
  const h = await r.json();
  if (!auth && h.url && h.publishable)
    auth = createClient(h.url, h.publishable);
  if (auth) {
    const config = await fetch(h.url + "/auth/v1/settings", {
      headers: { apikey: h.publishable },
      signal: AbortSignal.timeout(5000),
    })
      .then((r) => r.json())
      .catch(() => null);
    h.google = config?.external?.google === true;
  }
  return h;
}
let pending: Promise<string> | undefined;
async function session() {
  const s = await auth?.auth.getSession();
  if (s?.data.session) return s.data.session.access_token;
  let key = localStorage.getItem("guest");
  if (!key) {
    const r = await fetch(api + "/auth/guest", {
      method: "POST",
      signal: AbortSignal.timeout(90000),
    });
    if (!r.ok) throw Error("Guest access unavailable");
    key = (await r.json()).token as string;
    localStorage.setItem("guest", key);
  }
  return key;
}
export async function call(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
  method?: string,
) {
  const token = await (pending ??= session().finally(() => {
    pending = undefined;
  }));
  const form = body instanceof FormData;
  const r = await fetch(api + path, {
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(180000)])
      : AbortSignal.timeout(120000),
    method: method || (body ? "POST" : "GET"),
    headers: {
      Authorization: "Bearer " + token,
      ...(form ? {} : { "Content-Type": "application/json" }),
    },
    body: form ? body : JSON.stringify(body),
  });
  if (!r.ok) {
    let d = (await r.json().catch(() => ({}))).detail;
    throw Error(
      typeof d === "string"
        ? d
        : Array.isArray(d) && d[0]?.msg
          ? d[0].msg
          : r.status === 429
            ? "Too many requests. Wait before retrying."
            : r.status >= 500
              ? "The server is temporarily unavailable. Retry in a moment."
              : "Request failed (" + r.status + ")",
    );
  }
  if (path === "/voice/synthesize") return r.blob();
  return path.endsWith("/stream") ? r.body! : r.json();
}
export function download(x: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(x, null, 2)], { type: "application/json" }),
  );
  a.download = "vaani-export.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
