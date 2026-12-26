// data/holidays/2026.json
var __default = {
  year: 2026,
  source: "https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html",
  reviewed: "2026-12-19",
  ranges: [
    "01-01/01-03",
    "02-15/02-23",
    "04-04/04-06",
    "05-01/05-05",
    "06-19/06-21",
    "09-25/09-27",
    "10-01/10-07"
  ]
};

// data/holidays/2027.json
var __default2 = {
  year: 2027,
  source: "https://www.gov.cn/zhengce/content/202611/content_7085101.htm",
  reviewed: "2026-12-19",
  ranges: [
    "01-01/01-03",
    "02-05/02-13",
    "04-03/04-05",
    "05-01/05-05",
    "06-09/06-09",
    "09-15/09-15",
    "10-01/10-07"
  ]
};

// src/shared/pricing.ts
var hour = 36e5;
var offset = 8 * hour;
var day = 24 * hour;
var windows = [[9, 12], [14, 18]];
var holidays = /* @__PURE__ */ new Set();
var years = /* @__PURE__ */ new Set();
for (const { year, ranges } of [__default, __default2]) {
  years.add(year);
  for (const range of ranges) {
    const [start, end] = range.split("/").map((md) => Date.parse(`${year}-${md}T00:00:00Z`));
    for (let date = start; date <= end; date += day) holidays.add(date);
  }
}
var calendarYears = Object.freeze([...years]);
function evaluatePeak(now) {
  return schedule(now, true);
}
function weekdayPeak(now) {
  return schedule(now, false);
}
var commandCodePeak = weekdayPeak;
function windowAtOrAfter(date, now) {
  for (const [from, to] of windows) {
    const start = date - offset + from * hour;
    const end = date - offset + to * hour;
    if (now < end) return { start, end };
  }
}
function quotaWindow(now) {
  const local = new Date(now + offset);
  if (!Number.isFinite(local.getTime()) || [0, 6].includes(local.getUTCDay())) return null;
  const slot = windowAtOrAfter(local.setUTCHours(0, 0, 0, 0), now);
  return slot && now >= slot.start ? slot : null;
}
function schedule(now, useCalendar) {
  const local = new Date(now + offset);
  if (!Number.isFinite(local.getTime())) throw new RangeError("Invalid timestamp");
  const midnight = local.setUTCHours(0, 0, 0, 0);
  let reason = "outside";
  for (let date = midnight; ; date += day) {
    const wall = new Date(date);
    if (!Number.isFinite(wall.getTime()) || useCalendar && !years.has(wall.getUTCFullYear())) {
      return date === midnight ? { state: "unknown", reason: "calendar", nextChange: null } : { state: "offPeak", reason, nextChange: date - offset };
    }
    const holiday = useCalendar && holidays.has(date);
    if (holiday || [0, 6].includes(wall.getUTCDay())) {
      if (date === midnight) reason = holiday ? "holiday" : "weekend";
      continue;
    }
    const slot = windowAtOrAfter(date, now);
    if (!slot) continue;
    if (now < slot.start) return { state: "offPeak", reason, nextChange: slot.start };
    return { state: "peak", reason: "window", nextChange: slot.end };
  }
}
function formatLocal(time, locale, timeZone) {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
    timeZoneName: "short"
  }).format(time);
}
export {
  calendarYears,
  commandCodePeak,
  evaluatePeak,
  formatLocal,
  quotaWindow,
  weekdayPeak
};
