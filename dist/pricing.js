// src/shared/localTime.ts
function localFormatter(locale, timeZone) {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
    timeZoneName: "short"
  });
}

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
  return localFormatter(locale, timeZone).format(time);
}

// src/shared/catalog.ts
var flash = "deepseek-v4.1-flash";
var dated = flash + "-1214";
var routed = ["deepseek/" + flash, "deepseek/" + dated];
var reviewed = "2026-12-26";
var official = {
  tier: "protected",
  calendar: "china",
  timing: "unspecified",
  models: null,
  source: "https://api-docs.deepseek.com/quick_start/pricing/",
  reviewed
};
var alibaba = {
  tier: "protected",
  auth: null,
  calendar: "china",
  timing: "completion",
  models: [flash, dated, flash + "-1017"],
  reviewed
};
var metered = {
  "deepseek-official": { ...official, auth: "api-key" },
  "deepseek-account": { ...official, auth: "account" },
  commandcode: {
    tier: "protected",
    auth: null,
    calendar: "weekdays",
    timing: "unspecified",
    models: ["deepseek/" + flash],
    source: "https://commandcode.ai/models/deepseek-v4-1-flash-1214",
    reviewed
  },
  alibaba: { ...alibaba, source: "https://www.alibabacloud.com/help/en/model-studio/model-pricing" },
  "alibaba-cn": { ...alibaba, source: "https://help.aliyun.com/zh/model-studio/model-pricing" }
};
var reference = {
  tier: "reference",
  auth: null,
  calendar: "china",
  timing: "unspecified",
  reviewed
};
var references = [
  { ...reference, id: "opencode", source: "https://opencode.ai/console/models", name: "OpenCode Zen", models: [flash, flash + "-fast", flash + "-ultra-fast"] },
  { ...reference, id: "opencode-go", source: "https://opencode.ai/docs/console/go/", name: "OpenCode Go", models: [flash, flash + "-fast"] },
  { ...reference, id: "openrouter", source: "https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214", name: "OpenRouter", models: routed },
  { ...reference, id: "vercel", source: "https://vercel.com/ai-gateway/models/deepseek/deepseek-v4.1-flash-1214", name: "Vercel AI Gateway", models: routed },
  { ...reference, id: "deepinfra", source: "https://deepinfra.com/deepseek-ai/DeepSeek-V4.1-Flash-1214", name: "DeepInfra", models: ["deepseek-ai/DeepSeek-V4.1-Flash", "deepseek-ai/DeepSeek-V4.1-Flash-1214"] }
];

// src/shared/billing.ts
var meteredIds = Object.keys(metered);
var builtins = meteredIds.filter((id) => metered[id].auth !== null);
function weekdaysOnly(id) {
  return id !== "reference" && metered[id].calendar === "weekdays";
}
function evaluateFor(id, now) {
  return weekdaysOnly(id) ? weekdayPeak(now) : evaluatePeak(now);
}

// src/shared/planner.ts
var minute = 6e4;
var day2 = 1440 * minute;
var maxMinutes = 1440;
var horizonDays = 14;
function planWork(route, start, minutes) {
  if (route !== "reference" && !Object.hasOwn(metered, route) || !Number.isSafeInteger(start) || Math.abs(start) > 864e13 - (horizonDays + 2) * day2 || !Number.isInteger(minutes) || minutes < 1 || minutes > maxMinutes) throw RangeError("Invalid work preview");
  const timing = route === "reference" ? "reference" : metered[route].timing;
  const duration = minutes * minute;
  const end = start + duration;
  const horizon = start + horizonDays * day2;
  const initial = evaluateFor(route, start);
  let segment = initial;
  let cursor = start;
  let firstPeak = null;
  let candidate = null;
  let overlap = 0;
  for (let step = 0; step < horizonDays * 4 + 2 && cursor < horizon; step++) {
    const next = segment.nextChange;
    if (segment.state === "unknown" || next === null || next <= cursor) break;
    if (segment.state === "peak" && cursor < end) {
      firstPeak ??= cursor;
      overlap += Math.min(end, next) - cursor;
    }
    if (segment.state === "offPeak" && candidate === null && cursor + duration <= horizon && (timing === "completion" ? cursor + duration < next : cursor + duration <= next)) {
      candidate = cursor;
    }
    cursor = next;
    if (cursor >= end && candidate !== null) break;
    segment = evaluateFor(route, cursor);
  }
  return {
    timing,
    start,
    end,
    atStart: initial.state,
    atEnd: evaluateFor(route, end).state,
    firstPeak,
    overlapMinutes: cursor >= end ? overlap / minute : null,
    candidate
  };
}
export {
  calendarYears,
  commandCodePeak,
  evaluatePeak,
  formatLocal,
  planWork,
  quotaWindow,
  weekdayPeak
};
