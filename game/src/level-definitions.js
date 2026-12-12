// The six descents of Lanterndeep.
//
// Difficulty grows for reasons the player can feel: the cave gets bigger,
// loops disappear (wrong turns cost more oil), wisps multiply and quicken,
// a brass key and locked gate appear from the third descent, and the lantern
// starts with less oil while flasks grow scarcer. Compass pulses stay scarce
// so navigation is a skill, not a button.

export const LEVELS = [
  {
    name: "The Mossy Mouth",
    cellsWide: 13,
    cellsHigh: 9,
    braid: 0.55,
    wisps: 0,
    wispSpeed: 0,
    gems: 5,
    oilFlasks: 3,
    startOilSeconds: 150,
    compassPulses: 3,
    lockedGate: false,
    seed: 12012026,
    parSeconds: 75,
    tint: { floor: "#17454d", floorAlt: "#123a42", wall: "#2e6b62", wallTop: "#57a98c" },
  },
  {
    name: "Dripping Galleries",
    cellsWide: 15,
    cellsHigh: 11,
    braid: 0.45,
    wisps: 1,
    wispSpeed: 62,
    gems: 6,
    oilFlasks: 3,
    startOilSeconds: 145,
    compassPulses: 3,
    lockedGate: false,
    seed: 27182818,
    parSeconds: 95,
    tint: { floor: "#153f4e", floorAlt: "#10333f", wall: "#2b6470", wallTop: "#4f9db0" },
  },
  {
    name: "The Brass Gate",
    cellsWide: 19,
    cellsHigh: 13,
    braid: 0.35,
    wisps: 2,
    wispSpeed: 70,
    gems: 8,
    oilFlasks: 3,
    startOilSeconds: 150,
    compassPulses: 3,
    lockedGate: true,
    seed: 31415926,
    parSeconds: 130,
    tint: { floor: "#1a3d4a", floorAlt: "#14313d", wall: "#33655c", wallTop: "#5da88f" },
  },
  {
    name: "Wisp Hollow",
    cellsWide: 23,
    cellsHigh: 15,
    braid: 0.28,
    wisps: 3,
    wispSpeed: 78,
    gems: 9,
    oilFlasks: 4,
    startOilSeconds: 155,
    compassPulses: 2,
    lockedGate: true,
    seed: 16180339,
    parSeconds: 165,
    tint: { floor: "#16384a", floorAlt: "#112c3c", wall: "#2c5a6e", wallTop: "#4d93ad" },
  },
  {
    name: "The Sunken Choir",
    cellsWide: 27,
    cellsHigh: 17,
    braid: 0.2,
    wisps: 4,
    wispSpeed: 86,
    gems: 11,
    oilFlasks: 4,
    startOilSeconds: 160,
    compassPulses: 2,
    lockedGate: true,
    seed: 14142135,
    parSeconds: 205,
    tint: { floor: "#1c3a44", floorAlt: "#152e37", wall: "#38604f", wallTop: "#63a67e" },
  },
  {
    name: "Heart of the Deep",
    cellsWide: 31,
    cellsHigh: 21,
    braid: 0.14,
    wisps: 5,
    wispSpeed: 94,
    gems: 12,
    oilFlasks: 5,
    startOilSeconds: 205,
    compassPulses: 2,
    lockedGate: true,
    seed: 17320508,
    parSeconds: 300,
    tint: { floor: "#14323f", floorAlt: "#0f2833", wall: "#27586a", wallTop: "#4793a8" },
  },
];

export const TILE_SIZE = 46;
export const PLAYER_RADIUS = 15;
export const WALK_SPEED = 196;
export const RUN_SPEED = 292;
export const OIL_PER_FLASK_SECONDS = 38;
export const WISP_TIME_PENALTY_SECONDS = 10;
export const GEM_SCORE = 100;
export const KEY_SCORE = 150;
