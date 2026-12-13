import type { Gym } from "@/lib/gym";

/** The gym's logo (if it has one) and name, in the gym's colour. */
export function GymBrand({ gym, size = "md" }: { gym: Gym; size?: "md" | "lg" }) {
  const img = size === "lg" ? "h-16 w-16" : "h-7 w-7";
  return (
    <span className={`inline-flex items-center gap-2 font-bold ${size === "lg" ? "flex-col text-2xl" : "text-lg"}`} style={{ color: gym.color }}>
      {gym.logo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={gym.logo_url} alt="" className={`${img} rounded-lg object-contain`} />
      )}
      {gym.name}
    </span>
  );
}
