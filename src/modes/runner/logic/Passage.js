// Distances along the ramp, measured from the mouth of the portal.
export const LEVEL = 14;
export const MOUTH = 20;
export const RELEASE = 35;
export const BEACH_DIVE_OFFSET = 7;
export function blend(a,b,x) {
  const t = Math.min(1, Math.max(0,(x-a)/(b-a)));
  return t*t*t*(10+t*(6*t-15));
}

export function rampY(s, entering) {
  return (entering ? 3.45 : -3.45)*(1-blend(0, LEVEL-1, s));
}

export function beachRampX(s, entering) {
  const turn = blend(0, LEVEL - 1, s);
  return BEACH_DIVE_OFFSET * (entering ? turn : 1 - turn);
}

export function advanceRamp(s,dt,speed) {
  // Midpoint integration for the slow dive, returning to race speed on the flat.
  const pace = x => speed*(1-.39*Math.sin(Math.PI*Math.min(1,x/LEVEL))**2);
  return dt*pace(s+.5*dt*pace(s));
}

// The destination is uncovered when the lens is still four metres
// behind the player. Keep the whole visible shell clear of the verge.
export function galleryRadius(s) {
  return 1.46 + 2.3*blend(0,5,-s) + .46*blend(0,5,s) - .65*blend(5,9,s);
}

// The old doorway surrounds the live runner until the lens passes through.
// Driven by distance, so pause and slow frames cannot desynchronise the wipe.
export function doorway(s) {
  const scale = 1/(1-Math.min(.8,s/4.15));
  return { scale, opacity:1-blend(1.35,3.8,s) };
}

// Keep the runner and the camera on the same longitudinal profile. The
// shoulder move settles before handing control back on the flat deck.
export function passageShot(s, entering) {
  const weight = 1-blend(MOUTH+4,RELEASE,s);
  const dive = blend(0,7,s)*(1-blend(9,18,s));
  const sway = Math.sin(Math.PI*blend(0,20,s));
  const back = 4.12-.68*dive;
  const lift = 1.86-.43*dive + rampY(s-back,entering)-rampY(s,entering);
  // Lead the runner up or down the visible grade, then frame the chest
  // again before reaching the flat deck.
  const chest = 1.30;
  const gradeAhead = rampY(s+2,entering)-rampY(s,entering);
  const aim = chest + (chest-lift)*2/back + gradeAhead*blend(0,4,s);
  return { weight, back, sway, lift, aim };
}
