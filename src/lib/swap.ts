import { swapOptions, type LibraryEntry } from "@/lib/engine";
import LIBRARY from "@/lib/engine/library.json";

/** The exercises a member may swap to: same movement, same level or easier (by English name). */
export function swapChoices(nameEn: string): string[] {
  const library = LIBRARY as LibraryEntry[];
  const easier = swapOptions(nameEn, "hard", library, 5);
  return easier.length ? easier : swapOptions(nameEn, "dislike", library, 5);
}
