// Checks opening hours, map links and distances. Run: npm run places:check
import assert from "node:assert/strict";
import { isTimeZone, nowIn, openState, readHours, timeZones } from "../src/lib/hours.ts";
import { directionsUrl, km, parsePlace } from "../src/lib/maps.ts";

const h = readHours({ 1: ["06:00", "22:00"], 5: ["18:00", "02:00"], 6: ["bad", "10:00"], 7: null });
assert.deepEqual(h, { 1: ["06:00", "22:00"], 5: ["18:00", "02:00"] });
assert.equal(readHours({}), null);
assert.equal(readHours("x"), null);
assert.deepEqual(openState(h, { day: 1, time: "06:00" }), { open: true, until: "22:00" });
assert.deepEqual(openState(h, { day: 1, time: "05:59" }), { open: false, opens: "06:00", inDays: 0 });
assert.deepEqual(openState(h, { day: 1, time: "22:00" }), { open: false, opens: "18:00", inDays: 4 });
assert.deepEqual(openState(h, { day: 5, time: "23:30" }), { open: true, until: "02:00" });
assert.deepEqual(openState(h, { day: 6, time: "01:59" }), { open: true, until: "02:00" });
assert.deepEqual(openState(h, { day: 6, time: "02:00" }), { open: false, opens: "06:00", inDays: 2 });
assert.deepEqual(openState({ 3: ["10:00", "12:00"] }, { day: 3, time: "13:00" }), { open: false, opens: "10:00", inDays: 7 });
assert.deepEqual(nowIn("Europe/Nicosia", new Date("2026-12-27T22:30:00Z")), { day: 1, time: "00:30" });
assert.deepEqual(nowIn("America/New_York", new Date("2026-12-28T02:00:00Z")), { day: 7, time: "21:00" });
assert.ok(timeZones().includes("Europe/Nicosia") && timeZones("Asia/Kolkata").includes("Asia/Kolkata"));
assert.ok(isTimeZone("Europe/Nicosia") && !isTimeZone("Mars/Base"));

const at = (s) => parsePlace(s) && Object.values(parsePlace(s));
assert.deepEqual(at("34.68, 33.04"), [34.68, 33.04]);
// In a place link the pin (!3d…!4d…) wins over the middle of the screen (@…)
assert.deepEqual(at("https://www.google.com/maps/place/Gym/@34.7,33.0,17z/data=!3m1!4b1!4m6!3m5!1s0x0!8m2!3d34.7011!4d33.0633"), [34.7011, 33.0633]);
assert.deepEqual(at("https://maps.google.com/?q=-33.86,151.2"), [-33.86, 151.2]);
assert.equal(at("https://maps.app.goo.gl/abc"), null);
assert.equal(at("95, 10"), null);
assert.ok(Math.abs(km({ lat: 34.707, lng: 33.022 }, { lat: 35.185, lng: 33.382 }) - 62) < 2); // Limassol to Nicosia
assert.match(directionsUrl({ lat: 1, lng: 2, address: "x" }), /destination=1%2C2$/);
assert.match(directionsUrl({ address: "Οδός 1" }), /destination=%CE/);
assert.equal(directionsUrl({}), null);
console.log("OK: hours, places, distances.");
