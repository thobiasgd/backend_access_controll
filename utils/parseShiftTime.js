export default function parseShiftTimeToMinutes(timeStr) {
  if (!timeStr) return null;

  // Ex: "16:13:00.000000" → pegamos só o HH:MM:SS
  const base = timeStr.split(".")[0];
  const [hh, mm] = base.split(":");

  return parseInt(hh) * 60 + parseInt(mm);
}
