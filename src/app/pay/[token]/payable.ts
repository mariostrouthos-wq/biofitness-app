import type { PackageInfo } from "@/lib/package-info";
import { service, serviceOn } from "@/lib/pay";

/**
 * What a member can pay from their pay link: what is overdue now, or the whole balance.
 * A link from the staff can carry a set amount (?a=50), never more than the balance.
 */
export async function payable(token: string, a?: unknown) {
  if (!serviceOn() || !/^[0-9a-f]{32}$/.test(token)) return null;
  const db = service();
  const { data: m, error } = await db.from("members").select("id, gym_id, full_name, email").eq("pay_token", token).maybeSingle();
  if (error) console.error("pay link lookup", error.code, error.message);
  if (!m) return null;
  const [{ data: dues }, { data: ms }, { data: gym }, { data: pkgs }] = await Promise.all([
    db.from("member_dues").select("balance, due_now").eq("member_id", m.id).maybeSingle(),
    db.from("membership_dues").select("membership_id, starts_on, price, paid").eq("member_id", m.id),
    db.from("gym_settings").select("name").eq("gym_id", m.gym_id).maybeSingle(),
    // Packages the gym sells online: the member can buy or renew one by card.
    db.from("packages").select("*") // "*": the list of extras exists only after its SQL
      .eq("gym_id", m.gym_id).eq("active", true).eq("sell_online", true).gt("price", 0).order("price"),
  ]);
  const balance = Math.max(0, Number(dues?.balance ?? 0));
  const dueNow = Math.min(balance, Math.max(0, Number(dues?.due_now ?? 0)));
  const round = (n: number) => Math.round(n * 100) / 100;
  const set = round(Number(a));
  const choices: { key: "set" | "due" | "all"; amount: number }[] = [];
  if (set > 0 && set <= balance + 0.005) choices.push({ key: "set", amount: set });
  else {
    if (dueNow > 0 && dueNow < balance - 0.005) choices.push({ key: "due", amount: round(dueNow) });
    if (balance > 0) choices.push({ key: "all", amount: round(balance) });
  }
  // The payment goes to the oldest membership that is not fully paid.
  const open = (ms ?? [])
    .filter((x) => Number(x.paid) < Number(x.price))
    .sort((x, y) => String(x.starts_on).localeCompare(String(y.starts_on)));
  return {
    memberId: m.id as string,
    gymId: (m.gym_id as string | null) ?? null,
    fullName: m.full_name as string,
    firstName: String(m.full_name).split(" ")[0],
    email: m.email as string | null,
    gymName: (gym?.name as string | undefined) ?? "BioFitness",
    balance: round(balance),
    dueNow: round(dueNow),
    membershipId: (open[0]?.membership_id as string | undefined) ?? null,
    choices,
    packages: (pkgs ?? []).map((p) => ({
      id: p.id as string,
      name: p.name as string,
      price: round(Number(p.price)),
      days: p.duration_days as number | null,
      sessions: p.session_count as number | null,
      info: p as PackageInfo,
    })),
  };
}
