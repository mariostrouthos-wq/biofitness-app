// Ρυθμίζει το έργο Android που φτιάχνει το «npx cap add android»: αριθμός έκδοσης, εικονίδιο.
// Configures the generated Android project (version, icon). Usage: node android-setup.mjs [build-number]
import { readFileSync, writeFileSync, existsSync, readdirSync, cpSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const and = join(here, "android");
if (!existsSync(and)) {
  console.error("Τρέξε πρώτα: npx cap add android");
  process.exit(1);
}
const build = parseInt(process.argv[2] || "1", 10) || 1;
const version = JSON.parse(readFileSync(join(here, "package.json"), "utf8")).version;
const edit = (f, fn) => {
  const p = join(and, f), s = readFileSync(p, "utf8"), o = fn(s);
  if (o !== s) writeFileSync(p, o);
};
edit("app/build.gradle", (s) => s.replace(/versionCode \d+/, `versionCode ${build}`).replace(/versionName "[^"]*"/, `versionName "${version}"`));
// Εικονίδιο: το ίδιο PNG σε όλες τις πυκνότητες (το Android το κλιμακώνει)
const res = join(and, "app/src/main/res");
for (const d of readdirSync(res).filter((d) => d.startsWith("mipmap-") && !d.includes("anydpi")))
  for (const f of ["ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"])
    if (existsSync(join(res, d, f))) cpSync(join(here, "resources", "icon-512.png"), join(res, d, f));
// Χωρίς adaptive icon: αλλιώς το Android κόβει τις άκρες του λογότυπου / no adaptive icon, so the logo is not cropped
rmSync(join(res, "mipmap-anydpi-v26"), { recursive: true, force: true });
console.log(`Android project ready: version ${version} (${build})`);
