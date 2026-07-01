export default function checkTimeWindow(now, start, stop, tolerance) {
  const startTol = start - tolerance;
  const stopTol = stop + tolerance;

  return now >= startTol && now <= stopTol;
}
