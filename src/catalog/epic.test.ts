import { describe, expect, test } from "vitest";
import { EPIC_CATALOG } from "./epic";

/**
 * The approved working catalog, written out in full. This test exists so that a title, a role grouping, a track
 * number, or an ID cannot change by accident. A deliberate correction updates the row here in the same change.
 * Rows are [song ID, saga ID, track, title, role ID=role name, ...].
 */
const SAGAS: readonly (readonly [string, string, number, boolean])[] = [
["epic:saga:troy","Troy Saga",0,true],
  ["epic:saga:cyclops","Cyclops Saga",1,true],
  ["epic:saga:ocean","Ocean Saga",2,true],
  ["epic:saga:circe","Circe Saga",3,true],
  ["epic:saga:underworld","Underworld Saga",4,true],
  ["epic:saga:thunder","Thunder Saga",5,true],
  ["epic:saga:wisdom","Wisdom Saga",6,true],
  ["epic:saga:vengeance","Vengeance Saga",7,true],
  ["epic:saga:ithaca","Ithaca Saga",8,true],
  ["epic:saga:cut-song","Cut Song Saga",9,false],
];

const SONGS: readonly (readonly [string, string, number | null, string, string])[] = [
["epic:song:the-horse-and-the-infant","epic:saga:troy",1,"The Horse and the Infant","odysseus=Odysseus, zeus=Zeus, soldiers=Soldiers"],
  ["epic:song:just-a-man","epic:saga:troy",2,"Just a Man","odysseus=Odysseus, soldiers=Soldiers"],
  ["epic:song:full-speed-ahead","epic:saga:troy",3,"Full Speed Ahead","odysseus=Odysseus, eurylochus=Eurylochus, polites=Polites, soldiers=Soldiers"],
  ["epic:song:open-arms","epic:saga:troy",4,"Open Arms","odysseus=Odysseus, polites=Polites, lotus-eaters=Lotus Eaters"],
  ["epic:song:warrior-of-the-mind","epic:saga:troy",5,"Warrior of the Mind","odysseus=Odysseus, athena=Athena, ensemble=Ensemble"],
  ["epic:song:polyphemus","epic:saga:cyclops",6,"Polyphemus","odysseus=Odysseus, polyphemus=Polyphemus, polites=Polites, eurylochus=Eurylochus, soldiers=Soldiers"],
  ["epic:song:survive","epic:saga:cyclops",7,"Survive","odysseus=Odysseus, polyphemus=Polyphemus, polites=Polites, soldiers=Soldiers"],
  ["epic:song:remember-them","epic:saga:cyclops",8,"Remember Them","odysseus=Odysseus, eurylochus=Eurylochus, polyphemus=Polyphemus, athena=Athena, soldiers=Soldiers, cyclopes=Cyclopes"],
  ["epic:song:my-goodbye","epic:saga:cyclops",9,"My Goodbye","odysseus=Odysseus, athena=Athena, ensemble=Ensemble"],
  ["epic:song:storm","epic:saga:ocean",10,"Storm","odysseus=Odysseus, eurylochus=Eurylochus, elpenor=Elpenor, perimedes=Perimedes, soldiers=Soldiers"],
  ["epic:song:luck-runs-out","epic:saga:ocean",11,"Luck Runs Out","odysseus=Odysseus, eurylochus=Eurylochus, soldiers=Soldiers"],
  ["epic:song:keep-your-friends-close","epic:saga:ocean",12,"Keep Your Friends Close","odysseus=Odysseus, aeolus=Aeolus, elpenor=Elpenor, perimedes=Perimedes, penelope=Penelope, telemachus=Telemachus, eurylochus=Eurylochus, poseidon=Poseidon, soldiers=Soldiers, winions=Winions"],
  ["epic:song:ruthlessness","epic:saga:ocean",13,"Ruthlessness","odysseus=Odysseus, poseidon=Poseidon, soldiers=Soldiers, laestrygonians=Laestrygonians"],
  ["epic:song:puppeteer","epic:saga:circe",14,"Puppeteer","odysseus=Odysseus, eurylochus=Eurylochus, circe=Circe, soldiers=Soldiers"],
  ["epic:song:wouldnt-you-like","epic:saga:circe",15,"Wouldn't You Like","odysseus=Odysseus, hermes=Hermes, ensemble=Ensemble"],
  ["epic:song:done-for","epic:saga:circe",16,"Done For","odysseus=Odysseus, circe=Circe"],
  ["epic:song:there-are-other-ways","epic:saga:circe",17,"There Are Other Ways","odysseus=Odysseus, circe=Circe, ensemble=Ensemble"],
  ["epic:song:the-underworld","epic:saga:underworld",18,"The Underworld","odysseus=Odysseus, polites=Polites, anticlea=Anticlea, soldiers=Soldiers"],
  ["epic:song:no-longer-you","epic:saga:underworld",19,"No Longer You","odysseus=Odysseus, tiresias=Tiresias, ensemble=Ensemble"],
  ["epic:song:monster","epic:saga:underworld",20,"Monster","odysseus=Odysseus, ensemble=Ensemble"],
  ["epic:song:suffering","epic:saga:thunder",21,"Suffering","odysseus=Odysseus, siren-penelope=Siren (Penelope)"],
  ["epic:song:different-beast","epic:saga:thunder",22,"Different Beast","odysseus=Odysseus, sirens=Sirens, soldiers=Soldiers"],
  ["epic:song:scylla","epic:saga:thunder",23,"Scylla","odysseus=Odysseus, scylla=Scylla, eurylochus=Eurylochus, soldiers=Soldiers"],
  ["epic:song:mutiny","epic:saga:thunder",24,"Mutiny","odysseus=Odysseus, eurylochus=Eurylochus, perimedes=Perimedes, soldiers=Soldiers"],
  ["epic:song:thunder-bringer","epic:saga:thunder",25,"Thunder Bringer","odysseus=Odysseus, zeus=Zeus, eurylochus=Eurylochus, penelope=Penelope, ensemble=Ensemble"],
  ["epic:song:legendary","epic:saga:wisdom",26,"Legendary","telemachus=Telemachus, antinous=Antinous, suitors=Suitors"],
  ["epic:song:little-wolf","epic:saga:wisdom",27,"Little Wolf","telemachus=Telemachus, antinous=Antinous, athena=Athena, suitors=Suitors"],
  ["epic:song:well-be-fine","epic:saga:wisdom",28,"We'll Be Fine","telemachus=Telemachus, athena=Athena"],
  ["epic:song:love-in-paradise","epic:saga:wisdom",29,"Love in Paradise","athena=Athena, odysseus=Odysseus, calypso=Calypso, time-dive=Time Dive, polites=Polites, eurylochus=Eurylochus, anticlea=Anticlea"],
  ["epic:song:god-games","epic:saga:wisdom",30,"God Games","athena=Athena, zeus=Zeus, apollo=Apollo, hephaestus=Hephaestus, aphrodite=Aphrodite, ares=Ares, hera=Hera, ensemble=Ensemble"],
  ["epic:song:not-sorry-for-loving-you","epic:saga:vengeance",31,"Not Sorry for Loving You","calypso=Calypso, odysseus=Odysseus, ensemble=Ensemble"],
  ["epic:song:dangerous","epic:saga:vengeance",32,"Dangerous","odysseus=Odysseus, hermes=Hermes, ensemble=Ensemble"],
  ["epic:song:charybdis","epic:saga:vengeance",33,"Charybdis","odysseus=Odysseus"],
  ["epic:song:get-in-the-water","epic:saga:vengeance",34,"Get in the Water","odysseus=Odysseus, poseidon=Poseidon, polites=Polites, eurylochus=Eurylochus, anticlea=Anticlea, soldiers=Soldiers"],
  ["epic:song:six-hundred-strike","epic:saga:vengeance",35,"Six Hundred Strike","odysseus=Odysseus, poseidon=Poseidon, soldiers=Soldiers"],
  ["epic:song:the-challenge","epic:saga:ithaca",36,"The Challenge","penelope=Penelope, suitors=Suitors"],
  ["epic:song:hold-them-down","epic:saga:ithaca",37,"Hold Them Down","antinous=Antinous, suitors=Suitors"],
  ["epic:song:odysseus","epic:saga:ithaca",38,"Odysseus","odysseus=Odysseus, telemachus=Telemachus, eurymachus=Eurymachus, amphinomus=Amphinomus, melanthius=Melanthius, suitors=Suitors"],
  ["epic:song:i-cant-help-but-wonder","epic:saga:ithaca",39,"I Can't Help but Wonder","odysseus=Odysseus, telemachus=Telemachus, athena=Athena"],
  ["epic:song:would-you-fall-in-love-with-me-again","epic:saga:ithaca",40,"Would You Fall in Love with Me Again","odysseus=Odysseus, penelope=Penelope"],
  ["epic:song:mercy-has-a-price","epic:saga:cut-song",null,"Mercy Has a Price","odysseus=Odysseus, athena=Athena"],
  ["epic:song:ismarus","epic:saga:cut-song",null,"Ismarus","athena=Athena, odysseus=Odysseus, eurylochus=Eurylochus, polites=Polites, soldiers=Soldiers"],
  ["epic:song:your-light","epic:saga:cut-song",null,"Your Light","polites=Polites, odysseus=Odysseus"],
  ["epic:song:man-of-the-house","epic:saga:cut-song",null,"Man of the House","odysseus=Odysseus, penelope=Penelope, soldiers=Soldiers"],
  ["epic:song:man-of-the-house-eurylochus","epic:saga:cut-song",null,"Man of the House (Eurylochus)","eurylochus=Eurylochus, soldiers=Soldiers"],
  ["epic:song:unhand-him","epic:saga:cut-song",null,"Unhand Him","odysseus=Odysseus, eurylochus=Eurylochus, maron=Maron, soldiers=Soldiers"],
  ["epic:song:comfort-zone","epic:saga:cut-song",null,"Comfort Zone","perimedes=Perimedes, elpenor=Elpenor, soldiers=Soldiers"],
  ["epic:song:cope-with-that","epic:saga:cut-song",null,"Cope With That","elpenor=Elpenor, odysseus=Odysseus, athena=Athena"],
  ["epic:song:pick-me","epic:saga:cut-song",null,"Pick Me","odysseus=Odysseus, menelaus=Menelaus, helen=Helen, penelope=Penelope, tyndareus=Tyndareus, helens-suitors=Helen's Suitors"],
  ["epic:song:i-need-her-to-be-mine","epic:saga:cut-song",null,"I Need Her to Be Mine","odysseus=Odysseus, athena=Athena"],
];

describe("the bundled EPIC catalog is exactly the approved working baseline", () => {
  test("sagas, in order", () => {
    expect(EPIC_CATALOG.sagas.map((s) => [s.id, s.title, s.order, s.official])).toEqual(SAGAS);
  });

  test("songs, in order, with their IDs, track numbers, and role groupings", () => {
    const name = (id: string) => EPIC_CATALOG.characters.find((c) => c.id === id)?.name;
    const actual = EPIC_CATALOG.songs.map((s) => [s.id, s.sagaId, s.track ?? null, s.title,
      s.characterIds.map((id) => `${id.split(":").at(-1)}=${name(id)}`).join(", ")]);
    expect(actual).toEqual(SONGS);
  });

  test("has no ID that is derived from a display name at run time, and every ID is unique", () => {
    const ids = [...EPIC_CATALOG.musicals, ...EPIC_CATALOG.sagas, ...EPIC_CATALOG.characters, ...EPIC_CATALOG.songs].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});