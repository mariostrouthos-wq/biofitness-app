import type { Gym } from "@/lib/gym";
import { DEFAULT_GYM } from "@/lib/gym";
import { Logo } from "@/components/logo";

/** The gym's logo (if it has one) and name, in the gym's colour. BioFitness without its own logo_url shows the bundled logo. */
export function GymBrand({ gym, size = "md" }: { gym: Gym; size?: "md" | "lg" }) {
  if (gym.code === DEFAULT_GYM.code && !gym.logo_url) {
    return (
      <span className={size === "lg" ? "inline-flex justify-center" : "inline-flex"}>
        <span className="sr-only">{gym.name}</span>
        <Logo height={size === "lg" ? 56 : 30} />
      </span>
    );
  }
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
