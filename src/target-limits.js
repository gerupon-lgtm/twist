/** One place for how many targets a course may have. Guidance, timing, records and sounds all follow it. */
export const MIN_ROUTE_TARGETS=3,MAX_ROUTE_TARGETS=32;
export const validTargetTotal=n=>Number.isInteger(n)&&n>=MIN_ROUTE_TARGETS&&n<=MAX_ROUTE_TARGETS;
