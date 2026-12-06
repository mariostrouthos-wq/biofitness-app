import { LineChart } from "@/components/charts";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { BODY_FIELDS, type BodyField, type Segment } from "@/lib/tanita";
import { bodyFieldLabels } from "@/components/tanita-labels";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Row = { measured_on: string; measured_time: string | null; segments: { fat_pct?: Partial<Record<Segment, number>>; muscle_kg?: Partial<Record<Segment, number>> } | null } & Partial<Record<BodyField, number | null>>;

const CHARTS: { field: BodyField; color: string }[] = [
  { field: "weight_kg", color: "var(--viz-3)" },
  { field: "body_fat_pct", color: "var(--viz-2)" },
  { field: "muscle_mass_kg", color: "var(--viz-1)" },
  { field: "visceral_fat", color: "var(--viz-2)" },
];
const TILES: BodyField[] = ["weight_kg", "body_fat_pct", "muscle_mass_kg", "visceral_fat", "metabolic_age", "body_water_pct", "bmr_kcal", "bone_mass_kg", "bmi"];
const SEG_ORDER: Segment[] = ["right_arm", "left_arm", "trunk", "right_leg", "left_leg"];

/**
 * Body composition of a member (from the Tanita scale or typed in): latest values with the change since the
 * first measurement, and a line per value over time. Works for staff and for the member (RLS).
 */
export async function BodyComposition({ supabase, memberId, card }: { supabase: Supabase; memberId: string; card: string }) {
  const { t, lang, date } = await getI18n();
  const labels = bodyFieldLabels(t);
  const { data } = await supabase
    .from("measurements")
    .select(`measured_on, measured_time, segments, ${BODY_FIELDS.join(", ")}`)
    .eq("member_id", memberId)
    .order("measured_on")
    .order("measured_time", { nullsFirst: true })
    .limit(400);
  const rows = ((data ?? []) as unknown as Row[]).filter((r) => BODY_FIELDS.some((f) => r[f] != null));
  if (!rows.length) return null;

  const fmt = (v: number) => new Intl.NumberFormat(lang === "en" ? "en-GB" : "el-GR", { maximumFractionDigits: 1 }).format(v);
  const short = (d: string) => date(d).replace(/[./-]?\s?\d{4}$/, "");
  const series = (f: BodyField) => rows.filter((r) => r[f] != null).map((r) => ({ on: r.measured_on, v: Number(r[f]) }));
  const latest = rows[rows.length - 1];
  const lastSeg = [...rows].reverse().find((r) => r.segments)?.segments;
  const segNames: Record<Segment, string> = { right_arm: t("Δεξί χέρι"), left_arm: t("Αριστερό χέρι"), trunk: t("Κορμός"), right_leg: t("Δεξί πόδι"), left_leg: t("Αριστερό πόδι") };

  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="mb-1 font-semibold">⚖️ {t("Σύσταση σώματος")}</h2>
        <p className="mb-3 text-xs text-zinc-500">{t("Τελευταία μέτρηση: {date}", { date: date(latest.measured_on) })} · {t("αλλαγή από την πρώτη ({date})", { date: date(rows[0].measured_on) })}</p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {TILES.map((f) => {
            const s = series(f);
            if (!s.length) return null;
            const last = s[s.length - 1].v;
            const diff = s.length > 1 ? last - s[0].v : null;
            return (
              <div key={f} className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-800/60">
                <dt className="text-xs text-zinc-500">{labels[f].name}</dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {fmt(last)}<span className="ml-0.5 text-xs font-normal text-zinc-500">{labels[f].unit}</span>
                  {diff != null && Math.abs(diff) >= 0.05 && (
                    <span className="ml-2 text-xs font-normal text-zinc-600 dark:text-zinc-400">{diff > 0 ? "▲ +" : "▼ "}{fmt(diff)}</span>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        {lastSeg && (lastSeg.fat_pct || lastSeg.muscle_kg) && (
          <div className="mt-4 overflow-x-auto">
            <h3 className="mb-1 text-sm font-medium">{t("Ανά περιοχή σώματος")}</h3>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-zinc-500"><th className="font-normal" /><th className="font-normal">{t("Λίπος")} %</th><th className="font-normal">{t("Μυϊκή μάζα")} kg</th></tr></thead>
              <tbody>
                {SEG_ORDER.filter((s) => lastSeg.fat_pct?.[s] != null || lastSeg.muscle_kg?.[s] != null).map((s) => (
                  <tr key={s} className="border-t border-zinc-100 dark:border-zinc-800">
                    <td className="py-1">{segNames[s]}</td>
                    <td className="tabular-nums">{lastSeg.fat_pct?.[s] != null ? fmt(lastSeg.fat_pct[s]!) : "—"}</td>
                    <td className="tabular-nums">{lastSeg.muscle_kg?.[s] != null ? fmt(lastSeg.muscle_kg[s]!) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {CHARTS.map(({ field, color }) => {
        const s = series(field).slice(-30);
        if (s.length < 2) return null;
        return (
          <section key={field} className={card}>
            <h2 className="mb-2 font-semibold">{labels[field].name}{labels[field].unit && <span className="font-normal text-zinc-500"> ({labels[field].unit})</span>}</h2>
            <LineChart lang={lang} labels={s.map((p) => short(p.on))} series={{ name: labels[field].name, values: s.map((p) => p.v), color }} unit={labels[field].unit} />
          </section>
        );
      })}
    </div>
  );
}
