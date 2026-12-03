import { youtubeId } from "@/lib/youtube";
import { getI18n } from "@/lib/i18n/server";

export function YouTubeEmbed({ url, title }: { url: string | null; title: string }) {
  const id = youtubeId(url);
  if (!id) return null;
  return (
    <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
      <iframe
        className="h-full w-full"
        src={`https://www.youtube-nocookie.com/embed/${id}`}
        title={title}
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}

export async function YouTubeThumb({ url, title, image }: { url: string | null; title: string; image?: string | null }) {
  const id = youtubeId(url);
  const { t } = await getI18n();
  if (!id && image)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={image} alt={title} className="aspect-video w-full rounded-lg bg-white object-contain" loading="lazy" />
    );
  if (!id) return <div className="flex aspect-video items-center justify-center rounded-lg bg-zinc-100 text-xs text-zinc-400 dark:bg-zinc-800">{t("Χωρίς βίντεο")}</div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt={title} className="aspect-video w-full rounded-lg object-cover" loading="lazy" />
  );
}
