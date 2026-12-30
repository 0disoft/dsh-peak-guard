window.__ModuleLoader__.load({id:"@0disoft/dsh-peak-guard",factory:require=>{var module={exports:{}};var exports=module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key2 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key2) && key2 !== except)
        __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.tsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);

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

// src/shared/billing.ts
var meteredIds = Object.keys(metered);
var builtins = meteredIds.filter((id) => metered[id].auth !== null);
function scheduledAction(mode, state) {
  if (state === "unknown") return "unknown";
  return mode === "enforce" && state === "peak" ? "deny" : "allow";
}
function supported(provider, model) {
  if (typeof model !== "string" || !model || !Object.hasOwn(metered, provider)) return false;
  const models = metered[provider].models;
  return models === null || models.some((id) => id === model);
}
function weekdaysOnly(id) {
  return id !== "reference" && metered[id].calendar === "weekdays";
}
function evaluateFor(id, now) {
  return weekdaysOnly(id) ? weekdayPeak(now) : evaluatePeak(now);
}
function scheduleFor(data, id) {
  return weekdaysOnly(id) ? data.commandcode : data;
}

// src/client.tsx
var import_react14 = require("react");

// src/client/changes.ts
var import_react = require("react");

// src/shared/target.ts
var timedMinutes = [5, 15, 30];
var approvalDurations = ["once", ...timedMinutes, "peak"];
function grantExpiry(minutes, now, peakEnd) {
  return typeof minutes === "number" ? Math.min(peakEnd, now + minutes * 6e4) : peakEnd;
}
function decisionDeadline(issuedAt, schedules) {
  return Math.min(issuedAt + 6e4, schedules.nextChange ?? Infinity, schedules.commandcode?.nextChange ?? Infinity);
}
function referenceFor(route) {
  return route && references.find((r) => r.id === route.provider && r.models.some((id) => id === route.model));
}
function selected(selection, reminders2) {
  const route = selection.current;
  if (!selection.routable || selection.pending || !route) return;
  if (supported(route.provider, route.model)) return route.provider;
  const ref = referenceFor(route);
  if (ref && reminders2[ref.id]) return "reference";
}

// src/client/changes.ts
var reasons = {
  conflict: "changeConflict",
  permission: "changePermission",
  session: "changeSession",
  window: "changeWindow",
  limit: "changeLimit",
  storage: "quotaError"
};
function rejection(response) {
  const code = response.headers?.get("X-Peak-Guard-Reason");
  return code && Object.hasOwn(reasons, code) ? reasons[code] : "changeError";
}
function reconcile({ input, hostTime }, data) {
  if (input.generation !== data.generation || input.revision !== data.revision) return "changeUnknown";
  if ("nextLimit" in input) {
    const q = data.quota;
    return q && !q.unavailable && q.serial === input.quotaSerial + 1 && q.next === input.nextLimit ? "changeMatched" : "changeUnknown";
  }
  if (quotaWindow(data.issuedAt)?.end !== input.peakEnd) return "changeWindow";
  const extra = data.exceptions;
  if (!extra || extra.serial !== input.serial + 1) return "changeUnknown";
  const all = [...extra.grants, ...extra.once ?? []];
  if ("revokeAll" in input) return all.length ? "changeUnknown" : "changeMatched";
  if (!input.minutes) return all.some((g) => g.sessionId === input.sessionId) ? "changeUnknown" : "changeMatched";
  const grants2 = input.minutes === "once" ? extra.once : extra.grants;
  const grant = grants2?.find((g) => g.sessionId === input.sessionId && g.provider === input.provider && g.model === input.model);
  if (!grant) return "changeUnknown";
  const latest = grantExpiry(input.minutes, data.issuedAt, input.peakEnd);
  if (typeof input.minutes !== "number") return grant.until === latest ? "changeMatched" : "changeUnknown";
  if (hostTime === void 0 || hostTime > data.issuedAt) return "changeUnknown";
  const earliest = grantExpiry(input.minutes, hostTime, input.peakEnd);
  return grant.until >= earliest && grant.until <= latest ? "changeMatched" : "changeUnknown";
}
function createChanges(hostTime, refresh) {
  const states = /* @__PURE__ */ new Map();
  const listeners2 = /* @__PURE__ */ new Map();
  let approvalBusy = false;
  const busy = (key2) => key2 === "quota" ? !!states.get(key2)?.busy : approvalBusy;
  function update(key2, state) {
    const sharedChange = key2 !== "quota" && !!states.get(key2)?.busy !== !!state?.busy;
    if (state && (state.busy || listeners2.has(key2))) states.set(key2, state);
    else states.delete(key2);
    if (sharedChange) {
      approvalBusy = !!state?.busy;
      for (const [id, group] of listeners2) {
        if (id !== "quota") for (const fn of group) fn();
      }
    } else for (const fn of listeners2.get(key2) ?? []) fn();
  }
  async function submit(key2, input) {
    if (busy(key2)) return;
    let confirmed;
    const pending2 = { input, hostTime: hostTime() };
    update(key2, { busy: true });
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5e3);
    try {
      const response = await fetch("./peak-guard/decision", {
        method: "POST",
        redirect: "error",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", "X-Peak-Guard": "1" },
        body: JSON.stringify(input)
      });
      if (controller.signal.aborted) throw Error("Timed out");
      if (response.status === 204) {
        confirmed = input;
        update(key2, { busy: true, awaitingRead: true });
      } else if (response.status === 409) {
        update(key2, { busy: true, awaitingRead: true, notice: rejection(response) });
      } else if ([400, 403, 503].includes(response.status)) update(key2, { busy: false, notice: rejection(response) });
      else throw Error("Unexpected response");
    } catch {
      update(key2, { busy: true, notice: "changeChecking", pending: pending2 });
    } finally {
      window.clearTimeout(timeout);
      refresh(confirmed);
    }
  }
  return {
    submit,
    subscribe(key2, fn) {
      const group = listeners2.get(key2) ?? /* @__PURE__ */ new Set();
      listeners2.set(key2, group);
      group.add(fn);
      return () => {
        group.delete(fn);
        if (group.size) return;
        listeners2.delete(key2);
        if (!states.get(key2)?.busy) states.delete(key2);
      };
    },
    busy,
    notice: (key2) => states.get(key2)?.notice,
    dismiss(key2) {
      if (!states.get(key2)?.busy) update(key2);
    },
    needsFull: () => [...states.values()].some((s) => s.pending),
    settle(data, partial = false) {
      for (const [key2, state] of states) {
        if (state.awaitingRead) update(key2, state.notice ? { busy: false, notice: state.notice } : void 0);
        else if (state.pending && !partial) update(key2, { busy: false, notice: data ? reconcile(state.pending, data) : "changeUnknown" });
      }
    }
  };
}
function useChange(changes, key2) {
  const subscribe = (0, import_react.useCallback)((fn) => changes.subscribe(key2, fn), [changes, key2]);
  const busy = (0, import_react.useSyncExternalStore)(subscribe, () => changes.busy(key2), () => false);
  const notice = (0, import_react.useSyncExternalStore)(subscribe, () => changes.notice(key2), () => void 0);
  return {
    busy,
    notice,
    submit: (0, import_react.useCallback)((input) => changes.submit(key2, input), [changes, key2]),
    dismiss: () => changes.dismiss(key2)
  };
}

// src/shared/updates.ts
function cursor(data) {
  if (data?.sequence !== void 0 && data.exceptions?.once) return data.generation + ":" + data.sequence;
}
function merge(base, patch) {
  const old = base.exceptions;
  if (patch.delta !== 1 || !old?.once || base.sequence === void 0 || patch.base !== cursor(base) || patch.sequence !== base.sequence && patch.sequence !== base.sequence + 1 || !Number.isSafeInteger(patch.serial) || patch.serial < old.serial || !!patch.quota !== !!base.quota || (patch.quota?.serial ?? 0) < (base.quota?.serial ?? 0) || !Array.isArray(patch.drop) || !Array.isArray(patch.grants) || !Array.isArray(patch.once)) {
    throw Error("Out of sequence");
  }
  const changed = patch.drop.length + patch.grants.length + patch.once.length;
  if (changed && patch.serial === old.serial || patch.sequence === base.sequence && (patch.serial !== old.serial || JSON.stringify(base.quota) !== JSON.stringify(patch.quota))) {
    throw Error("Inconsistent serial");
  }
  const drop = new Set(patch.drop);
  const keep = (g) => !drop.has(g.sessionId);
  function restore(source, additions) {
    const list = source.filter(keep);
    let previous = -1;
    for (const [at, grant] of additions) {
      if (!Number.isSafeInteger(at) || at <= previous || at > list.length) throw Error("Invalid position");
      list.splice(at, 0, grant);
      previous = at;
    }
    return list;
  }
  const grants2 = restore(old.grants, patch.grants);
  const once = restore(old.once, patch.once);
  const size = grants2.length + once.length;
  if (patch.count !== size || new Set([...grants2, ...once].map((g) => g.sessionId)).size !== size || old.grants.length + old.once.length + patch.grants.length + patch.once.length - size !== patch.drop.length) {
    throw Error("Incomplete grant update");
  }
  return {
    ...base,
    sequence: patch.sequence,
    issuedAt: patch.issuedAt,
    validUntil: patch.validUntil,
    quota: patch.quota,
    exceptions: { version: 1, serial: patch.serial, grants: grants2, once }
  };
}

// src/client/decision.ts
function regressed(record, previous = 0) {
  if (record === void 0) return previous > 0;
  return Number.isSafeInteger(record?.serial) && record.serial >= 0 && record.serial < previous;
}
function decodeDecision(reply, base, requestedDelta, serials) {
  let data;
  if ("delta" in reply) {
    if (!base || !requestedDelta) throw Error("Missing base");
    data = merge(base, reply);
  } else data = reply;
  if (data.sequence !== void 0 && (!Number.isSafeInteger(data.sequence) || data.sequence < 1 || base?.generation === data.generation && (data.sequence < (base.sequence ?? 0) || regressed(data.quota, serials.quota) || regressed(data.exceptions, serials.exceptions)))) throw Error("Out of order");
  return { data, partial: "delta" in reply };
}
function validateDecision(data, previous, time, form, partial) {
  const schedule2 = evaluatePeak(time);
  if (data.protocol !== 1 || typeof data.generation !== "string" || !data.generation || data.scope !== "profile" || !Number.isSafeInteger(data.revision) || !Number.isSafeInteger(data.issuedAt) || !Number.isSafeInteger(data.validUntil) || data.validUntil <= time || !["observe", "enforce"].includes(data.mode) || !form || form.status !== "ready" || form.revision !== data.revision || form.value?.policy?.schema !== 1 || form.value.policy.mode !== data.mode || previous?.generation === data.generation && previous.revision > data.revision || !builtins.every((p) => ["allow", "deny", "unknown", "bypass"].includes(data.actions[p])) || data.state !== schedule2.state || data.nextChange !== schedule2.nextChange || data.reason !== schedule2.reason || builtins.some((p) => data.actions[p] === "deny" && (data.mode !== "enforce" || data.state !== "peak"))) {
    throw Error("stale decision");
  }
  if (data.commandcode !== void 0 || data.actions.commandcode !== void 0) {
    const cc = weekdayPeak(time);
    if (data.commandcode?.state !== cc.state || data.commandcode.nextChange !== cc.nextChange || data.commandcode.reason !== cc.reason || data.actions.commandcode === void 0) throw Error("Invalid Command Code decision");
  }
  if (data.validUntil > decisionDeadline(data.issuedAt, data)) throw Error("stale decision");
  for (const id of meteredIds) {
    const action = data.actions[id];
    if (action === void 0 || builtins.some((p) => p === id)) continue;
    const state = scheduleFor(data, id)?.state;
    if (!state || action !== scheduledAction(data.mode, state)) throw Error("Invalid provider decision");
  }
  validateOptionalFields(data, previous, partial);
}
function validateOptionalFields(data, previous, partial) {
  const quota = data.quota;
  if (quota?.unavailable === true && quota.remaining !== 0) {
    if (partial) throw Error("Inconsistent paused balance");
    quota.remaining = 0;
  }
  if (quota !== void 0 && (quota === null || quota.unavailable !== void 0 && typeof quota.unavailable !== "boolean" || ![quota.serial, quota.limit, quota.next].every((n) => Number.isSafeInteger(n) && n >= 0) || (quota.remaining === null ? quota.limit !== 0 || quota.unavailable : !Number.isSafeInteger(quota.remaining) || quota.remaining < 0 || quota.remaining > quota.limit))) {
    if (partial) throw Error("Invalid balance");
    delete data.exceptions;
    delete data.quota;
  }
  const extra = data.exceptions;
  if (extra !== void 0 && (extra === null || extra.version !== 1 || !Number.isSafeInteger(extra.serial) || extra.serial < 0 || previous?.generation === data.generation && (previous.exceptions?.serial ?? 0) > extra.serial || !Array.isArray(extra.grants) || extra.once !== void 0 && !Array.isArray(extra.once) || !validGrants(extra, data))) {
    if (partial) throw Error("Invalid exception");
    delete data.exceptions;
  }
}
function validGrants(extra, data) {
  const sessions = /* @__PURE__ */ new Set();
  for (const list of [extra.grants, extra.once ?? []]) {
    for (const grant of list) {
      if (!grant || typeof grant.sessionId !== "string" || !grant.sessionId.trim() || sessions.has(grant.sessionId) || typeof grant.provider !== "string" || !supported(grant.provider, grant.model) || !Number.isSafeInteger(grant.until) || grant.until < data.validUntil || grant.until > (scheduleFor(data, grant.provider)?.nextChange ?? 0)) return false;
      sessions.add(grant.sessionId);
    }
  }
  return true;
}

// src/client/clock.ts
var import_react2 = require("react");
var empty = () => null;
var inactive = () => () => {
};
function nextTick(data, time) {
  let delay = 6e4 - time % 6e4;
  if (data.quota?.remaining !== 0) {
    for (const grant of data.exceptions?.grants ?? []) {
      const offset2 = (grant.until - time) % 6e4;
      if (offset2 > 0) delay = Math.min(delay, offset2);
    }
  }
  return time + delay;
}
function createClock(host) {
  let reading = null;
  let request;
  let focusLoading = false;
  let timer;
  let remove;
  let previous;
  let serials = {};
  let fullOnly = false;
  let zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let expires = 0;
  const channelName = "peak-guard-v1";
  let channel;
  function closeChannel() {
    const current2 = channel;
    channel = void 0;
    try {
      current2?.close();
    } catch {
    }
  }
  const changes = createChanges(() => previous?.issuedAt, (confirmed) => {
    const extra = reading?.data.exceptions;
    if (reading && extra && confirmed && "serial" in confirmed && ("revokeAll" in confirmed || confirmed.minutes === 0) && reading.data.generation === confirmed.generation && reading.data.revision === confirmed.revision && extra.serial === confirmed.serial) {
      const keep = (grant) => "sessionId" in confirmed && grant.sessionId !== confirmed.sessionId;
      const exceptions = { ...extra, grants: extra.grants.filter(keep), once: extra.once?.filter(keep) };
      publish2({ ...reading, data: { ...reading.data, exceptions } }, true);
    }
    refresh(void 0, true);
    try {
      if (!listeners2.size && typeof BroadcastChannel !== "undefined") channel = new BroadcastChannel(channelName);
      channel?.postMessage("refresh");
    } catch {
      closeChannel();
    } finally {
      if (!listeners2.size) closeChannel();
    }
  });
  const listeners2 = /* @__PURE__ */ new Set();
  function publish2(next, force = false) {
    if (next === reading) return;
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!force && reading && next && zone === localZone && reading.data.generation === next.data.generation && reading.data.revokeAll === next.data.revokeAll && reading.data.quota?.serial === next.data.quota?.serial && reading.data.quota?.unavailable === next.data.quota?.unavailable && reading.data.exceptions?.serial === next.data.exceptions?.serial && reading.data.revision === next.data.revision && reading.data.mode === next.data.mode && reading.data.nextChange === next.data.nextChange && reading.data.reason === next.data.reason && nextTick(next.data, reading.time) === nextTick(next.data, next.time) && reading.data.commandcode?.nextChange === next.data.commandcode?.nextChange && meteredIds.every((p) => reading?.data.actions[p] === next.data.actions[p])) return;
    zone = localZone;
    reading = next && { ...next, zone };
    for (const fn of listeners2) fn();
  }
  function stop() {
    window.clearTimeout(timer);
    request?.abort();
    request = void 0;
    focusLoading = false;
  }
  function refresh(event, retain = false) {
    if (event?.type === "focus" && focusLoading && !request?.signal.aborted && !document.hidden && navigator.onLine !== false && Date.now() < expires) return;
    stop();
    if (!retain && event?.type !== "focus" || Date.now() >= expires || document.hidden || navigator.onLine === false) publish2(null);
    if (!listeners2.size || event?.type === "offline" || navigator.onLine === false) {
      changes.settle();
      return;
    }
    if (document.hidden) return;
    focusLoading = event?.type === "focus";
    void load(!retain && !focusLoading);
  }
  async function load(forceFull = false, recovering = false) {
    const base = previous;
    const token = !fullOnly && !forceFull && reading && !changes.needsFull() ? cursor(base) : void 0;
    const controller = new AbortController();
    request = controller;
    const start = Date.now();
    const leaseLeft = reading ? expires - start : Infinity;
    function retryExpiredLease() {
      window.clearTimeout(timer);
      publish2(null);
      if (request === controller) void load(true, true);
    }
    timer = window.setTimeout(() => {
      if (request !== controller) return;
      controller.abort();
      if (!recovering && leaseLeft <= 5e3) return retryExpiredLease();
      publish2(null);
    }, Math.max(1, Math.min(5e3, leaseLeft)));
    try {
      const response = await fetch("./peak-guard/decision", {
        headers: token ? { "X-Peak-Guard-Since": token } : void 0,
        cache: "no-store",
        signal: controller.signal,
        redirect: "error"
      });
      if (!response.ok) throw Error("decision unavailable");
      const reply = await response.json();
      if (request !== controller) return;
      if (controller.signal.aborted) throw Error("Timed out");
      const { data, partial } = decodeDecision(reply, base, !!token, serials);
      const form = host.configForms.get?.("peak-guard")?.getSnapshot();
      const time = data.issuedAt + Math.max(0, Date.now() - start);
      if (!recovering && Number.isSafeInteger(data.issuedAt) && Number.isSafeInteger(data.validUntil) && data.issuedAt < data.validUntil && data.validUntil <= time) return retryExpiredLease();
      if (controller.signal.aborted) throw Error("stale decision");
      validateDecision(data, previous, time, form, partial);
      if (base?.generation !== data.generation || data.sequence === void 0) serials = {};
      serials.quota = data.quota?.serial ?? serials.quota;
      serials.exceptions = data.exceptions?.serial ?? serials.exceptions;
      previous = data;
      expires = start + data.validUntil - data.issuedAt;
      window.clearTimeout(timer);
      publish2({ data, time });
      changes.settle(data, partial);
      const spending = data.quota?.limit && data.exceptions?.grants.length;
      const pollAt = data.quota?.remaining !== 0 && (spending || data.exceptions?.once?.length) ? Date.now() + 2e3 : Infinity;
      const advance = () => {
        if (request !== controller) return;
        const current2 = data.issuedAt + Math.max(0, Date.now() - start);
        if (current2 >= data.validUntil || Date.now() < start) return refresh();
        if (reading && current2 >= nextTick(data, reading.time)) publish2({ data, time: current2 });
        const renew = data.validUntil !== data.nextChange && data.validUntil !== data.commandcode?.nextChange && !data.exceptions?.grants.some((g) => g.until === data.validUntil) ? 5e3 : 0;
        if (Date.now() >= pollAt || renew && data.validUntil - current2 <= renew) {
          void load();
          return;
        }
        timer = window.setTimeout(advance, Math.min(pollAt - Date.now(), data.validUntil - current2 - renew, nextTick(data, current2) - current2));
      };
      advance();
    } catch {
      if (request !== controller) return;
      window.clearTimeout(timer);
      if (!recovering && token && !controller.signal.aborted) {
        fullOnly = true;
        publish2(null);
        return void load(true, true);
      }
      publish2(null);
      changes.settle();
      timer = window.setTimeout(refresh, 15e3);
    } finally {
      if (request === controller) focusLoading = false;
    }
  }
  function subscribe(fn) {
    listeners2.add(fn);
    if (listeners2.size === 1) {
      const form = host.configForms.get?.("peak-guard");
      const off = form?.subscribe(refresh);
      const offSettings = host.configForms.describe().subscribe(refresh);
      const events = ["focus", "pageshow", "online", "offline"];
      for (const event of events) window.addEventListener(event, refresh);
      document.addEventListener("visibilitychange", refresh);
      try {
        if (typeof BroadcastChannel !== "undefined") {
          channel = new BroadcastChannel(channelName);
          channel.onmessage = () => refresh(void 0, true);
        }
      } catch {
        closeChannel();
      }
      remove = () => {
        closeChannel();
        off?.();
        offSettings();
        for (const event of events) window.removeEventListener(event, refresh);
        document.removeEventListener("visibilitychange", refresh);
        stop();
        reading = null;
        previous = void 0;
        serials = {};
        changes.settle();
      };
      refresh();
    }
    return () => {
      listeners2.delete(fn);
      if (!listeners2.size) remove?.();
    };
  }
  return { changes, subscribe, get: () => reading };
}
function useReading(clock, active = true) {
  return (0, import_react2.useSyncExternalStore)(active ? clock.subscribe : inactive, active ? clock.get : empty, empty);
}
function warningAt(reading, route, enabled, lead) {
  if (!reading || !route) return null;
  const { data, time } = reading;
  const action = route === "reference" ? "unknown" : data.actions[route];
  const schedule2 = scheduleFor(data, route);
  if (!schedule2 || !action || action === "bypass" || !enabled && action !== "deny" || schedule2.nextChange === null) return null;
  const minutes = Math.ceil((schedule2.nextChange - time) / 6e4);
  const upcoming = schedule2.state !== "peak";
  if (upcoming && (minutes > lead || evaluateFor(route, schedule2.nextChange).state !== "peak")) return null;
  return { end: schedule2.nextChange, minutes, upcoming, action };
}

// src/client/settings.ts
var import_react3 = require("react");

// locale/en.json
var en_default = {
  ui: {
    estimate: "Estimated expiry · {time}",
    rates: "Rates",
    reminders: "Reminders",
    access: "Approvals & limit",
    plan: "Planner",
    price: "Current rate",
    next: "Next change",
    use: "Use this start",
    adjust: "Adjust start time",
    session: "Session",
    on: "Protection on",
    off: "Protection off",
    withProvider: "Plan with this provider"
  },
  planner: {
    title: "Plan a task",
    provider: "Provider",
    start: "Local start",
    duration: "Duration (minutes)",
    invalid: "Enter a valid local time and 1–{max} whole minutes.",
    preview: "Check schedule",
    finish: "Estimated finish",
    first: "First peak overlap",
    overlap: "Peak minutes",
    candidate: "Earliest off-peak start",
    none: "None",
    noFit: "No confirmed fit within {days} days",
    peak: "Peak",
    offPeak: "Off-peak",
    unspecified: "Peak Guard checks new calls at dispatch. Overlap measures time only. Actual billing may differ.",
    completion: "Alibaba Cloud uses response completion time. A finish at the start of a peak counts as peak, even with zero overlap.",
    reference: "DeepSeek schedule for reference only. This provider’s peak rates are unverified."
  },
  diagnosis: {
    title: "Session protection",
    close: "Close",
    profile: "Host profile",
    address: "This Harness address",
    pending: "Selecting a model…",
    unroutable: "Model route unavailable.",
    reference: "Schedule reference only. Peak Guard will not block calls.",
    unmatched: "This provider and model are outside Peak Guard coverage.",
    unconfirmed: "Host decision unconfirmed.",
    unreported: "The host did not report a decision for this route.",
    bypass: "The host bypasses protection on this route.",
    observe: "Peak · 2×. The host is in observe mode and allows calls.",
    offPeak: "Off-peak · 1×. The host allows calls.",
    referenceOn: "Reference reminders on",
    external: "Another control is locking the composer.",
    preview: "Local schedule preview"
  },
  noLead: "Off",
  protect: "Block peak model calls",
  commandCodeSchedule: "Flash 1214 follows Monday–Friday hours, including Chinese holidays on weekdays.",
  referenceTitle: "Optional reminders · DeepSeek V4.1 Flash",
  referenceHint: "Use DeepSeek’s official schedule as a reference. These providers have no verified common surcharge. Reminders never lock input or block calls.",
  referenceBadge: "Rate unverified",
  alibabaSchedule: "Eligible Flash responses are priced at completion. In-flight calls may incur peak rates. Weekends and Chinese public holidays are excluded, as for DeepSeek.",
  protectionScope: "Block new calls to official DeepSeek, Command Code Flash 1214 and eligible Alibaba Cloud Flash models, including subtasks and automation. Active calls continue. Resume tasks manually.",
  unavailable: "Model protection is unavailable in this profile.",
  readOnly: "This profile is read-only.",
  saveError: "Policy changed or could not be saved. Check the current policy before retrying.",
  coverage: "Chinese holiday calendars · {years}",
  missing: "The {year} calendar is missing. Update before January to keep warnings and input protection active.",
  expired: "Calendar unavailable for this year. Warnings and locking are disabled.",
  mode: "Composer protection",
  block: "Lock on denial",
  scope: "Lock input only on a host denial. This setting alone cannot block calls.",
  locked: "API rates are 2×. Input unlocks at {time}.",
  lockBadge: "Locked · 2×",
  unsupported: "Only warnings are available in this environment.",
  warn: "Warn",
  off: "Mute reminders",
  lead: "Advance notice",
  before: "{n} min before",
  soon: "Peak soon",
  advance: "API rates double at {time}.",
  advanceSchedule: "DeepSeek peak hours start at {time}. Pricing for this connection is unverified.",
  local: "Saved locally for this Harness address.",
  temporary: "Storage unavailable. Changes apply to this window only.",
  meta: {
    title: "Peak Guard",
    description: "Compare current rates and the next change in local time."
  },
  peak: "Peak · 2×",
  offPeak: "Off-peak · 1×",
  unknown: "Holiday calendar unavailable",
  start: "Peak starts",
  end: "Peak ends",
  expiry: "Calendar coverage ends",
  holiday: "Chinese public holiday",
  official: "API rates are 2× until {time}.",
  schedule: "DeepSeek peak hours end at {time}. Pricing for this connection is unverified.",
  minutes: "{n} min left",
  short: "Peak",
  weekend: "Weekend",
  checking: "Checking policy",
  denied: "The host blocks model calls until {time}.",
  deniedBadge: "Calls blocked",
  exception: "Allow this session",
  revoke: "Revoke",
  consent: "Allow multiple calls to this model in this session only. Peak rates may apply (2×).\nChild sessions stay blocked.\nEnds by {time}.",
  duration: "Duration",
  period: "{n} min",
  untilEnd: "Until peak ends ({time})",
  cancel: "Cancel",
  confirm: "Allow multiple calls",
  changeConflict: "Settings or approvals changed. Review the latest state.",
  changePermission: "Check profile owner and write permissions.",
  changeSession: "Check the active session and selected model.",
  changeWindow: "Peak window changed. Check the schedule.",
  changeLimit: "Limit reached. Check the remaining calls.",
  changeChecking: "Checking the host…",
  changeUnknown: "Outcome unknown. Review the current state before trying again.",
  changeMatched: "Last check matched the requested state.",
  changeError: "Change unconfirmed. Check status again.",
  allowed: "Calls allowed in this session until {time}. Peak rates may apply (2×).",
  allowedBadge: "Allowed · 2×",
  onceOption: "Next model call only",
  onceConsent: "Allow the next eligible call to this model in this session. Peak rates may apply (2×).\nAn automatic call may use it first.\nOne message may need several calls.\nA failed dispatch still uses the approval.\nExpires at {time}.",
  onceConfirm: "Allow one call",
  onceAllowed: "Next model call only. Expires at {time}. Peak rates may apply (2×).",
  onceBadge: "1 call · 2×",
  quota: "Shared call limit from next peak",
  quotaHint: "0 means unlimited. Sessions share a separate allowance for each Beijing morning and afternoon peak.\nOnly exception calls count. Tokens and charges have no limit here.",
  unlimited: "Unlimited this peak",
  saveQuota: "Save shared limit",
  balance: "{n} of {max} shared calls left",
  quotaError: "Exceptions paused. Check the profile quota record and host clock.",
  paused: "Exceptions paused",
  empty: "Limit reached",
  approvals: "Session approvals",
  noApprovals: "No current approvals.",
  timed: "Timed access",
  expiresAt: "Expires at {time}",
  revokeHint: "Revocation applies across all windows in this profile.\nIn-flight calls continue and spent quota stays spent.",
  revokeAll: "Revoke all",
  confirmAll: "Revoke all {n} approvals?",
  language: "Language",
  auto: "Auto",
  dispatch: "Peak Guard stopped this model request before dispatch. Retry manually after {time} or turn off model protection in Settings → Peak Guard.",
  todayPeak: "Peak hours today"
};

// locale/ko.json
var ko_default = {
  ui: {
    estimate: "예상 만료 · {time}",
    rates: "요금 비교",
    reminders: "알림 설정",
    access: "예외와 한도",
    plan: "작업 계획",
    price: "현재 요금",
    next: "다음 전환",
    use: "이 시각으로 변경",
    adjust: "시작 시각 이동",
    session: "세션",
    on: "호출 보호 켜짐",
    off: "호출 보호 꺼짐",
    withProvider: "이 공급자로 작업 시간 확인"
  },
  planner: {
    title: "작업 시간 미리보기",
    provider: "공급자",
    start: "시작 시각(현지)",
    duration: "예상 소요 시간(분)",
    invalid: "유효한 현지 시각과 1~{max}분 사이의 정수를 입력하세요.",
    preview: "시간표 확인",
    finish: "예상 종료",
    first: "첫 피크 겹침",
    overlap: "피크와 겹치는 시간(분)",
    candidate: "가장 이른 비피크 시작 후보",
    none: "없음",
    noFit: "{days}일 내 가능한 구간을 확인할 수 없습니다",
    peak: "피크",
    offPeak: "비피크",
    unspecified: "피크 가드는 새 호출을 전송할 때 차단 여부를 판단합니다. 겹치는 시간만으로 실제 청구액을 알 수 없습니다.",
    completion: "Alibaba Cloud는 응답 종료 시각을 기준으로 과금합니다. 겹친 시간이 0분이어도 피크 시작 정각에 끝나면 피크 요금이 적용됩니다.",
    reference: "DeepSeek 공식 시간표를 참고용으로 표시합니다. 이 공급자의 피크 요금은 확인되지 않았습니다."
  },
  diagnosis: {
    title: "세션 보호 상태",
    close: "닫기",
    profile: "호스트 프로필 전체",
    address: "현재 하네스 주소",
    pending: "모델 선택 중입니다.",
    unroutable: "모델 연결 경로를 사용할 수 없습니다.",
    reference: "일정 참고용입니다. 피크 가드는 호출을 차단하지 않습니다.",
    unmatched: "이 공급자와 모델 조합은 보호 대상이 아닙니다.",
    unconfirmed: "호스트 판정을 확인하지 못했습니다.",
    unreported: "호스트가 이 경로의 판정을 제공하지 않았습니다.",
    bypass: "호스트가 이 경로를 차단 대상에서 제외했습니다.",
    observe: "피크 시간 · 2배 요금입니다. 호스트가 관찰 모드라 호출을 허용합니다.",
    offPeak: "비피크 시간 · 기본 요금입니다. 호스트가 호출을 허용합니다.",
    referenceOn: "참고 알림 켜짐",
    external: "다른 기능이 입력창을 잠그고 있습니다.",
    preview: "로컬 시간표 미리보기"
  },
  noLead: "끔",
  protect: "피크 시간 모델 호출 차단",
  commandCodeSchedule: "Flash 1214는 월~금에 적용됩니다. 중국 공휴일도 평일이면 포함합니다.",
  referenceTitle: "선택 알림 · DeepSeek V4.1 Flash",
  referenceHint: "아래 공급자는 공통 할증 시간표가 확인되지 않았습니다. 선택하면 DeepSeek 공식 시간표를 참고용으로만 표시합니다. 입력과 호출은 차단하지 않습니다.",
  referenceBadge: "요금 미확인",
  alibabaSchedule: "지원되는 Flash 모델은 응답이 끝날 때 요금이 정해집니다. 진행 중에도 할증될 수 있습니다. DeepSeek과 같이 중국 공휴일과 주말은 제외합니다.",
  protectionScope: "DeepSeek 공식 경로, Command Code Flash 1214, Alibaba Cloud 지원 Flash 모델의 새 호출을 막습니다. 하위 작업과 자동화도 포함합니다. 진행 중인 호출은 계속되며 작업은 직접 재개해야 합니다.",
  unavailable: "이 프로필에서는 모델 호출 보호 설정을 사용할 수 없습니다.",
  readOnly: "이 프로필은 읽기 전용입니다.",
  saveError: "정책이 변경됐거나 저장에 실패했습니다. 현재 설정을 확인한 뒤 다시 시도하세요.",
  coverage: "중국 공휴일 달력 · {years}년",
  missing: "{year}년 달력이 없습니다. 내년에도 경고와 입력 보호를 사용하려면 연말 전에 업데이트하세요.",
  expired: "올해 달력이 없어 경고와 입력 잠금을 적용하지 않습니다.",
  mode: "입력창 보호",
  block: "차단 시 입력 잠금",
  scope: "호스트가 호출을 거부할 때만 입력을 잠급니다. 이 설정만으로 호출을 막을 수는 없습니다.",
  locked: "API 요금이 2배인 시간입니다. {time}부터 다시 입력할 수 있습니다.",
  lockBadge: "잠금 · 2×",
  unsupported: "이 환경에서는 경고만 표시됩니다.",
  warn: "경고",
  off: "선택 알림 끔",
  lead: "사전 알림",
  before: "{n}분 전",
  soon: "피크 임박",
  advance: "{time}부터 API 요금이 2배가 됩니다.",
  advanceSchedule: "DeepSeek 피크 시간이 {time}에 시작됩니다. 현재 연결의 요금은 확인되지 않았습니다.",
  local: "이 Harness 주소에만 저장됩니다.",
  temporary: "저장할 수 없어 현재 창에서만 적용됩니다.",
  meta: {
    title: "피크 가드",
    description: "현재 요금과 다음 전환 시각을 현지 시간으로 비교합니다."
  },
  peak: "피크 시간 · 2배",
  offPeak: "일반 시간 · 1배",
  unknown: "공휴일 달력 없음",
  start: "피크 시작",
  end: "피크 종료",
  expiry: "달력 적용 종료",
  holiday: "중국 공휴일",
  official: "지금은 API 요금이 2배입니다. {time}에 종료됩니다.",
  schedule: "DeepSeek 피크 시간은 {time}까지입니다. 현재 연결의 요금은 확인되지 않았습니다.",
  minutes: "{n}분 남음",
  short: "피크",
  weekend: "주말",
  checking: "정책 확인 중",
  denied: "호스트가 {time}까지 모델 호출을 차단합니다.",
  deniedBadge: "호출 차단",
  exception: "이 세션만 허용",
  revoke: "허용 철회",
  consent: "이 세션에서 위 모델을 여러 번 호출하도록 허용합니다. 피크 요금(2배)이 적용될 수 있습니다.\n하위 세션은 제외되며 늦어도 {time}에 종료됩니다.",
  duration: "허용 시간",
  period: "{n}분",
  untilEnd: "피크 종료까지 ({time})",
  cancel: "취소",
  confirm: "여러 호출 허용",
  changeConflict: "설정이나 승인이 변경됐습니다. 최신 상태를 확인하세요.",
  changePermission: "프로필 소유자와 쓰기 권한을 확인하세요.",
  changeSession: "활성 세션과 선택한 모델을 확인하세요.",
  changeWindow: "피크 구간이 바뀌었습니다. 시간표를 확인하세요.",
  changeLimit: "한도를 소진했습니다. 남은 호출 수를 확인하세요.",
  changeChecking: "호스트에서 적용 여부 확인 중…",
  changeUnknown: "결과를 확인할 수 없습니다. 다시 시도하기 전에 현재 상태를 확인하세요.",
  changeMatched: "조회 시점에 요청한 상태와 일치했습니다.",
  changeError: "변경을 확인하지 못했습니다. 상태를 다시 확인하세요.",
  allowed: "{time}까지 이 세션의 모델 호출을 허용합니다. 피크 요금(2배)이 적용될 수 있습니다.",
  allowedBadge: "허용 중 · 2×",
  onceOption: "다음 모델 호출 1건",
  onceConsent: "이 세션에서 위 모델의 다음 호출 1건을 허용합니다. 피크 요금(2배)이 적용될 수 있습니다.\n자동 호출이 먼저 사용할 수 있으며, 메시지 하나에 여러 호출이 필요할 수 있습니다.\n호출을 넘긴 뒤 실패해도 다시 허용되지 않습니다.\n미사용 시 {time}에 만료됩니다.",
  onceConfirm: "1건만 허용",
  onceAllowed: "{time}까지 다음 모델 호출 1건만 허용합니다. 피크 요금(2배)이 적용될 수 있습니다.",
  onceBadge: "1건 대기 · 2×",
  quota: "다음 피크부터 적용할 공동 호출 한도",
  quotaHint: "0은 무제한입니다. 베이징 오전·오후 피크마다 프로필 세션이 한도를 공유합니다.\n예외 호출 횟수만 세며 토큰·금액은 제한하지 않습니다.",
  unlimited: "이번 피크는 무제한",
  saveQuota: "공동 한도 저장",
  balance: "공동 {max}건 중 {n}건 남음",
  quotaError: "공동 한도 기록을 확인할 수 없어 예외 허용을 중지했습니다. 프로필 저장소와 호스트 시계를 확인하세요.",
  paused: "예외 중지",
  empty: "공동 한도 소진",
  approvals: "세션별 예외",
  noApprovals: "현재 등록된 예외가 없습니다.",
  timed: "시간제 허용",
  expiresAt: "{time} 만료",
  revokeHint: "이 프로필의 모든 창에 적용됩니다.\n진행 중 호출은 계속되며 사용한 한도는 복구되지 않습니다.",
  revokeAll: "전체 철회",
  confirmAll: "예외 {n}건을 모두 철회할까요?",
  language: "언어",
  auto: "자동",
  dispatch: "피크 가드가 모델 요청을 전송하기 전에 차단했습니다. {time} 이후 직접 재시도하거나 설정 → 피크 가드에서 모델 호출 차단을 해제하세요.",
  todayPeak: "오늘 피크"
};

// locale/zh.json
var zh_default = {
  ui: {
    estimate: "预计到期 · {time}",
    rates: "费率对比",
    reminders: "提醒设置",
    access: "例外与限额",
    plan: "任务规划",
    price: "当前费率",
    next: "下次变化",
    use: "使用此开始时间",
    adjust: "调整开始时间",
    session: "会话",
    on: "保护已开启",
    off: "保护已关闭",
    withProvider: "使用此供应商规划任务"
  },
  planner: {
    title: "任务时间预览",
    provider: "服务商",
    start: "本地开始时间",
    duration: "预计时长（分钟）",
    invalid: "请输入有效的本地时间和 1 至 {max} 之间的整数分钟。",
    preview: "查看时段",
    finish: "预计结束",
    first: "首次与高峰重叠",
    overlap: "重叠分钟数",
    candidate: "最早可用的非高峰开始时间",
    none: "无",
    noFit: "未来 {days} 天内未找到可确认的时段",
    peak: "高峰",
    offPeak: "非高峰",
    unspecified: "插件在发出新请求时判断是否拦截。重叠时长不能用来确定实际费用。",
    completion: "阿里云按响应结束时间计费。即使重叠为零分钟，在高峰开始时结束也按高峰计费。",
    reference: "仅供参考，使用 DeepSeek 官方时间表。此服务商的高峰费率尚未确认。"
  },
  diagnosis: {
    title: "会话保护状态",
    close: "关闭",
    profile: "整个主机配置",
    address: "当前 Harness 地址",
    pending: "正在选择模型…",
    unroutable: "模型路由不可用。",
    reference: "仅供参考，插件不会拦截调用。",
    unmatched: "该服务商和模型组合不在保护范围内。",
    unconfirmed: "无法确认主机判定。",
    unreported: "主机未提供此路由的判定。",
    bypass: "主机对此路由不执行拦截。",
    observe: "高峰时段 · 双倍费率。主机处于观察模式，允许调用。",
    offPeak: "非高峰时段 · 正常费率。主机允许调用。",
    referenceOn: "参考提醒已开启",
    external: "其他功能锁定了输入框。",
    preview: "本地时间表预览"
  },
  noLead: "关闭",
  protect: "高峰时段阻止模型调用",
  commandCodeSchedule: "Flash 1214 适用周一至周五的时段，包括工作日的中国法定节假日。",
  referenceTitle: "可选提醒 · DeepSeek V4.1 Flash",
  referenceHint: "以下服务商未确认统一的高峰加价时段。仅参考 DeepSeek 官方时间表提醒，不锁定输入或拦截调用。",
  referenceBadge: "费率未确认",
  alibabaSchedule: "支持的 Flash 模型按响应结束时间计费，进行中的调用也可能加价。与 DeepSeek 一样，周末及中国法定节假日除外。",
  protectionScope: "拦截 DeepSeek 官方、Command Code Flash 1214 和阿里云适用 Flash 模型的新调用，包括子任务和自动化。已发出的调用继续执行，任务需手动恢复。",
  unavailable: "当前配置不支持模型调用保护。",
  readOnly: "当前配置为只读。",
  saveError: "策略已更改或保存失败，请确认当前设置后重试。",
  coverage: "中国节假日日历 · {years}",
  missing: "尚无 {year} 年日历。请在年底前更新以继续使用提醒和输入保护。",
  expired: "缺少今年的日历，已暂停提醒和输入保护。",
  mode: "输入框保护",
  block: "拦截时锁定输入",
  scope: "仅在主机拒绝调用时锁定输入。此设置本身无法拦截调用。",
  locked: "当前 API 价格为 2 倍，{time} 恢复输入。",
  lockBadge: "已锁定 · 2×",
  unsupported: "当前环境仅支持提醒。",
  warn: "提醒",
  off: "关闭可选提醒",
  lead: "提前提醒",
  before: "提前 {n} 分钟",
  soon: "即将进入高峰",
  advance: "{time} 起 API 价格将翻倍。",
  advanceSchedule: "DeepSeek 高峰时段将于 {time} 开始。当前连接的价格尚未确认。",
  local: "设置仅保存在此 Harness 地址。",
  temporary: "无法保存，更改仅在当前窗口生效。",
  meta: {
    title: "高峰守卫",
    description: "按本地时间比较当前费率和下次切换时间。"
  },
  peak: "高峰时段 · 2 倍",
  offPeak: "空闲时段 · 1 倍",
  unknown: "缺少节假日数据",
  start: "高峰开始",
  end: "高峰结束",
  expiry: "日历截止",
  holiday: "中国法定节假日",
  official: "当前 API 价格为 2 倍，{time} 结束。",
  schedule: "DeepSeek 高峰时段于 {time} 结束。当前连接的价格尚未确认。",
  minutes: "剩余 {n} 分钟",
  short: "高峰",
  weekend: "周末",
  checking: "正在确认策略",
  denied: "主机已阻止模型调用，{time} 解除。",
  deniedBadge: "已阻止调用",
  exception: "仅允许此会话",
  revoke: "撤销",
  consent: "仅允许此会话中的上述模型多次调用，可能适用高峰费率（双倍）。\n子会话仍受保护，最迟于 {time} 结束。",
  duration: "允许时长",
  period: "{n} 分钟",
  untilEnd: "至高峰结束（{time}）",
  cancel: "取消",
  confirm: "允许多次调用",
  changeConflict: "设置或授权已更改，请查看最新状态。",
  changePermission: "请检查配置所有者及写入权限。",
  changeSession: "请检查当前会话和所选模型。",
  changeWindow: "高峰时段已变化，请查看时间表。",
  changeLimit: "额度已用完，请检查剩余调用次数。",
  changeChecking: "正在向主机核实…",
  changeUnknown: "结果未知，请先检查当前状态再重试。",
  changeMatched: "上次查询的状态与请求一致。",
  changeError: "无法确认更改，请重新检查状态。",
  allowed: "此会话允许调用至 {time}，可能适用高峰费率（双倍）。",
  allowedBadge: "已允许 · 2×",
  onceOption: "仅下一次模型调用",
  onceConsent: "仅允许此会话中上述模型的下一次符合条件的调用，可能适用高峰费率（双倍）。\n自动调用可能先使用许可，一条消息可能需要多次调用。\n发出后即使失败也消耗许可。\n未使用时于 {time} 到期。",
  onceConfirm: "仅允许一次",
  onceAllowed: "仅允许下一次模型调用，许可于 {time} 到期。可能适用高峰费率（双倍）。",
  onceBadge: "剩余一次 · 2×",
  quota: "下次高峰起的共享调用上限",
  quotaHint: "0 表示不限次数。此配置下的会话共享上限，北京时间上午和下午的高峰分别计数。\n仅统计例外放行的调用次数，不限制令牌数或费用。",
  unlimited: "本次高峰不限次数",
  saveQuota: "保存共享上限",
  balance: "共享剩余 {n}/{max} 次",
  quotaError: "例外许可已暂停，请检查配置存储和主机时间。",
  paused: "例外已暂停",
  empty: "共享额度已用完",
  approvals: "会话许可",
  noApprovals: "当前没有许可。",
  timed: "限时许可",
  expiresAt: "{time} 到期",
  revokeHint: "撤销对本配置的所有窗口生效。\n进行中的调用会继续，已用额度不会返还。",
  revokeAll: "全部撤销",
  confirmAll: "撤销全部 {n} 项许可？",
  language: "语言",
  auto: "自动",
  dispatch: "高峰守卫已在发送前阻止此模型请求。请在 {time} 后手动重试，或在设置 → 高峰守卫中关闭模型调用保护。",
  todayPeak: "今日高峰"
};

// locale/hi.json
var hi_default = {
  ui: {
    estimate: "अनुमानित समाप्ति · {time}",
    rates: "दरें",
    reminders: "सूचनाएँ",
    access: "अनुमति और सीमा",
    plan: "योजना",
    price: "मौजूदा दर",
    next: "अगला बदलाव",
    use: "इस समय से शुरू करें",
    adjust: "शुरू होने का समय बदलें",
    session: "सत्र",
    on: "सुरक्षा चालू",
    off: "सुरक्षा बंद",
    withProvider: "इस प्रदाता के साथ योजना बनाएँ"
  },
  planner: {
    title: "कार्य की योजना",
    provider: "प्रदाता",
    start: "स्थानीय आरंभ समय",
    duration: "अवधि (मिनट)",
    invalid: "सही स्थानीय समय और 1 से {max} तक पूरे मिनट दर्ज करें।",
    preview: "समय सारणी जाँचें",
    finish: "अनुमानित समाप्ति",
    first: "पीक से पहला टकराव",
    overlap: "पीक में मिनट",
    candidate: "पीक से बाहर सबसे जल्दी शुरुआत",
    none: "कोई नहीं",
    noFit: "{days} दिनों में उपयुक्त समय की पुष्टि नहीं हुई",
    peak: "पीक",
    offPeak: "पीक से बाहर",
    unspecified: "Peak Guard नई कॉल भेजते समय जाँच करता है। पीक में बिताए समय से वास्तविक शुल्क तय नहीं होता।",
    completion: "Alibaba Cloud जवाब समाप्त होने के समय के अनुसार शुल्क लेता है। पीक शुरू होते ही जवाब समाप्त हो तो शून्य मिनट के बावजूद पीक दर लागू होती है।",
    reference: "केवल संदर्भ के लिए DeepSeek की समय सारणी। इस प्रदाता की पीक दरों की पुष्टि नहीं हुई है।"
  },
  diagnosis: {
    title: "सत्र की सुरक्षा",
    close: "बंद करें",
    profile: "पूरी होस्ट प्रोफ़ाइल",
    address: "इस Harness पते पर",
    pending: "मॉडल चुना जा रहा है…",
    unroutable: "मॉडल का रूट उपलब्ध नहीं है।",
    reference: "समय केवल संदर्भ के लिए है। पीक गार्ड कॉल नहीं रोकेगा।",
    unmatched: "यह प्रदाता और मॉडल सुरक्षा के दायरे से बाहर हैं।",
    unconfirmed: "होस्ट के निर्णय की पुष्टि नहीं हुई।",
    unreported: "होस्ट ने इस रूट का निर्णय नहीं दिया।",
    bypass: "होस्ट इस रूट पर रोक नहीं लगाता।",
    observe: "पीक समय · दोगुनी दर। होस्ट निगरानी मोड में कॉल की अनुमति देता है।",
    offPeak: "गैर-पीक समय · सामान्य दर। होस्ट कॉल की अनुमति देता है।",
    referenceOn: "संदर्भ सूचनाएँ चालू हैं",
    external: "किसी अन्य सुविधा ने इनपुट लॉक किया है।",
    preview: "स्थानीय समय-सारिणी का पूर्वावलोकन"
  },
  noLead: "बंद",
  protect: "पीक समय में मॉडल कॉल रोकें",
  commandCodeSchedule: "Flash 1214 पर सोमवार से शुक्रवार के समय लागू हैं, भले ही उस दिन चीन में छुट्टी हो।",
  referenceTitle: "वैकल्पिक सूचनाएँ · DeepSeek V4.1 Flash",
  referenceHint: "इन प्रदाताओं के लिए एक समान अतिरिक्त शुल्क की पुष्टि नहीं हुई है। केवल DeepSeek के आधिकारिक समय की सूचना मिलेगी। इनपुट और कॉल नहीं रुकेंगे।",
  referenceBadge: "दर अपुष्ट",
  alibabaSchedule: "समर्थित Flash मॉडल का शुल्क जवाब समाप्त होने पर तय होता है। जारी कॉल पर भी पीक दर लग सकती है। DeepSeek की तरह सप्ताहांत और चीनी सार्वजनिक छुट्टियाँ शामिल नहीं हैं।",
  protectionScope: "आधिकारिक DeepSeek, Command Code Flash 1214 और Alibaba Cloud के समर्थित Flash मॉडल की नई कॉल रोकें। उपकार्य और स्वचालन भी शामिल हैं। जारी कॉल चलती रहेंगी। कार्य स्वयं फिर शुरू करें।",
  unavailable: "इस प्रोफ़ाइल में मॉडल कॉल की सुरक्षा उपलब्ध नहीं है।",
  readOnly: "इस प्रोफ़ाइल में बदलाव नहीं किए जा सकते।",
  saveError: "नीति बदल गई है या सहेजी नहीं जा सकी। दोबारा कोशिश करने से पहले मौजूदा नीति जाँचें।",
  coverage: "चीन की छुट्टियों के कैलेंडर · {years}",
  missing: "{year} का कैलेंडर उपलब्ध नहीं है। चेतावनियाँ और इनपुट लॉक चालू रखने के लिए जनवरी से पहले अपडेट करें।",
  expired: "इस साल का कैलेंडर उपलब्ध नहीं है। चेतावनियाँ और इनपुट लॉक बंद हैं।",
  mode: "चैट इनपुट की सुरक्षा",
  block: "कॉल रोके जाने पर इनपुट लॉक करें",
  scope: "होस्ट के कॉल रोकने पर ही इनपुट लॉक होता है। अकेले यह सेटिंग कॉल नहीं रोकती।",
  locked: "API की दर दोगुनी है। इनपुट {time} बजे खुलेगा।",
  lockBadge: "लॉक · 2×",
  unsupported: "यहाँ केवल चेतावनियाँ उपलब्ध हैं।",
  warn: "चेतावनी दें",
  off: "रिमाइंडर बंद करें",
  lead: "पहले से सूचना दें",
  before: "{n} मिनट पहले",
  soon: "पीक समय जल्द शुरू होगा",
  advance: "API की दर {time} बजे दोगुनी हो जाएगी।",
  advanceSchedule: "DeepSeek का पीक समय {time} बजे शुरू होगा। इस कनेक्शन की दर की पुष्टि नहीं हुई है।",
  local: "इस Harness पते के लिए स्थानीय रूप से सहेजा गया।",
  temporary: "स्टोरेज उपलब्ध नहीं है। बदलाव सिर्फ़ इस विंडो में लागू होंगे।",
  meta: {
    title: "पीक गार्ड",
    description: "स्थानीय समय में मौजूदा दर और अगले बदलाव की तुलना करें।"
  },
  peak: "पीक समय · 2×",
  offPeak: "सामान्य समय · 1×",
  unknown: "छुट्टियों का कैलेंडर उपलब्ध नहीं है",
  start: "पीक समय शुरू",
  end: "पीक समय समाप्त",
  expiry: "कैलेंडर की वैधता समाप्त",
  holiday: "चीन में सार्वजनिक अवकाश",
  official: "{time} बजे तक API की दर दोगुनी है।",
  schedule: "DeepSeek का पीक समय {time} बजे समाप्त होगा। इस कनेक्शन की दर की पुष्टि नहीं हुई है।",
  minutes: "{n} मिनट शेष",
  short: "पीक समय",
  weekend: "सप्ताहांत",
  checking: "नीति जाँची जा रही है",
  denied: "होस्ट ने {time} बजे तक मॉडल कॉल रोक दी हैं।",
  deniedBadge: "कॉल बंद",
  exception: "इस सत्र को अनुमति दें",
  revoke: "अनुमति वापस लें",
  consent: "केवल इस सत्र में इस मॉडल को कई कॉल की अनुमति दें। पीक दर (2×) लग सकती है।\nउप-सत्रों में कॉल बंद रहेंगी।\nअनुमति अधिकतम {time} बजे तक रहेगी।",
  duration: "अवधि",
  period: "{n} मिनट",
  untilEnd: "पीक समय समाप्त होने तक ({time})",
  cancel: "रद्द करें",
  confirm: "कई कॉल की अनुमति दें",
  changeConflict: "सेटिंग या अनुमति बदली है। नई स्थिति जाँचें।",
  changePermission: "प्रोफ़ाइल का स्वामित्व और लिखने की अनुमति जाँचें।",
  changeSession: "सक्रिय सत्र और चुना गया मॉडल जाँचें।",
  changeWindow: "पीक अवधि बदल गई है। समय सारणी देखें।",
  changeLimit: "सीमा पूरी हुई। बची हुई कॉल देखें।",
  changeChecking: "होस्ट से पुष्टि हो रही है…",
  changeUnknown: "परिणाम अज्ञात है। फिर कोशिश करने से पहले स्थिति जाँचें।",
  changeMatched: "पिछली जाँच में स्थिति अनुरोध से मेल खाती थी।",
  changeError: "बदलाव की पुष्टि नहीं हुई। स्थिति फिर से जाँचें।",
  allowed: "इस सत्र में {time} बजे तक कॉल की अनुमति है। पीक दर (2×) लग सकती है।",
  allowedBadge: "अनुमति है · 2×",
  onceOption: "केवल अगली मॉडल कॉल",
  onceConsent: "इस सत्र में इस मॉडल की अगली पात्र कॉल को अनुमति दें। पीक दर (2×) लग सकती है।\nकोई स्वचालित कॉल पहले इस अनुमति का उपयोग कर सकती है।\nएक संदेश के लिए कई कॉल लग सकती हैं।\nअनुरोध भेजने के बाद कॉल विफल होने पर भी अनुमति खर्च हो जाती है।\nअनुमति {time} बजे समाप्त होगी।",
  onceConfirm: "एक कॉल की अनुमति दें",
  onceAllowed: "केवल अगली मॉडल कॉल की अनुमति है। अनुमति {time} बजे समाप्त होगी। पीक दर (2×) लग सकती है।",
  onceBadge: "1 कॉल · 2×",
  quota: "अगले पीक समय से साझा कॉल सीमा",
  quotaHint: "0 का अर्थ है कोई सीमा नहीं। प्रोफ़ाइल के सभी सत्र सीमा साझा करते हैं। बीजिंग की सुबह और दोपहर की पीक अलग गिनी जाती हैं।\nकेवल अनुमति से हुई कॉल गिनी जाती हैं। टोकन या शुल्क पर कोई सीमा नहीं लगती।",
  unlimited: "इस पीक समय में कोई सीमा नहीं है",
  saveQuota: "साझा सीमा सहेजें",
  balance: "साझा सीमा · {max} में से {n} कॉल शेष",
  quotaError: "विशेष अनुमतियाँ रोकी गई हैं। प्रोफ़ाइल का कोटा रिकॉर्ड और होस्ट की घड़ी जाँचें।",
  paused: "अनुमतियाँ रुकी हैं",
  empty: "सीमा पूरी हुई",
  approvals: "सत्र की अनुमतियाँ",
  noApprovals: "अभी कोई अनुमति नहीं है।",
  timed: "सीमित समय की अनुमति",
  expiresAt: "{time} बजे समाप्त",
  revokeHint: "अनुमति वापस लेने का असर इस प्रोफ़ाइल की सभी विंडो पर होगा।\nजारी कॉल चलती रहेंगी और इस्तेमाल किया गया कोटा वापस नहीं मिलेगा।",
  revokeAll: "सभी वापस लें",
  confirmAll: "क्या सभी {n} अनुमतियाँ वापस लें?",
  language: "भाषा",
  auto: "स्वचालित",
  dispatch: "पीक गार्ड ने अनुरोध भेजने से पहले ही रोक दिया। {time} के बाद खुद दोबारा कोशिश करें या सेटिंग्स → पीक गार्ड में मॉडल कॉल की सुरक्षा बंद करें।",
  todayPeak: "आज का पीक समय"
};

// locale/es.json
var es_default = {
  ui: {
    estimate: "Caducidad prevista · {time}",
    rates: "Tarifas",
    reminders: "Avisos",
    access: "Permisos y límite",
    plan: "Planificar",
    price: "Tarifa actual",
    next: "Próximo cambio",
    use: "Usar este inicio",
    adjust: "Ajustar inicio",
    session: "Sesión",
    on: "Protección activa",
    off: "Protección inactiva",
    withProvider: "Planificar con este proveedor"
  },
  planner: {
    title: "Planificar una tarea",
    provider: "Proveedor",
    start: "Inicio local",
    duration: "Duración (minutos)",
    invalid: "Introduce una hora local válida y entre 1 y {max} minutos enteros.",
    preview: "Consultar horario",
    finish: "Fin estimado",
    first: "Primera coincidencia con hora punta",
    overlap: "Minutos en hora punta",
    candidate: "Primer inicio posible fuera de hora punta",
    none: "Ninguna",
    noFit: "Sin intervalo confirmado en {days} días",
    peak: "Hora punta",
    offPeak: "Fuera de hora punta",
    unspecified: "Peak Guard comprueba cada llamada al enviarla. El tiempo en hora punta no determina la factura real.",
    completion: "Alibaba Cloud cobra según el fin de la respuesta. Terminar al inicio de la hora punta cuenta como hora punta aunque coincidan cero minutos.",
    reference: "Horario de DeepSeek solo como referencia. Las tarifas punta de este proveedor no están verificadas."
  },
  diagnosis: {
    title: "Protección de la sesión",
    close: "Cerrar",
    profile: "Todo el perfil del servidor",
    address: "Esta dirección de Harness",
    pending: "Seleccionando modelo…",
    unroutable: "Ruta del modelo no disponible.",
    reference: "Horario orientativo. Peak Guard no bloquea llamadas.",
    unmatched: "Este proveedor y modelo quedan fuera de la protección.",
    unconfirmed: "No se pudo confirmar la decisión del servidor.",
    unreported: "El servidor no informó de la decisión para esta ruta.",
    bypass: "El servidor excluye esta ruta de la protección.",
    observe: "Hora punta · 2×. El servidor está en modo de observación y permite las llamadas.",
    offPeak: "Hora valle · 1×. El servidor permite las llamadas.",
    referenceOn: "Avisos orientativos activados",
    external: "Otra función bloquea la escritura.",
    preview: "Vista previa del horario local"
  },
  noLead: "Desactivado",
  protect: "Bloquear llamadas al modelo en horas punta",
  commandCodeSchedule: "Flash 1214 aplica el horario de lunes a viernes, incluidos los festivos chinos entre semana.",
  referenceTitle: "Avisos opcionales · DeepSeek V4.1 Flash",
  referenceHint: "No se ha confirmado un recargo común para estos proveedores. Se muestra el horario oficial de DeepSeek como referencia, sin bloquear la escritura ni las llamadas.",
  referenceBadge: "Tarifa sin verificar",
  alibabaSchedule: "Los modelos Flash compatibles se facturan al finalizar la respuesta. Una llamada en curso puede tener recargo. Se excluyen fines de semana y festivos chinos, igual que en DeepSeek.",
  protectionScope: "Bloquea nuevas llamadas a DeepSeek oficial, Command Code Flash 1214 y modelos Flash compatibles de Alibaba Cloud, incluidas subtareas y automatizaciones. Las llamadas en curso continúan. Reanuda las tareas manualmente.",
  unavailable: "La protección de llamadas no está disponible en este perfil.",
  readOnly: "Este perfil es de solo lectura.",
  saveError: "La política cambió o no se pudo guardar. Revísala antes de volver a intentarlo.",
  coverage: "Calendarios de festivos de China · {years}",
  missing: "Falta el calendario de {year}. Actualiza antes de enero para mantener los avisos y el bloqueo de escritura.",
  expired: "No hay calendario para este año. Los avisos y el bloqueo están desactivados.",
  mode: "Protección del chat",
  block: "Bloquear si se deniega",
  scope: "La entrada se bloquea solo si el servidor rechaza la llamada. Este ajuste por sí solo no bloquea llamadas.",
  locked: "La tarifa de la API se ha duplicado. Podrás escribir a las {time}.",
  lockBadge: "Bloqueado · 2×",
  unsupported: "En este entorno solo se admiten avisos.",
  warn: "Avisar",
  off: "Silenciar recordatorios",
  lead: "Aviso previo",
  before: "{n} min antes",
  soon: "Pronto, hora punta",
  advance: "La tarifa de la API se duplica a las {time}.",
  advanceSchedule: "La hora punta de DeepSeek comienza a las {time}. No se ha verificado la tarifa de esta conexión.",
  local: "Guardado localmente para esta dirección de Harness.",
  temporary: "Almacenamiento no disponible. Los cambios solo se aplican a esta ventana.",
  meta: {
    title: "Peak Guard",
    description: "Compara las tarifas actuales y el próximo cambio en hora local."
  },
  peak: "Hora punta · 2×",
  offPeak: "Hora valle · 1×",
  unknown: "Calendario de festivos no disponible",
  start: "Inicio de la hora punta",
  end: "Fin de la hora punta",
  expiry: "Fin de la cobertura del calendario",
  holiday: "Festivo en China",
  official: "La tarifa de la API será el doble de la habitual hasta las {time}.",
  schedule: "La hora punta de DeepSeek termina a las {time}. No se ha verificado la tarifa de esta conexión.",
  minutes: "{n} min restantes",
  short: "Punta",
  weekend: "Fin de semana",
  checking: "Comprobando la política",
  denied: "El servidor bloquea las llamadas al modelo hasta las {time}.",
  deniedBadge: "Llamadas bloqueadas",
  exception: "Permitir esta sesión",
  revoke: "Revocar",
  consent: "Permite varias llamadas a este modelo solo en esta sesión. Puede aplicarse la tarifa punta (2×).\nLas sesiones secundarias siguen bloqueadas.\nEl permiso vence como máximo a las {time}.",
  duration: "Duración",
  period: "{n} min",
  untilEnd: "Hasta el fin de la hora punta ({time})",
  cancel: "Cancelar",
  confirm: "Permitir varias llamadas",
  changeConflict: "Los ajustes o permisos cambiaron. Revisa el estado actual.",
  changePermission: "Comprueba quién es el propietario del perfil y los permisos de escritura.",
  changeSession: "Comprueba la sesión activa y el modelo seleccionado.",
  changeWindow: "Cambió la franja punta. Consulta el horario.",
  changeLimit: "Límite alcanzado. Revisa las llamadas restantes.",
  changeChecking: "Consultando al servidor…",
  changeUnknown: "Resultado desconocido. Comprueba el estado antes de reintentar.",
  changeMatched: "La última consulta coincidió con el estado solicitado.",
  changeError: "No se pudo confirmar el cambio. Comprueba el estado.",
  allowed: "Se permiten llamadas en esta sesión hasta las {time}. Puede aplicarse la tarifa punta (2×).",
  allowedBadge: "Permitido · 2×",
  onceOption: "Solo la próxima llamada al modelo",
  onceConsent: "Permite la siguiente llamada válida a este modelo en esta sesión. Puede aplicarse la tarifa punta (2×).\nUna llamada automática podría usar el permiso primero.\nUn mensaje puede requerir varias llamadas.\nEl permiso se consume al enviar la solicitud, aunque falle.\nVence a las {time}.",
  onceConfirm: "Permitir una llamada",
  onceAllowed: "Solo se permite la próxima llamada hasta las {time}. Puede aplicarse la tarifa punta (2×).",
  onceBadge: "1 llamada · 2×",
  quota: "Límite compartido desde la próxima hora punta",
  quotaHint: "0 significa sin límite. Las sesiones del perfil comparten un cupo por franja punta de la mañana y la tarde de Pekín.\nSolo se cuentan las llamadas autorizadas por excepción. No se limitan los tokens ni el gasto.",
  unlimited: "Sin límite en esta hora punta",
  saveQuota: "Guardar límite compartido",
  balance: "Cupo compartido · {n} de {max} disponibles",
  quotaError: "Excepciones en pausa. Revisa el registro de cupos del perfil y el reloj del servidor.",
  paused: "Excepciones en pausa",
  empty: "Límite alcanzado",
  approvals: "Permisos por sesión",
  noApprovals: "No hay permisos vigentes.",
  timed: "Acceso temporal",
  expiresAt: "Vence a las {time}",
  revokeHint: "La revocación afecta a todas las ventanas del perfil.\nLas llamadas en curso continúan y no se devuelve el cupo consumido.",
  revokeAll: "Revocar todos",
  confirmAll: "¿Revocar los {n} permisos?",
  language: "Idioma",
  auto: "Automático",
  dispatch: "Peak Guard bloqueó esta solicitud antes de enviarla. Vuelve a intentarlo manualmente después de las {time} o desactiva la protección en Ajustes → Peak Guard.",
  todayPeak: "Horas punta de hoy"
};

// locale/fr.json
var fr_default = {
  ui: {
    estimate: "Expiration estimée · {time}",
    rates: "Tarifs",
    reminders: "Alertes",
    access: "Accès et plafond",
    plan: "Planifier",
    price: "Tarif actuel",
    next: "Prochain changement",
    use: "Choisir ce début",
    adjust: "Ajuster le début",
    session: "Session",
    on: "Protection activée",
    off: "Protection désactivée",
    withProvider: "Planifier avec ce fournisseur"
  },
  planner: {
    title: "Planifier une tâche",
    provider: "Fournisseur",
    start: "Début en heure locale",
    duration: "Durée (minutes)",
    invalid: "Saisissez une heure locale valide et entre 1 et {max} minutes entières.",
    preview: "Vérifier les horaires",
    finish: "Fin prévue",
    first: "Premier chevauchement avec la pointe",
    overlap: "Minutes en pointe",
    candidate: "Premier départ possible en heures creuses",
    none: "Aucun",
    noFit: "Aucun créneau confirmé sur {days} jours",
    peak: "Heure de pointe",
    offPeak: "Heure creuse",
    unspecified: "Peak Guard vérifie les appels au moment de l’envoi. Le temps en pointe ne détermine pas la facture réelle.",
    completion: "Alibaba Cloud facture selon l’heure de fin de la réponse. Une fin au début de la pointe est facturée en pointe, même avec zéro minute de chevauchement.",
    reference: "Horaires de DeepSeek à titre indicatif. Les tarifs de pointe de ce fournisseur ne sont pas confirmés."
  },
  diagnosis: {
    title: "Protection de la session",
    close: "Fermer",
    profile: "Tout le profil de l’hôte",
    address: "Cette adresse Harness",
    pending: "Sélection du modèle…",
    unroutable: "Route du modèle indisponible.",
    reference: "Horaires indicatifs. Peak Guard ne bloque pas les appels.",
    unmatched: "Cette combinaison de fournisseur et de modèle est hors du périmètre de protection.",
    unconfirmed: "Impossible de confirmer la décision de l’hôte.",
    unreported: "L’hôte ne fournit aucune décision pour cette route.",
    bypass: "L’hôte exclut cette route de la protection.",
    observe: "Heures pleines · 2×. En mode observation, l’hôte autorise les appels.",
    offPeak: "Heures creuses · 1×. L’hôte autorise les appels.",
    referenceOn: "Rappels indicatifs activés",
    external: "Une autre fonction verrouille la saisie.",
    preview: "Aperçu des horaires locaux"
  },
  noLead: "Désactivé",
  protect: "Bloquer les appels au modèle en heures pleines",
  commandCodeSchedule: "Flash 1214 suit les horaires du lundi au vendredi, jours fériés chinois en semaine compris.",
  referenceTitle: "Rappels facultatifs · DeepSeek V4.1 Flash",
  referenceHint: "Aucune majoration commune confirmée pour ces fournisseurs. Les horaires officiels de DeepSeek servent de repère, sans blocage de la saisie ni des appels.",
  referenceBadge: "Tarif non vérifié",
  alibabaSchedule: "Les modèles Flash concernés sont facturés en fin de réponse. Un appel en cours peut être majoré. Comme chez DeepSeek, les week-ends et jours fériés chinois sont exclus.",
  protectionScope: "Bloque les nouveaux appels à DeepSeek officiel, Command Code Flash 1214 et aux modèles Flash concernés d’Alibaba Cloud, y compris les sous-tâches et automatisations. Les appels en cours continuent. Reprenez les tâches manuellement.",
  unavailable: "La protection des appels est indisponible pour ce profil.",
  readOnly: "Ce profil est en lecture seule.",
  saveError: "La règle a changé ou n’a pas pu être enregistrée. Vérifiez-la avant de réessayer.",
  coverage: "Calendriers des jours fériés chinois · {years}",
  missing: "Le calendrier de {year} manque. Effectuez une mise à jour avant janvier pour conserver les alertes et le verrouillage de la saisie.",
  expired: "Calendrier indisponible pour cette année. Les alertes et le verrouillage sont désactivés.",
  mode: "Protection de la saisie",
  block: "Verrouiller en cas de refus",
  scope: "La saisie se verrouille uniquement si l’hôte refuse un appel. Ce réglage seul ne bloque aucun appel.",
  locked: "Le tarif de l’API est doublé. La saisie sera déverrouillée à {time}.",
  lockBadge: "Verrouillé · 2×",
  unsupported: "Seules les alertes sont disponibles dans cet environnement.",
  warn: "Avertir",
  off: "Désactiver les rappels",
  lead: "Alerte préalable",
  before: "{n} min avant",
  soon: "Heures pleines imminentes",
  advance: "Le tarif de l’API double à {time}.",
  advanceSchedule: "Les heures pleines de DeepSeek commencent à {time}. Le tarif de cette connexion n’a pas été vérifié.",
  local: "Enregistré localement pour cette adresse Harness.",
  temporary: "Stockage indisponible. Les modifications ne s’appliquent qu’à cette fenêtre.",
  meta: {
    title: "Peak Guard",
    description: "Comparez les tarifs actuels et le prochain changement en heure locale."
  },
  peak: "Heures pleines · 2×",
  offPeak: "Heures creuses · 1×",
  unknown: "Calendrier des jours fériés indisponible",
  start: "Début des heures pleines",
  end: "Fin des heures pleines",
  expiry: "Fin de validité du calendrier",
  holiday: "Jour férié en Chine",
  official: "Le tarif de l’API est doublé jusqu’à {time}.",
  schedule: "Les heures pleines de DeepSeek se terminent à {time}. Le tarif de cette connexion n’a pas été vérifié.",
  minutes: "Encore {n} min",
  short: "Heures pleines",
  weekend: "Week-end",
  checking: "Vérification de la règle",
  denied: "Le serveur bloque les appels au modèle jusqu’à {time}.",
  deniedBadge: "Appels bloqués",
  exception: "Autoriser cette session",
  revoke: "Révoquer",
  consent: "Autorisez plusieurs appels à ce modèle pour cette session uniquement. Le tarif de pointe (2×) peut s’appliquer.\nLes sessions enfants restent bloquées.\nL’autorisation expire au plus tard à {time}.",
  duration: "Durée",
  period: "{n} min",
  untilEnd: "Jusqu’à la fin des heures pleines ({time})",
  cancel: "Annuler",
  confirm: "Autoriser plusieurs appels",
  changeConflict: "Les réglages ou autorisations ont changé. Vérifiez leur état.",
  changePermission: "Vérifiez le propriétaire du profil et les droits en écriture.",
  changeSession: "Vérifiez la session active et le modèle choisi.",
  changeWindow: "La période de pointe a changé. Consultez les horaires.",
  changeLimit: "Limite atteinte. Vérifiez les appels restants.",
  changeChecking: "Vérification auprès de l’hôte…",
  changeUnknown: "Résultat inconnu. Vérifiez l’état avant de réessayer.",
  changeMatched: "Lors de la dernière vérification, l’état correspondait à la demande.",
  changeError: "Modification non confirmée. Vérifiez à nouveau l’état.",
  allowed: "Appels autorisés dans cette session jusqu’à {time}. Le tarif de pointe (2×) peut s’appliquer.",
  allowedBadge: "Autorisé · 2×",
  onceOption: "Prochain appel au modèle uniquement",
  onceConsent: "Autorisez le prochain appel admissible à ce modèle dans cette session. Le tarif de pointe (2×) peut s’appliquer.\nUn appel automatique peut utiliser l’autorisation en premier.\nUn message peut nécessiter plusieurs appels.\nL’autorisation est consommée dès l’envoi, même en cas d’échec.\nElle expire à {time}.",
  onceConfirm: "Autoriser un appel",
  onceAllowed: "Seul le prochain appel est autorisé jusqu’à {time}. Le tarif de pointe (2×) peut s’appliquer.",
  onceBadge: "1 appel · 2×",
  quota: "Plafond partagé dès la prochaine période de pointe",
  quotaHint: "0 signifie illimité. Les sessions du profil partagent un plafond par période de pointe, matin et après-midi à Pékin.\nSeuls les appels dérogatoires sont comptés. Aucun plafond ne s’applique aux jetons ou aux frais.",
  unlimited: "Aucun plafond pour cette période",
  saveQuota: "Enregistrer le plafond",
  balance: "Quota partagé restant · {n} sur {max}",
  quotaError: "Dérogations suspendues. Vérifiez le registre du quota du profil et l’horloge du serveur.",
  paused: "Dérogations suspendues",
  empty: "Plafond atteint",
  approvals: "Autorisations par session",
  noApprovals: "Aucune autorisation en cours.",
  timed: "Accès temporaire",
  expiresAt: "Expire à {time}",
  revokeHint: "La révocation s’applique à toutes les fenêtres de ce profil.\nLes appels en cours continuent et le quota utilisé reste consommé.",
  revokeAll: "Tout révoquer",
  confirmAll: "Révoquer les {n} autorisations ?",
  language: "Langue",
  auto: "Auto",
  dispatch: "Peak Guard a bloqué cette requête avant son envoi. Réessayez manuellement après {time} ou désactivez la protection dans Paramètres → Peak Guard.",
  todayPeak: "Pointe du jour"
};

// src/shared/language.ts
var languages = { ko: "한국어", en: "EN", zh: "简体中文", hi: "हिन्दी", es: "Español", fr: "Français" };
var translations = { ko: ko_default, en: en_default, zh: zh_default, hi: hi_default, es: es_default, fr: fr_default };
function isLanguage(value) {
  return typeof value === "string" && Object.hasOwn(languages, value);
}
function supportedLanguage(tag) {
  const base = tag.trim().toLowerCase().split(/[-_.@]/)[0];
  return isLanguage(base) ? base : void 0;
}
function resolveLanguage(tag) {
  return supportedLanguage(tag) ?? "en";
}

// src/client/settings.ts
var leads = [0, 5, 10, 30];
var legacyKey = "dsh-peak-guard.preferences.v1";
var key = "dsh-peak-guard.preferences.v2";
var defaults = { enabled: true, block: false, lead: 0 };
var listeners = /* @__PURE__ */ new Set();
function reminders(input) {
  const active = {};
  for (const { id } of references) if (input?.[id] === true) active[id] = true;
  return active;
}
function normalize(input) {
  return {
    ...reminders(input),
    language: isLanguage(input?.language) ? input.language : void 0,
    enabled: typeof input?.enabled === "boolean" ? input.enabled : defaults.enabled,
    block: input?.enabled === true && input.block === true,
    lead: input?.lead && leads.includes(input.lead) ? input.lead : 0
  };
}
function encode(prefs) {
  return JSON.stringify({ display: prefs.enabled ? "warn" : "quiet", lockWhenDenied: prefs.block, lead: prefs.lead, language: prefs.language, ...reminders(prefs) });
}
function read(editFallback) {
  let prefs = defaults;
  let stored = false;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      prefs = normalize(JSON.parse(window.localStorage.getItem(legacyKey) ?? "null"));
      if (!editFallback) window.localStorage.setItem(key, encode(prefs));
    } else {
      const value = JSON.parse(raw);
      stored = value?.display === "warn" || value?.display === "quiet";
      prefs = normalize({ ...reminders(value), enabled: value?.display !== "quiet", block: value?.lockWhenDenied === true, lead: value?.lead, language: value?.language });
    }
    return { prefs, stored, temporary: false };
  } catch (error) {
    if (editFallback && error instanceof SyntaxError) {
      return { prefs: editFallback, stored, temporary: false };
    }
    return { prefs, stored, temporary: true };
  }
}
var initial = read();
var current = { ...initial.prefs, temporary: initial.temporary };
var pending = {};
function reload(fromStorageEvent) {
  const { prefs, stored, temporary } = read();
  if (temporary) return publish(current, true);
  if (fromStorageEvent && !stored) pending = {};
  if (pending.enabled === prefs.enabled && pending.block === prefs.block) {
    delete pending.enabled;
    delete pending.block;
  }
  for (const { id } of references) if (pending[id] !== void 0 && pending[id] === !!prefs[id]) delete pending[id];
  if (pending.language === prefs.language) delete pending.language;
  if (pending.lead === prefs.lead) delete pending.lead;
  publish(normalize({ ...prefs, ...pending }), Object.keys(pending).length > 0);
}
function publish(prefs, temporary) {
  if (references.every(({ id }) => prefs[id] === current[id]) && prefs.language === current.language && prefs.enabled === current.enabled && prefs.block === current.block && prefs.lead === current.lead && temporary === current.temporary) return;
  current = { ...prefs, temporary };
  for (const notify of listeners) notify();
}
function sync(event) {
  if (event.key === key || event.key === null) reload(true);
}
function subscribePreferences(notify) {
  listeners.add(notify);
  if (listeners.size === 1) {
    window.addEventListener("storage", sync);
    reload(false);
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) window.removeEventListener("storage", sync);
  };
}
function setPreference(change) {
  const latest = read(current);
  pending = { ...pending, ...change };
  const prefs = normalize({ ...latest.temporary ? current : latest.prefs, ...pending });
  if (latest.temporary) return publish(prefs, true);
  try {
    window.localStorage.setItem(key, encode(prefs));
  } catch {
    publish(prefs, true);
    return;
  }
  pending = {};
  publish(prefs, false);
}
var preferences = () => current;
var usePreferences = () => (0, import_react3.useSyncExternalStore)(subscribePreferences, preferences, preferences);

// src/client/notice.css
var notice_default = ".peak-change-notice {\r\n  display: inline-flex;\r\n  align-items: center;\r\n  gap: 0.5rem;\r\n  max-width: min(46ch, 100%);\r\n  line-height: 1.55;\r\n  overflow-wrap: anywhere;\r\n}\r\n.peak-change-notice button {\r\n  background: transparent;\r\n  border: none;\r\n  color: inherit;\r\n  text-decoration: underline;\r\n  cursor: pointer;\r\n}\r\n";

// src/client/settings.css
var settings_default = `.peak-settings {\r
  --peak-font: 'Geist Sans', 'Noto Sans KR', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;\r
  --peak-text-base: 0.875rem;\r
  --peak-text-title: 1.05rem;\r
  --peak-text-small: 0.8125rem;\r
  --peak-text-code: 0.78125rem;\r
  --peak-weight-regular: 400;\r
  --peak-weight-medium: 500;\r
  --peak-weight-semibold: 600;\r
  --peak-weight-bold: 700;\r
  --peak-leading-tight: 1.4;\r
  --peak-leading-body: 1.55;\r
  --peak-leading-note: 1.6;\r
  --peak-measure: 68ch;\r
\r
  --peak-space-1: 0.25rem;\r
  --peak-space-2: 0.5rem;\r
  --peak-space-3: 0.75rem;\r
  --peak-space-4: 1rem;\r
  --peak-space-5: 1.25rem;\r
  --peak-space-section: 1.85rem;\r
  --peak-control-pad-y: 0.375rem;\r
  --peak-control-pad-x: 0.75rem;\r
  --peak-input-width: 6.5rem;\r
  --peak-check-size: 1rem;\r
  --peak-radius-control: 0.25rem;\r
  --peak-underline-width: 2px;\r
\r
  --peak-fg: inherit;\r
  --peak-fg-secondary: color-mix(in srgb, currentColor 80%, transparent);\r
  --peak-fg-muted: color-mix(in srgb, currentColor 72%, transparent);\r
  --peak-rule: color-mix(in srgb, currentColor 14%, transparent);\r
  --peak-surface-control: color-mix(in srgb, currentColor 6%, transparent);\r
  --peak-surface-control-hover: color-mix(in srgb, currentColor 11%, transparent);\r
  --peak-focus-ring: color-mix(in srgb, currentColor 55%, transparent);\r
\r
  --peak-tone-danger: #b32c3c;\r
  --peak-action: #215ac5;\r
  --peak-calm: #08765f;\r
  --peak-tone-warn: #b87914;\r
  --peak-surface-danger: color-mix(in srgb, var(--peak-tone-danger) 10%, transparent);\r
  --peak-surface-warn: color-mix(in srgb, var(--peak-tone-warn) 10%, transparent);\r
  --peak-danger-bg: #b83236;\r
  --peak-danger-bg-hover: #9f292d;\r
  --peak-danger-fg: #ffffff;\r
  --peak-accent: var(--peak-action);\r
\r
  display: grid;\r
  grid-template-columns: minmax(0, 1fr);\r
  gap: 1rem;\r
  text-wrap: pretty;\r
  max-width: 46rem;\r
  container-type: inline-size;\r
  word-break: normal;\r
  padding-block: var(--peak-space-3);\r
  font-family: var(--peak-font);\r
  font-size: var(--peak-text-base);\r
  line-height: var(--peak-leading-body);\r
  text-align: start;\r
  overflow-wrap: anywhere;\r
  font-variant-numeric: tabular-nums;\r
}\r
\r
.peak-settings :is(h3, p, ul) {\r
  margin: 0;\r
}\r
\r
.peak-settings .peak-header {\r
  display: grid;\r
  grid-template-columns: minmax(0, 1fr);\r
  gap: var(--peak-space-1);\r
}\r
\r
.peak-settings h3 {\r
  font-size: var(--peak-text-title);\r
  font-weight: var(--peak-weight-bold);\r
  line-height: var(--peak-leading-tight);\r
  letter-spacing: -0.01em;\r
}\r
\r
.peak-settings .peak-subtitle {\r
  font-size: var(--peak-text-small);\r
  line-height: var(--peak-leading-note);\r
  color: var(--peak-fg-muted);\r
}\r
\r
.peak-settings .peak-languages {\r
  display: flex;\r
  flex-wrap: wrap;\r
  align-items: center;\r
  gap: var(--peak-space-1) var(--peak-space-4);\r
  margin-top: var(--peak-space-3);\r
}\r
\r
.peak-settings :where(button, select, input[type="number"], .peak-planner input) {\r
  box-sizing: border-box;\r
  max-width: 100%;\r
  min-width: 0;\r
  padding: var(--peak-control-pad-y) var(--peak-control-pad-x);\r
  border: 0;\r
  border-radius: var(--peak-radius-control);\r
  background: var(--peak-surface-control);\r
  color: var(--peak-fg);\r
  font: inherit;\r
  font-size: var(--peak-text-small);\r
  font-weight: var(--peak-weight-medium);\r
  line-height: var(--peak-leading-tight);\r
  box-shadow: none;\r
}\r
\r
/* Windows native menus can inherit the label color without its surface. */\r
.peak-settings :is(select, input[type="datetime-local"]) {\r
  color-scheme: light;\r
}\r
\r
body[data-ds-dark-theme] .peak-settings :is(select, input[type="datetime-local"]) {\r
  color-scheme: dark;\r
}\r
\r
.peak-settings select option {\r
  background-color: Canvas;\r
  color: CanvasText;\r
}\r
\r
.peak-settings button {\r
  text-align: center;\r
  justify-self: start;\r
}\r
\r
.peak-settings button:enabled:hover,\r
.peak-settings select:enabled:hover {\r
  background: var(--peak-surface-control-hover);\r
}\r
\r
.peak-settings :is(button, select, input):focus-visible {\r
  outline: 2px solid var(--peak-focus-ring);\r
  outline-offset: 2px;\r
}\r
\r
.peak-settings :is(button, select, input[type="checkbox"]):enabled {\r
  cursor: pointer;\r
}\r
\r
.peak-settings :disabled {\r
  opacity: 0.5;\r
  cursor: not-allowed;\r
}\r
\r
.peak-settings input[name="peak-duration"],\r
.peak-settings input[type="number"] {\r
  width: var(--peak-input-width);\r
  text-align: end;\r
  font-variant-numeric: tabular-nums;\r
}\r
\r
.peak-settings input[type="checkbox"] {\r
  flex: 0 0 auto;\r
  width: var(--peak-check-size);\r
  height: var(--peak-check-size);\r
  margin: 0;\r
  accent-color: var(--peak-accent);\r
}\r
\r
.peak-settings .peak-languages button {\r
  padding: var(--peak-space-1) 0 var(--peak-space-2);\r
  border: 0;\r
  border-bottom: var(--peak-underline-width) solid transparent;\r
  border-radius: 0;\r
  margin-bottom: -1px;\r
  background: transparent;\r
  color: var(--peak-fg-muted);\r
  font-size: var(--peak-text-small);\r
  font-weight: var(--peak-weight-medium);\r
  text-align: center;\r
}\r
\r
.peak-settings .peak-languages button:enabled:hover {\r
  background: transparent;\r
  color: var(--peak-fg);\r
}\r
\r
.peak-settings .peak-languages [aria-pressed="true"] {\r
  color: var(--peak-fg);\r
  font-weight: var(--peak-weight-bold);\r
  border-bottom-color: currentColor;\r
}\r
\r
body[data-ds-dark-theme] .peak-settings {\r
  --peak-tone-danger: #ff9892;\r
  --peak-action: #a0beff;\r
  --peak-calm: #76d5bf;\r
}\r
\r
.peak-settings > :is(div, small)[hidden] { display: none; }\r
.peak-page, .peak-conditions, .peak-policy-control, .peak-mode {\r
  display: grid;\r
  gap: var(--peak-space-2);\r
  min-width: 0;\r
}\r
.peak-page { gap: var(--peak-space-section); }\r
.peak-navigation, .peak-overview {\r
  display: flex;\r
  flex-wrap: wrap;\r
  align-items: center;\r
  gap: .35rem 1rem;\r
}\r
.peak-navigation { border-bottom: 1px solid var(--peak-rule); }\r
.peak-settings .peak-navigation button {\r
  padding: .55rem 0;\r
  font-size: var(--peak-text-base);\r
  border-radius: 0;\r
  background: transparent;\r
  border-bottom: 2px solid transparent;\r
  color: var(--peak-fg-secondary);\r
}\r
.peak-settings .peak-navigation [aria-current] {\r
  color: var(--peak-action);\r
  border-color: currentColor;\r
  font-weight: 650;\r
}\r
.peak-overview {\r
  justify-content: space-between;\r
  background: var(--peak-surface-control);\r
  padding: .6rem .85rem;\r
}\r
.peak-settings .peak-overview button { background: transparent; padding: .25rem 0; }\r
.peak-rates {\r
  border-collapse: collapse;\r
  width: 100%;\r
  table-layout: fixed;\r
  text-align: start;\r
  font-size: var(--peak-text-small);\r
  line-height: 1.5;\r
}\r
.peak-rates :is(th,td) {\r
  text-align: start;\r
  padding: .8rem .4rem;\r
  vertical-align: middle;\r
  border-bottom: 1px solid var(--peak-rule);\r
}\r
.peak-rates thead th { color: var(--peak-fg-secondary); font-weight: 500; padding-block: .35rem; }\r
.peak-rates thead th:first-child { width: 22%; }\r
.peak-rates thead th:nth-child(2) { width: 20%; }\r
.peak-rates thead th:nth-child(3) { width: 27%; }\r
.peak-rates th:first-child { padding-inline-start: 0; }\r
.peak-settings .peak-rates button {\r
  padding: .4rem 0;\r
  background: transparent;\r
  text-align: start;\r
  font-weight: 650;\r
}\r
.peak-rates button span { color: var(--peak-action); }\r
.peak-rates [data-state=peak] strong { color: var(--peak-tone-danger); }\r
.peak-rates [data-state=offPeak] strong { color: var(--peak-calm); }\r
.peak-transition time { font-weight: 600; }\r
.peak-ranges { display: flex; gap: 0 .6rem; flex-wrap: wrap; margin-top: .45rem; }\r
.peak-track { display: block; position: relative; height: .55rem; background: var(--peak-rule); }\r
.peak-track span { position: absolute; height: 100%; background: var(--peak-tone-danger); }\r
.peak-track i { position: absolute; inset-block: -.22rem; width: 2px; transform: translateX(-50%); background: currentColor; }\r
@container (max-width: 32rem) {\r
  .peak-rates :is(th,td) { padding: .6rem .2rem; font-size: .78rem; }\r
  .peak-rates .peak-transition small, .peak-rates button, .peak-rates td small { font-size: inherit; }\r
  .peak-navigation { gap: .2rem .75rem; }\r
}\r
\r
.peak-settings .peak-conditions small {\r
  display: grid;\r
  grid-template-columns: 8.25rem minmax(0, 1fr);\r
  gap: .1rem .75rem;\r
  max-width: none;\r
}\r
.peak-conditions b { font-weight: 600; }\r
.peak-settings:lang(ko) { word-break: keep-all; }\r
\r
.peak-settings .peak-kv {\r
  display: flex;\r
  flex-wrap: wrap;\r
  justify-content: space-between;\r
  align-items: center;\r
  gap: var(--peak-space-1) var(--peak-space-4);\r
}\r
\r
.peak-settings .peak-kv > :first-child {\r
  color: var(--peak-fg-secondary);\r
  font-size: var(--peak-text-small);\r
}\r
\r
.peak-settings .peak-num {\r
  text-align: end;\r
  font-variant-numeric: tabular-nums;\r
}\r
\r
.peak-settings .peak-count {\r
  white-space: nowrap;\r
  color: var(--peak-fg-muted);\r
  font-size: var(--peak-text-small);\r
  font-weight: var(--peak-weight-semibold);\r
}\r
\r
.peak-settings .peak-primary,\r
.peak-settings .peak-actions button:enabled {\r
  background: var(--peak-action);\r
  color: white;\r
}\r
body[data-ds-dark-theme] .peak-settings :is(.peak-primary, .peak-actions button:enabled) {\r
  color: #162442;\r
}\r
.peak-settings .peak-primary:enabled:hover,\r
.peak-settings .peak-actions button:enabled:hover { background: var(--peak-action); filter: brightness(1.08); }\r
\r
.peak-settings .peak-group {\r
  display: grid;\r
  grid-template-columns: minmax(0, 1fr);\r
  gap: var(--peak-space-2);\r
}\r
\r
.peak-settings .peak-exceptions {\r
  display: grid;\r
  grid-template-columns: minmax(0, 1fr);\r
  gap: var(--peak-space-section);\r
}\r
\r
.peak-settings .peak-row {\r
  display: flex;\r
  flex-wrap: wrap;\r
  justify-content: space-between;\r
  align-items: center;\r
  gap: var(--peak-space-2) var(--peak-space-4);\r
  font-weight: var(--peak-weight-semibold);\r
  line-height: var(--peak-leading-tight);\r
}\r
\r
.peak-display-options, .peak-plan-fields {\r
  display: grid;\r
  gap: var(--peak-space-3) var(--peak-space-5);\r
  align-items: start;\r
}\r
.peak-settings .peak-policy-control .peak-row { font-size: .96rem; }\r
.peak-settings .peak-policy > strong,\r
.peak-settings .peak-local > strong {\r
  font-size: var(--peak-text-small);\r
  color: var(--peak-fg-muted);\r
  font-weight: 500;\r
}\r
\r
.peak-settings :is(.peak-policy-control,.peak-reminders) input[type=checkbox] {\r
  appearance: none;\r
  display: grid;\r
  align-items: center;\r
  flex-basis: 2.35rem;\r
  width: 2.35rem;\r
  height: 1.35rem;\r
  border: 0;\r
  padding: .18rem;\r
  border-radius: 1rem;\r
  background: #747981;\r
}\r
:is(.peak-policy-control,.peak-reminders) input[type=checkbox]::before {\r
  content: '';\r
  width: .99rem;\r
  height: .99rem;\r
  border-radius: 50%;\r
  background: white;\r
}\r
.peak-settings :is(.peak-policy-control,.peak-reminders) input:checked { background: #3269d7; }\r
:is(.peak-policy-control,.peak-reminders) input:checked::before { justify-self: end; }\r
@media (forced-colors: active) {\r
  .peak-settings :is(.peak-policy-control,.peak-reminders) input[type=checkbox] { appearance: auto; }\r
  :is(.peak-policy-control,.peak-reminders) input::before { display: none; }\r
}\r
\r
.peak-limit-edit {\r
  display: flex;\r
  flex-wrap: wrap;\r
  align-items: center;\r
  gap: .65rem 1.15rem;\r
}\r
.peak-limit-edit label { flex: 1 1 17rem; }\r
.peak-settings .peak-limit-edit .peak-actions { margin-top: 0; }\r
.peak-settings .peak-reminders label {\r
  justify-content: space-between;\r
  padding: .6rem 0;\r
  border-bottom: 1px solid var(--peak-rule);\r
  gap: .45rem;\r
  font-weight: 500;\r
  cursor: pointer;\r
}\r
.peak-settings .peak-reminders label span { flex: none; max-width: 100%; }\r
.peak-settings .peak-reminders {\r
  display: grid;\r
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));\r
  gap: 0 1.5rem;\r
  margin-block: .35rem;\r
}\r
\r
.peak-settings .peak-row > span {\r
  flex: 1 1 18ch;\r
  min-width: 0;\r
  text-align: start;\r
}\r
\r
.peak-settings small {\r
  display: block;\r
  max-width: var(--peak-measure);\r
  font-size: var(--peak-text-small);\r
  font-weight: var(--peak-weight-regular);\r
  line-height: var(--peak-leading-note);\r
  white-space: pre-line;\r
  color: var(--peak-fg-secondary);\r
}\r
\r
.peak-settings .peak-meta {\r
  color: var(--peak-fg-muted);\r
}\r
\r
.peak-settings .peak-callout {\r
  margin-top: var(--peak-space-1);\r
  padding: var(--peak-space-2) var(--peak-space-3);\r
\r
  background: var(--peak-surface-warn);\r
  color: var(--peak-fg);\r
  font-size: var(--peak-text-small);\r
  font-weight: var(--peak-weight-semibold);\r
  line-height: var(--peak-leading-note);\r
  white-space: pre-line;\r
}\r
\r
.peak-settings .peak-callout[data-tone="danger"] {\r
  background: var(--peak-surface-danger);\r
}\r
\r
.peak-settings .peak-inline-danger {\r
  color: var(--peak-tone-danger);\r
  font-weight: var(--peak-weight-semibold);\r
}\r
\r
.peak-settings .peak-balance {\r
  margin-top: var(--peak-space-1);\r
}\r
\r
.peak-settings .peak-balance[data-tone="danger"] {\r
  padding: var(--peak-space-2) var(--peak-space-3);\r
\r
  background: var(--peak-surface-danger);\r
}\r
\r
.peak-settings .peak-balance-status {\r
  color: var(--peak-fg);\r
  font-size: var(--peak-text-small);\r
  font-weight: var(--peak-weight-semibold);\r
}\r
\r
.peak-settings .peak-balance strong {\r
  color: var(--peak-fg);\r
  font-size: var(--peak-text-small);\r
  font-weight: var(--peak-weight-semibold);\r
  text-align: start;\r
}\r
\r
.peak-settings .peak-actions {\r
  display: flex;\r
  flex-wrap: wrap;\r
  justify-content: flex-start;\r
  align-items: center;\r
  gap: var(--peak-space-2);\r
  margin-top: var(--peak-space-1);\r
}\r
\r
.peak-settings .peak-list-head strong {\r
  color: var(--peak-fg);\r
  font-size: var(--peak-text-base);\r
  font-weight: var(--peak-weight-semibold);\r
}\r
\r
.peak-settings .peak-rate-wrap {\r
  display: grid;\r
  grid-template-columns: minmax(0, 1fr);\r
  gap: var(--peak-space-2);\r
}\r
\r
.peak-settings .peak-approval-list {\r
  padding: 0;\r
  list-style: none;\r
  margin-top: var(--peak-space-1);\r
}\r
\r
.peak-settings .peak-approval-list li {\r
  display: flex;\r
  flex-wrap: wrap;\r
  justify-content: space-between;\r
  align-items: center;\r
  gap: var(--peak-space-2) var(--peak-space-4);\r
  padding-block: var(--peak-space-3);\r
  border-top: 1px solid var(--peak-rule);\r
}\r
\r
.peak-settings .peak-approval-list li:last-child {\r
  padding-bottom: 0;\r
}\r
\r
.peak-settings .peak-approval-info {\r
  flex: 1 1 24ch;\r
  min-width: 0;\r
  display: grid;\r
  gap: var(--peak-space-1);\r
}\r
\r
.peak-settings .peak-approval-top {\r
  display: flex;\r
  flex-wrap: wrap;\r
  justify-content: space-between;\r
  align-items: center;\r
  gap: 0 var(--peak-space-3);\r
  font-weight: var(--peak-weight-semibold);\r
  line-height: var(--peak-leading-tight);\r
}\r
\r
.peak-settings .peak-approval-top .peak-num {\r
  font-size: var(--peak-text-small);\r
  font-weight: var(--peak-weight-medium);\r
  color: var(--peak-fg-secondary);\r
}\r
\r
.peak-settings .peak-session-id {\r
  display: block;\r
  font-size: var(--peak-text-code);\r
  color: inherit;\r
  white-space: normal;\r
  overflow-wrap: anywhere;\r
  background: none;\r
  padding: 0;\r
}\r
\r
.peak-settings .peak-confirm-row {\r
  display: flex;\r
  flex-wrap: wrap;\r
  align-items: center;\r
  gap: var(--peak-space-2) var(--peak-space-3);\r
  padding: var(--peak-space-3);\r
\r
  background: var(--peak-surface-danger);\r
  margin-top: var(--peak-space-1);\r
}\r
\r
.peak-settings .peak-confirm-row span {\r
  flex: 1 1 18ch;\r
  font-size: var(--peak-text-small);\r
  font-weight: var(--peak-weight-semibold);\r
}\r
\r
.peak-settings .peak-btn-danger {\r
  background: var(--peak-danger-bg);\r
  border-color: var(--peak-danger-bg);\r
  color: var(--peak-danger-fg);\r
}\r
\r
.peak-settings .peak-btn-danger:enabled:hover {\r
  background: var(--peak-danger-bg-hover);\r
  border-color: var(--peak-danger-bg-hover);\r
}\r
\r
.peak-settings .peak-plan-result {\r
  display: grid;\r
  gap: var(--peak-space-2);\r
  margin-top: var(--peak-space-3);\r
  overflow-wrap: anywhere;\r
  line-height: 1.6;\r
}\r
\r
.peak-settings .peak-plan-result .peak-kv strong { font-weight: 600; }\r
.peak-settings .peak-plan-result .peak-kv { align-items: baseline; }\r
.peak-settings .peak-plan-result small { margin-bottom: .3rem; }\r
\r
.peak-settings .peak-approval-list li > button { background: transparent; color: var(--peak-tone-danger); }\r
.peak-settings .peak-approval-list li > button:hover { background: var(--peak-surface-danger); }\r
.peak-settings .peak-group > strong:first-child:not(.peak-policy > strong, .peak-local > strong),\r
.peak-settings .peak-list-head strong { font-size: .96rem; font-weight: 650; }\r
\r
@container (min-width: 32rem) {\r
  .peak-settings .peak-header {\r
    grid-template-columns: auto 1fr;\r
    align-items: center;\r
    column-gap: 1rem;\r
  }\r
  .peak-settings .peak-languages {\r
    grid-area: 1 / 2;\r
    justify-content: end;\r
    margin-top: 0;\r
    column-gap: .85rem;\r
  }\r
  .peak-settings .peak-subtitle { grid-column: 1 / -1; }\r
  .peak-display-options { grid-template-columns: 1.4fr 1fr; }\r
  .peak-plan-fields { grid-template-columns: 1.1fr 1.35fr .85fr; gap: .75rem; }\r
  .peak-settings .peak-plan-fields .peak-row,\r
  .peak-settings .peak-display-options .peak-row {\r
    display: grid;\r
    grid-template-columns: minmax(0, 1fr);\r
    gap: .45rem;\r
    align-content: end;\r
    min-width: 0;\r
    height: 100%;\r
  }\r
  .peak-settings .peak-display-options { align-items: end; }\r
  .peak-settings .peak-mode { display: contents; }\r
  .peak-settings .peak-mode small { grid-column: 1 / -1; grid-row: 2; }\r
  .peak-settings .peak-plan-fields :is(select,input),\r
  .peak-settings .peak-display-options select {\r
    width: 100%;\r
    min-height: 2.25rem;\r
  }\r
}\r
@container (max-width: 31.99rem) {\r
  .peak-settings .peak-conditions small { grid-template-columns: minmax(0,1fr); }\r
  .peak-plan-fields, .peak-display-options, .peak-mode { grid-template-columns: minmax(0, 1fr); }\r
  .peak-settings .peak-display-options .peak-row, .peak-settings .peak-plan-fields .peak-row {\r
    display: grid;\r
    grid-template-columns: minmax(0,1fr);\r
    gap: .375rem;\r
  }\r
  .peak-settings .peak-display-options select, .peak-settings .peak-plan-fields :is(select,input) {\r
    width: 100%;\r
    min-height: 2.25rem;\r
  }\r
  .peak-settings .peak-plan-result .peak-kv { display: grid; gap: .15rem; }\r
  .peak-settings .peak-plan-result .peak-kv strong { text-align: start; }\r
  .peak-settings .peak-row > span { flex-basis: 12ch; }\r
  .peak-settings .peak-limit-edit .peak-actions { margin-inline-start: auto; }\r
}\r
\r
.peak-presets {\r
  display: flex;\r
  align-items: center;\r
  flex-wrap: wrap;\r
  gap: .4rem;\r
  padding-block: .4rem;\r
}\r
.peak-presets button[aria-current] {\r
  color: var(--peak-action);\r
  background: color-mix(in srgb, var(--peak-action) 14%, transparent);\r
  font-weight: 650;\r
}\r
.peak-presets .peak-primary { margin-inline-start: auto; }\r
.peak-settings .peak-scrub { padding: .7rem .25rem; }\r
.peak-scrub .peak-track { height: 1.1rem; margin: 1rem .5rem .5rem; }\r
.peak-track b { position: absolute; bottom: -.25rem; height: .28rem; background: var(--peak-action); }\r
.peak-settings .peak-scrub input[type=range] {\r
  display: block;\r
  width: 100%;\r
  height: 1.6rem;\r
  margin: 0;\r
  padding: 0;\r
  background: none;\r
  cursor: ew-resize;\r
  accent-color: var(--peak-action);\r
}\r
.peak-settings .peak-plan-result .peak-kv strong[data-fit=true],\r
.peak-settings .peak-use { color: var(--peak-calm); }\r
.peak-settings .peak-use { justify-self: end; }\r
.peak-settings .peak-balance meter::-webkit-meter-bar { background: var(--peak-rule); border: none; }\r
.peak-settings .peak-balance meter::-webkit-meter-optimum-value { background: var(--peak-calm); }\r
.peak-settings .peak-balance meter {\r
  width: 100%;\r
  height: 1.1rem;\r
  accent-color: var(--peak-calm);\r
}\r
.peak-mobile-day { display: none; }\r
@container (max-width: 29rem) {\r
  .peak-rates thead th:last-child, .peak-rates tbody td:last-child { display: none; }\r
  .peak-rates thead th:first-child { width: 32%; }\r
  .peak-rates thead th:nth-child(2) { width: 29%; }\r
  .peak-rates thead th:nth-child(3) { width: 39%; }\r
  .peak-mobile-day { display: grid; gap: .5rem; margin: .45rem 0; font-size: var(--peak-text-small); }\r
}\r
.peak-settings .peak-session-id span {\r
  font: var(--peak-text-small) var(--peak-font);\r
  color: var(--peak-fg-secondary);\r
}\r
@container (min-width: 40rem) {\r
  .peak-settings .peak-exceptions:has(.peak-limit):has(.peak-approval-list) {\r
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);\r
    align-items: start;\r
  }\r
}\r
@media (forced-colors: active) {\r
  .peak-track span, .peak-track b { background: Highlight; forced-color-adjust: none; }\r
  .peak-settings button { outline: 1px solid ButtonText; }\r
}\r
`;

// icon.svg
var icon_default = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">%0A  <rect width="64" height="64" rx="15" fill="%23211d29"/>%0A  <path d="M32 7 53 15v14c0 13-9 23-21 28C20 52 11 42 11 29V15Z" fill="%23fe766b"/>%0A  <circle cx="32" cy="30" r="15" fill="%23291f2e"/>%0A  <path d="M32 20v10l7 4" fill="none" stroke="%23fff4e6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>%0A</svg>%0A';

// src/client/Planner.tsx
var import_react4 = require("react");

// src/client/Timeline.tsx
var import_jsx_runtime = require("react/jsx-runtime");
var protectedRoutes = [
  { id: "deepseek", name: "DeepSeek", route: "deepseek-official" },
  { id: "alibaba", name: "Alibaba Cloud · Flash", route: "alibaba" },
  { id: "commandcode", name: "Command Code · Flash 1214", route: "commandcode" }
];
var routes = [
  ...protectedRoutes,
  ...references.map(({ id, name }) => ({ id, name, route: "reference" }))
];
function dailyPeaks(route, start, end) {
  const peaks = [];
  for (let time = start; time < end; ) {
    const slot = evaluateFor(route, time);
    if (slot.nextChange === null || slot.nextChange <= time) return null;
    const until = Math.min(slot.nextChange, end);
    if (slot.state === "peak") peaks.push({ time, until });
    time = until;
  }
  return peaks;
}
function Track({ day: day3, now, finish }) {
  const { start, end, peaks } = day3;
  const percent = (ms) => 100 * ms / (end - start) + "%";
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "peak-track", "aria-hidden": "true", children: [
    peaks.map(({ time, until }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: { left: percent(time - start), width: percent(until - time) } }, time)),
    now !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { style: { left: percent(now - start) } }),
    now !== void 0 && finish !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { style: {
      left: percent(now - start),
      width: percent(Math.min(finish, end) - now)
    } })
  ] });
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
  const initial2 = evaluateFor(route, start);
  let segment = initial2;
  let cursor2 = start;
  let firstPeak = null;
  let candidate = null;
  let overlap = 0;
  for (let step = 0; step < horizonDays * 4 + 2 && cursor2 < horizon; step++) {
    const next = segment.nextChange;
    if (segment.state === "unknown" || next === null || next <= cursor2) break;
    if (segment.state === "peak" && cursor2 < end) {
      firstPeak ??= cursor2;
      overlap += Math.min(end, next) - cursor2;
    }
    if (segment.state === "offPeak" && candidate === null && cursor2 + duration <= horizon && (timing === "completion" ? cursor2 + duration < next : cursor2 + duration <= next)) {
      candidate = cursor2;
    }
    cursor2 = next;
    if (cursor2 >= end && candidate !== null) break;
    segment = evaluateFor(route, cursor2);
  }
  return {
    timing,
    start,
    end,
    atStart: initial2.state,
    atEnd: evaluateFor(route, end).state,
    firstPeak,
    overlapMinutes: cursor2 >= end ? overlap / minute : null,
    candidate
  };
}

// src/client/Planner.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var maxInputYear = 9999;
function localInput(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
}
var Planner = (0, import_react4.memo)(function Planner2({ t, lang, provider, onProvider }) {
  const p = t.planner;
  const [{ start, exactStart }, setStart] = (0, import_react4.useState)(() => {
    const exactStart2 = Math.floor(Date.now() / 6e4) * 6e4;
    return { start: localInput(new Date(exactStart2)), exactStart: exactStart2 };
  });
  const [duration, setDuration] = (0, import_react4.useState)("90");
  const [previewRoute, setPreviewRoute] = (0, import_react4.useState)();
  const requested = previewRoute === provider.id;
  const [, refreshLocalTime] = (0, import_react4.useReducer)((tick) => tick + 1, 0);
  (0, import_react4.useEffect)(() => {
    function onVisibility() {
      if (!document.hidden) refreshLocalTime();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", refreshLocalTime);
    window.addEventListener("pageshow", refreshLocalTime);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", refreshLocalTime);
      window.removeEventListener("pageshow", refreshLocalTime);
    };
  }, []);
  const date = exactStart !== void 0 && localInput(new Date(exactStart)) === start ? new Date(exactStart) : new Date(start);
  const valid = Number.isFinite(date.getTime()) && date.getFullYear() <= maxInputYear && localInput(date) === start && /^\d+$/.test(duration) && Number(duration) >= 1 && Number(duration) <= maxMinutes;
  const startMs = date.getTime();
  const result = (0, import_react4.useMemo)(
    () => requested && valid ? planWork(provider.route, startMs, Number(duration)) : void 0,
    [requested, valid, provider.route, startMs, duration]
  );
  const midnight = new Date(startMs).setHours(0, 0, 0, 0);
  const tomorrow = new Date(midnight).setHours(24);
  const day3 = (0, import_react4.useMemo)(() => {
    const peaks = dailyPeaks(provider.route, midnight, tomorrow);
    return peaks && { start: midnight, end: tomorrow, peaks };
  }, [provider.route, midnight, tomorrow]);
  function move(ms) {
    setStart({ start: localInput(new Date(ms)), exactStart: ms });
    setPreviewRoute(provider.id);
  }
  const zone = result ? Intl.DateTimeFormat().resolvedOptions().timeZone : void 0;
  const time = (0, import_react4.useMemo)(() => localFormatter(lang, zone).format, [lang, zone]);
  const candidate = result?.candidate;
  const state = (s) => s === "peak" ? p.peak : s === "offPeak" ? p.offPeak : t.unknown;
  const at = (ms, s) => time(ms) + " · " + state(s);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("section", { className: "peak-group peak-planner", "aria-label": p.title, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { children: p.title }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "peak-plan-fields", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "peak-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: p.provider }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("select", { name: "peak-provider", value: provider.id, onChange: (e) => {
          const next = routes.find((item) => item.id === e.target.value);
          if (next) {
            onProvider(next);
            setPreviewRoute(void 0);
          }
        }, children: routes.map((item) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: item.id, children: item.name }, item.id)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "peak-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: p.start }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("input", { type: "datetime-local", name: "peak-start", value: start, onChange: (e) => {
          setStart({ start: e.target.value });
          setPreviewRoute(void 0);
        } })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "peak-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: p.duration }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("input", { type: "text", inputMode: "numeric", name: "peak-duration", value: duration, onChange: (e) => {
          setDuration(e.target.value);
          setPreviewRoute(void 0);
        } })
      ] })
    ] }),
    !valid && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("small", { role: "alert", children: p.invalid.replace("{max}", String(maxMinutes)) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "peak-presets", role: "group", "aria-label": p.duration, children: [
      [30, 60, 90, 120].map((n) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "button",
        {
          type: "button",
          "aria-current": duration === String(n) ? "true" : void 0,
          onClick: () => {
            setDuration(String(n));
            setPreviewRoute(provider.id);
          },
          children: t.period.replace("{n}", String(n))
        },
        n
      )),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "peak-primary", type: "button", disabled: !valid, onClick: () => {
        if (requested) refreshLocalTime();
        else if (valid) setPreviewRoute(provider.id);
      }, children: p.preview })
    ] }),
    result && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "peak-plan-result", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("small", { children: p[result.timing] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "peak-scrub", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "peak-kv", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t.ui.adjust }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("b", { children: time(result.start) })
        ] }),
        day3 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Track, { day: day3, now: result.start, finish: result.end }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "input",
          {
            type: "range",
            min: midnight,
            max: tomorrow - 6e4,
            step: 6e4,
            value: result.start,
            "aria-label": t.ui.adjust,
            "aria-valuetext": time(result.start),
            onChange: (e) => move(e.currentTarget.valueAsNumber)
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "peak-kv", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: p.start }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { children: at(result.start, result.atStart) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "peak-kv", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: p.finish }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { className: result.timing === "completion" && result.atEnd === "peak" ? "peak-inline-danger" : void 0, children: at(result.end, result.atEnd) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "peak-kv", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: p.first }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { children: result.firstPeak !== null ? time(result.firstPeak) : result.overlapMinutes === null ? t.unknown : p.none })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "peak-kv", role: "status", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: p.overlap }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { children: result.overlapMinutes ?? t.unknown })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "peak-kv", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: p.candidate }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { "data-fit": result.candidate !== null, children: result.candidate !== null ? time(result.candidate) : p.noFit.replace("{days}", String(horizonDays)) })
      ] }),
      candidate != null && candidate > result.start && new Date(candidate).getFullYear() <= maxInputYear && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "peak-use", onClick: () => move(candidate), children: t.ui.use })
    ] })
  ] });
});

// src/client/Rates.tsx
var import_react5 = require("react");
var import_jsx_runtime3 = require("react/jsx-runtime");
function DaySchedule({ now, day: day3, format }) {
  const { end, peaks } = day3;
  if (!peaks.length) return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "—" });
  const ranges = peaks.map(({ time, until }) => format.format(time) + "–" + (until === end ? "24:00" : format.format(until)));
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "peak-day", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Track, { day: day3, now }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "peak-ranges", children: ranges.map((range, i) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: range }, i)) })
  ] });
}
function Transition({ schedule: schedule2, rows, t, full, calendar }) {
  const { state, nextChange } = schedule2;
  if (nextChange === null) return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { rowSpan: rows, children: "—" });
  const expired = calendar && evaluatePeak(nextChange).state === "unknown";
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("td", { rowSpan: rows, className: "peak-transition", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("small", { children: state === "peak" ? t.end : expired ? t.expiry : t.start }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("time", { dateTime: new Date(nextChange).toISOString(), children: full.format(nextChange) })
  ] });
}
var Rates = (0, import_react5.memo)(function Rates2({ reading, t, lang, onPlan }) {
  const now = reading?.time ?? Date.now();
  const official2 = reading?.data ?? evaluatePeak(now);
  const cc = reading?.data.commandcode ?? weekdayPeak(now);
  const [refresh, tick] = (0, import_react5.useReducer)((n) => n + 1, 0);
  const offset2 = 8 * 36e5;
  const beijing = new Date(now + offset2);
  const year = beijing.getUTCFullYear();
  const boundary = Math.min(
    official2.nextChange ?? Infinity,
    cc.nextChange ?? Infinity,
    new Date(now).setHours(24, 0, 0, 0),
    beijing.setUTCHours(24, 0, 0, 0) - offset2
  );
  (0, import_react5.useEffect)(() => {
    if (reading) return;
    let timer;
    function sync2() {
      if (document.hidden) window.clearTimeout(timer);
      else tick();
    }
    if (!document.hidden && Number.isFinite(boundary)) {
      timer = window.setTimeout(tick, Math.max(1, boundary - Date.now()));
    }
    window.addEventListener("focus", tick);
    window.addEventListener("pageshow", tick);
    document.addEventListener("visibilitychange", sync2);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", tick);
      window.removeEventListener("pageshow", tick);
      document.removeEventListener("visibilitychange", sync2);
    };
  }, [reading, boundary, refresh]);
  const start = new Date(now).setHours(0, 0, 0, 0);
  const end = new Date(start).setHours(24);
  const [china, weekday] = (0, import_react5.useMemo)(() => [
    { start, end, peaks: dailyPeaks("deepseek-official", start, end) ?? [] },
    { start, end, peaks: dailyPeaks("commandcode", start, end) ?? [] }
  ], [start, end]);
  const same = cc.state === official2.state && cc.nextChange === official2.nextChange && china.peaks.length === weekday.peaks.length && china.peaks.every(({ time, until }, i) => time === weekday.peaks[i].time && until === weekday.peaks[i].until);
  const zone = reading?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [full, format] = (0, import_react5.useMemo)(() => [
    localFormatter(lang, zone),
    new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone })
  ], [lang, zone]);
  const shared = { t, full };
  const common = /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(DaySchedule, { now: reading?.time, day: china, format });
  const weekdays = same ? common : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(DaySchedule, { now: reading?.time, day: weekday, format });
  const names = "DeepSeek · Alibaba Cloud";
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "peak-rate-wrap", children: [
    !reading && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("strong", { role: "status", children: t.diagnosis.preview }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("table", { className: "peak-rates", "aria-label": t.ui.rates, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("tr", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { scope: "col", children: t.planner.provider }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { scope: "col", children: t.ui.price }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { scope: "col", children: t.ui.next }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { scope: "col", children: t.todayPeak })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("tbody", { children: protectedRoutes.map((provider, i) => {
        const { id } = provider;
        const isCC = id === "commandcode";
        const schedule2 = isCC ? cc : official2;
        const { state, reason } = schedule2;
        return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("tr", { "data-state": state, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("th", { scope: "row", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
            "button",
            {
              type: "button",
              title: t.ui.withProvider,
              "aria-label": provider.name + " · " + t.ui.withProvider,
              onClick: () => onPlan(provider),
              children: [
                provider.name.split(" · ")[0],
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { "aria-hidden": "true", children: " →" })
              ]
            }
          ) }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("td", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("strong", { children: t[state] }),
            (reason === "holiday" || reason === "weekend") && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("small", { children: t[reason] })
          ] }),
          i === 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Transition, { ...shared, schedule: official2, rows: same ? protectedRoutes.length : protectedRoutes.length - 1, calendar: true }),
          isCC && !same && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Transition, { ...shared, schedule: cc, rows: 1 }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("td", { children: state === "unknown" ? "—" : isCC ? weekdays : common })
        ] }, id);
      }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "peak-mobile-day", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("b", { children: t.todayPeak }),
      official2.state !== "unknown" && china.peaks.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
        !same && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("small", { children: names }),
        common
      ] }),
      !same && weekday.peaks.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("small", { children: "Command Code" }),
        weekdays
      ] }),
      !china.peaks.length && !weekday.peaks.length && (official2.state === "unknown" ? t.unknown : t.planner.none)
    ] }),
    reading && !reading.data.commandcode && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("small", { children: [
      "Command Code · ",
      t.diagnosis.unreported
    ] }),
    official2.state === "unknown" ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("p", { className: "peak-callout", "data-tone": "danger", role: "status", children: [
      names,
      " · ",
      t.expired
    ] }) : !calendarYears.includes(year + 1) && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("p", { className: "peak-callout", "data-tone": "warn", role: "status", children: [
      names,
      " · ",
      t.missing.replace("{year}", String(year + 1))
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "peak-conditions", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("small", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("b", { children: "Alibaba Cloud" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: t.alibabaSchedule })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("small", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("b", { children: "Command Code" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: t.commandCodeSchedule })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("small", { className: "peak-meta", children: t.coverage.replace("{years}", calendarYears.join(", ")) })
  ] });
}, (a, b) => {
  if (a.lang !== b.lang || a.t !== b.t || a.onPlan !== b.onPlan) return false;
  if (!a.reading || !b.reading) return a.reading === b.reading;
  return a.reading.zone === b.reading.zone && !!a.reading.data.commandcode === !!b.reading.data.commandcode && Math.floor(a.reading.time / 6e4) === Math.floor(b.reading.time / 6e4);
});

// src/client/Warning.tsx
var import_react11 = require("react");

// src/client/session.ts
var import_react6 = require("react");
var grants = /* @__PURE__ */ new WeakMap();
function lookup(data, sessionId) {
  let index = grants.get(data);
  if (!index) {
    index = /* @__PURE__ */ new Map();
    for (const grant of data.exceptions?.grants ?? []) index.set(grant.sessionId, { grant, once: false });
    for (const grant of data.exceptions?.once ?? []) index.set(grant.sessionId, { grant, once: true });
    grants.set(data, index);
  }
  return index.get(sessionId);
}
var inactive2 = () => () => {
};
var empty2 = () => null;
function useSession(clock, sessionId, route, model) {
  const select = (0, import_react6.useMemo)(() => {
    let last = null;
    let key2;
    let view = null;
    return () => {
      const reading = clock.get();
      if (last === reading) return view;
      last = reading;
      if (!reading || !route) {
        key2 = void 0;
        return view = null;
      }
      const { data, time, zone } = reading;
      const schedule2 = scheduleFor(data, route);
      const action = route === "reference" ? "unknown" : data.actions[route];
      const extra = action === "deny" ? data.exceptions : void 0;
      const entry = extra && lookup(data, sessionId);
      const held = entry?.grant.provider === route && entry.grant.model === model ? entry.grant : void 0;
      const single = entry?.once ? held : void 0;
      const quota = action === "deny" ? data.quota : void 0;
      const visible = held || quota?.remaining === 0 ? quota : void 0;
      const minute2 = held && quota?.remaining !== 0 ? Math.ceil((held.until - time) / 6e4) : Math.floor(time / 6e4);
      const next = JSON.stringify([
        zone,
        data.generation,
        data.revision,
        data.mode,
        action,
        schedule2?.state,
        schedule2?.reason,
        schedule2?.nextChange,
        minute2,
        !!extra,
        !!extra?.once,
        !!single,
        held?.until,
        visible?.limit,
        visible?.remaining,
        visible?.unavailable
      ]);
      if (next !== key2) {
        key2 = next;
        view = { reading, held, single };
      }
      return view;
    };
  }, [clock, sessionId, route, model]);
  return (0, import_react6.useSyncExternalStore)(route ? clock.subscribe : inactive2, select, empty2);
}

// src/client/lock.ts
var import_react7 = require("react");
var supported2 = /* @__PURE__ */ new WeakMap();
var owned = /* @__PURE__ */ new WeakSet();
function preservesIdentity(blocks) {
  const known = supported2.get(blocks);
  if (known !== void 0) return known;
  if (typeof blocks.forget !== "function" || typeof blocks.set !== "function" || typeof blocks.storeFor !== "function" || !globalThis.crypto?.getRandomValues) return false;
  const probe = "peak-guard-probe-" + crypto.getRandomValues(new Uint32Array(4)).join("-");
  const value = { reason: "Peak Guard" };
  let ok = false;
  try {
    try {
      const store = blocks.storeFor(probe);
      blocks.set(probe, value);
      ok = typeof store.subscribe === "function" && store.getSnapshot() === value && blocks.storeFor(probe).getSnapshot() === value;
    } finally {
      blocks.forget(probe);
    }
  } catch {
    ok = false;
  }
  supported2.set(blocks, ok);
  return ok;
}
function useComposerLock(blocks, id, reason) {
  const [status, setStatus] = (0, import_react7.useState)("inactive");
  (0, import_react7.useLayoutEffect)(() => {
    if (!reason) {
      setStatus("inactive");
      return;
    }
    if (!blocks || !preservesIdentity(blocks)) {
      setStatus("unsupported");
      return;
    }
    const store = blocks.storeFor(id);
    const mine = { reason };
    owned.add(mine);
    let writing = false;
    const sync2 = () => {
      if (writing) return;
      if (store.getSnapshot() === void 0) {
        writing = true;
        try {
          blocks.set(id, mine);
        } finally {
          writing = false;
        }
      }
      const current2 = store.getSnapshot();
      setStatus(current2 && owned.has(current2) ? "locked" : "external");
    };
    const unsubscribe = store.subscribe(sync2);
    sync2();
    return () => {
      unsubscribe();
      owned.delete(mine);
      if (store.getSnapshot() === mine && blocks.storeFor(id).getSnapshot() === mine) {
        blocks.set(id, void 0);
      }
    };
  }, [blocks, id, reason]);
  return reason ? status : "inactive";
}

// src/client/ExceptionControl.tsx
var import_react8 = require("react");

// src/client/clockLabel.ts
var cached;
function formatEnd(end, lang, zone) {
  if (!cached || cached.lang !== lang || cached.zone !== zone) {
    const formatter = new Intl.DateTimeFormat(lang, {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: zone
    });
    cached = { lang, zone, formatter };
  }
  return cached.formatter.format(end);
}

// src/client/ExceptionControl.tsx
var import_jsx_runtime4 = require("react/jsx-runtime");
function ExceptionControl({ clock, change, target, supportsOnce, allowed, time, now, zone, t, lang }) {
  const pinned = (0, import_react8.useRef)();
  const latest = () => clock.get()?.data.exceptions?.serial ?? target.serial;
  function open() {
    change.dismiss();
    pinned.current = latest();
    dialog.current?.showModal();
  }
  const dialog = (0, import_react8.useRef)(null);
  const [minutes, setMinutes] = (0, import_react8.useState)(supportsOnce ? "once" : timedMinutes[0]);
  const { busy } = change;
  const expires = typeof minutes === "number" && now !== void 0 ? formatEnd(grantExpiry(minutes, now, target.peakEnd), lang, zone) : time;
  const [scope, ...conditions] = (minutes === "once" ? t.onceConsent : t.consent).replace("{time}", time).split("\n");
  async function submit() {
    if (busy) return;
    await change.submit({ ...target, serial: allowed ? latest() : pinned.current ?? latest(), minutes: allowed ? 0 : minutes });
    dialog.current?.close();
  }
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "peak-exception", lang, onKeyDown: (e) => e.stopPropagation(), onClick: (e) => e.stopPropagation(), children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", disabled: busy, onClick: () => allowed ? void submit() : open(), children: allowed ? t.revoke : t.exception }),
    !allowed && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("dialog", { ref: dialog, "aria-label": t.exception, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "peak-dialog-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: t.exception }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "peak-dialog-target", children: [
          target.provider,
          " · ",
          target.model
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "peak-dialog-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: t.duration }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
          "select",
          {
            "aria-label": t.duration,
            disabled: busy,
            value: minutes,
            onChange: (e) => {
              const duration = approvalDurations.find((value) => String(value) === e.target.value);
              if (duration !== void 0) setMinutes(duration);
            },
            children: [
              supportsOnce && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "once", children: t.onceOption }),
              timedMinutes.map((n) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: n, children: t.period.replace("{n}", String(n)) }, n)),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "peak", children: t.untilEnd.replace("{time}", time) })
            ]
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "peak-decision", "aria-live": "polite", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { children: scope }),
        typeof minutes === "number" && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("b", { children: t.ui.estimate.replace("{time}", expires) })
      ] }),
      conditions.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("ul", { children: conditions.map((line, i) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("li", { children: line }, i)) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "peak-dialog-consent", children: t.planner[metered[target.provider].timing] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("footer", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", onClick: () => dialog.current?.close(), disabled: busy, children: t.cancel }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", disabled: busy, onClick: submit, children: minutes === "once" ? t.onceConfirm : t.confirm })
      ] })
    ] })
  ] });
}

// src/client/ChangeNotice.tsx
var import_jsx_runtime5 = require("react/jsx-runtime");
function ChangeNotice({ change, t }) {
  const { notice, busy, dismiss } = change;
  if (!notice) return null;
  const alert = !busy && notice !== "changeMatched";
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("small", { className: "peak-change-notice", role: alert ? "alert" : "status", children: [
    t[notice],
    !busy && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", onClick: dismiss, children: t.diagnosis.close })
  ] });
}

// src/client/Diagnosis.tsx
var import_react9 = require("react");
var import_jsx_runtime6 = require("react/jsx-runtime");
function explain({ selection, route, reading, t, lang, grant, once }) {
  const d = t.diagnosis;
  if (selection.pending || !selection.current?.model) return d.pending;
  if (!selection.routable) return d.unroutable;
  if (referenceFor(selection.current)) return d.reference;
  if (!route || route === "reference") return d.unmatched;
  if (!reading) return d.unconfirmed;
  const { data, zone } = reading;
  const action = data.actions[route];
  const schedule2 = scheduleFor(data, route);
  if (!action || !schedule2) return d.unreported;
  if (action === "bypass") return d.bypass;
  if (schedule2.state === "unknown") return t.expired;
  if (action === "unknown") return d.unconfirmed;
  const until = (time) => formatLocal(time, lang, zone);
  if (action === "deny") {
    if (grant) return (once ? t.onceAllowed : t.allowed).replace("{time}", until(grant.until));
    if (schedule2.nextChange === null) return d.unconfirmed;
    const reason = data.quota?.unavailable ? t.quotaError : data.quota?.remaining === 0 ? t.empty : "";
    return [t.denied.replace("{time}", until(schedule2.nextChange)), reason].filter(Boolean).join(" · ");
  }
  return schedule2.state === "peak" ? d.observe : d.offPeak;
}
function Diagnosis(props) {
  const [open, setOpen] = (0, import_react9.useState)(false);
  const dialog = (0, import_react9.useRef)(null);
  const { badge, selection, t, lang, locked, external, unsupported } = props;
  const d = t.diagnosis;
  const current2 = selection.current;
  const prefs = preferences();
  const ref = referenceFor(current2);
  const local = !prefs.enabled ? t.off : prefs.block ? t.block : t.warn;
  (0, import_react9.useLayoutEffect)(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
    "div",
    {
      className: "peak-exception peak-diagnosis",
      lang,
      onKeyDown: (event) => event.stopPropagation(),
      onClick: (event) => event.stopPropagation(),
      children: [
        badge ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { role: "status", lang, "data-peak-guard": badge.kind, title: badge.title, "aria-label": badge.description, children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
            "button",
            {
              type: "button",
              "aria-label": badge.label + " · " + d.title,
              "aria-haspopup": "dialog",
              onClick: () => setOpen(true),
              children: badge.label
            }
          ),
          badge.detail && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
            "· ",
            badge.detail
          ] })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          "input",
          {
            type: "button",
            value: t.meta.title,
            title: d.title,
            "aria-label": d.title,
            "aria-haspopup": "dialog",
            onClick: () => setOpen(true)
          }
        ),
        open && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("dialog", { className: "peak-session-report", ref: dialog, "aria-label": d.title, onClose: () => setOpen(false), children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "peak-dialog-head", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: d.title }) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { "aria-live": "polite", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "peak-decision", children: explain(props) }),
            current2 && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "peak-dialog-target", children: [
              current2.provider,
              " · ",
              current2.model
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { className: "peak-diagnosis-mode", children: [
              t.mode,
              " · ",
              local
            ] }),
            props.route && props.route !== "reference" && metered[props.route].timing === "completion" && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: "Alibaba Cloud" }),
              " · ",
              t.alibabaSchedule
            ] }),
            props.route && props.route !== "reference" && metered[props.route].timing === "unspecified" && props.reading?.data.actions[props.route] && props.reading.data.actions[props.route] !== "bypass" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { children: t.planner.unspecified }),
            ref && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { children: [
              ref.name,
              " · ",
              prefs.enabled && prefs[ref.id] ? d.referenceOn : t.off
            ] }),
            locked && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { children: t.lockBadge }),
            external && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { children: d.external }),
            unsupported && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { children: t.unsupported })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("input", { type: "button", value: d.close, onClick: () => dialog.current?.close() })
        ] })
      ]
    }
  );
}

// src/client/composer.css
var composer_default = `:is([data-peak-guard], .peak-exception) {\r
  --peak-font: 'Geist Sans', 'Noto Sans KR', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;\r
  --peak-text-badge: 0.75rem;\r
  --peak-text-dialog: 0.875rem;\r
  --peak-text-small: 0.8125rem;\r
  --peak-text-title: 1rem;\r
  --peak-weight-regular: 400;\r
  --peak-weight-medium: 500;\r
  --peak-weight-semibold: 600;\r
  --peak-weight-bold: 700;\r
  --peak-leading-tight: 1.4;\r
  --peak-leading-body: 1.6;\r
  --peak-space-1: 0.25rem;\r
  --peak-space-2: 0.5rem;\r
  --peak-space-3: 0.75rem;\r
  --peak-space-4: 1rem;\r
  --peak-space-5: 1.25rem;\r
  --peak-space-6: 1.5rem;\r
  --peak-control-pad-y: 0.375rem;\r
  --peak-control-pad-x: 0.75rem;\r
  --peak-radius: 0.25rem;\r
  --peak-dialog-radius: 0.375rem;\r
  --peak-dialog-width: min(32rem, 92vw);\r
  --peak-tone-danger: #c93b3f;\r
  --peak-surface-danger: color-mix(in srgb, var(--peak-tone-danger) 10%, transparent);\r
  --peak-control-bg: color-mix(in srgb, currentColor 7%, transparent);\r
  --peak-control-bg-hover: color-mix(in srgb, currentColor 13%, transparent);\r
  --peak-fg-secondary: color-mix(in srgb, currentColor 80%, transparent);\r
  --peak-backdrop: rgba(0, 0, 0, 0.45);\r
  --peak-danger-bg: #b83236;\r
  --peak-danger-bg-hover: #9f292d;\r
  --peak-danger-fg: #ffffff;\r
  --peak-focus-ring: color-mix(in srgb, currentColor 55%, transparent);\r
}\r
\r
[data-composer-card]:has([data-peak-guard="locked"]) {\r
  background-color: color-mix(in srgb, var(--dsw-specific-input-major) 87%, #df4343);\r
}\r
\r
[data-composer-card]:has([data-peak-guard="advance"]) {\r
  background-color: color-mix(in srgb, var(--dsw-specific-input-major) 91%, #eca32c);\r
}\r
\r
[data-composer-card]:has([data-peak-guard="official"]) {\r
  background-color: color-mix(in srgb, var(--dsw-specific-input-major) 91%, #ee5555);\r
}\r
\r
[data-peak-guard] {\r
  display: inline-flex;\r
  align-items: center;\r
  gap: 0 var(--peak-space-1);\r
  white-space: normal;\r
  flex-wrap: wrap;\r
  min-width: 0;\r
  overflow-wrap: anywhere;\r
  font-family: var(--peak-font);\r
  font-size: var(--peak-text-badge);\r
  line-height: var(--peak-leading-tight);\r
  font-variant-numeric: tabular-nums;\r
  font-weight: var(--peak-weight-semibold);\r
}\r
\r
[data-peak-guard] span {\r
  font-weight: var(--peak-weight-regular);\r
  color: var(--peak-fg-secondary);\r
}\r
\r
.peak-exception {\r
  display: inline-flex;\r
  align-items: center;\r
  gap: var(--peak-space-2);\r
  font-family: var(--peak-font);\r
}\r
\r
/* Windows native menus can inherit the label color without its surface. */\r
.peak-exception select {\r
  color-scheme: light;\r
}\r
\r
body[data-ds-dark-theme] .peak-exception select {\r
  color-scheme: dark;\r
}\r
\r
.peak-exception select option {\r
  background-color: Canvas;\r
  color: CanvasText;\r
}\r
\r
.peak-exception button,\r
.peak-exception select {\r
  box-sizing: border-box;\r
  cursor: pointer;\r
  font: inherit;\r
  font-size: var(--peak-text-badge);\r
  font-weight: var(--peak-weight-medium);\r
  padding: var(--peak-space-1) var(--peak-space-2);\r
  border: 0;\r
  border-radius: var(--peak-radius);\r
  color: inherit;\r
  background: var(--peak-control-bg);\r
  line-height: var(--peak-leading-tight);\r
  text-align: center;\r
  max-width: 100%;\r
}\r
\r
.peak-exception button {\r
  white-space: normal;\r
}\r
\r
.peak-exception button:enabled:hover,\r
.peak-exception select:enabled:hover {\r
  background: var(--peak-control-bg-hover);\r
}\r
\r
.peak-exception :is(button, select):focus-visible {\r
  outline: 2px solid var(--peak-focus-ring);\r
  outline-offset: 2px;\r
}\r
\r
.peak-exception :disabled {\r
  opacity: 0.5;\r
  cursor: not-allowed;\r
}\r
\r
.peak-exception dialog {\r
  margin: auto;\r
  padding: clamp(1rem, 4vw, var(--peak-space-6));\r
  max-height: 86dvh;\r
  overflow-y: auto;\r
  box-sizing: border-box;\r
  width: var(--peak-dialog-width);\r
  border: 0;\r
  border-radius: var(--peak-dialog-radius);\r
  box-shadow: none;\r
  line-height: var(--peak-leading-body);\r
  text-align: start;\r
  background: var(--dsw-specific-input-major, Canvas);\r
  color: inherit;\r
  white-space: normal;\r
  overflow-wrap: anywhere;\r
  font-size: var(--peak-text-dialog);\r
  text-wrap: pretty;\r
  font-variant-numeric: tabular-nums;\r
}\r
\r
.peak-exception dialog::backdrop {\r
  background: var(--peak-backdrop);\r
}\r
\r
.peak-exception .peak-dialog-head {\r
  display: grid;\r
  gap: var(--peak-space-1);\r
  padding-bottom: .7rem;\r
}\r
\r
.peak-exception .peak-dialog-head strong {\r
  font-size: var(--peak-text-title);\r
  font-weight: var(--peak-weight-bold);\r
  line-height: var(--peak-leading-tight);\r
}\r
\r
.peak-exception .peak-dialog-target {\r
  overflow-wrap: anywhere;\r
  line-height: 1.55;\r
  font-size: var(--peak-text-small);\r
  color: var(--peak-fg-secondary);\r
}\r
\r
.peak-exception .peak-dialog-consent {\r
  margin: var(--peak-space-4) 0;\r
  white-space: pre-line;\r
  color: var(--peak-fg-secondary);\r
  line-height: var(--peak-leading-body);\r
}\r
\r
.peak-exception .peak-dialog-row {\r
  display: flex;\r
  flex-wrap: wrap;\r
  justify-content: space-between;\r
  align-items: center;\r
  gap: var(--peak-space-2) var(--peak-space-4);\r
  padding-block: var(--peak-space-2);\r
\r
  font-weight: var(--peak-weight-semibold);\r
}\r
\r
.peak-exception .peak-dialog-row select {\r
  min-height: 2.25rem;\r
  font-size: var(--peak-text-small);\r
  padding: var(--peak-control-pad-y) var(--peak-control-pad-x);\r
  text-align: start;\r
}\r
\r
.peak-exception footer {\r
  display: flex;\r
  justify-content: flex-end;\r
  flex-wrap: wrap;\r
  gap: var(--peak-space-2);\r
  margin-top: var(--peak-space-5);\r
}\r
\r
.peak-exception dialog footer button {\r
  font-size: var(--peak-text-small);\r
  padding: var(--peak-space-2) var(--peak-space-3);\r
}\r
\r
.peak-exception footer button:last-child {\r
  background: var(--peak-danger-bg);\r
\r
  color: var(--peak-danger-fg);\r
}\r
\r
.peak-exception footer button:last-child:enabled:hover {\r
  background: var(--peak-danger-bg-hover);\r
}\r
\r
.peak-diagnosis [data-peak-guard] button {\r
  font: inherit;\r
  padding: 0;\r
  min-height: 1.85rem;\r
  background: transparent;\r
}\r
.peak-diagnosis [data-peak-guard] button:is(:hover, :focus-visible) {\r
  background: transparent;\r
  text-decoration: underline;\r
  text-underline-offset: .18em;\r
}\r
\r
.peak-diagnosis input[type="button"] {\r
  appearance: none;\r
  border: 0;\r
  padding: .3em .4em;\r
  background: transparent;\r
  color: inherit;\r
  cursor: pointer;\r
  font: inherit;\r
  font-size: var(--peak-text-small);\r
}\r
.peak-diagnosis input[type="button"]:hover { text-decoration: underline; }\r
.peak-diagnosis input[type="button"]:focus-visible {\r
  outline: 2px solid currentColor;\r
  outline-offset: 2px;\r
}\r
.peak-diagnosis dialog { text-align: start; }\r
.peak-diagnosis dialog p { margin: .65em 0; }\r
.peak-diagnosis dialog input[type="button"] {\r
  margin-top: .75em;\r
  display: block;\r
  margin-inline-start: auto;\r
  background: var(--peak-control-bg);\r
  border-radius: .35rem;\r
  padding: .6em 1.15em;\r
}\r
\r
.peak-exception:lang(ko) dialog { word-break: keep-all; }\r
.peak-exception footer button:first-child { background: transparent; }\r
.peak-exception .peak-dialog-row select { min-width: 0; }\r
@media (forced-colors: active) {\r
  .peak-exception button, .peak-exception dialog { outline: 1px solid ButtonText; }\r
}\r
\r
.peak-tools {\r
  display: inline-flex;\r
  gap: .25rem .55rem;\r
  align-items: center;\r
  flex-wrap: wrap;\r
  max-width: 100%;\r
  min-width: 0;\r
  vertical-align: middle;\r
}\r
.peak-tools .peak-exception { max-width: 100%; min-width: 0; }\r
.peak-tools [data-peak-guard] { line-height: 1.55; }\r
.peak-tools .peak-exception > button { min-height: 1.85rem; }\r
.peak-tools .peak-diagnosis > input { min-height: 1.85rem; }\r
.peak-tools [data-peak-guard=locked],\r
.peak-tools [data-peak-guard=official] { color: #a12533; }\r
body[data-ds-dark-theme] .peak-tools :is([data-peak-guard=locked],[data-peak-guard=official]) { color: #ffaaa3; }\r
.peak-exception dialog .peak-decision {\r
  background: var(--peak-control-bg);\r
  margin: .7rem 0;\r
  padding: .75rem .9rem;\r
  font-size: var(--peak-text-dialog);\r
  line-height: 1.6;\r
  font-weight: 600;\r
}\r
.peak-exception .peak-decision p { margin: 0; }\r
.peak-exception .peak-decision b { display: block; margin-top: .4rem; }\r
.peak-exception dialog ul { padding-inline-start: 1.25rem; margin: .9rem 0; }\r
.peak-exception dialog li { line-height: 1.6; margin-top: .3rem; }\r
.peak-exception .peak-dialog-consent,\r
.peak-session-report p:not(.peak-decision) { font-size: var(--peak-text-small); color: var(--peak-fg-secondary); }\r
.peak-session-report .peak-dialog-target { margin-block: 1.2rem .45rem; }\r
.peak-session-report p.peak-diagnosis-mode { font-weight: 600; }\r
@media (max-width: 26rem) {\r
  .peak-exception .peak-dialog-row select { width: 100%; }\r
  .peak-exception dialog footer button { flex: 1 1 auto; }\r
}\r
`;

// src/client/harness.ts
var import_react10 = require("react");
function useStore(store) {
  return (0, import_react10.useSyncExternalStore)((0, import_react10.useCallback)((cb) => store.subscribe(cb), [store]), () => store.getSnapshot());
}
function language(host) {
  const manual = preferences().language;
  if (manual) return manual;
  const { active, locales } = host.getLocale();
  const browser = resolveLanguage(navigator.language);
  const current2 = supportedLanguage(active);
  if (!current2) return "en";
  return current2 === "en" && !locales.some((l) => resolveLanguage(l.id) === browser) ? browser : current2;
}
function useTarget(host, sessionId) {
  const selection = useStore(host.modelDirectories.directoryFor(sessionId).store);
  return { selection, route: selected(selection, preferences()), model: selection.current?.model };
}
function optionalSlot(host, name, component) {
  try {
    host.slots.inject(name, () => {
      try {
        return host.slots.register({ name, id: "peak-guard" }, component);
      } catch {
        return () => {
        };
      }
    });
  } catch {
  }
}
function mountComposer(host, render) {
  function mount(scope) {
    optionalSlot(scope, "conversation.input.right", ({ sessionId }) => render(scope, sessionId));
  }
  if (host.inject) host.inject(["slots", "locale", "modelDirectories", "configForms", "conversation"], mount);
  else if (host.modelDirectories && host.configForms) mount(host);
}
function placeholder(host, sessionId, text) {
  try {
    return host.slots.register({
      name: "conversation.input.placeholder",
      select: (owner) => owner.sessionId === sessionId ? text : null
    }, ({ matched }) => matched);
  } catch {
  }
}

// src/client/Warning.tsx
var import_jsx_runtime7 = require("react/jsx-runtime");
var styles = /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("style", { children: composer_default + notice_default });
function Warning({ clock, host, sessionId, language: language2 }) {
  const { enabled, block, lead } = usePreferences();
  const { selection, route, model } = useTarget(host, sessionId);
  const session = useSession(clock, sessionId, route, model);
  const reading = session?.reading ?? null;
  const warning = warningAt(reading, route, enabled, lead);
  const target = warning?.action === "unknown" ? "schedule" : "official";
  const data = warning?.action === "deny" ? reading?.data : void 0;
  const extra = data?.exceptions;
  const quota = data?.quota;
  const stopped = quota?.remaining === 0;
  const { single, held } = session ?? {};
  const once = !stopped && single;
  const grant = stopped ? void 0 : held;
  const denied = warning?.action === "deny" && !grant;
  const lang = (0, import_react11.useSyncExternalStore)((0, import_react11.useCallback)((cb) => host.locale.subscribe(cb), [host]), language2);
  const t = translations[lang];
  const end = grant?.until ?? warning?.end ?? null;
  const time = end === null ? "" : formatEnd(end, lang, reading?.zone);
  const template = warning?.upcoming ? target === "official" ? t.advance : t.advanceSchedule : target === "official" ? t.official : t.schedule;
  const balance = quota?.unavailable ? t.quotaError : quota && (grant || stopped) && quota.remaining !== null ? t.balance.replace("{n}", String(quota.remaining)).replace("{max}", String(quota.limit)) : "";
  const reason = denied && block ? [t.locked.replace("{time}", time), balance].filter(Boolean).join(" · ") : "";
  const status = useComposerLock(host.conversation?.blocks, sessionId, reason);
  const locked = status === "locked";
  const prompt = once ? t.onceAllowed : grant ? t.allowed : denied ? t.denied : template;
  const text = locked ? reason : warning ? [prompt.replace("{time}", time), balance].filter(Boolean).join(" · ") + (status === "unsupported" ? " " + t.unsupported : "") : "";
  (0, import_react11.useEffect)(() => {
    if (!text || locked || status === "external") return;
    return placeholder(host, sessionId, text);
  }, [host, sessionId, text, locked, status]);
  const schedule2 = reading && route ? scheduleFor(reading.data, route) : void 0;
  const change = useChange(clock.changes, "session:" + sessionId);
  const unknown = route && route !== "reference" && (!reading || schedule2?.state === "unknown");
  const remaining = warning ? t.minutes.replace("{n}", String(grant && reading ? Math.ceil((grant.until - reading.time) / 6e4) : warning.minutes)) : "";
  const label = stopped ? quota?.unavailable ? t.paused : t.empty : once ? t.onceBadge : grant ? t.allowedBadge : locked ? t.lockBadge : denied ? t.deniedBadge : route === "reference" ? t.referenceBadge : warning?.upcoming ? t.soon : target === "official" ? "2×" : t.short;
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
    styles,
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "peak-tools", lang, role: "group", "aria-label": t.meta.title, children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ChangeNotice, { change, t }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        Diagnosis,
        {
          selection,
          route,
          reading,
          t,
          lang,
          grant,
          once: !!once,
          locked,
          external: status === "external",
          unsupported: status === "unsupported",
          badge: unknown ? {
            kind: "schedule",
            label: reading ? t.unknown : t.checking,
            title: reading ? t.expired : t.checking
          } : warning ? {
            kind: locked ? "locked" : warning.upcoming && target === "official" ? "advance" : target,
            label,
            title: text,
            description: text + " · " + remaining,
            detail: balance && !stopped ? balance : remaining
          } : void 0
        }
      ),
      !unknown && warning && data && extra && (!stopped || held) && sessionId && route && route !== "reference" && model && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        ExceptionControl,
        {
          clock,
          change,
          lang,
          supportsOnce: !!extra.once,
          now: reading?.time,
          zone: reading?.zone,
          t,
          allowed: !!held,
          time,
          target: {
            sessionId,
            provider: route,
            model,
            generation: data.generation,
            revision: data.revision,
            serial: extra.serial,
            peakEnd: warning.end
          }
        },
        JSON.stringify([sessionId, route, model, data.generation, data.revision, warning.end, held?.until, !!single])
      )
    ] })
  ] });
}

// src/client/QuotaControl.tsx
var import_jsx_runtime8 = require("react/jsx-runtime");
function QuotaControl({ change, data, quota, t, value, setValue }) {
  const { busy } = change;
  const nextLimit = Number(value);
  const valid = /^\d+$/.test(value) && Number.isSafeInteger(nextLimit);
  async function save() {
    if (busy || !valid || nextLimit === quota.next) return;
    await change.submit({
      generation: data.generation,
      revision: data.revision,
      quotaSerial: quota.serial,
      nextLimit
    });
  }
  if (quota.unavailable) return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "peak-group", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("small", { className: "peak-callout", "data-tone": "danger", role: "alert", children: t.quotaError }) });
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "peak-group peak-limit", children: [
    quotaWindow(data.issuedAt) && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "peak-kv peak-balance", "data-tone": quota.remaining === 0 ? "danger" : void 0, children: [
      quota.remaining === 0 && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "peak-balance-status", children: t.paused }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("strong", { children: quota.remaining === null ? t.unlimited : t.balance.replace("{n}", String(quota.remaining)).replace("{max}", String(quota.limit)) }),
      quota.limit > 0 && quota.remaining !== null && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
        "meter",
        {
          min: 0,
          max: quota.limit,
          value: quota.remaining,
          "aria-label": t.ui.access,
          "aria-valuetext": t.balance.replace("{n}", String(quota.remaining)).replace("{max}", String(quota.limit))
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "peak-limit-edit", children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("label", { className: "peak-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: t.quota }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
          "input",
          {
            type: "number",
            min: "0",
            step: "1",
            value,
            disabled: busy,
            onChange: (event) => setValue(event.target.value)
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "peak-actions", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", disabled: busy || !valid || nextLimit === quota.next, onClick: save, children: t.saveQuota }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("small", { children: t.quotaHint })
  ] });
}

// src/client/ApprovalList.tsx
var import_react12 = require("react");
var import_jsx_runtime9 = require("react/jsx-runtime");
function sameGrants(a = [], b = []) {
  return a === b || a.length === b.length && a.every((grant, i) => {
    const other = b[i];
    return grant === other || grant.sessionId === other.sessionId && grant.provider === other.provider && grant.model === other.model && grant.until === other.until;
  });
}
var ApprovalList = (0, import_react12.memo)(function ApprovalList2({ change, data, extra, peakEnd, t, lang, zone }) {
  const [confirm, setConfirm] = (0, import_react12.useState)();
  const { busy } = change;
  const { generation, revision } = data;
  const version = { generation, revision, peakEnd, serial: extra.serial };
  const key2 = JSON.stringify(version);
  const rows = [
    ...(extra.once ?? []).map((grant) => ({ grant, kind: t.onceOption })),
    ...extra.grants.map((grant) => ({ grant, kind: t.timed }))
  ].sort((a, b) => a.grant.until - b.grant.until);
  const time = new Intl.DateTimeFormat(lang, { timeZone: zone, hourCycle: "h23", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  async function revoke(grant) {
    if (busy || !grant && confirm !== key2) return;
    setConfirm(void 0);
    await change.submit(grant ? { ...version, sessionId: grant.sessionId, provider: grant.provider, model: grant.model, minutes: 0 } : { ...version, revokeAll: true });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("section", { className: "peak-group", "aria-label": t.approvals, children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "peak-kv peak-list-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("strong", { children: t.approvals }),
      rows.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "peak-num peak-count", children: rows.length })
    ] }),
    rows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("small", { className: "peak-meta", children: t.noApprovals }) : /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(import_jsx_runtime9.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("small", { children: [
        data.quota?.remaining === 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(import_jsx_runtime9.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("strong", { className: "peak-inline-danger", children: t.paused }),
          " · "
        ] }),
        t.revokeHint
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("ul", { className: "peak-approval-list", children: rows.map(({ grant, kind }) => /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("li", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "peak-approval-info", children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("code", { className: "peak-session-id", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { children: [
              t.ui.session,
              " · "
            ] }),
            grant.sessionId
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "peak-approval-top", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: kind }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("time", { className: "peak-num", dateTime: new Date(grant.until).toISOString(), children: t.expiresAt.replace("{time}", time.format(grant.until)) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("small", { className: "peak-meta", children: [
            grant.provider,
            " · ",
            grant.model
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          "button",
          {
            type: "button",
            disabled: busy,
            "aria-label": t.revoke + " · " + grant.sessionId,
            onClick: () => revoke(grant),
            children: t.revoke
          }
        )
      ] }, grant.sessionId)) }),
      data.revokeAll === true && rows.length > 1 && (confirm === key2 ? /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "peak-confirm-row", role: "group", "aria-label": t.revokeAll, children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { role: "status", children: t.confirmAll.replace("{n}", String(rows.length)) }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", onClick: () => setConfirm(void 0), children: t.cancel }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", className: "peak-btn-danger", disabled: busy, onClick: () => revoke(), children: t.revokeAll })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "peak-actions", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", disabled: busy, onClick: () => setConfirm(key2), children: t.revokeAll }) }))
    ] })
  ] });
}, (a, b) => a.t === b.t && a.lang === b.lang && a.zone === b.zone && a.peakEnd === b.peakEnd && a.change.busy === b.change.busy && a.change.submit === b.change.submit && a.data.generation === b.data.generation && a.data.revision === b.data.revision && a.data.revokeAll === b.data.revokeAll && a.data.quota?.remaining === 0 === (b.data.quota?.remaining === 0) && a.extra.serial === b.extra.serial && sameGrants(a.extra.grants, b.extra.grants) && sameGrants(a.extra.once, b.extra.once));

// src/client/Protection.tsx
var import_react13 = require("react");
var import_jsx_runtime10 = require("react/jsx-runtime");
function Protection({ host, t }) {
  const form = host.configForms?.get?.("peak-guard");
  return form ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Control, { form, t }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("small", { children: t.unavailable });
}
function Control({ form, t }) {
  const state = (0, import_react13.useSyncExternalStore)((0, import_react13.useCallback)((cb) => form.subscribe(cb), [form]), () => form.getSnapshot());
  const [pending2, setPending] = (0, import_react13.useState)(false);
  const [error, setError] = (0, import_react13.useState)(false);
  async function save(value) {
    setPending(true);
    setError(false);
    try {
      if (state.revision === void 0 || !await form.mutate([{
        op: "set",
        path: ["policy"],
        value: { schema: 1, mode: value ? "enforce" : "observe" }
      }], state.revision)) setError(true);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }
  if (state.status !== "ready" || state.value?.policy?.schema !== 1 || state.revision === void 0) {
    return state.status === "loading" ? null : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("small", { children: t.unavailable });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "peak-policy-control", children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "peak-row peak-row-check", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: t.protect }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
        "input",
        {
          type: "checkbox",
          name: "peak-guard-policy",
          checked: state.value.policy.mode === "enforce",
          disabled: !state.writable || pending2,
          onChange: (event) => void save(event.target.checked)
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("small", { children: t.protectionScope }),
    !state.writable && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("small", { className: "peak-meta", children: t.readOnly }),
    error && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("small", { className: "peak-callout", "data-tone": "danger", role: "alert", children: t.saveError })
  ] });
}

// src/client.tsx
var import_jsx_runtime11 = require("react/jsx-runtime");
var inject = ["slots", "locale", "configForms"];
var styles2 = /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("style", { children: settings_default + notice_default });
function Panel({ context, clock }) {
  const host = context.locale;
  const lang = (0, import_react14.useSyncExternalStore)((0, import_react14.useCallback)((cb) => host.subscribe(cb), [host]), () => language(host), () => language(host));
  const prefs = usePreferences();
  const t = translations[lang];
  const reading = useReading(clock);
  const [page, setPage] = (0, import_react14.useState)("rates");
  const [provider, setProvider] = (0, import_react14.useState)(routes[0]);
  const plannerLink = (0, import_react14.useRef)(null);
  const planWith = (0, import_react14.useCallback)((next) => {
    setProvider(next);
    setPage("plan");
    plannerLink.current?.focus();
  }, []);
  const quotaChange = useChange(clock.changes, "quota");
  const approvalChange = useChange(clock.changes, "approvals");
  const peakEnd = reading && quotaWindow(reading.time)?.end;
  const quota = reading?.data.quota;
  const [draft, setDraft] = (0, import_react14.useState)();
  if (reading && draft && (draft.generation !== reading.data.generation || draft.next !== quota?.next)) {
    setDraft(void 0);
  }
  const hasAccess = !!(quota || reading?.data.exceptions && peakEnd != null);
  const current2 = page === "access" && !hasAccess ? "rates" : page;
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("section", { lang, className: "peak-settings", children: [
    styles2,
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("header", { className: "peak-header", children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("h3", { children: t.meta.title }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("p", { className: "peak-subtitle", children: t.meta.description }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { role: "group", "aria-label": t.language, className: "peak-languages", children: ["auto", ...Object.keys(languages)].map((id) => {
        const selected2 = (prefs.language ?? "auto") === id;
        return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          "button",
          {
            type: "button",
            lang: id === "auto" ? lang : id === "zh" ? "zh-Hans" : id,
            "aria-pressed": selected2,
            onClick: () => setPreference({ language: id === "auto" ? void 0 : id }),
            children: id === "auto" ? t.auto : languages[id]
          },
          id
        );
      }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("nav", { className: "peak-navigation", "aria-label": t.meta.title, children: ["rates", "reminders", "access", "plan"].map((id) => id !== "access" || hasAccess ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
      "button",
      {
        type: "button",
        ref: id === "plan" ? plannerLink : void 0,
        "aria-current": current2 === id ? "page" : void 0,
        onClick: () => setPage(id),
        children: t.ui[id]
      },
      id
    ) : null) }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "peak-overview", hidden: current2 === "access" && !!reading, children: [
      reading ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("b", { children: reading.data.mode === "enforce" ? t.ui.on : t.ui.off }) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("b", { children: t.diagnosis.unconfirmed }),
      quota && (peakEnd || quota.unavailable) && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
        "button",
        {
          type: "button",
          onClick: () => setPage("access"),
          className: quota.unavailable || quota.remaining === 0 ? "peak-inline-danger" : void 0,
          children: [
            quota.unavailable ? t.paused : quota.remaining === null ? t.unlimited : t.balance.replace("{n}", String(quota.remaining)).replace("{max}", String(quota.limit)),
            " →"
          ]
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(ChangeNotice, { change: quotaChange, t }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(ChangeNotice, { change: approvalChange, t }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "peak-page", hidden: current2 !== "rates", children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Rates, { reading, lang, t, onPlan: planWith }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "peak-group peak-policy", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("strong", { children: t.diagnosis.profile }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Protection, { host: context, t })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "peak-page", hidden: current2 !== "reminders", children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "peak-group peak-local", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("strong", { children: t.diagnosis.address }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "peak-display-options", children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "peak-mode", children: [
            /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { className: "peak-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { children: t.mode }),
              /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
                "select",
                {
                  value: !prefs.enabled ? "off" : prefs.block ? "block" : "warn",
                  onChange: (e) => setPreference({ enabled: e.target.value !== "off", block: e.target.value === "block" }),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: "warn", children: t.warn }),
                    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: "block", children: t.block }),
                    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: "off", children: t.off })
                  ]
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("small", { children: t.scope })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { className: "peak-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { children: t.lead }),
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("select", { disabled: !prefs.enabled, value: prefs.lead, onChange: (e) => {
              const lead = leads.find((n) => String(n) === e.target.value);
              if (lead !== void 0) setPreference({ lead });
            }, children: leads.map((n) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: n, children: n ? t.before.replace("{n}", String(n)) : t.noLead }, n)) })
          ] })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "peak-group", role: "group", "aria-label": t.referenceTitle, children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("strong", { children: t.referenceTitle }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("small", { children: t.referenceHint }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: "peak-reminders", children: references.map(({ id, name }) => /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { className: "peak-row peak-row-check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { children: name }),
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
            "input",
            {
              type: "checkbox",
              "aria-label": name,
              checked: !!prefs[id],
              disabled: !prefs.enabled,
              onChange: (event) => setPreference({ [id]: event.target.checked })
            }
          )
        ] }, id)) })
      ] })
    ] }),
    hasAccess && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "peak-exceptions", hidden: current2 !== "access", children: [
      reading && quota && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
        QuotaControl,
        {
          change: quotaChange,
          data: reading.data,
          quota,
          t,
          value: draft?.value ?? String(quota.next),
          setValue: (value) => setDraft({ generation: reading.data.generation, next: quota.next, value })
        }
      ),
      reading?.data.exceptions && peakEnd != null && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
        ApprovalList,
        {
          change: approvalChange,
          zone: reading.zone,
          data: reading.data,
          extra: reading.data.exceptions,
          peakEnd,
          t,
          lang
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { hidden: current2 !== "plan", children: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Planner, { t, lang, hostZone: reading?.zone, provider, onProvider: setProvider }) }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("small", { hidden: !prefs.temporary && current2 !== "reminders", role: "status", className: prefs.temporary ? "peak-callout" : "peak-meta", "data-tone": prefs.temporary ? "warn" : void 0, children: prefs.temporary ? t.temporary : t.local })
  ] });
}
function apply(host) {
  const { slots, locale } = host;
  const clock = createClock(host);
  mountComposer(host, (scope, sessionId) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Warning, { clock, host: scope, sessionId, language: () => language(locale) }));
  optionalSlot(host, "settings.section.icon", ({ size }) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("img", { src: icon_default, alt: "", width: size, height: size }));
  slots.inject("settings.section", () => slots.register({
    name: "settings.section",
    id: "peak-guard",
    order: 40,
    label: () => translations[language(locale)].meta.title
  }, () => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Panel, { context: host, clock })));
}
;return module.exports}});
