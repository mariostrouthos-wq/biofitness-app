// The store app (Capacitor) puts its native bridge on the page it opens. The web app does not bundle
// @capacitor/core: it talks to the PushNotifications plugin through that bridge, and does nothing in a browser.

type Listener = { remove: () => Promise<void> };
type PermissionState = "prompt" | "prompt-with-rationale" | "granted" | "denied";
export type PushPlugin = {
  checkPermissions: () => Promise<{ receive: PermissionState }>;
  requestPermissions: () => Promise<{ receive: PermissionState }>;
  register: () => Promise<void>;
  unregister?: () => Promise<void>;
  addListener: (event: string, cb: (data: never) => void) => Promise<Listener>;
};
type Bridge = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  isPluginAvailable?: (name: string) => boolean;
  Plugins?: Record<string, unknown>;
};

const TOKEN_KEY = "push_token";

/** The PushNotifications plugin and platform, or null in a browser / an older app build without it. */
export function nativePush(): { push: PushPlugin; platform: "ios" | "android" } | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as { Capacitor?: Bridge }).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  const platform = cap.getPlatform?.();
  if (platform !== "ios" && platform !== "android") return null;
  // Android needs Firebase in the build (google-services.json); until then the app has no push there.
  if (platform === "android" && process.env.NEXT_PUBLIC_ANDROID_PUSH !== "true") return null;
  if (cap.isPluginAvailable && !cap.isPluginAvailable("PushNotifications")) return null;
  const push = cap.Plugins?.PushNotifications as PushPlugin | undefined;
  return push ? { push, platform } : null;
}

export const savedToken = () => {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const keepToken = (t: string | null) => {
  try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ }
};

/** Asks the phone for its token; resolves with it (or null on error / after 15 s). */
export function registerDevice(push: PushPlugin): Promise<string | null> {
  return new Promise((resolve) => {
    const subs: Promise<Listener>[] = [];
    const done = (v: string | null) => {
      clearTimeout(timer);
      subs.forEach((s) => s.then((l) => l.remove()).catch(() => {}));
      resolve(v);
    };
    const timer = setTimeout(() => done(null), 15000);
    subs.push(push.addListener("registration", ((t: { value: string }) => done(t.value)) as (d: never) => void));
    subs.push(push.addListener("registrationError", (() => done(null)) as (d: never) => void));
    push.register().catch(() => done(null));
  });
}
