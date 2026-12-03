import ExcelJS from "exceljs";

export type ImportRow = {
  full_name: string;
  email: string | null;
  phone: string | null;
  birth_date: string | null;
  notes: string | null;
  address: string | null;
  card_number: string | null;
};

/** Decodes an uploaded CSV: UTF-8 if valid, otherwise Greek Windows (GymMaster exports). */
export function decodeCsv(buf: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1253").decode(buf);
  }
}

/** Parses CSV text (comma or semicolon, quoted fields, BOM) into rows of cells. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const delim = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export async function parseXlsx(buf: ArrayBuffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const rows: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (r) => {
    const cells: string[] = [];
    for (let i = 1; i <= r.cellCount; i++) {
      const v = r.getCell(i).value;
      if (v instanceof Date) cells.push(v.toISOString().slice(0, 10));
      else if (v && typeof v === "object" && "text" in v) cells.push(String(v.text));
      else if (v && typeof v === "object" && "result" in v) cells.push(String(v.result ?? ""));
      else cells.push(v == null ? "" : String(v));
    }
    rows.push(cells);
  });
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9α-ω]/g, "");

const aliases: Record<string, string[]> = {
  first: ["firstname", "first", "ονομα", "givenname"],
  last: ["lastname", "last", "surname", "επωνυμο", "familyname"],
  full: ["name", "fullname", "ονοματεπωνυμο", "clientname", "πελατης", "μελος"],
  email: ["email", "emailaddress", "mail", "ηλεκτρονικοταχυδρομειο"],
  phone: ["phone", "phonenumber", "mobile", "tel", "telephone", "τηλεφωνο", "κινητο", "cell"],
  birth: ["birthdate", "birthday", "dateofbirth", "dob", "ημερομηνιαγεννησης", "γενεθλια"],
  notes: ["notes", "note", "σημειωσεις", "comments", "σχολια"],
  address: ["address", "διευθυνση"],
  card: ["card", "membershipcard", "cardnumber", "καρτα", "αριθμοσκαρτας"],
  balance: ["balance", "υπολοιπο", "οφειλη"],
  expiry: ["expiry", "expires", "enddate", "ληξη", "ημερομηνιαληξης"],
  code: ["code", "κωδικος"],
};

/** Maps header names (English or Greek, any case) to known fields. */
export function detectColumns(header: string[]) {
  const found: Partial<Record<keyof typeof aliases, number>> = {};
  header.forEach((h, i) => {
    const n = norm(h);
    for (const [field, names] of Object.entries(aliases) as [keyof typeof aliases, string[]][]) {
      if (found[field] === undefined && names.includes(n)) found[field] = i;
    }
  });
  return found;
}

function toIsoDate(s: string): string | null {
  const t = s.trim();
  if (!t) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/); // DD/MM/YYYY (Cyprus format)
  if (m) {
    const y = m[3].length === 2 ? `19${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

function cleanPhone(s: string): string | null {
  const t = s.replace(/[^\d+]/g, "");
  if (!t) return null;
  if (t.startsWith("+")) return t;
  if (t.startsWith("00")) return "+" + t.slice(2);
  if (/^357\d{8}$/.test(t)) return "+" + t;
  if (/^9\d{7}$/.test(t) || /^2\d{7}$/.test(t)) return "+357" + t; // Cyprus numbers without code
  return t;
}

export function rowsToMembers(rows: string[][]): { members: ImportRow[]; skipped: number; columns: string[] } {
  if (rows.length < 2) return { members: [], skipped: 0, columns: [] };
  const [header, ...data] = rows;
  const col = detectColumns(header);
  const columns = Object.keys(col);
  const get = (r: string[], k: keyof typeof col) => (col[k] !== undefined ? (r[col[k]!] ?? "").trim() : "");
  const members: ImportRow[] = [];
  let skipped = 0;
  const seen = new Set<string>();
  const seenEmails = new Set<string>();
  for (const r of data) {
    const full = get(r, "full") || [get(r, "first"), get(r, "last")].filter(Boolean).join(" ");
    const rawEmail = get(r, "email").toLowerCase();
    const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rawEmail) ? rawEmail : null;
    const phone = cleanPhone(get(r, "phone"));
    if (!full.trim()) {
      skipped++;
      continue;
    }
    // Same person = same name and same email/phone (families often share one email)
    const key = `${full.replace(/\s+/g, " ").trim().toLowerCase()}|${email ?? phone ?? ""}`;
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);
    // Email must be unique per member (it links the client's login), so a shared family email stays on the first one
    let ownEmail = email;
    let shared = "";
    if (email && seenEmails.has(email)) {
      ownEmail = null;
      shared = `Κοινό email με άλλο μέλος: ${email}`;
    } else if (email) seenEmails.add(email);
    members.push({
      full_name: full.replace(/\s+/g, " ").trim(),
      email: ownEmail,
      phone,
      birth_date: toIsoDate(get(r, "birth")),
      notes: [extraNotes(get(r, "notes"), get(r, "code"), get(r, "balance"), get(r, "expiry")), shared].filter(Boolean).join("\n") || null,
      address: get(r, "address") || null,
      card_number: /^0*$/.test(get(r, "card")) ? null : get(r, "card"),
    });
  }
  return { members, skipped, columns };
}

/** Keeps old-system details (code, balance, expiry) in the member notes so nothing is lost. */
function extraNotes(notes: string, code: string, balance: string, expiry: string): string | null {
  const parts = [notes];
  const old: string[] = [];
  if (code) old.push(`κωδικός ${code}`);
  if (balance && !/^0+([.,]0+)?\s*€?$/.test(balance.trim())) old.push(`υπόλοιπο ${balance}`);
  if (expiry && /\d/.test(expiry)) old.push(`λήξη ${expiry}`);
  if (old.length) parts.push(`Από παλιό σύστημα: ${old.join(", ")}`);
  const out = parts.filter(Boolean).join("\n");
  return out || null;
}
