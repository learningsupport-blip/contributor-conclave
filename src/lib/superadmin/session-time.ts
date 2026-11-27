export const SESSION_TIME_ZONE = "Asia/Kolkata";

const inputFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: SESSION_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const labelFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: SESSION_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function parseSessionTime(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const date = new Date(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:00+05:30`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

export function formatSessionInput(date: Date): string {
  const parts = inputFormat.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}T${value("hour")}:${value("minute")}`;
}

export function formatSessionLabel(date: Date): string {
  return labelFormat.format(date);
}

const cardFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: SESSION_TIME_ZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h12",
});

export function formatSessionCardLabel(date: Date): string {
  const parts = cardFormat.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const dayPeriod = value("dayPeriod").replace(/\./g, "").toUpperCase();
  return `${value("day")} ${value("month")}. ${value("year")} at ${value("hour")}:${value("minute")} ${dayPeriod}`;
}
