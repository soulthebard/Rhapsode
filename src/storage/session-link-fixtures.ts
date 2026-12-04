import type { SessionHandoff } from "../domain/handoff";

/**
 * A session that uses every part of the share format: marks, return positions, guests, a Group cast with a
 * performance-specific role, history, and custom catalog records. All of it is fictional.
 */
export const FULL_SESSION: SessionHandoff = {
  format: "rhapsode-session", version: 2, createdAt: "2026-12-01T10:15:30.123Z",
  queue: {
    active: [
      { username: "ember.harp", discordUserId: "812345678901234567", finalTurn: true },
      { username: "quill_9" },
      { username: "tide.wright", discordUserId: "723456789012345678" },
    ],
    held: [
      { username: "moss_fox", heldFrom: 2 },
      { username: "lantern.17", discordUserId: "934567890123456789", heldFrom: 1, finalTurn: true },
    ],
  },
  guests: [{ username: "visiting.bard" }, { username: "cameo_9", discordUserId: "645678901234567890" }],
  performance: {
    mode: "group", songId: "custom-song-1",
    cast: [
      { characterId: "role-hero", singers: [0, 5] },
      { characterId: "epic:char:odysseus", singers: [2] },
      { characterId: "epic:char:soldiers", singers: [1, 3, 4] },
    ],
    customRoles: [{ id: "narrator-1", name: "Narrator ✨", singers: [6, 0] }, { id: "cameo-2", name: "Cameo", singers: [] }],
  },
  performedSongIds: ["epic:song:full-speed-ahead", "epic:song:monster", "custom-song-1", "epic:song:monster"],
  catalog: {
    musicals: [], sagas: [{ id: "saga-fan", musicalId: "epic", title: "Fan Works", order: 10, official: false }],
    characters: [{ id: "role-hero", musicalId: "epic", name: "Hero" }],
    songs: [{ id: "custom-song-1", musicalId: "epic", sagaId: "saga-fan", title: "A Song of Mine", order: 0, characterIds: ["role-hero", "epic:char:odysseus", "epic:char:soldiers"] }],
  },
};

/**
 * What this build of Rhapsode produced for FULL_SESSION before the compact encoding existed: the value after
 * `#session=` of an encoding 1 link, and the session file text. Both must keep opening for as long as links and
 * files made today are in circulation, so they are fixed here and never regenerated.
 */
export const LEGACY_LINK_VALUE = "1.eJx9U0tu2zAQvYoxa8qQ5NiJuQsKBM2iXbQpCrQwgok4kohSpDOk3BaBb9ID9Fw9SUFaaWRF6E4czpt5H-oJascdBpDALe69U5R58l47CwIOxOlLlgIqJgykrmNrmZebrCizvLgrclms5SpfFuXqCwh47KknkE-AVdAHAvn1CXpPbLEjkEDdA_GyRd6DAKV95Vh98sS3CiRcFeXqYr25vNrmwxcIqLVFc9ezBRm4p6M4m_fYa2PutzApB61o-Z1104aZPZfTNVdw3Aloyagp3855f1-7H3C6vmHXgSwn2wzaQGyXxeXMsu101_ZsVvFa4e4ooOnJBz9lc9BeB22b5QOymmqusCN3v52hsJkyyJPePXEK31YpsM6pOKZh18dwvLNNQle9D67L4jkrQECFPiRiVYuMVRiWsDOUtcQuYrVtiCP9XKx3ked5L-11JWNJOvXTe-r9Gaj8L8Q7o3RsHEMKsRIXu6jqRPeDM3SyT0e0RWYMjpOAwa_3Q23x59fvs1kbkScCCZlczcoX2JtYOOvfpcQGN0l9TMbFixPpaJyse2MyvydSGbaECsTosnPWB2IQr7x-3RMVYkDjmpRZ73WFJrEQ4LHBkeh4zGqMP_LQ989JEBB0MFHPDdrFZ8ffop-OFTHIIhfg6lpXGg3IGo2n5OxzIKMd49RnlgyevY0NcUSUMkJP5c5MiCJuJ2qeqV8votcLVy_eaUsv_HMxfjwpiTHP2dc3875irse_QVKvhw";

/**
 * A fictional link altered the way one reported from the field was: a single apostrophe inside otherwise intact data.
 * It stands for any character that no link is made with. It is made from the fictional link above.
 */
export const ALTERED_LINK_VALUE = `${LEGACY_LINK_VALUE.slice(0, 252)}'${LEGACY_LINK_VALUE.slice(252)}`;

export const LEGACY_FILE_TEXT ="{\"format\":\"rhapsode-session\",\"version\":2,\"createdAt\":\"2026-12-01T10:15:30.123Z\",\"queue\":{\"active\":[{\"username\":\"ember.harp\",\"discordUserId\":\"812345678901234567\",\"finalTurn\":true},{\"username\":\"quill_9\"},{\"username\":\"tide.wright\",\"discordUserId\":\"723456789012345678\"}],\"held\":[{\"username\":\"moss_fox\",\"heldFrom\":2},{\"username\":\"lantern.17\",\"discordUserId\":\"934567890123456789\",\"heldFrom\":1,\"finalTurn\":true}]},\"guests\":[{\"username\":\"visiting.bard\"},{\"username\":\"cameo_9\",\"discordUserId\":\"645678901234567890\"}],\"performance\":{\"mode\":\"group\",\"songId\":\"custom-song-1\",\"cast\":[{\"characterId\":\"role-hero\",\"singers\":[0,5]},{\"characterId\":\"epic:char:odysseus\",\"singers\":[2]},{\"characterId\":\"epic:char:soldiers\",\"singers\":[1,3,4]}],\"customRoles\":[{\"id\":\"narrator-1\",\"name\":\"Narrator ✨\",\"singers\":[6,0]},{\"id\":\"cameo-2\",\"name\":\"Cameo\",\"singers\":[]}]},\"performedSongIds\":[\"epic:song:full-speed-ahead\",\"epic:song:monster\",\"custom-song-1\",\"epic:song:monster\"],\"catalog\":{\"musicals\":[],\"sagas\":[{\"id\":\"saga-fan\",\"musicalId\":\"epic\",\"title\":\"Fan Works\",\"order\":10,\"official\":false}],\"characters\":[{\"id\":\"role-hero\",\"musicalId\":\"epic\",\"name\":\"Hero\"}],\"songs\":[{\"id\":\"custom-song-1\",\"musicalId\":\"epic\",\"sagaId\":\"saga-fan\",\"title\":\"A Song of Mine\",\"order\":0,\"characterIds\":[\"role-hero\",\"epic:char:odysseus\",\"epic:char:soldiers\"]}]}}";
