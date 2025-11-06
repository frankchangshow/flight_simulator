export type Balance = {
  player: {
    speed: number;
    fireRate: number; // shots per second
    multishot: number; // extra bullets (0 = single)
    multishotSpreadDeg: number; // total spread arc in degrees
    chargeEnabled: boolean;
    chargeHoldTime: number; // seconds to charge
    lockOnTargets: number; // how many targets lock-on can consider
    shieldPips: number; // extra lives
    magnetRadius: number; // extra pickup radius
  };
  abilities: {
    boostDuration: number;
    boostCooldown: number;
    rollCooldown: number;
  };
};

export const balance: Balance = {
  player: {
    speed: 6,
    fireRate: 6,
    multishot: 0,
    multishotSpreadDeg: 10,
    chargeEnabled: false,
    chargeHoldTime: 0.6,
    lockOnTargets: 3,
    shieldPips: 0,
    magnetRadius: 0,
  },
  abilities: {
    boostDuration: 1.5,
    boostCooldown: 4.0,
    rollCooldown: 5.0,
  },
};
// Global gameplay constants
export const BOUNDS_X = 6.0;
export const BOUNDS_Y = 3.5;
export const RETICLE_ASSIST_PX = 12;
export const RETICLE_MAX_BEND_DEG = 6;

export const FIRE_RPS = 6;
export const PROJECTILE_SPEED = 70;
export const PROJECTILE_TTL = 2.5;

export const BOOST_SPEED_MULT = 1.3;
export const BOOST_DURATION = 1.5;
export const BOOST_COOLDOWN = 4.0;

export const ROLL_DURATION = 0.6;
export const ROLL_IFRAMES = 0.45;
export const ROLL_COOLDOWN = 5.0;

export const DAMP_TAU = 0.12; // movement damping
