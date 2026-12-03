import ExcelJS from "exceljs";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";

// Downloads all members as an Excel file (staff only).
export async function GET() {
  const profile = await getProfile();
  if (!profile || profile.role === "client") return new Response("Unauthorized", { status: 401 });
  const supabase = await createClient();
  const { t } = await getI18n();
  const [{ data: members }, { data: balances }] = await Promise.all([
    supabase.from("members").select("id, full_name, email, phone, birth_date, joined_on, status, notes").order("full_name"),
    supabase.from("member_balances").select("member_id, balance"),
  ]);
  const balanceOf = new Map(balances?.map((b) => [b.member_id, Number(b.balance)]));

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(t("Μέλη"));
  ws.columns = [
    { header: t("Ονοματεπώνυμο"), key: "full_name", width: 28 },
    { header: "Email", key: "email", width: 30 },
    { header: t("Τηλέφωνο"), key: "phone", width: 16 },
    { header: t("Ημερομηνία γέννησης"), key: "birth_date", width: 18 },
    { header: t("Εγγραφή"), key: "joined_on", width: 14 },
    { header: t("Κατάσταση"), key: "status", width: 12 },
    { header: t("Υπόλοιπο (€)"), key: "balance", width: 14 },
    { header: t("Σημειώσεις"), key: "notes", width: 40 },
  ];
  ws.getRow(1).font = { bold: true };
  for (const m of members ?? []) {
    ws.addRow({ ...m, status: t(m.status === "active" ? "Ενεργό" : "Ανενεργό"), balance: balanceOf.get(m.id) ?? 0 });
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="biofitness-members.xlsx"`,
    },
  });
}
