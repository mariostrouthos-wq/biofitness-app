// Builds public/index.html (Greek) and public/en.html (English). Run: node website/build.mjs
import { writeFileSync } from "node:fs";

const FIT = "https://fitnutriplans.pages.dev/";
const ANATOMY = "https://anatomy3d-ultimate.pages.dev/";
const ANATOMY_IOS = "https://apps.apple.com/us/app/anatomy-3d-clinical-rehab/id6840547473";
const GYM = "https://biofitness-app.vercel.app/";
const MAIL = "info@biozeusfitness.com";

const T = {
  el: {
    file: "index.html", other: "en.html", otherLabel: "English", otherLang: "en",
    title: "BioZeus Fitness: εφαρμογές προπόνησης, ανατομίας και γυμναστηρίου",
    desc: "Τρεις εφαρμογές από τη Λεμεσό: Fit&NutriPlans για προπόνηση και διατροφή, Anatomy 3D για ανατομία και αποκατάσταση, BioZeus για γυμναστήρια.",
    nav: { apps: "Εφαρμογές", prices: "Τιμές", contact: "Επικοινωνία" },
    h1: "Τρεις εφαρμογές για όποιον γυμνάζεται, σπουδάζει ή έχει γυμναστήριο",
    lead: "Τις φτιάχνουμε στη Λεμεσό, μέσα από τη δουλειά μας στο γυμναστήριο. Διάλεξε τη δική σου και ξεκίνα από τον browser σου.",
    pick: [["#fit", "Θέλω πρόγραμμα και διατροφή"], ["#anatomy", "Σπουδάζω ή δουλεύω με το σώμα"], ["#gym", "Έχω γυμναστήριο"]],
    fit: {
      h: "Προπόνηση και διατροφή στα μέτρα σου",
      p: "Απαντάς σε λίγες ερωτήσεις για τον στόχο, το επίπεδο και τον εξοπλισμό σου. Παίρνεις πρόγραμμα και πλάνο γευμάτων που αλλάζουν καθώς προχωράς.",
      li: ["Προγράμματα για γυμναστήριο, σπίτι και πάνω από 180 αθλήματα", "Θερμίδες, γεύματα, συνταγές και λίστα αγορών", "Έλεγχος τεχνικής με την κάμερα του κινητού", "Χώρος για γυμναστές, διαιτολόγους και φυσιοθεραπευτές με τους πελάτες τους"],
      cta: "Δοκίμασέ το 14 ημέρες δωρεάν", alt: ["Η αρχική οθόνη του Fit&NutriPlans με προπόνηση και διατροφή", "Το πλάνο διατροφής με θερμίδες και μακροθρεπτικά"],
    },
    an: {
      h: "Το σώμα σε 3D, από τη ρίζα ως την αποκατάσταση",
      p: "Άτλαντας για φοιτητές και επαγγελματίες υγείας. Πατάς έναν μυ και βλέπεις το νεύρο, την κίνηση, το κλινικό τεστ και τις ασκήσεις του.",
      li: ["Πάνω από 260 μύες, νωτιαίες ρίζες και νεύρα σε πραγματικό ανατομικό μοντέλο", "104 κλινικά τεστ και 329 πρωτόκολλα αποκατάστασης", "Προσομοίωση βλάβης, κλινικά περιστατικά και κουίζ", "11 γλώσσες, δουλεύει και χωρίς ίντερνετ"],
      cta: "Άνοιξε τον άτλαντα", ios: "Στο App Store, για την ώρα εκτός Ευρωπαϊκής Ένωσης", alt: ["Οι μύες του ώμου στο Anatomy 3D", "Έκφυση και κατάφυση του υπακανθίου"],
      note: "Για εκπαιδευτική χρήση. Δεν αντικαθιστά κλινική εξέταση ή διάγνωση.",
    },
    gym: {
      h: "Το γυμναστήριό σου σε ένα σύστημα",
      p: "Εσύ βλέπεις μέλη, συνδρομές και πληρωμές. Τα μέλη σου έχουν την εφαρμογή στο κινητό, με το όνομα και το λογότυπο του δικού σου γυμναστηρίου.",
      li: ["Μέλη, συνδρομές, δόσεις και υπενθυμίσεις οφειλών", "Κρατήσεις μαθημάτων με λίστα αναμονής", "Είσοδος με QR και προγράμματα από τους γυμναστές σου", "Τα μέλη σε πληρώνουν με κάρτα στον δικό σου λογαριασμό"],
      cta: "Ζήτα το για το γυμναστήριό σου", subject: "BioZeus για το γυμναστήριό μου", alt: ["Η αρχική οθόνη του μέλους", "Κρατήσεις ομαδικών μαθημάτων"],
      member: "Είσαι ήδη μέλος; Μπες εδώ",
    },
    prices: {
      h: "Τιμές",
      p: "Πληρώνεις με κάρτα κατευθείαν στην εταιρεία μας, μέσω Revolut. Τα στοιχεία της κάρτας σου δεν τα βλέπουμε.",
      head: ["Εφαρμογή", "Για ποιον", "Τιμή", ""],
      rows: [
        ["Fit&NutriPlans Pro", "Για σένα που γυμνάζεσαι", "5 € τον μήνα ή 29 € τον χρόνο", "Οι πρώτες 14 ημέρες είναι δωρεάν", FIT, "Ξεκίνα"],
        ["Fit&NutriPlans για επαγγελματίες", "Γυμναστές, διαιτολόγοι, φυσιοθεραπευτές", "Από 19,99 € τον μήνα ή 119 € τον χρόνο", "Δωρεάν για έως 4 πελάτες. Έως 20: 119 € τον χρόνο, 69 € για τους πρώτους 100 επαγγελματίες. Έως 50: 34,99 € τον μήνα ή 220 € τον χρόνο. Έως 100: 59,99 € τον μήνα ή 359 € τον χρόνο. Πάνω από 100: επικοινώνησε μαζί μας", FIT, "Ξεκίνα"],
        ["Anatomy 3D", "Φοιτητές και επαγγελματίες υγείας", "9 € τον μήνα ή 49 € τον χρόνο", "Όλη η ανατομία είναι δωρεάν. Στην ιστοσελίδα το Pro δεν ανανεώνεται αυτόματα", ANATOMY, "Άνοιξε"],
        ["BioZeus", "Γυμναστήρια και στούντιο", "50 € τον μήνα", "Διατροφή για τα μέλη: +10 € τον μήνα. Δωρεάν για τα μέλη", "mail", "Ζήτησέ το"],
      ],
    },
    how: { h: "Πώς ξεκινάς το Fit&NutriPlans", steps: [["Ανοίγεις την εφαρμογή", "Από τα κουμπιά αυτής της σελίδας, σε κινητό ή υπολογιστή."], ["Συνδέεσαι με το email σου", "Σου στέλνουμε κωδικό μίας χρήσης, χωρίς password."], ["Διαλέγεις πακέτο και πληρώνεις", "Με κάρτα, μέσα από την εφαρμογή. Ακυρώνεις όποτε θέλεις."]] },
    contact: { h: "Μίλα μαζί μας", p: "Για γυμναστήρια, συνεργασίες ή βοήθεια με συνδρομή.", addr: "Λεωφ. Αγίου Αθανασίου 29, Λεμεσός, Κύπρος" },
    foot: { vat: "ΑΦΜ", reg: "Αρ. εγγραφής", cookies: "Η σελίδα δεν χρησιμοποιεί cookies.", terms: "Όροι Fit&NutriPlans", priv: "Απόρρητο" },
  },
  en: {
    file: "en.html", other: "index.html", otherLabel: "Ελληνικά", otherLang: "el",
    title: "BioZeus Fitness: training, anatomy and gym apps",
    desc: "Three apps from Limassol: Fit&NutriPlans for training and nutrition, Anatomy 3D for anatomy and rehab, BioZeus for gyms.",
    nav: { apps: "Apps", prices: "Prices", contact: "Contact" },
    h1: "Three apps for people who train, study the body or run a gym",
    lead: "We build them in Limassol, out of our own daily work in the gym. Pick yours and start in your browser.",
    pick: [["#fit", "I want a training and meal plan"], ["#anatomy", "I study or work with the body"], ["#gym", "I run a gym"]],
    fit: {
      h: "Training and nutrition made to your measure",
      p: "Answer a few questions about your goal, level and equipment. You get a program and a meal plan that change as you progress.",
      li: ["Programs for the gym, home and more than 180 sports", "Calories, meals, recipes and a shopping list", "Technique check with your phone's camera", "A workspace for trainers, dietitians and physiotherapists with their clients"],
      cta: "Try it free for 14 days", alt: ["The Fit&NutriPlans home screen with training and nutrition", "The nutrition plan with calories and macros"],
    },
    an: {
      h: "The body in 3D, from nerve root to rehab",
      p: "An atlas for students and health professionals. Tap a muscle to see its nerve, movement, clinical test and exercises.",
      li: ["Over 260 muscles, spinal roots and nerves on a real anatomical model", "104 clinical tests and 329 rehab protocols", "Lesion simulation, clinical cases and quizzes", "11 languages, works offline"],
      cta: "Open the atlas", ios: "On the App Store, outside the European Union for now", alt: ["Shoulder muscles in Anatomy 3D", "Origin and insertion of infraspinatus"],
      note: "For education only. It does not replace clinical examination or diagnosis.",
    },
    gym: {
      h: "Your gym in one system",
      p: "You see members, memberships and payments. Your members get the app on their phone, with your own gym's name and logo.",
      li: ["Members, memberships, instalments and payment reminders", "Class booking with a waitlist", "QR check-in and programs from your trainers", "Members pay you by card, into your own account"],
      cta: "Ask for it for your gym", subject: "BioZeus for my gym", alt: ["The member's home screen", "Group class booking"],
      member: "Already a member? Sign in here",
    },
    prices: {
      h: "Prices",
      p: "You pay by card, directly to our company, through Revolut. We never see your card details.",
      head: ["App", "Who it is for", "Price", ""],
      rows: [
        ["Fit&NutriPlans Pro", "People who train", "€5 a month or €29 a year", "The first 14 days are free", FIT, "Start"],
        ["Fit&NutriPlans for professionals", "Trainers, dietitians, physiotherapists", "From €19.99 a month or €119 a year", "Free for up to 4 clients. Up to 20: €119 a year, €69 for the first 100 professionals. Up to 50: €34.99 a month or €220 a year. Up to 100: €59.99 a month or €359 a year. Over 100: contact us", FIT, "Start"],
        ["Anatomy 3D", "Students and health professionals", "€9 a month or €49 a year", "All the anatomy is free. On the website, Pro does not renew automatically", ANATOMY, "Open"],
        ["BioZeus", "Gyms and studios", "€50 a month", "Nutrition for members: +€10 a month. Free for members", "mail", "Ask for it"],
      ],
    },
    how: { h: "How to start with Fit&NutriPlans", steps: [["Open the app", "From the buttons on this page, on a phone or computer."], ["Sign in with your email", "We send you a one-time code, no password."], ["Choose a plan and pay", "By card, inside the app. Cancel whenever you like."]] },
    contact: { h: "Talk to us", p: "For gyms, partnerships or help with a subscription.", addr: "29 Agiou Athanasiou Avenue, Limassol, Cyprus" },
    foot: { vat: "VAT", reg: "Reg. no.", cookies: "This page uses no cookies.", terms: "Fit&NutriPlans terms", priv: "Privacy" },
  },
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const css = `
${["Sofia Sans:sofia-sans", "Sofia Sans Semi Condensed:sofia-sans-semi-condensed"].map((x) => { const [n, f] = x.split(":"); return [["greek", "U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF"], ["latin", "U+0000-00FF,U+2000-206F,U+20AC,U+2122"]].map(([s, r]) => `@font-face{font-family:"${n}";src:url(fonts/${f}-${s}-wght-normal.woff2) format("woff2");font-weight:1 1000;font-display:swap;unicode-range:${r}}`).join("\n"); }).join("\n")}
:root{color-scheme:light;--black:#0b0b0c;--silver:#d9dde1;--green:#07573f;--red:#e2503f;--ink:#121314;--soft:#53585e}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth;scroll-padding-top:16px}
body{margin:0;background:#fff;color:var(--ink);font:17px/1.55 "Sofia Sans",system-ui,sans-serif;overflow-x:clip}
h1,h2,h3{font-family:"Sofia Sans Semi Condensed","Sofia Sans",system-ui,sans-serif;font-weight:800;line-height:1.05;margin:0;text-wrap:balance;letter-spacing:-.01em}
h1{font-size:clamp(34px,4.6vw,56px)}h2{font-size:clamp(31px,3.8vw,48px)}h3{font-size:22px}
p{margin:0;max-width:62ch}img{max-width:100%;height:auto;display:block}a{color:inherit}
:focus-visible{outline:3px solid var(--red);outline-offset:3px}
.band{padding:clamp(48px,7vw,96px) max(5vw,16px)}.in{max-width:1180px;margin:auto}
header{background:var(--black);color:#fff;padding:14px max(5vw,16px) 0;overflow:hidden}
nav{display:flex;align-items:center;gap:6px 26px;flex-wrap:wrap}nav img{width:132px;margin-right:auto}nav a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none;font-weight:600}nav a:hover{text-decoration:underline}
.hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4vw;align-items:center;min-height:min(640px,82vh)}
.hero>div:first-child{padding:40px 0 56px}.hero p{color:#c6cacf;font-size:19px;margin:20px 0 30px}
.pick{display:grid;gap:10px;max-width:430px}.pick a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:700;font-size:18px;color:#fff}
.pick a::after{content:"";width:9px;height:9px;border:solid;border-width:0 3px 3px 0;transform:rotate(45deg);flex:none;margin-top:-5px}
.pick a:nth-child(1){background:#0b7a58}.pick a:nth-child(2){background:#b93425}.pick a:nth-child(3){background:var(--silver);color:var(--ink)}.pick a:hover{filter:brightness(1.1)}
.trio{position:relative;height:100%;min-height:520px}.trio .ph{position:absolute;width:46%}
.trio .ph:nth-child(1){left:0;top:110px}.trio .ph:nth-child(2){right:0;top:150px}.trio .ph:nth-child(3){left:26%;top:32px;width:48%;box-shadow:0 0 0 1px #4b5056,0 24px 60px #000c}
.ph{border-radius:30px;border:7px solid #1b1c1e;box-shadow:0 0 0 1px #4b5056;overflow:hidden;background:#1b1c1e}.ph img{border-radius:23px;width:100%}
.app{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:6vw;align-items:center}
.app.flip>.two{order:-1}.app h2{margin:14px 0 18px}.name{display:flex;align-items:center;gap:12px;font-weight:700;font-size:19px}.name img{width:52px;height:52px;border-radius:12px}
.app ul{list-style:none;margin:24px 0 30px;padding:0}.app li{padding:12px 0;border-top:1px solid color-mix(in srgb,currentColor 28%,transparent)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:start}.two .ph:nth-child(2){margin-top:56px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:10px 26px;border-radius:8px;font-weight:800;font-size:18px;text-decoration:none;background:#fff;color:var(--ink)}.btn:hover{text-decoration:underline}
.more{display:block;margin-top:16px;font-size:16px}
#fit{background:var(--green);color:#fff}#anatomy{background:#10151d;color:#fff}#anatomy .btn{background:var(--red);color:#160402}#anatomy .more+.more,.fine{color:#b4bcc6;font-size:15px}
#gym{background:var(--silver)}#gym .btn{background:var(--ink);color:#fff}
#prices h2+p{margin:14px 0 34px;color:var(--soft)}
.row{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1.5fr) 150px;gap:8px 28px;align-items:center;padding:24px 0;border-top:2px solid var(--ink)}.row:last-child{border-bottom:2px solid var(--ink)}
.row small{display:block;font-size:16px;color:var(--soft);margin-top:4px}.row strong{font:800 clamp(22px,2.3vw,28px)/1.15 "Sofia Sans Semi Condensed","Sofia Sans",sans-serif}
.row .btn{background:var(--ink);color:#fff}
.how{background:#f1f2f3}.how ol{list-style:none;counter-reset:s;margin:34px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px}
.how li{counter-increment:s}.how li::before{content:counter(s);display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--ink);color:#fff;font-weight:800;font-size:20px;margin-bottom:16px}.how li p{margin-top:8px;color:var(--soft)}
footer{background:var(--black);color:#fff}footer .in{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:40px 6vw}
footer h2+p{margin:14px 0 24px;color:#c6cacf}.mail{font:700 clamp(21px,2.6vw,30px)/1.2 "Sofia Sans Semi Condensed","Sofia Sans",sans-serif;overflow-wrap:anywhere;display:inline-block;padding:8px 0}
address{font-style:normal;color:#c6cacf;font-size:16px}address b{color:#fff}.legal{grid-column:1/-1;border-top:1px solid #35383c;padding-top:20px;font-size:15px;color:#aeb4ba;display:flex;flex-wrap:wrap;gap:6px 24px}.legal a{padding:4px 0}
@media(max-width:860px){.hero,.app{grid-template-columns:minmax(0,1fr)}.hero{gap:0}.hero>div:first-child{padding:28px 0 12px}.trio{height:min(98vw,560px);min-height:0;max-width:560px;width:100%;margin:auto}.trio .ph:nth-child(1){top:70px}.trio .ph:nth-child(2){top:100px}.trio .ph:nth-child(3){top:20px}.app.flip>.two{order:0}.two{max-width:480px;gap:12px}.row{grid-template-columns:minmax(0,1fr)}.row .btn{justify-self:start}.how ol,footer .in{grid-template-columns:minmax(0,1fr)}}
@media(max-width:480px){nav{gap:0 18px}nav img{width:112px}.ph{border-width:5px;border-radius:22px}.ph img{border-radius:17px}.btn{width:100%}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;

for (const [lang, t] of Object.entries(T)) {
  const mail = `mailto:${MAIL}?subject=${encodeURIComponent(t.gym.subject)}`;
  const ph = (n, alt, eager) => `<div class="ph"><img src="img/${n}-${lang}.webp" width="620" height="${n.startsWith("an-") ? 1344 : 1348}" alt="${esc(alt)}"${eager ? "" : ' loading="lazy"'}></div>`;
  const li = (a) => `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${esc(t.title)}</title>
<meta name="claude:search" content="Company website that presents three apps, with screenshots, features, prices and links to open each one. Black opening screen with three phones, then a green, a dark and a silver section. Also a landing page or product page.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${esc(t.desc)}">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.desc)}">
<meta property="og:type" content="website">
<meta property="og:image" content="https://www.biozeusfitness.com/img/icon.png">
<link rel="canonical" href="https://www.biozeusfitness.com/${lang === "en" ? "en" : ""}">
<link rel="icon" href="img/icon.png">
<link rel="alternate" hreflang="${t.otherLang}" href="${t.other}">
<style>${css}</style>
</head>
<body>
<header><div class="in">
<nav><img src="img/logo.webp" width="640" height="290" alt="BioZeus Fitness"><a href="#fit">${t.nav.apps}</a><a href="#prices">${t.nav.prices}</a><a href="#contact">${t.nav.contact}</a><a href="${t.other}" lang="${t.otherLang}">${t.otherLabel}</a></nav>
<div class="hero"><div><h1>${esc(t.h1)}</h1><p>${esc(t.lead)}</p><div class="pick">${t.pick.map(([h, x]) => `<a href="${h}">${esc(x)}</a>`).join("")}</div></div>
<div class="trio">${ph("fit-today", t.fit.alt[0], 1)}${ph("bz-today", t.gym.alt[0], 1)}${ph("an-rom", t.an.alt[0], 1)}</div></div>
</div></header>
<main>
<section class="band" id="fit"><div class="in app"><div><div class="name"><img src="img/icon-fit.webp" width="160" height="160" alt="">Fit&amp;NutriPlans</div><h2>${esc(t.fit.h)}</h2><p>${esc(t.fit.p)}</p>${li(t.fit.li)}<a class="btn" href="${FIT}">${esc(t.fit.cta)}</a></div>
<div class="two">${ph("fit-today", t.fit.alt[0])}${ph("fit-food", t.fit.alt[1])}</div></div></section>
<section class="band" id="anatomy"><div class="in app flip"><div><div class="name"><img src="img/icon-an.webp" width="160" height="160" alt="">Anatomy 3D</div><h2>${esc(t.an.h)}</h2><p>${esc(t.an.p)}</p>${li(t.an.li)}<a class="btn" href="${ANATOMY}">${esc(t.an.cta)}</a><a class="more" href="${ANATOMY_IOS}">${esc(t.an.ios)}</a><span class="more">${esc(t.an.note)}</span></div>
<div class="two">${ph("an-roots", t.an.alt[0])}${ph("an-muscle", t.an.alt[1])}</div></div></section>
<section class="band" id="gym"><div class="in app"><div><div class="name"><img src="img/icon.png" width="180" height="180" alt="">BioZeus</div><h2>${esc(t.gym.h)}</h2><p>${esc(t.gym.p)}</p>${li(t.gym.li)}<a class="btn" href="${mail}">${esc(t.gym.cta)}</a><a class="more" href="${GYM}join">${esc(t.gym.member)}</a></div>
<div class="two">${ph("bz-classes", t.gym.alt[1])}${ph("bz-card", "QR check-in")}</div></div></section>
<section class="band" id="prices"><div class="in"><h2>${esc(t.prices.h)}</h2><p>${esc(t.prices.p)}</p>
${t.prices.rows.map(([n, w, p, x, u, b]) => `<div class="row"><div><h3>${esc(n)}</h3><small>${esc(w)}</small></div><div><strong>${esc(p)}</strong><small>${esc(x)}</small></div><a class="btn" href="${u === "mail" ? mail : u}" aria-label="${esc(b + ": " + n)}">${esc(b)}</a></div>`).join("\n")}</div></section>
<section class="band how"><div class="in"><h2>${esc(t.how.h)}</h2><ol>${t.how.steps.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join("")}</ol></div></section>
</main>
<footer class="band" id="contact"><div class="in"><div><h2>${esc(t.contact.h)}</h2><p>${esc(t.contact.p)}</p><a class="mail" href="mailto:${MAIL}">${MAIL}</a></div>
<address><b>BIOAPHRODITE LIMITED</b><br>${esc(t.contact.addr)}<br>${t.foot.reg} HE 310697<br>${t.foot.vat} CY10310697R<br>+357 25 101757</address>
<div class="legal"><span>© 2026 BioZeus Fitness</span><a href="${FIT}terms.html">${esc(t.foot.terms)}</a><a href="${FIT}privacy.html">${t.foot.priv} Fit&amp;NutriPlans</a><a href="${ANATOMY}privacy.html">${t.foot.priv} Anatomy 3D</a><a href="${GYM}privacy">${t.foot.priv} BioZeus</a><span>${esc(t.foot.cookies)}</span></div></div></footer>
</body>
</html>
`;
  writeFileSync(new URL(`public/${t.file}`, import.meta.url), html);
}
