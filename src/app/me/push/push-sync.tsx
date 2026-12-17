"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { nativePush, registerDevice, keepToken } from "./native";
import { savePushToken } from "./actions";

/**
 * Runs in the store app on every start: if the member already allowed notifications, it refreshes the phone's
 * token on the server (tokens change), and a tap on a notification opens the page it points to.
 */
export function PushSync() {
  const router = useRouter();
  useEffect(() => {
    const n = nativePush();
    if (!n) return;
    let gone = false;
    const tap = n.push.addListener("pushNotificationActionPerformed", ((a: { notification?: { data?: { url?: string } } }) => {
      const url = a.notification?.data?.url;
      if (url && url.startsWith("/")) router.push(url);
    }) as (d: never) => void);
    (async () => {
      const { receive } = await n.push.checkPermissions();
      if (receive !== "granted" || gone) return;
      const token = await registerDevice(n.push);
      if (token && !gone && (await savePushToken(token, n.platform))) keepToken(token);
    })().catch(() => {});
    return () => {
      gone = true;
      tap.then((l) => l.remove()).catch(() => {});
    };
  }, [router]);
  return null;
}
