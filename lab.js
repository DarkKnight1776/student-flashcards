// Builds lab-cards.json from the photos in img/lab-final/ and img/cranial-nerves/
// Each folder is its own button on the site ("Lab Quiz Final", "Cranial Nerves").
//
//   1. Put a photo (with your arrow drawn on it) in img/lab-final/ or img/cranial-nerves/
//   2. Name it after the term:  pons.jpg, medulla-oblongata.jpg, superior-rectus.png
//      Same term on another model? Add a number:  pons-2.jpg, pons-3.jpg
//   3. Run:  node lab.js
//   4. Push: git add . && git commit -m "lab cards" && git push
//
// On a Mac it also converts HEIC photos to JPG and shrinks big photos so the site loads fast.
// You can hand-edit "term" or "def" in lab-cards.json; your edits are kept the next time you run this.

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

// folder -> button name on the site
const DECKS = [
  { dir: "img/lab-final", quiz: "Lab Quiz Final", notes: true },
  { dir: "img/cranial-nerves", quiz: "Cranial Nerves", notes: false },
];
const OUT = "lab-cards.json";
const MAX_PX = 1400; // longest side after shrinking
const MAX_BYTES = 600 * 1024; // only shrink photos bigger than this

// Back-of-card notes from the lab sheets (the functions to know)
const NOTES = {
  "corpus callosum": "Allows communication between hemispheres",
  "central sulcus": "Divides frontal vs parietal",
  "precentral gyrus": "Primary motor area",
  "postcentral gyrus": "Primary sensory area",
  "superior temporal gyrus": "Primary auditory area",
  "transverse cerebral fissure": "Gaps cerebrum vs cerebellum",
  "olfactory bulb": "Sense of smell",
  "olfactory bulbs": "Sense of smell",
  thalamus: "Integrating and relay station for sensory impulses",
  hypothalamus:
    "Produces hormones that control pituitary; housekeeping: thermoregulation, hunger, thirst",
  "pineal gland": "Produces melatonin",
  "pituitary gland": "Produces hormones",
  "corpora quadrigemina":
    "Superior: visual reflexes. Inferior: auditory reflexes",
  "superior colliculus": "Visual reflexes",
  "superior colliculi": "Visual reflexes",
  "inferior colliculus": "Auditory reflexes",
  "inferior colliculi": "Auditory reflexes",
  cerebellum: "Coordinates movement",
  "medulla oblongata":
    "Adjusts heart rate, blood vessel diameter, breathing rate",
  "cervical spinal nerves": "C1-C8",
  "thoracic spinal nerves": "T1-T12",
  "lumbar spinal nerves": "L1-L5",
  "sacral spinal nerves": "S1-S5",
  pupil: "Hole",
  iris: "Color",
  sclera: "Outer protective layer",
  conjunctiva: "Pink membrane on inside of eyelid",
  cornea: "Clear (where contacts sit)",
  lens: "Changes shape to focus",
  "macula lutea": "Many receptors",
  "superior rectus": "Top muscle",
  "inferior rectus": "Lower eye muscle",
  "superior oblique": "Behind superior rectus",
  auricle: "External ear",
  "external auditory meatus": "External ear; channel",
  "tympanic membrane": "External ear; ear drum",
  malleus: "Middle ear",
  incus: "Middle ear",
  stapes: "Middle ear",
  "pharyngotympanic tube": "Middle ear; throat to ear",
  "eustachian tube": "Middle ear; throat to ear",
  cochlea: "Inner ear",
  "semicircular canals": "Inner ear",
  "vestibulocochlear nerve": "Inner ear",
};

const isMac = process.platform === "darwin";
const sips = (...args) => execFileSync("sips", args, { stdio: "ignore" });

// 1. Convert HEIC and shrink big photos (Mac only, uses the built-in `sips` tool)
let converted = 0,
  shrunk = 0;
const skipped = [];
for (const { dir } of DECKS) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) {
    const full = path.join(dir, f);
    if (/\.(heic|heif)$/i.test(f)) {
      if (!isMac) {
        skipped.push(f);
        continue;
      }
      const jpg = full.replace(/\.(heic|heif)$/i, ".jpg");
      sips("-s", "format", "jpeg", full, "--out", jpg);
      fs.unlinkSync(full);
      converted++;
    }
  }
  for (const f of fs.readdirSync(dir)) {
    const full = path.join(dir, f);
    if (
      isMac &&
      /\.(jpe?g|png)$/i.test(f) &&
      fs.statSync(full).size > MAX_BYTES
    ) {
      sips("-Z", String(MAX_PX), full);
      shrunk++;
    }
  }
}

// 2. Build the card list from the file names
let old = {};
try {
  for (const c of JSON.parse(fs.readFileSync(OUT, "utf8"))) old[c.img] = c;
} catch (e) {}

const cards = [];
for (const { dir, quiz, notes } of DECKS) {
  const files = fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png|webp|gif)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  for (const f of files) {
    const img = `${dir}/${f}`;
    if (old[img]) {
      cards.push({
        ...old[img],
        def: (old[img].def || "").replace(/^Model #[0-9-]+\n?/, ""),
        quiz,
        img,
      });
      continue;
    }
    let term = f
      .replace(/\.[^.]+$/, "") // drop extension
      .replace(/[-_ ]+\d+$/, "") // pons-2 -> pons
      .replace(/[-_]+/g, " ")
      .trim();
    term = term.charAt(0).toUpperCase() + term.slice(1);
    const def = notes ? NOTES[term.toLowerCase()] || "" : "";
    cards.push({ term, def, quiz, img });
  }
}

fs.writeFileSync(OUT, JSON.stringify(cards, null, 2) + "\n");

const added = cards.filter((c) => !old[c.img]).length;
const removed = Object.keys(old).filter(
  (k) => !cards.some((c) => c.img === k),
).length;
console.log(
  `lab-cards.json: ${cards.length} cards (${added} new, ${removed} removed)`,
);
if (converted) console.log(`Converted ${converted} HEIC photo(s) to JPG`);
if (shrunk) console.log(`Shrank ${shrunk} big photo(s) to ${MAX_PX}px`);
if (skipped.length)
  console.log(`Skipped (HEIC, convert to JPG first): ${skipped.join(", ")}`);
for (const c of cards.filter((c) => !old[c.img]))
  console.log(`  + ${c.term}  (${c.img})`);
