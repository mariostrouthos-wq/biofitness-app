// Όλες οι παραλλαγές ασκήσεων (βλ. README.md).
import { FAMILIES, expand } from "./lib.mjs";
import "./upper.mjs";
import "./lower.mjs";
import "./core.mjs";
import "./power.mjs";
import "./mobility.mjs";
import "./extra.mjs";

export { FAMILIES };
export const variants = () => FAMILIES.flatMap(expand);
