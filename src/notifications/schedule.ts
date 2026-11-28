export type LocalDateTime = {
  date: string;
  minutesAfterMidnight: number;
};

export function getLocalDateTime(
  instant: Date,
  timeZone: string,
): LocalDateTime {
  const parts = new Intl.DateTimeFormat("en-CA-u-hc-h23", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instant);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  const hour = Number(values.hour);
  const minute = Number(values.minute);

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutesAfterMidnight: hour * 60 + minute,
  };
}

export function addDaysToDate(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);

  if (!Number.isFinite(value.getTime())) {
    throw new Error("Cannot calculate a reminder date from an invalid date.");
  }

  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function isReminderWindowOpen(
  localMinutesAfterMidnight: number,
  dailyReminderTime: string,
  windowMinutes = 30,
): boolean {
  const [hours, minutes] = dailyReminderTime.split(":").map(Number);
  const targetMinutes = hours * 60 + minutes;
  const elapsedMinutes = localMinutesAfterMidnight - targetMinutes;

  return elapsedMinutes >= 0 && elapsedMinutes <= windowMinutes;
}
