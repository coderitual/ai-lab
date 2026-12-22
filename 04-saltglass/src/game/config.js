// The numbers of the game. Lengths in metres, times in seconds, angles in radians, speeds in metres a second.

export const STEP = 1 / 120; // the fixed step everything that has a state moves in

export const BIKE = {
  power: 11.5, // push at a standstill, m/s²
  top: 54, // where push and drag balance: 194 km/h
  cruise: 31, // what it holds by itself under two thumbs: 112 km/h
  brake: 13.5,
  coast: 1.1,
  grip: 10.5, // sideways, m/s²
  turnLow: 1.55, // yaw rate at walking pace
  steerIn: 7.5,
  steerOut: 9.0, // how fast the bars follow the hand, per second
  align: 1.25, // how strongly it runs straight along the road when let go
  halfW: 0.45,
  halfL: 1.1,
  bounce: 0.35,
  scrape: 5.0,
};

export const TRAFFIC = {
  own: 24,
  other: 20,
  ahead: 300,
  behind: 70,
  speed: [17, 24],
  otherSpeed: [19, 27],
  lanes: [-3.5, 0, 3.5],
};

export const CHASE = {
  // slow → fast; fast is reached at `at` m/s
  dist: [4.5, 6.0],
  height: [1.95, 2.05],
  look: [1.05, 1.3],
  fov: [54, 70],
  ahead: [4, 14],
  at: 46,
  yaw: 5.5, // per second, how fast it swings round behind
  far: { dist: [8.5, 10.5], height: [3.4, 3.6], look: [1.0, 1.2], fov: [50, 62], ahead: [4, 14] },
  near: 0.25,
};

export const FOOT = {
  walk: 2.6,
  run: 5.2,
  crouch: 1.3,
  accel: 14,
  eye: 1.68,
  low: 1.05,
  radius: 0.3,
  fov: 66,
  aimFov: 46,
  near: 0.045,
  look: 0.0021,
};

export const TOOL = {
  // the Kittiwake, a line pistol
  charges: 12,
  spare: 60,
  rate: 0.17,
  reload: 1.55,
  kick: [0.03, 0.012],
  spread: [0.012, 0.0016],
  range: 90,
};

/** The way through the evening. Hours of the clock at which each part of the story plays. */
export const CLOCK = { start: 17.4, market: 18.45, kiln: 18.6, range: 18.95, six: 110 }; // six: seconds of riding until it is six o'clock

/** Seconds from the start of the ride until Tide Gate 4, 915 m on, comes down: twenty to six by the clock. */
export const GATE = 50;

/** What a trait changes. Three lines of three; each needs the one above it. */
export const TRAITS = {
  keel: ['top', 'grip', 'soft'],
  hand: ['steady', 'load', 'deep'],
  tide: ['stride', 'gate', 'ear'],
};

export const kmh = (v) => v * 3.6;
