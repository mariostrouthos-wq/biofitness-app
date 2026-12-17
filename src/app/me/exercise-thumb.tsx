import { youtubeId } from "@/lib/youtube";

// Colour per muscle group (Greek names as stored in the library), so an exercise without a photo still
// gets a recognisable tile instead of the same generic icon.
const GROUPS: [RegExp, string, string][] = [
  [/ώμ|δελτ/i, "from-sky-400 to-sky-600", "🤸"],
  [/τετρακ|γλουτ|οπίσθ|γάμπ|πόδ|μηρ/i, "from-amber-400 to-orange-600", "🦵"],
  [/στήθ/i, "from-rose-400 to-rose-600", "🏋️"],
  [/πλάτ|μέση|τραπ/i, "from-indigo-400 to-indigo-600", "🧗"],
  [/δικέφ|τρικέφ|πήχ|χέρ/i, "from-fuchsia-400 to-purple-600", "💪"],
  [/κοιλ|κορμ/i, "from-teal-400 to-teal-600", "🧘"],
  [/καρδ/i, "from-red-400 to-red-600", "❤️"],
  [/κινητ|διάτ/i, "from-lime-400 to-green-600", "🧘"],
];

type Ex = { image_urls: string[] | null; youtube_url: string | null; muscle_group: string | null };

/** Photo of the exercise if there is one (library photo, else the video's frame), otherwise a coloured muscle-group tile. */
export function exerciseThumb(e: Ex): string | null {
  const yt = youtubeId(e.youtube_url);
  return e.image_urls?.[0] ?? (yt ? `https://i.ytimg.com/vi/${yt}/mqdefault.jpg` : null);
}

export function ExerciseThumb({ e, className = "h-20 w-24", label }: { e: Ex; className?: string; label?: string }) {
  const src = exerciseThumb(e);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className={`${className} shrink-0 rounded-xl bg-white object-cover ring-1 ring-zinc-900/5`} loading="lazy" />;
  }
  const [, colors, icon] = GROUPS.find(([re]) => re.test(e.muscle_group ?? "")) ?? [null, "from-emerald-400 to-emerald-600", "🏋️"];
  return (
    <div className={`${className} flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-gradient-to-br ${colors} text-white`} aria-hidden>
      <span className="text-2xl leading-none">{icon}</span>
      {label && <span className="max-w-full truncate px-1 text-[10px] font-medium opacity-90">{label}</span>}
    </div>
  );
}
