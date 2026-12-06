import { getI18n } from "@/lib/i18n/server";
import { exerciseName } from "@/lib/i18n/core";
import { YouTubeEmbed } from "@/components/youtube";
import { youtubeId } from "@/lib/youtube";
import { youtubeSearchUrl } from "@/lib/library";
import { prescriptionParts } from "@/app/(staff)/programs/[id]/prescription";
import type { PlanExercise } from "@/lib/member";

/** Header of one exercise in the client app: photo, name, what to do, and how-to (photos, video, instructions). */
export async function ExerciseInfo({ row, index }: { row: PlanExercise; index: number }) {
  const { t, lang } = await getI18n();
  const e = row.exercises;
  const name = exerciseName(e, lang);
  const images = e.image_urls ?? [];
  const instructions = lang === "en" ? e.instructions_en ?? e.instructions : e.instructions ?? e.instructions_en;
  const ytThumb = youtubeId(e.youtube_url);
  const thumb = images[0] ?? (ytThumb ? `https://i.ytimg.com/vi/${ytThumb}/mqdefault.jpg` : null);
  return (
    <div>
      <div className="flex gap-3">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="h-16 w-20 shrink-0 rounded-lg bg-white object-cover" loading="lazy" />
        ) : (
          <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-2xl dark:bg-zinc-800" aria-hidden>🏋️</div>
        )}
        <div className="min-w-0">
          <p className="font-semibold leading-snug">
            <span className="text-zinc-400">{index}.</span> {name}
            {row.superset && <span className="ml-2 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-normal text-violet-700 dark:bg-violet-950 dark:text-violet-300">{t("Υπερσειρά {s}", { s: row.superset })}</span>}
          </p>
          <p className="text-sm text-emerald-700 dark:text-emerald-400">{prescriptionParts(row, t).join(" · ")}</p>
          {row.note && <p className="text-sm text-zinc-500">{t(row.note)}</p>}
          <a href={e.youtube_url || youtubeSearchUrl(e.name, e.name_en)} target="_blank" rel="noreferrer" className="text-sm text-red-600 underline">▶ {t("Βίντεο")}</a>
        </div>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-zinc-500">{t("Πώς γίνεται")}</summary>
        <div className="mt-2 space-y-2">
          {images.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {images.slice(0, 2).map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt={`${name} ${i + 1}`} className="w-full rounded-lg border border-zinc-200 bg-white object-contain dark:border-zinc-800" loading="lazy" />
              ))}
            </div>
          )}
          {ytThumb ? (
            <YouTubeEmbed url={e.youtube_url} title={name} />
          ) : (
            <a href={youtubeSearchUrl(e.name, e.name_en)} target="_blank" rel="noreferrer" className="text-red-600 underline">▶ {t("Βίντεο στο YouTube")}</a>
          )}
          {instructions && <p className="whitespace-pre-line text-zinc-700 dark:text-zinc-300">{instructions}</p>}
        </div>
      </details>
    </div>
  );
}
