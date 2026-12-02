import type { CatalogData } from "../domain/model";

/**
 * The approved working catalog for EPIC: The Musical. It holds the 40 released songs in official track
 * order, and the Cut Song Saga, an unofficial grouping of songs that were not released. The Cut Song Saga is
 * not exhaustive and its entries are provisional: nothing is assumed about songs that are not listed.
 * ILIUM is not bundled yet. This is an editable working baseline, and its factual review is a separate activity.
 *
 * Identity is separate from display text. Every saga, song, and role has an ID written out below, and it never
 * changes when a title or a name is corrected: saved performances, history, casts, and backups point at the ID.
 * Fix a title or a role's name in place and leave its ID alone. A role is written once in ROLES and songs list
 * the role IDs they use, so one role has one identity across songs.
 */
export const EPIC_MUSICAL_ID = "epic";
export const CUT_SONG_SAGA_ID = "epic:saga:cut-song";

/** Role ID (without its prefix) to the name shown. */
const ROLES: Readonly<Record<string, string>> = {
  odysseus: "Odysseus",
  zeus: "Zeus",
  soldiers: "Soldiers",
  eurylochus: "Eurylochus",
  polites: "Polites",
  "lotus-eaters": "Lotus Eaters",
  athena: "Athena",
  ensemble: "Ensemble",
  polyphemus: "Polyphemus",
  cyclopes: "Cyclopes",
  elpenor: "Elpenor",
  perimedes: "Perimedes",
  aeolus: "Aeolus",
  penelope: "Penelope",
  telemachus: "Telemachus",
  poseidon: "Poseidon",
  winions: "Winions",
  laestrygonians: "Laestrygonians",
  circe: "Circe",
  hermes: "Hermes",
  anticlea: "Anticlea",
  tiresias: "Tiresias",
  "siren-penelope": "Siren (Penelope)",
  sirens: "Sirens",
  scylla: "Scylla",
  antinous: "Antinous",
  suitors: "Suitors",
  calypso: "Calypso",
  "time-dive": "Time Dive",
  apollo: "Apollo",
  hephaestus: "Hephaestus",
  aphrodite: "Aphrodite",
  ares: "Ares",
  hera: "Hera",
  eurymachus: "Eurymachus",
  amphinomus: "Amphinomus",
  melanthius: "Melanthius",
  maron: "Maron",
  menelaus: "Menelaus",
  helen: "Helen",
  tyndareus: "Tyndareus",
  "helens-suitors": "Helen's Suitors",
};

type SongEntry = readonly [id: string, title: string, roles: readonly string[]];
type SagaEntry = readonly [id: string, title: string, songs: readonly SongEntry[]];

const RELEASED: readonly SagaEntry[] = [
  ["troy", "Troy Saga", [
    ["the-horse-and-the-infant", "The Horse and the Infant", ["odysseus", "zeus", "soldiers"]],
    ["just-a-man", "Just a Man", ["odysseus", "soldiers"]],
    ["full-speed-ahead", "Full Speed Ahead", ["odysseus", "eurylochus", "polites", "soldiers"]],
    ["open-arms", "Open Arms", ["odysseus", "polites", "lotus-eaters"]],
    ["warrior-of-the-mind", "Warrior of the Mind", ["odysseus", "athena", "ensemble"]],
  ]],
  ["cyclops", "Cyclops Saga", [
    ["polyphemus", "Polyphemus", ["odysseus", "polyphemus", "polites", "eurylochus", "soldiers"]],
    ["survive", "Survive", ["odysseus", "polyphemus", "polites", "soldiers"]],
    ["remember-them", "Remember Them", ["odysseus", "eurylochus", "polyphemus", "athena", "soldiers", "cyclopes"]],
    ["my-goodbye", "My Goodbye", ["odysseus", "athena", "ensemble"]],
  ]],
  ["ocean", "Ocean Saga", [
    ["storm", "Storm", ["odysseus", "eurylochus", "elpenor", "perimedes", "soldiers"]],
    ["luck-runs-out", "Luck Runs Out", ["odysseus", "eurylochus", "soldiers"]],
    ["keep-your-friends-close", "Keep Your Friends Close", ["odysseus", "aeolus", "elpenor", "perimedes", "penelope", "telemachus", "eurylochus", "poseidon", "soldiers", "winions"]],
    ["ruthlessness", "Ruthlessness", ["odysseus", "poseidon", "soldiers", "laestrygonians"]],
  ]],
  ["circe", "Circe Saga", [
    ["puppeteer", "Puppeteer", ["odysseus", "eurylochus", "circe", "soldiers"]],
    ["wouldnt-you-like", "Wouldn't You Like", ["odysseus", "hermes", "ensemble"]],
    ["done-for", "Done For", ["odysseus", "circe"]],
    ["there-are-other-ways", "There Are Other Ways", ["odysseus", "circe", "ensemble"]],
  ]],
  ["underworld", "Underworld Saga", [
    ["the-underworld", "The Underworld", ["odysseus", "polites", "anticlea", "soldiers"]],
    ["no-longer-you", "No Longer You", ["odysseus", "tiresias", "ensemble"]],
    ["monster", "Monster", ["odysseus", "ensemble"]],
  ]],
  ["thunder", "Thunder Saga", [
    ["suffering", "Suffering", ["odysseus", "siren-penelope"]],
    ["different-beast", "Different Beast", ["odysseus", "sirens", "soldiers"]],
    ["scylla", "Scylla", ["odysseus", "scylla", "eurylochus", "soldiers"]],
    ["mutiny", "Mutiny", ["odysseus", "eurylochus", "perimedes", "soldiers"]],
    ["thunder-bringer", "Thunder Bringer", ["odysseus", "zeus", "eurylochus", "penelope", "ensemble"]],
  ]],
  ["wisdom", "Wisdom Saga", [
    ["legendary", "Legendary", ["telemachus", "antinous", "suitors"]],
    ["little-wolf", "Little Wolf", ["telemachus", "antinous", "athena", "suitors"]],
    ["well-be-fine", "We'll Be Fine", ["telemachus", "athena"]],
    ["love-in-paradise", "Love in Paradise", ["athena", "odysseus", "calypso", "time-dive", "polites", "eurylochus", "anticlea"]],
    ["god-games", "God Games", ["athena", "zeus", "apollo", "hephaestus", "aphrodite", "ares", "hera", "ensemble"]],
  ]],
  ["vengeance", "Vengeance Saga", [
    ["not-sorry-for-loving-you", "Not Sorry for Loving You", ["calypso", "odysseus", "ensemble"]],
    ["dangerous", "Dangerous", ["odysseus", "hermes", "ensemble"]],
    ["charybdis", "Charybdis", ["odysseus"]],
    ["get-in-the-water", "Get in the Water", ["odysseus", "poseidon", "polites", "eurylochus", "anticlea", "soldiers"]],
    ["six-hundred-strike", "Six Hundred Strike", ["odysseus", "poseidon", "soldiers"]],
  ]],
  ["ithaca", "Ithaca Saga", [
    ["the-challenge", "The Challenge", ["penelope", "suitors"]],
    ["hold-them-down", "Hold Them Down", ["antinous", "suitors"]],
    ["odysseus", "Odysseus", ["odysseus", "telemachus", "eurymachus", "amphinomus", "melanthius", "suitors"]],
    ["i-cant-help-but-wonder", "I Can't Help but Wonder", ["odysseus", "telemachus", "athena"]],
    ["would-you-fall-in-love-with-me-again", "Would You Fall in Love with Me Again", ["odysseus", "penelope"]],
  ]],
];

/** Provisional. Additional compositions and alternate versions remain pending verification. */
const CUT: readonly SongEntry[] = [
    ["mercy-has-a-price", "Mercy Has a Price", ["odysseus", "athena"]],
    ["ismarus", "Ismarus", ["athena", "odysseus", "eurylochus", "polites", "soldiers"]],
    ["your-light", "Your Light", ["polites", "odysseus"]],
    ["man-of-the-house", "Man of the House", ["odysseus", "penelope", "soldiers"]],
    ["man-of-the-house-eurylochus", "Man of the House (Eurylochus)", ["eurylochus", "soldiers"]],
    ["unhand-him", "Unhand Him", ["odysseus", "eurylochus", "maron", "soldiers"]],
    ["comfort-zone", "Comfort Zone", ["perimedes", "elpenor", "soldiers"]],
    ["cope-with-that", "Cope With That", ["elpenor", "odysseus", "athena"]],
    ["pick-me", "Pick Me", ["odysseus", "menelaus", "helen", "penelope", "tyndareus", "helens-suitors"]],
    ["i-need-her-to-be-mine", "I Need Her to Be Mine", ["odysseus", "athena"]],
];

const musicalPrefix = (kind: string) => `${EPIC_MUSICAL_ID}:${kind}:`;

function build(): CatalogData {
  const characters = Object.entries(ROLES).map(([key, name]) => ({ id: musicalPrefix("char") + key, musicalId: EPIC_MUSICAL_ID, name }));
  const roleIds = (keys: readonly string[]) => keys.map((key) => {
    if (!(key in ROLES)) throw new Error(`Unknown role ${key}`);
    return musicalPrefix("char") + key;
  });

  let track = 0;
  const sagas = [] as { id: string; musicalId: string; title: string; order: number; official: boolean }[];
  const songs = [] as CatalogData["songs"][number][];
  RELEASED.forEach(([sagaKey, title, entries], sagaIndex) => {
    const sagaId = musicalPrefix("saga") + sagaKey;
    sagas.push({ id: sagaId, musicalId: EPIC_MUSICAL_ID, title, order: sagaIndex, official: true });
    entries.forEach(([songKey, songTitle, roles], index) => {
      track += 1;
      songs.push({
        id: musicalPrefix("song") + songKey, musicalId: EPIC_MUSICAL_ID, sagaId, title: songTitle,
        order: index, track, characterIds: roleIds(roles),
      });
    });
  });
  // The Cut Song Saga sorts after every released saga and has no track numbers, so the official order is untouched.
  sagas.push({ id: CUT_SONG_SAGA_ID, musicalId: EPIC_MUSICAL_ID, title: "Cut Song Saga", order: RELEASED.length, official: false });
  CUT.forEach(([songKey, songTitle, roles], index) => {
    songs.push({
      id: musicalPrefix("song") + songKey, musicalId: EPIC_MUSICAL_ID, sagaId: CUT_SONG_SAGA_ID,
      title: songTitle, order: index, characterIds: roleIds(roles),
    });
  });
  return {
    musicals: [{ id: EPIC_MUSICAL_ID, title: "EPIC: The Musical" }],
    sagas, characters, songs,
  };
}

/** The bundled records are never modified. Edits are stored as replacement records with the same IDs. */
export const EPIC_CATALOG: CatalogData = build();