import Image from "next/image";

/** BioFitness Club logo. Sits on a white pill so the black lettering stays readable in dark mode. */
export function Logo({ height = 32, className = "" }: { height?: number; className?: string }) {
  const width = Math.round((height * 474) / 156);
  return (
    <span className={`inline-flex rounded-md bg-white px-1.5 py-0.5 ${className}`}>
      <Image src="/logo.png" alt="BioFitness Club" width={width} height={height} priority />
    </span>
  );
}
