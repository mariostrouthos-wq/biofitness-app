// Όλη η βιβλιοθήκη 1000+ προγραμμάτων. Χρήση: import { catalog } from "./index.mjs"
import { hypertrophy } from "./hypertrophy.mjs";
import { strength } from "./strength.mjs";
import { general } from "./general.mjs";
import { endurance } from "./endurance.mjs";
import { sports } from "./sports.mjs";
import { special } from "./special.mjs";
export { dict } from "./lib.mjs";

export function catalog() {
  return [...hypertrophy(), ...strength(), ...general(), ...endurance(), ...sports(), ...special()];
}
