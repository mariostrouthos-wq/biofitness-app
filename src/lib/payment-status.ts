// Which subscriptions are paid, partly paid or unpaid.
// Payments linked to a subscription count for it first. Payments without a link (e.g. imported history)
// fill the member's oldest unpaid subscriptions, the same way the member's balance is worked out.

export type Sub = { id: string; member_id: string; starts_on: string; price: number };
export type Pay = { member_id: string; membership_id: string | null; amount: number };
export type SubStatus = "paid" | "partial" | "unpaid" | "free";

export function allocate(subs: Sub[], pays: Pay[]) {
  const paid = new Map<string, number>();
  const byMember = new Map<string, Sub[]>();
  for (const s of subs) byMember.set(s.member_id, [...(byMember.get(s.member_id) ?? []), s]);
  const subIds = new Set(subs.map((s) => s.id));
  const pool = new Map<string, number>();
  for (const p of pays) {
    const amt = Number(p.amount);
    if (p.membership_id && subIds.has(p.membership_id)) paid.set(p.membership_id, (paid.get(p.membership_id) ?? 0) + amt);
    else pool.set(p.member_id, (pool.get(p.member_id) ?? 0) + amt);
  }
  for (const [memberId, list] of byMember) {
    list.sort((a, b) => a.starts_on.localeCompare(b.starts_on) || a.id.localeCompare(b.id));
    let left = pool.get(memberId) ?? 0;
    // Overpaid subscriptions pass the extra on to the others
    for (const s of list) {
      const p = paid.get(s.id) ?? 0;
      if (p > Number(s.price)) {
        left += p - Number(s.price);
        paid.set(s.id, Number(s.price));
      }
    }
    for (const s of list) {
      const need = Number(s.price) - (paid.get(s.id) ?? 0);
      if (need <= 0 || left <= 0) continue;
      const take = Math.min(need, left);
      paid.set(s.id, (paid.get(s.id) ?? 0) + take);
      left -= take;
    }
  }
  return paid;
}

export function statusOf(price: number, paid: number): SubStatus {
  if (Number(price) <= 0) return "free";
  if (paid >= Number(price) - 0.005) return "paid";
  if (paid > 0.005) return "partial";
  return "unpaid";
}
