/** Display thresholds only. This module never changes the flight or stop logic. */
export const GROUND_PROXIMITY_LIMITS = Object.freeze({
  stopClearance: 0,
  lowClearance: 5,
  dangerClearance: 3.5,
  lowSeconds: 3,
  dangerSeconds: 1.5,
  terrainDangerSeconds: 2.5,
  terrainLowSeconds: 3.5,
  meterClearance: 12,
});

/**
 * Clearance and contact-time predictions use the actual ground plane at 0 m.
 * ratio is a height meter (0..12 m -> 0..1), not a measure of warning severity.
 * A descending time estimate assumes the current vertical speed stays constant.
 * Unknown height returns a finite placeholder with known=false; callers must
 * display an unknown distance rather than treating that placeholder as 0 m.
 * Missing vertical speed disables prediction but retains height-based warnings.
 */
export function getGroundProximity(input) {
  const known = Number.isFinite(input?.altitude);
  const descentKnown = Number.isFinite(input?.verticalSpeed);
  const clearance = known ? Math.max(0, input.altitude) : 0;
  const descending = descentKnown && input.verticalSpeed < 0;
  // Courses with relief measure the time until the present course meets the land, slopes ahead included.
  const terrain = input?.terrainSeconds;
  const secondsToStop = terrain !== undefined ? (Number.isFinite(terrain) ? terrain : null) : known && descending
    ? Math.min(Number.MAX_VALUE,
      Math.max(0, clearance - GROUND_PROXIMITY_LIMITS.stopClearance) / -input.verticalSpeed)
    : null;
  let level;
  if (input?.grounded === true) level = 'stopped';
  else if (!known) level = 'unknown';
  else if (clearance <= GROUND_PROXIMITY_LIMITS.dangerClearance
    || (secondsToStop !== null && secondsToStop <= (terrain !== undefined ? GROUND_PROXIMITY_LIMITS.terrainDangerSeconds : GROUND_PROXIMITY_LIMITS.dangerSeconds))) level = 'danger';
  else if (clearance <= GROUND_PROXIMITY_LIMITS.lowClearance
    || (secondsToStop !== null && secondsToStop <= (terrain !== undefined ? GROUND_PROXIMITY_LIMITS.terrainLowSeconds : GROUND_PROXIMITY_LIMITS.lowSeconds))) level = 'low';
  else level = 'clear';
  return {
    clearance,
    level,
    ratio: Math.max(0, Math.min(1, clearance / GROUND_PROXIMITY_LIMITS.meterClearance)),
    known,
    descentKnown,
    descending,
    secondsToStop,
  };
}
