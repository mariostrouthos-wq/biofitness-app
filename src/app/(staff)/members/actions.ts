"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { getMyGym } from "@/lib/gym";
import { dbMessage, fail } from "@/lib/actions";
import { addDays, num, str, today } from "@/lib/format";

/** The same day N months later (the last day of the month when it is shorter). */
function addMonths(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

function memberFields(fd: FormData) {
  return {
    full_name: str(fd, "full_name"),
    email: str(fd, "email")?.toLowerCase() ?? null,
    phone: str(fd, "phone"),
    birth_date: str(fd, "birth_date"),
    trainer_id: str(fd, "trainer_id"),
    notes: str(fd, "notes"),
    telegram_chat_id: str(fd, "telegram_chat_id"),
    viber_user_id: str(fd, "viber_user_id"),
    preferred_channel: str(fd, "preferred_channel"),
    messages_opt_out: fd.get("messages_opt_out") === "on",
    address: str(fd, "address"),
    city: str(fd, "city"),
    gender: str(fd, "gender"),
    category: str(fd, "category"),
    card_number: str(fd, "card_number"),
    referral_source: str(fd, "referral_source"),
    location_id: str(fd, "location_id"),
  };
}

export async function createMember(fd: FormData) {
  const { supabase } = await requireStaff();
  const fields = memberFields(fd);
  if (!fields.full_name) fail("/members/new", "Το ονοματεπώνυμο είναι υποχρεωτικό.");
  const { data, error } = await supabase.from("members").insert(fields).select("id").single();
  if (error) fail("/members/new", dbMessage(error));
  revalidatePath("/members");
  redirect(`/members/${data.id}?tab=payments&created=1`);
}

export async function updateMember(id: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const fields = memberFields(fd);
  if (!fields.full_name) fail(`/members/${id}?tab=details`, "Το ονοματεπώνυμο είναι υποχρεωτικό.");
  const status = str(fd, "status") === "inactive" ? "inactive" : "active";
  const { error } = await supabase.from("members").update({ ...fields, status }).eq("id", id);
  if (error) fail(`/members/${id}?tab=details`, dbMessage(error));
  revalidatePath(`/members/${id}`);
  redirect(`/members/${id}?tab=details&saved=1`);
}

export async function addMembership(memberId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const page = `/members/${memberId}`;
  const back = `${page}?tab=payments`;
  const packageId = str(fd, "package_id");
  if (!packageId) fail(back, "Επιλέξτε πακέτο.");
  const { data: pkg, error: pkgErr } = await supabase
    .from("packages")
    .select("price, duration_days, session_count, trainer_id")
    .eq("id", packageId)
    .single();
  if (pkgErr) fail(back, dbMessage(pkgErr));
  // The form suggests the day after the current membership ends; personal training packages run next to it, so they start today.
  const chosen = str(fd, "starts_on") ?? today();
  const starts = pkg.trainer_id && chosen === str(fd, "suggested_start") ? today() : chosen;
  const price = num(fd, "price") ?? Number(pkg.price);
  const { data: ms, error } = await supabase.from("memberships").insert({
    member_id: memberId,
    package_id: packageId,
    starts_on: starts,
    ends_on: pkg.duration_days ? addDays(starts, pkg.duration_days - 1) : null,
    sessions_left: pkg.session_count,
    price,
  }).select("id").single();
  if (error) fail(back, dbMessage(error));
  // Installments: equal monthly parts from the start date (the last part takes the cents left over).
  const parts = Math.min(24, Math.max(1, Math.round(num(fd, "installments") ?? 1)));
  const each = parts > 1 ? Math.floor((price * 100) / parts) / 100 : price;
  if (parts > 1 && price > 0) {
    const rows = Array.from({ length: parts }, (_, i) => ({
      membership_id: ms.id,
      member_id: memberId,
      due_on: addMonths(starts, i),
      amount: i === parts - 1 ? Math.round((price - each * (parts - 1)) * 100) / 100 : each,
    }));
    const { error: instErr } = await supabase.from("installments").insert(rows);
    if (instErr) fail(back, dbMessage(instErr));
  }
  // Paid at the desk in the same step: the whole price, or the first installment.
  const paid = str(fd, "paid_now");
  let receipt: string | null = null;
  if ((paid === "cash" || paid === "card" || paid === "bank") && each > 0) {
    const { data: payment, error: payErr } = await supabase.from("payments").insert({ member_id: memberId, membership_id: ms.id, amount: each, method: paid, paid_on: today() }).select("id").single();
    revalidatePath(page);
    if (payErr) fail(back, "Η συνδρομή καταχωρίστηκε, αλλά η πληρωμή όχι. Καταχωρίστε την πληρωμή ξανά.");
    const { queueReceipt } = await import("@/lib/pay");
    receipt = await queueReceipt(supabase, payment.id).catch(() => null);
  }
  revalidatePath(page);
  redirect(receipt ? `${back}&sold=1&receipt=${receipt}` : `${back}&sold=1`);
}

export async function addPayment(memberId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const page = `/members/${memberId}`;
  const back = `${page}?tab=payments`;
  const amount = num(fd, "amount");
  if (!amount || amount <= 0) fail(back, "Το ποσό πρέπει να είναι μεγαλύτερο από 0.");
  const method = str(fd, "method");
  const { data: paid, error } = await supabase.from("payments").insert({
    member_id: memberId,
    membership_id: str(fd, "membership_id"),
    amount,
    method: method === "card" || method === "bank" ? method : "cash",
    paid_on: str(fd, "paid_on") ?? today(),
    note: str(fd, "note"),
  }).select("id").single();
  if (error) fail(back, dbMessage(error));
  if (fd.get("send_receipt") === "on") {
    const { queueReceipt } = await import("@/lib/pay");
    const ch = await queueReceipt(supabase, paid.id).catch(() => null);
    revalidatePath(page);
    redirect(ch ? `${back}&receipt=${ch}` : `${back}&error=${encodeURIComponent("Η πληρωμή καταχωρίστηκε, αλλά το μέλος δεν έχει email, Telegram ή Viber για την απόδειξη.")}`);
  }
  revalidatePath(page);
  redirect(back);
}

/** Sends (again) the receipt of a payment to the member: Telegram / Viber / email, as they prefer. */
export async function sendReceipt(memberId: string, paymentId: string) {
  const { supabase } = await requireStaff();
  const page = `/members/${memberId}`;
  const back = `${page}?tab=payments`;
  const { queueReceipt } = await import("@/lib/pay");
  const ch = await queueReceipt(supabase, paymentId, true).catch(() => null);
  if (!ch) fail(back, "Το μέλος δεν έχει email, Telegram ή Viber για την απόδειξη.");
  redirect(`${back}&receipt=${ch}`);
}

/** Sends the member their pay link (optionally for a set amount) on their preferred channel. */
export async function sendPayLink(memberId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const page = `/members/${memberId}`;
  const back = `${page}?tab=payments`;
  const { data: m } = await supabase.from("members").select("full_name, pay_token").eq("id", memberId).single();
  if (!m) fail(back, "Δεν βρέθηκε το μέλος.");
  const { appUrl } = await import("@/lib/app-url");
  const amount = num(fd, "amount");
  const link = `${await appUrl()}/pay/${m.pay_token}${amount && amount > 0 ? `?a=${amount.toFixed(2)}` : ""}`;
  const name = m.full_name.split(" ")[0];
  const sum = amount && amount > 0 ? ` ${amount.toFixed(2).replace(".", ",")} €` : "";
  const { data: ch, error } = await supabase.rpc("queue_member_message", {
    p_member: memberId,
    p_subject: `${(await getMyGym()).name}: πληρωμή online / pay online`,
    p_body: `Γεια σου ${name}! Μπορείς να πληρώσεις${sum} online με κάρτα εδώ: ${link}\n\nHi ${name}! You can pay${sum} online by card here: ${link}`,
  });
  if (error) fail(back, dbMessage(error));
  if (!ch) fail(back, "Το μέλος δεν έχει email, Telegram ή Viber. Στείλτε τον σύνδεσμο με WhatsApp.");
  redirect(`${back}&paylink=${ch}`);
}

export async function deletePayment(memberId: string, paymentId: string) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("payments").delete().eq("id", paymentId);
  if (error) fail(`/members/${memberId}?tab=payments`, dbMessage(error));
  revalidatePath(`/members/${memberId}`);
}

export async function checkIn(memberId: string) {
  const { supabase } = await requireStaff();
  const back = `/members/${memberId}`;
  // Pressed twice, or just scanned at the door: one visit is recorded, one session is used.
  const { count: justNow } = await supabase.from("attendance").select("id", { count: "exact", head: true })
    .eq("member_id", memberId).gte("checked_in_at", new Date(Date.now() - 15 * 60_000).toISOString());
  if (justNow) redirect(`${back}?checkedin=already`);
  const { error } = await supabase.from("attendance").insert({ member_id: memberId });
  if (error) fail(back, dbMessage(error));
  // Session packages: use up one session from the newest active membership that has sessions left
  const { data: ms } = await supabase
    .from("memberships")
    .select("id, sessions_left")
    .eq("member_id", memberId)
    .gt("sessions_left", 0)
    .or(`ends_on.is.null,ends_on.gte.${today()}`)
    .order("starts_on", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (ms) await supabase.from("memberships").update({ sessions_left: ms.sessions_left - 1 }).eq("id", ms.id);
  revalidatePath(back);
  redirect(`${back}?checkedin=1`);
}

export async function addMeasurement(memberId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const page = `/members/${memberId}`;
  const back = `${page}?tab=training`;
  const { error } = await supabase.from("measurements").insert({
    member_id: memberId,
    measured_on: str(fd, "measured_on") ?? today(),
    weight_kg: num(fd, "weight_kg"),
    body_fat_pct: num(fd, "body_fat_pct"),
    waist_cm: num(fd, "waist_cm"),
    chest_cm: num(fd, "chest_cm"),
    hips_cm: num(fd, "hips_cm"),
    note: str(fd, "note"),
  });
  if (error) fail(back, dbMessage(error));
  revalidatePath(page);
  redirect(back);
}

/** Copies a template program (days and exercises) into a personal program for this member. */
export async function assignProgram(memberId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const page = `/members/${memberId}`;
  const back = `${page}?tab=training`;
  const templateId = str(fd, "program_id");
  if (!templateId) fail(back, "Επιλέξτε πρόγραμμα.");
  const { data, error } = await supabase.rpc("assign_program", { template_id: templateId, target_member: memberId });
  if (error) fail(back, dbMessage(error));
  revalidatePath(page);
  redirect(`/programs/${data}`);
}

/** Emails the member a sign-in code and link for the client app (creates the account on first use). */
export async function inviteMember(id: string) {
  const { supabase } = await requireStaff();
  const back = `/members/${id}`;
  const { data: member } = await supabase.from("members").select("email").eq("id", id).single();
  if (!member?.email) fail(back, "Το μέλος δεν έχει email. Προσθέστε email στα στοιχεία του.");
  const { sendSignInEmail } = await import("@/lib/supabase/mailer");
  const { error } = await sendSignInEmail(member.email, (await getMyGym()).code);
  if (error) fail(back, error.status === 429 ? "Πολλές αποστολές. Δοκιμάστε ξανά σε λίγα λεπτά." : "Δεν στάλθηκε η πρόσκληση: " + error.message);
  redirect(`${back}?invited=1`);
}

export async function sendStaffMessage(id: string, fd: FormData) {
  const { supabase, profile } = await requireStaff();
  const page = `/members/${id}`;
  const back = `${page}?tab=messages`;
  const body = str(fd, "body");
  if (!body) redirect(back);
  const { error } = await supabase.from("messages").insert({ member_id: id, sender_id: profile.id, body: body.slice(0, 4000) });
  if (error) fail(back, dbMessage(error));
  revalidatePath(page);
  redirect(`${back}#chat`);
}

/** The coach records a strength test (weight × reps close to failure). It sets the loads of the next program. */
export async function addFitnessTest(memberId: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const page = `/members/${memberId}`;
  const back = `${page}?tab=training`;
  const exerciseId = str(fd, "exercise_id");
  const kg = num(fd, "weight_kg");
  const reps = num(fd, "reps");
  if (!exerciseId || !kg || !reps || reps < 1 || reps > 30) fail(back, "Συμπληρώστε άσκηση, κιλά και επαναλήψεις (1-30).");
  const { error } = await supabase.from("fitness_tests").insert({
    member_id: memberId, exercise_id: exerciseId, weight_kg: kg, reps: Math.round(reps), tested_on: str(fd, "tested_on") ?? today(),
  });
  if (error) fail(back, error.code === "42P01" || error.code === "PGRST205" ? "Λείπει ο πίνακας fitness_tests (τρέξτε το νέο SQL στο Supabase)." : dbMessage(error));
  revalidatePath(page);
  redirect(`${back}&saved=1`);
}

/** Family: add another member to this member's family (this member, or their family's head, pays and books for them). */
export async function addToFamily(id: string, fd: FormData) {
  const { supabase } = await requireStaff();
  const page = `/members/${id}`;
  const back = `${page}?tab=details`;
  const other = str(fd, "member_id");
  if (!other || other === id) fail(back, "Διαλέξτε άλλο μέλος.");
  const { data: me } = await supabase.from("members").select("family_id").eq("id", id).maybeSingle();
  const head = me?.family_id ?? id;
  const { count } = await supabase.from("members").select("id", { count: "exact", head: true }).eq("family_id", other);
  if (count) fail(back, "Αυτό το μέλος είναι ήδη υπεύθυνος άλλης οικογένειας.");
  const { error } = await supabase.from("members").update({ family_id: head }).eq("id", other);
  if (error) fail(back, dbMessage(error));
  revalidatePath(page);
  redirect(back);
}

export async function removeFromFamily(id: string, other: string) {
  const { supabase } = await requireStaff();
  const page = `/members/${id}`;
  const back = `${page}?tab=details`;
  const { error } = await supabase.from("members").update({ family_id: null }).eq("id", other);
  if (error) fail(back, dbMessage(error));
  revalidatePath(page);
  redirect(back);
}
