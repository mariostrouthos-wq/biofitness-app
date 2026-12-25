// Builds the public pages, one per file in i18n/. English is the root page.
// Run: node website/build.mjs
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const SITE = "https://www.biozeusfitness.com";
const FIT = "https://fitnutriplans.pages.dev/";
const ANATOMY = "https://anatomy3d-ultimate.pages.dev/";
const ANATOMY_IOS = "https://apps.apple.com/us/app/anatomy-3d-clinical-rehab/id6840547473";
const GYM = "https://biofitness-app.vercel.app/";
const MAIL = "info@biozeusfitness.com";

// path (and i18n file name), lang attribute, name in the menu
const LANGS = [
  ["en", "en", "English"], ["el", "el", "Ελληνικά"], ["de", "de", "Deutsch"], ["fr", "fr", "Français"],
  ["es", "es", "Español"], ["es-mx", "es-MX", "Español (México)"], ["it", "it", "Italiano"],
  ["pt-br", "pt-BR", "Português (Brasil)"], ["pt", "pt", "Português (Portugal)"], ["nl", "nl", "Nederlands"],
  ["pl", "pl", "Polski"], ["sv", "sv", "Svenska"], ["uk", "uk", "Українська"], ["ru", "ru", "Русский"],
  ["tr", "tr", "Türkçe"], ["ar", "ar", "العربية"], ["hi", "hi", "हिन्दी"], ["id", "id", "Bahasa Indonesia"],
  ["zh", "zh-Hans", "简体中文"], ["ja", "ja", "日本語"], ["ko", "ko", "한국어"],
];
const url = (path) => (path === "en" ? "/" : `/${path}`);
const read = (path) => JSON.parse(readFileSync(new URL(`i18n/${path}.json`, import.meta.url), "utf8"));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

const en = read("en");
const texts = LANGS.map(([path]) => {
  const t = read(path);
  for (const k of Object.keys(en)) if (!t[k]?.trim()) throw new Error(`${path}.json: missing "${k}"`);
  return t;
});

// "Free for up to 4 clients. Up to 20: price. Up to 50: price..." becomes a small table
function tiers(note, path) {
  const parts = note.split(/\. |। |。/).filter(Boolean).map((x) => x.split(/\s*[:：]\s*/));
  if (parts.length !== 5 || parts.slice(1).some((x) => x.length !== 2)) throw new Error(`${path}.json: prices.pros.note needs 5 sentences, 4 of them "size: price"`);
  return `<dl>${parts.map(([a, b]) => (b ? `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>` : `<div><dt>${esc(a)}</dt></div>`)).join("")}</dl>`;
}

const SUBSETS = [
  ["latin", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122"],
  ["latin-ext", "U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C0"],
  ["greek", "U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF"],
  ["cyrillic", "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116"],
];
const fonts = [["Sofia Sans", "sofia-sans"], ["Sofia Sans Semi Condensed", "sofia-sans-semi-condensed"]]
  .flatMap(([name, file]) => SUBSETS.map(([s, range]) => `@font-face{font-family:"${name}";src:url(/fonts/${file}-${s}-wght-normal.woff2) format("woff2");font-weight:1 1000;font-display:swap;unicode-range:${range}}`))
  .join("\n");

const ICONS = {
  fit: ['<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>', '<path d="M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 3v18M17 21v-7h-2V8c0-3 1-5 2-5z"/>', '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="8" r="1.7"/><path d="M12 10v4l-3 3M12 14l3 3M8 11.5h8"/>', '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.3"/><path d="M2.5 20c0-4 2-6 5.5-6s5.5 2 5.5 6M16 14.2c3.5-.4 5.5 1.6 5.5 4.8"/>'],
  an: ['<path d="m12 3 9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>', '<path d="M9 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-3M9 2.5h6v3H9zM8.5 13.5l2.5 2.5 4.5-5"/>', '<path d="M13 2 5 13h6l-1.5 9L19 10h-6z"/>', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18"/>'],
  gym: ['<path d="M12 7v5l3.5 2"/><circle cx="12" cy="12" r="9"/>', '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>', '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM18 18h2v2h-2z"/>', '<path d="M3 6h18v13H3zM3 10h18M6.5 15h4"/>'],
};
const icon = (d) => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;

const css = `
${fonts}
:root{color-scheme:dark;--black:#07090b;--panel:#10151a;--line:#ffffff24;--ink:#0a0c0e;--soft:#b6c0c9;--green:#2fd79b;--red:#ff7261;--silver:#dfe7ee;--pad:max(5vw,18px);--cut:5vw;--head:"Sofia Sans Semi Condensed","Sofia Sans",system-ui,sans-serif}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth;scroll-padding-top:68px}
body{margin:0;background:var(--black);color:#f4f7f9;font:17px/1.55 "Sofia Sans",system-ui,sans-serif;overflow-x:clip}
h1,h2,h3{font-family:var(--head);font-weight:850;line-height:1.04;margin:0;text-wrap:balance;letter-spacing:-.012em}
h1{font-size:clamp(35px,5vw,72px)}h2{font-size:clamp(33px,4.3vw,60px)}h3{font-size:24px}
:is(:lang(ar),:lang(hi),:lang(ja),:lang(ko),:lang(zh)) :is(h1,h2,h3,.price){line-height:1.28;letter-spacing:0;font-weight:800}
:is(:lang(ar),:lang(hi),:lang(ja),:lang(ko),:lang(zh)) h1{font-size:clamp(30px,4vw,56px)}
:is(:lang(ar),:lang(hi),:lang(ja),:lang(ko),:lang(zh)) .door b{line-height:1.28}
:is(:lang(ar),:lang(hi),:lang(ja),:lang(ko),:lang(zh)) h2{font-size:clamp(29px,3.4vw,46px)}
:lang(ko){word-break:keep-all}:lang(ja) :is(h1,h2,h3){word-break:auto-phrase}
p{margin:0;max-width:60ch;text-wrap:pretty}img{max-width:100%;height:auto;display:block}a{color:inherit}
:focus-visible{outline:3px solid var(--red);outline-offset:3px}
.band{padding:clamp(56px,8vw,120px) var(--pad)}.in{max-width:1320px;margin:auto}section{overflow:clip}

.bar{position:sticky;top:0;z-index:5;background:#07090bf2;border-bottom:1px solid var(--line);color:#fff;padding:0 var(--pad)}
nav{display:flex;align-items:center;gap:26px;min-height:68px}nav>a:first-child{margin-inline-end:auto;flex:none}nav img{width:114px}
nav a,summary{display:inline-flex;align-items:center;gap:8px;min-height:44px;text-decoration:none;font-weight:650}nav a:hover,summary:hover{text-decoration:underline;text-underline-offset:5px}
details{position:relative}summary{cursor:pointer;list-style:none}summary::-webkit-details-marker{display:none}
.langs{position:absolute;top:52px;inset-inline-end:0;width:min(540px,calc(100vw - 2*var(--pad)));max-height:min(480px,calc(100vh - 90px));overflow:auto;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:#fff;color:var(--ink);border-radius:14px;padding:10px;box-shadow:0 18px 50px #0009}
.langs a{padding:4px 12px;border-radius:8px;line-height:1.2;font-weight:550}.langs a:hover{background:#eef0f2;text-decoration:none}.langs [aria-current]{background:var(--ink);color:#fff}

.hero{background:var(--black);color:#fff;overflow:clip}
.say{display:grid;gap:18px;padding:clamp(26px,4vw,60px) var(--pad) clamp(28px,3.4vw,48px)}.say p{color:#cbd0d5;font-size:19px}
.doors{display:flex;height:clamp(390px,56vh,600px)}
.door{position:relative;flex:1;text-decoration:none;color:#fff;overflow:hidden;clip-path:polygon(var(--cut) 0,100% 0,calc(100% - var(--cut)) 100%,0 100%);padding:28px calc(var(--cut) + 14px) 0}
.door+.door{margin-inline-start:calc(10px - var(--cut))}
[dir=ltr] .door:first-child,[dir=rtl] .door:last-child{clip-path:polygon(0 0,100% 0,calc(100% - var(--cut)) 100%,0 100%)}
[dir=ltr] .door:last-child,[dir=rtl] .door:first-child{clip-path:polygon(var(--cut) 0,100% 0,100% 100%,0 100%)}
.door:first-child{padding-inline-start:var(--pad)}.door:last-child{padding-inline-end:var(--pad)}
.door b{display:block;position:relative;z-index:1;font:800 clamp(23px,2.1vw,31px)/1.1 var(--head);text-wrap:balance}
.door em{display:block;position:relative;z-index:1;font-style:normal;font-weight:650;font-size:16px;margin-top:8px}.door span{display:block;position:relative;z-index:1;font-weight:650;margin-bottom:6px}
.door .ph{position:relative;width:min(290px,84%);margin:26px auto 0;transform:perspective(1100px) rotateY(var(--turn)) rotateX(7deg);transition:transform .5s cubic-bezier(.2,.8,.2,1)}.door.f{--turn:16deg}.door.g{--turn:-16deg}.door:hover .ph{transform:perspective(1100px) translateY(-14px)}
.door.f{background:radial-gradient(var(--dr,90% 70%) at var(--dx,50%) 88%,#1fc98c,#0a7a55 55%,#06543b)}.door.g{background:radial-gradient(90% 70% at 50% 88%,#fff,#c9d2da 55%,#a4afb9);color:var(--ink)}
.door.a{background:#0f161f}.door.a img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:46% 100%;transition:transform .5s cubic-bezier(.2,.8,.2,1)}.door.a:hover img{transform:scale(1.04)}
.door.a::before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(#0f161ff2 16%,#0f161f00 58%)}
.scan{position:absolute;inset-inline:0;top:0;height:22%;pointer-events:none;background:linear-gradient(#ff726100,#ff72612e 96%,#ffd3cc);animation:scan 7s ease-in-out infinite alternate}@keyframes scan{from{transform:translateY(-60%)}to{transform:translateY(380%)}}
.ph{border-radius:34px;border:7px solid #14171a;box-shadow:0 0 0 1px #8d98a2,0 34px 70px #000a;overflow:hidden;background:#17181a}.ph img{border-radius:27px;width:100%}

.app{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:5vw;align-items:center}
.app h2{margin:18px 0 20px}.app h2+p{font-size:19px}.name{display:flex;align-items:center;gap:12px;font-weight:700;font-size:19px}.name img{width:52px;height:52px;border-radius:12px}
.app h4{font:750 19px/1.2 var(--head);margin:34px 0 14px;color:var(--mark)}
.app ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.app li{display:flex;gap:14px;align-items:flex-start;padding:16px;border-radius:14px;background:#ffffff0d;border:1px solid var(--line);line-height:1.36;font-size:16.5px}.app li svg{flex:none;color:var(--mark)}.app li b{font-weight:850}
.cost{margin:26px 0;padding:0;border-top:1px solid var(--line)}.cost div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:4px 20px;align-items:baseline;padding:14px 0;border-bottom:1px solid var(--line)}.cost strong{font:850 clamp(22px,1.9vw,27px)/1.12 var(--head);text-wrap:balance}.cost span{font-size:16px;color:var(--soft)}
.btn{display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:56px;padding:10px 28px;border-radius:10px;font-weight:800;font-size:18px;line-height:1.2;text-decoration:none;background:#fff;color:var(--ink);transition:transform .2s}.btn:hover{transform:translateY(-2px)}
.more{display:block;margin-top:16px;font-size:16px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:26px;align-items:center;perspective:1500px}.two .ph{transform:rotateY(var(--turn)) rotateX(4deg);transition:transform .6s cubic-bezier(.2,.8,.2,1)}.two:hover .ph{transform:none}.two .ph:nth-child(2){margin-top:90px}.two .ph:nth-child(2) img{aspect-ratio:620/770;object-fit:cover;object-position:top}
#fit{--mark:var(--green);--turn:-15deg;background:radial-gradient(52% var(--gh,70%) at var(--gx,78%) var(--gy,52%),#0c7a55,#06291f 62%,var(--black))}#fit .btn,.card.f .btn,.card.p .btn{background:var(--green)}#gym{--mark:var(--silver);--turn:-15deg;background:radial-gradient(52% var(--gh,70%) at var(--gx,78%) var(--gy,52%),#66727d,#1c2228 62%,var(--black))}#gym .btn,.card.g .btn{background:var(--silver)}[dir=rtl] :is(#fit,#gym){--turn:15deg;--gx:22%}
#anatomy{background:#0c1219;--mark:var(--red);position:relative;overflow:clip}#anatomy .btn,.card.a .btn{background:var(--red)}#anatomy .in{position:relative}#anatomy .app{grid-template-columns:minmax(0,.82fr) minmax(0,1fr)}#anatomy .app>div{grid-column:2}#anatomy .note{color:#b9c1ca;font-size:15px}
.body{position:absolute;inset-block:0;left:0;width:54%;overflow:hidden;-webkit-mask:linear-gradient(90deg,#000 62%,#0000);mask:linear-gradient(90deg,#000 62%,#0000)}.body img{width:100%;height:100%;object-fit:cover;object-position:0 50%}[dir=rtl] .body{left:auto;right:0;transform:scaleX(-1)}

.how{background:var(--panel);padding-block:clamp(44px,5vw,76px)}.how h2{font-size:clamp(28px,3vw,42px)}.how ol{list-style:none;counter-reset:s;margin:32px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px}
.how li{counter-increment:s;display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto 1fr;gap:0 16px}.how li::before{content:counter(s);grid-row:1/3;font:850 64px/.86 var(--head);color:var(--green)}.how li p{margin-top:6px;color:var(--soft)}

.lead{margin:16px 0 40px;color:var(--soft);font-size:19px}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.card.p{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1fr);gap:0 5vw;justify-items:start}.card.p>*{grid-column:1}.card.p dl{grid-column:2;grid-row:1/5;margin:0;align-self:center}.card.p .btn{margin-top:16px}
.card{border-radius:22px;padding:clamp(24px,2.8vw,38px);display:flex;flex-direction:column;align-items:flex-start}.card>p{margin-top:6px}.price{font:850 clamp(28px,2.9vw,41px)/1.08 var(--head);margin:26px 0 10px;text-wrap:balance}.card small{font-size:16px;margin-bottom:28px}.card .btn{margin-top:auto}
.card{background:linear-gradient(180deg,color-mix(in srgb,var(--mark) 20%,var(--panel)),var(--panel) 58%);border:1px solid color-mix(in srgb,var(--mark) 45%,transparent)}.card>p,.card small{color:var(--soft)}.card:is(.f,.p){--mark:var(--green)}.card.a{--mark:var(--red)}.card.g{--mark:var(--silver)}
dl{margin:6px 0 26px;width:100%}dl div{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.6fr);gap:14px;padding:9px 0;border-top:1px solid var(--line)}dt{font-weight:750}dt:only-child{grid-column:1/-1}dd{margin:0}

footer{border-top:1px solid var(--line)}footer .in{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:44px 6vw;align-items:end}
footer h2+p{margin:14px 0 22px;color:#c6cacf;font-size:19px}.mail{font:750 clamp(23px,3.4vw,44px)/1.2 var(--head);overflow-wrap:anywhere;display:inline-block;padding:6px 0;text-underline-offset:.16em;text-decoration-thickness:2px}
address{font-style:normal;color:#c6cacf;font-size:16px}address b{color:#fff}.legal{grid-column:1/-1;border-top:1px solid #35383c;padding-top:20px;font-size:15px;color:#b4babf;display:flex;flex-wrap:wrap;gap:6px 24px}.legal a{padding:4px 0}

@media(max-width:1000px){.card.p{display:flex}.card.p dl{margin:6px 0 26px;align-self:auto}.app ul{grid-template-columns:minmax(0,1fr);gap:14px}}
@media(max-width:860px){
.door{--dx:88%;--dr:52% 90%}[dir=rtl] .door{--dx:12%}
:root{--gx:50%!important;--gy:86%;--gh:22%}[dir=rtl] :is(#fit,#gym){--gx:50%}
.doors{display:grid;gap:8px;height:auto}.door,.door:first-child,.door:last-child{clip-path:none!important;margin:0!important;min-height:clamp(200px,30vw,250px);padding:22px var(--pad);padding-inline-end:46%;display:flex;flex-direction:column;justify-content:center}.door b{font-size:clamp(23px,4vw,31px)}
.door .ph{position:absolute;top:22px;inset-inline-end:max(5vw,18px);width:36%;max-width:210px;margin:0;border-width:5px;border-radius:24px}.door .ph img{border-radius:19px}
.door.a img{inset:0 auto 0 auto;inset-inline-end:0;width:62%;object-position:60% 62%}.door.a::before{background:linear-gradient(90deg,#0f161f 44%,#0f161f00 74%)}[dir=rtl] .door.a::before{background:linear-gradient(270deg,#0f161f 44%,#0f161f00 74%)}
.app,#anatomy .app{grid-template-columns:minmax(0,1fr);gap:44px}#anatomy .app>div{grid-column:1}.two{max-width:520px;width:100%;margin-inline:auto;gap:14px}
#anatomy{padding-top:0}.body{position:relative;width:calc(100% + 2*var(--pad));margin-inline:calc(-1*var(--pad));aspect-ratio:1/.8;-webkit-mask:linear-gradient(#000 70%,#0000);mask:linear-gradient(#000 70%,#0000);margin-bottom:8px}
.how ol,.cards,footer .in{grid-template-columns:minmax(0,1fr)}}
@media(max-width:560px){nav{gap:16px;min-height:60px}nav img{width:94px}.bar nav>a:nth-child(2),.bar nav>a:nth-child(4){display:none}.langs{grid-template-columns:repeat(2,minmax(0,1fr))}.two .ph{border-width:5px;border-radius:24px}.two .ph img{border-radius:19px}.two .ph:nth-child(2){margin-top:50px}.cost div{grid-template-columns:minmax(0,1fr)}.btn{width:100%}dl div{grid-template-columns:minmax(0,1fr);gap:0}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important}.scan{display:none}}
`;

// Root page only: a first visit goes to the browser's own language. Nothing is stored.
const pickLanguage = `<script>{const own=document.referrer&&new URL(document.referrer).host===location.host;if(!own&&!location.search.includes("l=en")){const all=${JSON.stringify(LANGS.map(([p]) => p))};for(const x of navigator.languages||[]){const n=x.toLowerCase(),b=n.split("-")[0];const hit=all.includes(n)?n:b==="es"&&n!=="es"&&n!=="es-es"?"es-mx":all.includes(b)?b:"";if(hit){if(hit!=="en")location.replace("/"+hit+location.search+location.hash);break}}}}</script>`;

for (const f of readdirSync(new URL("public/", import.meta.url))) if (f.endsWith(".html")) rmSync(new URL(`public/${f}`, import.meta.url));

LANGS.forEach(([path, lang, label], i) => {
  const t = texts[i];
  const x = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, esc(v)]));
  const shots = path === "el" ? "el" : "en";
  const mail = `mailto:${MAIL}?subject=${encodeURIComponent(t["gym.subject"])}`;
  const ph = (n, alt, eager) => `<div class="ph"><img src="/img/${n}-${shots}.webp" width="620" height="${n.startsWith("an-") ? 1343 : 1347}" alt="${alt}"${eager ? "" : ' loading="lazy"'}></div>`;
  const li = (app) => `<h4>${x.get}</h4><ul>${[0, 1, 2, 3].map((n) => `<li>${icon(ICONS[app][n])}<span>${x[`${app}.li.${n}`].replace(/\d+/g, "<b>$&</b>")}</span></li>`).join("")}</ul>`;
  const cost = (...keys) => `<div class="cost">${keys.map((k) => `<div><strong>${x[`prices.${k}.price`]}</strong><span>${k === "pros" ? `${x["prices.pros.who"]}. ${x["prices.pros.note"].split(/\. |। |。/)[0]}` : x[`prices.${k}.note`]}</span></div>`).join("")}</div>`;
  const card = (cls, name, key, note, href, cta) => `<article class="card ${cls}"><h3>${name}</h3><p>${x[`prices.${key}.who`]}</p><div class="price">${x[`prices.${key}.price`]}</div>${note}<a class="btn" href="${href}" aria-label="${cta}: ${name}">${cta}</a></article>`;
  const small = (key) => `<small>${x[`prices.${key}.note`]}</small>`;
  const html = `<!DOCTYPE html>
<html lang="${lang}" dir="${path === "ar" ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<title>${x.title}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${x.desc}">
${path === "en" ? pickLanguage : ""}
<link rel="canonical" href="${SITE}${url(path)}">
${LANGS.map(([p, l]) => `<link rel="alternate" hreflang="${l}" href="${SITE}${url(p)}">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${SITE}/">
<meta property="og:title" content="${x.title}">
<meta property="og:description" content="${x.desc}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${url(path)}">
<meta property="og:image" content="${SITE}/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#07090b">
<link rel="icon" href="/img/icon.png">
<style>${css}</style>
</head>
<body>
<div class="bar"><nav><a href="#top"><img src="/img/logo.webp" width="640" height="290" alt="BioZeus Fitness"></a><a href="#fit">${x["nav.apps"]}</a><a href="#prices">${x["nav.prices"]}</a><a href="#contact">${x["nav.contact"]}</a>
<details><summary aria-label="${x.language}: ${label}"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="8.2"/><path d="M1.8 10h16.4M10 1.8c5 5 5 11.4 0 16.4M10 1.8c-5 5-5 11.4 0 16.4"/></svg>${lang.slice(0, 2).toUpperCase()}</summary><div class="langs">${LANGS.map(([p, l, n]) => `<a href="${url(p)}" lang="${l}" hreflang="${l}"${p === path ? ' aria-current="page"' : ""}>${n}</a>`).join("")}</div></details></nav></div>
<header class="hero" id="top">
<div class="say"><h1>${x.h1}</h1><p>${x.lead}</p></div>
<div class="doors">
<a class="door f" href="#fit"><span>Fit&amp;NutriPlans</span><b>${x["pick.0"]}</b><em>${x["prices.pro.price"]}</em>${ph("fit-today", "", 1)}</a>
<a class="door a" href="#anatomy"><img src="/img/body.webp" width="1069" height="1063" alt=""><span>Anatomy 3D</span><b>${x["pick.1"]}</b><em>${x["prices.an.price"]}</em><i class="scan"></i></a>
<a class="door g" href="#gym"><span>BioZeus</span><b>${x["pick.2"]}</b><em>${x["prices.gym.price"]}</em>${ph("bz-today", "", 1)}</a>
</div>
</header>
<main>
<section class="band" id="fit"><div class="in app"><div><div class="name"><img src="/img/icon-fit.webp" width="160" height="160" alt="">Fit&amp;NutriPlans</div><h2>${x["fit.h"]}</h2><p>${x["fit.p"]}</p>${li("fit")}${cost("pro", "pros")}<a class="btn" href="${FIT}">${x["fit.cta"]}</a><span class="more">${x["fit.langs"]}</span></div>
<div class="two">${ph("fit-today", x["fit.alt.0"])}${ph("fit-food", x["fit.alt.1"])}</div></div></section>
<section class="band how"><div class="in"><h2>${x["how.h"]}</h2><ol>${[0, 1, 2].map((n) => `<li><h3>${x[`how.steps.${n}.0`]}</h3><p>${x[`how.steps.${n}.1`]}</p></li>`).join("")}</ol></div></section>
<section class="band" id="anatomy"><div class="body"><img src="/img/body.webp" width="1069" height="1063" alt="${x["an.alt.0"]}" loading="lazy"><i class="scan"></i></div><div class="in app"><div><div class="name"><img src="/img/icon-an.webp" width="160" height="160" alt="">Anatomy 3D</div><h2>${x["an.h"]}</h2><p>${x["an.p"]}</p>${li("an")}${cost("an")}<a class="btn" href="${ANATOMY}">${x["an.cta"]}</a><a class="more" href="${ANATOMY_IOS}">${x["an.ios"]}</a><span class="more note">${x["an.note"]}</span></div></div></section>
<section class="band" id="gym"><div class="in app"><div><div class="name"><img src="/img/icon.png" width="180" height="180" alt="">BioZeus</div><h2>${x["gym.h"]}</h2><p>${x["gym.p"]}</p>${li("gym")}${cost("gym")}<a class="btn" href="${mail}">${x["gym.cta"]}</a><a class="more" href="${GYM}join">${x["gym.member"]}</a><span class="more">${x["gym.langs"]}</span></div>
<div class="two">${ph("bz-classes", x["gym.alt.1"])}${ph("bz-card", "QR")}</div></div></section>
<section class="band" id="prices"><div class="in"><h2>${x["prices.h"]}</h2><p class="lead">${x["prices.p"]}</p><div class="cards">
${card("f", "Fit&amp;NutriPlans Pro", "pro", small("pro"), FIT, x.start)}
${card("a", "Anatomy 3D", "an", small("an"), ANATOMY, x.open)}
${card("g", "BioZeus", "gym", small("gym"), mail, x.ask)}
${card("p", x["prices.pros.name"], "pros", tiers(t["prices.pros.note"], path), FIT, x.start)}
</div></div></section>
</main>
<footer class="band" id="contact"><div class="in"><div><h2>${x["contact.h"]}</h2><p>${x["contact.p"]}</p><a class="mail" href="mailto:${MAIL}">${MAIL}</a></div>
<address><b>BIOAPHRODITE LIMITED</b><br>${path === "el" ? "Λεωφ. Αγίου Αθανασίου 29, Λεμεσός, Κύπρος" : "<bdi>29 Agiou Athanasiou Avenue, Limassol, Cyprus</bdi>"}<br>${x["foot.reg"]} <bdi>HE 310697</bdi><br>${x["foot.vat"]} <bdi>CY10310697R</bdi><br><bdi>+357 25 101757</bdi></address>
<div class="legal"><span>© 2026 BioZeus Fitness</span><a href="${FIT}terms.html">${x["foot.terms"]}</a>${[["Fit&amp;NutriPlans", `${FIT}privacy.html`], ["Anatomy 3D", `${ANATOMY}privacy.html`], ["BioZeus", `${GYM}privacy`]].map(([n, u]) => `<a href="${u}">${x["foot.priv"]}: ${n}</a>`).join("")}<span>${x["foot.cookies"]}</span></div></div></footer>
<script>{const d=document.querySelector("details");addEventListener("click",(e)=>{if(!d.contains(e.target))d.open=false});addEventListener("keydown",(e)=>{if(e.key==="Escape")d.open=false})}</script>
</body>
</html>
`;
  writeFileSync(new URL(`public/${path === "en" ? "index" : path}.html`, import.meta.url), html);
});

writeFileSync(new URL("public/_redirects", import.meta.url), "/en /?l=en 302\n");
writeFileSync(new URL("public/sitemap.xml", import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${LANGS.map(([p]) => `<url><loc>${SITE}${url(p)}</loc></url>`).join("\n")}\n</urlset>\n`);
