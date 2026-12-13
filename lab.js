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
  { dir: "img/lab-final", quiz: "Lab Quiz Final", notes: "lab" },
  { dir: "img/cranial-nerves", quiz: "Cranial Nerves", notes: "cranial" },
  { dir: "img/muscles", quiz: "Muscles", notes: "none" },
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

// Cranial nerves: number, type, and what it does.
// Matches file names like vagus.jpg, vagus-nerve.jpg, cn-x.jpg or cn-x-vagus.jpg
const CRANIAL = [
  ["olfactory", "CN I · Sensory\nSmell"],
  ["optic", "CN II · Sensory\nVision"],
  [
    "oculomotor",
    "CN III · Motor\nMoves the eye (superior, inferior and medial rectus, inferior oblique), raises the eyelid, constricts the pupil, focuses the lens",
  ],
  ["trochlear", "CN IV · Motor\nSuperior oblique: moves the eye down and out"],
  ["trigeminal", "CN V · Both\nSensation of the face; chewing muscles"],
  ["abducens", "CN VI · Motor\nLateral rectus: moves the eye outward"],
  [
    "facial",
    "CN VII · Both\nFacial expression; taste (front 2/3 of tongue); tears and saliva",
  ],
  ["vestibulocochlear", "CN VIII · Sensory\nHearing and balance"],
  [
    "glossopharyngeal",
    "CN IX · Both\nTaste (back 1/3 of tongue); swallowing; saliva (parotid gland)",
  ],
  [
    "vagus",
    "CN X · Both\nParasympathetic to the heart, lungs and digestive organs; swallowing and speech",
  ],
  [
    "accessory",
    "CN XI · Motor\nTrapezius and sternocleidomastoid: shrug shoulders, turn head",
  ],
  ["hypoglossal", "CN XII · Motor\nTongue movement"],
];
const ROMAN = [
  "i",
  "ii",
  "iii",
  "iv",
  "v",
  "vi",
  "vii",
  "viii",
  "ix",
  "x",
  "xi",
  "xii",
];
function cranialNote(term) {
  const words = term
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/);
  for (const [name, note] of CRANIAL)
    if (words.some((w) => w.startsWith(name))) return note;
  // "CN X" or "cranial nerve 10" style names
  const i = words.findIndex((w) => w === "cn" || w === "nerve");
  const n = words[i + 1];
  if (i >= 0 && n) {
    const k = ROMAN.includes(n) ? ROMAN.indexOf(n) : +n - 1;
    if (CRANIAL[k]) return CRANIAL[k][1];
  }
  return "";
}
const noteFor = (kind, term) =>
  kind === "lab"
    ? NOTES[term.toLowerCase()] || ""
    : kind === "cranial"
      ? cranialNote(term)
      : "";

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
      // keep your hand edits; fill in a description if the card has none yet
      const def = (old[img].def || "").replace(/^Model #[0-9-]+\n?/, "");
      const fill =
        !def && notes === "cranial" ? noteFor(notes, old[img].term) : "";
      cards.push({ ...old[img], def: def || fill, quiz, img });
      continue;
    }
    let term = f
      .replace(/\.[^.]+$/, "") // drop extension
      .replace(/[-_ ]+\d+$/, "") // pons-2 -> pons
      .replace(/[-_]+/g, " ")
      .trim();
    term = term.charAt(0).toUpperCase() + term.slice(1);
    const def = noteFor(notes, term);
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
