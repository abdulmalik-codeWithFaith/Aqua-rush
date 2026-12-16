// Shared by the race scene and the race HUD: the other boats this frame, and their marker colours
export interface OtherBoat {
  id: string;
  x: number;
  p: number;
  boost: boolean;
  finished: boolean;
  place: number;
  shield: boolean;
  slowed: boolean;
  spun: boolean;
  turbo: boolean;
}

export const frame = { others: [] as OtherBoat[] };

export const OPP_COLORS = ["#5ec8ff", "#ff7a6b", "#9ee6b0"];