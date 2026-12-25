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
const BOLT = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 20'%3E%3Cpath d='M9 0 1 11h5L3 20 14 7H8l3-7z'/%3E%3C/svg%3E")`;

const css = `
${fonts}
:root{color-scheme:light;--black:#0b0b0c;--silver:#d9dde1;--green:#07573f;--mint:#d9eee5;--night:#0f161f;--red:#e8604f;--ink:#121314;--soft:#50555b;--pad:max(5vw,18px);--cut:5vw;--head:"Sofia Sans Semi Condensed","Sofia Sans",system-ui,sans-serif}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth;scroll-padding-top:68px}
body{margin:0;background:#fff;color:var(--ink);font:17px/1.55 "Sofia Sans",system-ui,sans-serif;overflow-x:clip}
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

.bar{position:sticky;top:0;z-index:5;background:var(--black);color:#fff;padding:0 var(--pad)}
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
.door b{display:block;position:relative;z-index:1;font:800 clamp(23px,2.1vw,31px)/1.1 var(--head);text-wrap:balance;min-height:2.2em}
.door span{display:block;position:relative;z-index:1;font-weight:650;margin-bottom:6px}
.door .ph{position:relative;width:min(290px,84%);margin:22px auto 0;transition:transform .35s cubic-bezier(.2,.8,.2,1)}.door:hover .ph{transform:translateY(-14px)}
.door.f{background:#0a7452}.door.g{background:var(--silver);color:var(--ink)}
.door.a{background:var(--night)}.door.a img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:46% 100%;transition:transform .5s cubic-bezier(.2,.8,.2,1)}.door.a:hover img{transform:scale(1.04)}
.door.a::before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(#0f161ff2 12%,#0f161f00 52%)}
.ph{border-radius:34px;border:7px solid #17181a;box-shadow:0 0 0 1px #5b6067,0 26px 60px #0006;overflow:hidden;background:#17181a}.ph img{border-radius:27px;width:100%}

.app{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:5vw;align-items:center}
.app h2{margin:18px 0 20px}.app h2+p{font-size:19px}.name{display:flex;align-items:center;gap:12px;font-weight:700;font-size:19px}.name img{width:52px;height:52px;border-radius:12px}
.app ul{list-style:none;margin:32px 0 36px;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 28px}
.app li{position:relative;padding-inline-start:28px;line-height:1.4}.app li::before{content:"";position:absolute;inset-inline-start:0;top:2px;width:14px;height:20px;background:var(--mark);-webkit-mask:${BOLT} center/contain no-repeat;mask:${BOLT} center/contain no-repeat}
.app li b{font-weight:850}
.btn{display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:56px;padding:10px 28px;border-radius:10px;font-weight:800;font-size:18px;line-height:1.2;text-decoration:none;background:#fff;color:var(--ink);transition:transform .2s}.btn:hover{transform:translateY(-2px)}
.more{display:block;margin-top:16px;font-size:16px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-self:end;margin-bottom:calc(-1*clamp(56px,8vw,120px))}
.two .ph{border-bottom:0;border-radius:34px 34px 0 0}.two .ph img{border-radius:27px 27px 0 0;aspect-ratio:620/1290;object-fit:cover;object-position:top}.two .ph:nth-child(2){align-self:end}.two .ph:nth-child(2) img{aspect-ratio:620/770}
#fit{background:var(--green);color:#fff;--mark:#7fe3bd}#gym{background:var(--silver);--mark:var(--ink)}#gym .btn{background:var(--ink);color:#fff}
#anatomy{background:var(--night);color:#fff;--mark:var(--red);position:relative;overflow:clip}#anatomy .btn{background:var(--red);color:#1a0502}#anatomy .in{position:relative}#anatomy .app{grid-template-columns:minmax(0,.82fr) minmax(0,1fr)}#anatomy .app>div{grid-column:2}#anatomy .note{color:#b9c1ca;font-size:15px}
.body{position:absolute;inset-block:0;left:0;width:54%;height:100%;object-fit:cover;object-position:0 50%;-webkit-mask:linear-gradient(90deg,#000 62%,#0000);mask:linear-gradient(90deg,#000 62%,#0000)}[dir=rtl] .body{left:auto;right:0;transform:scaleX(-1)}

.how{background:var(--mint);padding-block:clamp(44px,5vw,76px)}.how h2{font-size:clamp(28px,3vw,42px)}.how ol{list-style:none;counter-reset:s;margin:32px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px}
.how li{counter-increment:s;display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto 1fr;gap:0 16px}.how li::before{content:counter(s);grid-row:1/3;font:850 64px/.86 var(--head);color:#0a7452}.how li p{margin-top:6px;color:#2f4a40}

.lead{margin:16px 0 40px;color:var(--soft);font-size:19px}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.card.p{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1fr);gap:0 5vw;justify-items:start}.card.p>*{grid-column:1}.card.p dl{grid-column:2;grid-row:1/5;margin:0;align-self:center}.card.p .btn{margin-top:16px}
.card{border-radius:22px;padding:clamp(24px,2.8vw,38px);display:flex;flex-direction:column;align-items:flex-start}.card>p{margin-top:6px}.price{font:850 clamp(28px,2.9vw,41px)/1.08 var(--head);margin:26px 0 10px;text-wrap:balance}.card small{font-size:16px;margin-bottom:28px}.card .btn{margin-top:auto}
.card.f{background:var(--green);color:#fff}.card.p{background:var(--mint)}.card.a{background:var(--night);color:#fff}.card.a .btn{background:var(--red);color:#1a0502}.card.g{background:var(--silver)}.card:is(.p,.g) .btn{background:var(--ink);color:#fff}
dl{margin:6px 0 26px;width:100%}dl div{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.6fr);gap:14px;padding:9px 0;border-top:1px solid #07573f45}dt{font-weight:750}dt:only-child{grid-column:1/-1}dd{margin:0}

footer{background:var(--black);color:#fff}footer .in{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:44px 6vw;align-items:end}
footer h2+p{margin:14px 0 22px;color:#c6cacf;font-size:19px}.mail{font:750 clamp(23px,3.4vw,44px)/1.2 var(--head);overflow-wrap:anywhere;display:inline-block;padding:6px 0;text-underline-offset:.16em;text-decoration-thickness:2px}
address{font-style:normal;color:#c6cacf;font-size:16px}address b{color:#fff}.legal{grid-column:1/-1;border-top:1px solid #35383c;padding-top:20px;font-size:15px;color:#b4babf;display:flex;flex-wrap:wrap;gap:6px 24px}.legal a{padding:4px 0}

@media(max-width:1000px){.card.p{display:flex}.card.p dl{margin:6px 0 26px;align-self:auto}.app ul{grid-template-columns:minmax(0,1fr);gap:14px}}
@media(max-width:860px){
.doors{display:grid;gap:8px;height:auto}.door,.door:first-child,.door:last-child{clip-path:none!important;margin:0!important;height:clamp(176px,30vw,240px);padding:22px var(--pad);padding-inline-end:46%;display:flex;flex-direction:column;justify-content:center}.door b{min-height:0;font-size:clamp(23px,4vw,31px)}
.door .ph{position:absolute;top:22px;inset-inline-end:max(5vw,18px);width:36%;max-width:210px;margin:0;border-width:5px;border-radius:24px}.door .ph img{border-radius:19px}
.door.a img{inset:0 auto 0 auto;inset-inline-end:0;width:62%;object-position:60% 62%}.door.a::before{background:linear-gradient(90deg,#0f161f 38%,#0f161f00 66%)}[dir=rtl] .door.a::before{background:linear-gradient(270deg,#0f161f 38%,#0f161f00 66%)}
.app,#anatomy .app{grid-template-columns:minmax(0,1fr);gap:44px}#anatomy .app>div{grid-column:1}.two{max-width:520px;width:100%;margin-inline:auto;gap:14px}
#anatomy{padding-top:0}.body{position:static;width:calc(100% + 2*var(--pad));max-width:none;margin-inline:calc(-1*var(--pad));height:auto;aspect-ratio:1/.8;object-position:0 70%;-webkit-mask:linear-gradient(#000 70%,#0000);mask:linear-gradient(#000 70%,#0000);margin-bottom:8px}
.how ol,.cards,footer .in{grid-template-columns:minmax(0,1fr)}}
@media(max-width:560px){nav{gap:16px;min-height:60px}nav img{width:94px}.bar nav>a:nth-child(2),.bar nav>a:nth-child(4){display:none}.langs{grid-template-columns:repeat(2,minmax(0,1fr))}.two .ph{border-width:5px;border-bottom:0;border-radius:24px 24px 0 0}.two .ph img{border-radius:19px 19px 0 0}.btn{width:100%}dl div{grid-template-columns:minmax(0,1fr);gap:0}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important}}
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
  const li = (app) => `<ul>${[0, 1, 2, 3].map((n) => `<li>${x[`${app}.li.${n}`].replace(/\d+/g, "<b>$&</b>")}</li>`).join("")}</ul>`;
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
<meta name="theme-color" content="#0b0b0c">
<link rel="icon" href="/img/icon.png">
<style>${css}</style>
</head>
<body>
<div class="bar"><nav><a href="#top"><img src="/img/logo.webp" width="640" height="290" alt="BioZeus Fitness"></a><a href="#fit">${x["nav.apps"]}</a><a href="#prices">${x["nav.prices"]}</a><a href="#contact">${x["nav.contact"]}</a>
<details><summary aria-label="${x.language}: ${label}"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="8.2"/><path d="M1.8 10h16.4M10 1.8c5 5 5 11.4 0 16.4M10 1.8c-5 5-5 11.4 0 16.4"/></svg>${lang.slice(0, 2).toUpperCase()}</summary><div class="langs">${LANGS.map(([p, l, n]) => `<a href="${url(p)}" lang="${l}" hreflang="${l}"${p === path ? ' aria-current="page"' : ""}>${n}</a>`).join("")}</div></details></nav></div>
<header class="hero" id="top">
<div class="say"><h1>${x.h1}</h1><p>${x.lead}</p></div>
<div class="doors">
<a class="door f" href="#fit"><span>Fit&amp;NutriPlans</span><b>${x["pick.0"]}</b>${ph("fit-today", "", 1)}</a>
<a class="door a" href="#anatomy"><img src="/img/body.webp" width="1069" height="1063" alt=""><span>Anatomy 3D</span><b>${x["pick.1"]}</b></a>
<a class="door g" href="#gym"><span>BioZeus</span><b>${x["pick.2"]}</b>${ph("bz-today", "", 1)}</a>
</div>
</header>
<main>
<section class="band" id="fit"><div class="in app"><div><div class="name"><img src="/img/icon-fit.webp" width="160" height="160" alt="">Fit&amp;NutriPlans</div><h2>${x["fit.h"]}</h2><p>${x["fit.p"]}</p>${li("fit")}<a class="btn" href="${FIT}">${x["fit.cta"]}</a><span class="more">${x["fit.langs"]}</span></div>
<div class="two">${ph("fit-today", x["fit.alt.0"])}${ph("fit-food", x["fit.alt.1"])}</div></div></section>
<section class="band how"><div class="in"><h2>${x["how.h"]}</h2><ol>${[0, 1, 2].map((n) => `<li><h3>${x[`how.steps.${n}.0`]}</h3><p>${x[`how.steps.${n}.1`]}</p></li>`).join("")}</ol></div></section>
<section class="band" id="anatomy"><img class="body" src="/img/body.webp" width="1069" height="1063" alt="${x["an.alt.0"]}" loading="lazy"><div class="in app"><div><div class="name"><img src="/img/icon-an.webp" width="160" height="160" alt="">Anatomy 3D</div><h2>${x["an.h"]}</h2><p>${x["an.p"]}</p>${li("an")}<a class="btn" href="${ANATOMY}">${x["an.cta"]}</a><a class="more" href="${ANATOMY_IOS}">${x["an.ios"]}</a><span class="more note">${x["an.note"]}</span></div></div></section>
<section class="band" id="gym"><div class="in app"><div><div class="name"><img src="/img/icon.png" width="180" height="180" alt="">BioZeus</div><h2>${x["gym.h"]}</h2><p>${x["gym.p"]}</p>${li("gym")}<a class="btn" href="${mail}">${x["gym.cta"]}</a><a class="more" href="${GYM}join">${x["gym.member"]}</a><span class="more">${x["gym.langs"]}</span></div>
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
