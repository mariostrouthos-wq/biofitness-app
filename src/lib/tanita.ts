/**
 * Reads body composition files from Tanita: the CSV that the MyTANITA app and the TANITA App Universe export,
 * and the code/value lines that professional scales (MC-580/780/980, BC-601…) write to an SD card or GMON.
 * Pure TypeScript with no imports, so the same file can be used by the client, the server and other apps.
 */

export const BODY_FIELDS = [
  "weight_kg",
  "bmi",
  "body_fat_pct",
  "fat_mass_kg",
  "muscle_mass_kg",
  "bone_mass_kg",
  "body_water_pct",
  "visceral_fat",
  "metabolic_age",
  "bmr_kcal",
  "physique_rating",
] as const;
export type BodyField = (typeof BODY_FIELDS)[number];

export const SEGMENTS = ["right_arm", "left_arm", "right_leg", "left_leg", "trunk"] as const;
export type Segment = (typeof SEGMENTS)[number];
export type Segments = { fat_pct?: Partial<Record<Segment, number>>; muscle_kg?: Partial<Record<Segment, number>> };

export type TanitaReading = {
  measured_on: string; // yyyy-mm-dd
  measured_time: string | null; // hh:mm
  person: { name?: string; id?: string; email?: string };
  values: Partial<Record<BodyField, number>>;
  segments?: Segments;
};

export type TanitaParse = {
  format: "columns" | "codes";
  readings: TanitaReading[];
  /** Fields found in the file (at least one reading has them). */
  fields: BodyField[];
  /** Rows that had a date problem or no values. */
  skipped: number;
};

/** Plausible ranges: values outside are dropped (wrong column, wrong unit). */
export const RANGES: Record<BodyField, [number, number]> = {
  weight_kg: [10, 400],
  bmi: [5, 100],
  body_fat_pct: [1, 80],
  fat_mass_kg: [0.5, 300],
  muscle_mass_kg: [5, 200],
  bone_mass_kg: [0.3, 15],
  body_water_pct: [15, 85],
  visceral_fat: [1, 60],
  metabolic_age: [5, 120],
  bmr_kcal: [500, 6000],
  physique_rating: [1, 9],
};

const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** "72,5 kg" → 72.5; "1.234,5" → 1234.5; empty or text → null. */
export function toNumber(raw: string | undefined): number | null {
  if (raw == null) return null;
  let s = raw.replace(/[^\d.,-]/g, "");
  if (!/\d/.test(s)) return null;
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Splits CSV text into rows (comma, semicolon or tab; quoted fields; BOM). */
export function splitCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const first = src.split(/\r?\n/, 1)[0] ?? "";
  const count = (c: string) => first.split(c).length - 1;
  const delim = [",", ";", "\t"].sort((a, b) => count(b) - count(a))[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows.map((r) => r.map((x) => x.trim()));
}

type RawDate = { a: number; b: number; y: number; iso: boolean };
function splitDate(s: string): RawDate | null {
  let m = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return { y: +m[1], a: +m[2], b: +m[3], iso: true };
  m = s.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) return { a: +m[1], b: +m[2], y: m[3].length === 2 ? 2000 + +m[3] : +m[3], iso: false };
  return null;
}
function timeOf(s: string | undefined): string | null {
  const m = s?.match(/(\d{1,2}):(\d{2})/);
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}
/** Day-first (European) unless some date in the file can only be month-first. */
function dateResolver(samples: string[]) {
  const parts = samples.map(splitDate).filter((x): x is RawDate => !!x && !x.iso);
  const dayFirst = !parts.some((p) => p.b > 12) || parts.some((p) => p.a > 12);
  return (s: string): string | null => {
    const p = splitDate(s);
    if (!p) return null;
    const [month, day] = p.iso ? [p.a, p.b] : dayFirst ? [p.b, p.a] : [p.a, p.b];
    if (month < 1 || month > 12 || day < 1 || day > 31 || p.y < 1990 || p.y > 2100) return null;
    return `${p.y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };
}

function clean(values: Partial<Record<BodyField, number>>) {
  const out: Partial<Record<BodyField, number>> = {};
  for (const f of BODY_FIELDS) {
    const v = values[f];
    if (v == null) continue;
    const [lo, hi] = RANGES[f];
    if (v >= lo && v <= hi) out[f] = Math.round(v * 100) / 100;
  }
  // Fill in what can be worked out from the rest.
  if (out.fat_mass_kg == null && out.weight_kg && out.body_fat_pct) out.fat_mass_kg = Math.round(out.weight_kg * out.body_fat_pct) / 100;
  if (out.body_fat_pct == null && out.weight_kg && out.fat_mass_kg) out.body_fat_pct = Math.round((out.fat_mass_kg / out.weight_kg) * 1000) / 10;
  return out;
}

// ---------- Format 1: column headers (MyTANITA app, App Universe, spreadsheets) ----------

type Col =
  | { kind: "date" | "time" | "datetime" | "name" | "first" | "last" | "id" | "email" }
  | { kind: "field"; field: BodyField; scale?: number; waterKg?: boolean }
  | { kind: "segment"; part: "fat_pct" | "muscle_kg"; seg: Segment };

function segmentOf(h: string): Segment | null {
  const right = /\b(right|rechts?|r)\b|δεξ/.test(h);
  const left = /\b(left|links?|l)\b|αριστ/.test(h);
  if (/trunk|torso|rumpf|κορμ/.test(h)) return "trunk";
  if (/\barm|χερ|βραχ/.test(h)) return right ? "right_arm" : left ? "left_arm" : null;
  if (/\bleg|\bbein|ποδ|σκελ/.test(h)) return right ? "right_leg" : left ? "left_leg" : null;
  return null;
}

/** Works out what a header means. Exported for tests. */
export function classifyHeader(raw: string): Col | null {
  const h = fold(raw);
  if (!h) return null;
  const isKg = /\bkg\b|\(kg\)|\blbs?\b/.test(h);
  const isPct = /%|percent|pct|ποσοστ/.test(h);
  if (/e-?mail/.test(h)) return { kind: "email" };
  if (/^(date ?\/ ?time|datetime|timestamp|measured at|zeitpunkt)$/.test(h)) return { kind: "datetime" };
  if (/date|datum|ημερομην|fecha|data\b/.test(h)) return /time|zeit|ωρα/.test(h) ? { kind: "datetime" } : { kind: "date" };
  if (/^(time|zeit|ωρα|uhrzeit|hora)\b/.test(h)) return { kind: "time" };
  if (/first ?name|vorname|^ονομα$/.test(h)) return { kind: "first" };
  if (/last ?name|surname|nachname|επωνυμο/.test(h)) return { kind: "last" };
  if (/^(name|client|client name|customer|full name|ονοματεπωνυμο|πελατης|μελος|kunde)$/.test(h)) return { kind: "name" };
  if (/^(id|client id|customer id|client number|member id|κωδικος|kundennummer|id no\.?)$/.test(h)) return { kind: "id" };

  const seg = segmentOf(h);
  if (seg && /fat|fett|λιπ/.test(h)) return { kind: "segment", part: "fat_pct", seg };
  if (seg && /muscle|muskel|μυ/.test(h)) return { kind: "segment", part: "muscle_kg", seg };
  if (seg) return null;

  if (/goal|target|ideal|ziel|στοχ|range|min\b|max\b/.test(h)) return null;
  if (/visceral|viszeral|σπλαχν/.test(h)) return { kind: "field", field: "visceral_fat" };
  if (/metab.*(age|alter)|(age|ηλικια).*metab|μεταβολικη ηλικια|stoffwechselalter/.test(h)) return { kind: "field", field: "metabolic_age" };
  if (/\bbmr\b|basal|grundumsatz|βασικ.*μεταβολ|μεταβολ.*ηρεμ/.test(h)) return { kind: "field", field: "bmr_kcal", scale: /\bkj\b/.test(h) ? 1 / 4.184 : 1 };
  if (/physique|body type|korpertyp|σωματοτυπ|σωματικη διαπλαση/.test(h)) return { kind: "field", field: "physique_rating" };
  if (/\bbmi\b|body mass index|δεικτης μαζας/.test(h)) return { kind: "field", field: "bmi" };
  if (/bone|knochen|οστ/.test(h)) return { kind: "field", field: "bone_mass_kg" };
  if (/water|wasser|νερο|υγρ|\btbw\b/.test(h)) return { kind: "field", field: "body_water_pct", waterKg: isKg || /\(l\)|litre|liter/.test(h) };
  if (/quality|score|qualitat|ποιοτητ/.test(h)) return null;
  if (/muscle|muskel|μυικ|μυϊκ|\bffm\b|fat ?free|lean/.test(h)) return /fat ?free|\bffm\b|lean/.test(h) ? null : { kind: "field", field: "muscle_mass_kg" };
  if (/fat|fett|λιπ/.test(h)) return isKg || /mass|masse|μαζα/.test(h) && !isPct ? { kind: "field", field: "fat_mass_kg" } : { kind: "field", field: "body_fat_pct" };
  if (/weight|gewicht|βαρος|peso|poids|^wt\b/.test(h)) return { kind: "field", field: "weight_kg", scale: /\blbs?\b/.test(h) ? 0.45359237 : 1 };
  return null;
}

function parseColumns(rows: string[][]): TanitaParse | null {
  // The header is the first row (of the first 10) that names a date and at least one value.
  for (let hi = 0; hi < Math.min(rows.length, 10); hi++) {
    const cols = rows[hi].map(classifyHeader);
    const hasDate = cols.some((c) => c?.kind === "date" || c?.kind === "datetime");
    const hasField = cols.some((c) => c?.kind === "field");
    if (!hasDate || !hasField) continue;
    // When two columns mean the same field, keep the first.
    const seen = new Set<string>();
    const used = cols.map((c) => {
      if (!c) return null;
      const key = c.kind === "field" ? c.field : c.kind === "segment" ? `${c.part}.${c.seg}` : c.kind;
      if (seen.has(key)) return null;
      seen.add(key);
      return c;
    });
    const body = rows.slice(hi + 1);
    const dateIdx = used.findIndex((c) => c?.kind === "date" || c?.kind === "datetime");
    const resolve = dateResolver(body.map((r) => r[dateIdx] ?? ""));
    const readings: TanitaReading[] = [];
    let skipped = 0;
    for (const r of body) {
      let on: string | null = null;
      let at: string | null = null;
      const person: TanitaReading["person"] = {};
      const values: Partial<Record<BodyField, number>> = {};
      const segments: Segments = {};
      let waterKg: number | null = null;
      let first = "", last = "";
      used.forEach((c, i) => {
        const cell = r[i] ?? "";
        if (!c || !cell) return;
        if (c.kind === "date") on = resolve(cell) ?? on;
        else if (c.kind === "datetime") { on = resolve(cell) ?? on; at = timeOf(cell.replace(/^[^ T]*/, "")) ?? at; }
        else if (c.kind === "time") at = timeOf(cell);
        else if (c.kind === "name") person.name = cell;
        else if (c.kind === "first") first = cell;
        else if (c.kind === "last") last = cell;
        else if (c.kind === "id") person.id = cell;
        else if (c.kind === "email") person.email = cell.toLowerCase();
        else if (c.kind === "segment") {
          const v = toNumber(cell);
          if (v != null) (segments[c.part] ??= {})[c.seg] = v;
        } else if (c.kind === "field") {
          const v = toNumber(cell);
          if (v == null) return;
          if (c.field === "body_water_pct" && c.waterKg) waterKg = v;
          else values[c.field] = v * (c.scale ?? 1);
        }
      });
      if (!person.name && (first || last)) person.name = `${first} ${last}`.trim();
      if (waterKg != null && values.weight_kg) values.body_water_pct = (waterKg / values.weight_kg) * 100;
      const v = clean(values);
      if (!on || !Object.keys(v).length) { skipped++; continue; }
      const reading: TanitaReading = { measured_on: on, measured_time: at, person, values: v };
      if (segments.fat_pct || segments.muscle_kg) reading.segments = segments;
      readings.push(reading);
    }
    return finish("columns", readings, skipped);
  }
  return null;
}

// ---------- Format 2: code/value pairs from professional scales ----------

const CODES: Record<string, BodyField> = {
  Wk: "weight_kg",
  MI: "bmi",
  FW: "body_fat_pct",
  fW: "fat_mass_kg",
  mW: "muscle_mass_kg",
  bW: "bone_mass_kg",
  bw: "bone_mass_kg",
  ww: "body_water_pct",
  IF: "visceral_fat",
  rA: "metabolic_age",
  rB: "bmr_kcal",
  Bt: "physique_rating",
};
const SEG_CODES: Record<string, ["fat_pct" | "muscle_kg", Segment]> = {
  Fr: ["fat_pct", "right_arm"], Fl: ["fat_pct", "left_arm"], FR: ["fat_pct", "right_leg"], FL: ["fat_pct", "left_leg"], FT: ["fat_pct", "trunk"],
  mr: ["muscle_kg", "right_arm"], ml: ["muscle_kg", "left_arm"], mR: ["muscle_kg", "right_leg"], mL: ["muscle_kg", "left_leg"], mT: ["muscle_kg", "trunk"],
};

function codePairs(row: string[]): Map<string, string> | null {
  // Lines may start with a header like {0,16,~0,1,~1,1,~2,1 before the pairs; find "DT" or "Wk" and walk pairs from there.
  const start = row.findIndex((c, i) => (c === "MO" || c === "DT" || c === "Wk") && i + 1 < row.length);
  if (start < 0) return null;
  const map = new Map<string, string>();
  for (let i = start; i + 1 < row.length; i += 2) map.set(row[i].replace(/^"|"$/g, ""), row[i + 1].replace(/^"|"$/g, ""));
  return map.has("DT") && map.has("Wk") ? map : null;
}

function parseCodes(rows: string[][]): TanitaParse | null {
  const maps = rows.map(codePairs);
  if (!maps.some(Boolean)) return null;
  const resolve = dateResolver(maps.map((m) => m?.get("DT") ?? ""));
  const readings: TanitaReading[] = [];
  let skipped = 0;
  for (const m of maps) {
    if (!m) { skipped++; continue; }
    const on = resolve(m.get("DT") ?? "");
    const values: Partial<Record<BodyField, number>> = {};
    for (const [code, field] of Object.entries(CODES)) {
      const v = toNumber(m.get(code));
      if (v != null && values[field] == null) values[field] = v;
    }
    // Some scales give BMR in kJ (values above ~6000 are kJ).
    if (values.bmr_kcal && values.bmr_kcal > 6000) values.bmr_kcal = values.bmr_kcal / 4.184;
    // Total body water in kg (wW) when no percentage.
    const tbw = toNumber(m.get("wW"));
    if (values.body_water_pct == null && tbw && values.weight_kg) values.body_water_pct = (tbw / values.weight_kg) * 100;
    const segments: Segments = {};
    for (const [code, [part, seg]] of Object.entries(SEG_CODES)) {
      const v = toNumber(m.get(code));
      if (v != null) (segments[part] ??= {})[seg] = v;
    }
    const v = clean(values);
    if (!on || !Object.keys(v).length) { skipped++; continue; }
    const id = m.get("ID") ?? m.get("Id") ?? m.get("No") ?? m.get("~0");
    const reading: TanitaReading = { measured_on: on, measured_time: timeOf(m.get("Ti")), person: id && id !== "0" ? { id } : {}, values: v };
    if (segments.fat_pct || segments.muscle_kg) reading.segments = segments;
    readings.push(reading);
  }
  return finish("codes", readings, skipped);
}

function finish(format: TanitaParse["format"], readings: TanitaReading[], skipped: number): TanitaParse {
  const fields = BODY_FIELDS.filter((f) => readings.some((r) => r.values[f] != null));
  readings.sort((a, b) => (a.measured_on + (a.measured_time ?? "")).localeCompare(b.measured_on + (b.measured_time ?? "")));
  return { format, readings, fields, skipped };
}

/** Reads a Tanita export. Returns null when the file has neither recognisable headers nor scale codes. */
export function parseTanita(text: string): TanitaParse | null {
  const rows = splitCsv(text);
  return parseCodes(rows) ?? parseColumns(rows);
}

/** Bytes → text: UTF-8, or Greek Windows encoding when the file is not valid UTF-8. */
export function decodeTanita(buf: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1253").decode(buf);
  }
}

/** Key that identifies one reading of one member, to skip ones already saved. */
export const readingKey = (on: string, time: string | null | undefined, weight: number | null | undefined) =>
  `${on}|${(time ?? "").slice(0, 5)}|${weight != null ? Number(weight).toFixed(1) : ""}`;

/** Where the member's MyTANITA app opens (official TANITA Europe app). */
export const MYTANITA = {
  android: "com.tanita.mytanita",
  iosId: "1139808391",
  playUrl: "https://play.google.com/store/apps/details?id=com.tanita.mytanita",
  appStoreUrl: "https://apps.apple.com/app/id1139808391",
};
