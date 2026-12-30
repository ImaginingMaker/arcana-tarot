/** Core tuning constants for the 3D ritual. */
export const CARD_WIDTH = 1;
export const CARD_HEIGHT = 1.75;
export const CARD_THICKNESS = 0.016;
/** 整副牌归位时每层留出真实厚度与少量呼吸间隙，避免相邻实体互相穿插。 */
export const CARD_STACK_GAP = CARD_THICKNESS + 0.002;

/** Seconds the shuffle choreography lasts. */
export const SHUFFLE_DURATION = 4.6;
/** Delay before the interpretation panel auto-opens once the spread is complete. */
export const REVEAL_DELAY_MS = 1700;
/** Probability that a drawn card is reversed. */
export const REVERSED_CHANCE = 0.32;
