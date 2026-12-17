"use client";

import { useSyncExternalStore } from "react";
import { MYTANITA } from "@/lib/tanita";

type Platform = "android" | "ios" | "other";
const platform = (): Platform => {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "other";
};

/**
 * Opens the member's MyTANITA app. Android: opens the app if installed, else its Play Store page.
 * iPhone: the App Store page, which shows "Open" when the app is installed (MyTANITA has no public link into the app).
 * Computer: both store links.
 */
export function MyTanitaButton({ label, stores }: { label: string; stores: string }) {
  const p = useSyncExternalStore(() => () => {}, platform, () => "other" as Platform);
  const cls = "inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white";
  if (p === "android")
    return <a className={cls} href={`intent://#Intent;package=${MYTANITA.android};S.browser_fallback_url=${encodeURIComponent(MYTANITA.playUrl)};end`}>📲 {label}</a>;
  if (p === "ios") return <a className={cls} href={MYTANITA.appStoreUrl}>📲 {label}</a>;
  return (
    <p className="text-sm text-zinc-600 dark:text-zinc-400">
      {stores}{" "}
      <a className="underline" href={MYTANITA.appStoreUrl} target="_blank" rel="noreferrer">App Store</a> ·{" "}
      <a className="underline" href={MYTANITA.playUrl} target="_blank" rel="noreferrer">Google Play</a>
    </p>
  );
}
