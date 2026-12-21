# Peak Guard 1.6.1

DeepSeek Harness · [DeepSeek API pricing](https://api-docs.deepseek.com/quick_start/pricing/) · 한국어, English, 简体中文, हिन्दी, Español, Français

**v1 changes the meaning of input locking.** In **Settings → Peak Guard**, the host profile controls model admission. The local composer can lock only when the host denies a call. Turning off reminders never hides a confirmed denial. Confirmed peak rates are twice off-peak rates.

**설정 → 피크 가드 → 피크 시간 모델 호출 차단**은 같은 호스트 프로필 전체에 적용됩니다. **차단 시 입력 잠금**은 현재 창에서 호스트의 거부가 확인될 때만 동작합니다. 이전 버전에서 입력만 잠갔다면 업데이트 후 입력이 잠기지 않습니다. 기존 동작이 필요하다면 0.6.0을 유지하세요.

## Language in 1.6

Choose **Auto** or a language at the top of **Settings → Peak Guard**. The setting applies immediately to this plugin's settings, warnings, locks and approval dialogs. It is saved for the current Harness address and shared with other windows at that address. Auto follows Harness and uses the browser language if Harness falls back to English without a matching language pack. Unsupported languages fall back to English.

The host may run tasks without a connected window. Its model rejection messages use the host runtime locale and show the deadline in UTC. Changing the plugin language leaves pricing windows, the host policy and other plugins unchanged.

## Upgrade from 0.6.0

Stop work and close the host, including tray windows. Keep the exact previous package. Review each profile separately. Do not install over an explicit legacy `protectCalls` override until it has been converted. A profile without this setting defaults to observe. The converter never writes browser preferences or changes other plugins' settings.

From a source checkout with Node 24+, npm and tar run `npm ci`, `npm test` and `npm pack`. The migration command is also in the tarball at `package/dist/migrate.cjs`. If using the archive alone, extract it into a new folder before running the converter.

```powershell
# Set this to the actual profile path. Repeat for desktop if installed.
$patch = Join-Path $env:DSH_HOME 'profiles/web/cordis.patch.yml'
node ./dist/migrate.cjs check $patch
# After reviewing the reported mode
node ./dist/migrate.cjs apply $patch
```

Use an explicit absolute path if DSH_HOME is unset. The tool updates only a single explicit peak-guard entry in a regular patch list. It maps false to observe and true to enforce, records the original mode beside the patch in `.peak-guard-v1.json`, checks for concurrent edits and preserves unrelated text. Mixed, invalid or duplicate settings stop conversion. If the profile has custom base configuration, check those overrides separately. Do not edit while the host is running.

## Install or update

GitHub and npm include prebuilt bundles. Neither installation requires build script approval. There is no pinned Harness version. The integration tests use 0.3.0-rc.4. After editing source, run `npm test` and commit the rebuilt files in `dist/` with the source.

```powershell
$archive = (Resolve-Path ./0disoft-dsh-peak-guard-1.6.1.tgz).Path
dsh plugin --profile web add "$archive"
```

Restart Harness and refresh all tabs. For Desktop, initialize the application once, quit fully and substitute `desktop` for `web`. Profiles are independent. Only clients supporting schema 1 should edit the policy. Check the displayed mode before resuming tasks.

**Rollback** — Stop the host again. For a migrated override run `node ./dist/migrate.cjs rollback $patch`, then install the saved 0.6.0 package using the same profile command. The converter refuses rollback without a matching receipt or after a mode change. When a policy was created after migration, review the change and restore the previous plugin configuration explicitly. The v0.6 browser key remains available; v1 edits do not propagate backwards. Previously submitted requests, tool actions and charges cannot be undone. To uninstall, use `dsh plugin --profile web remove @0disoft/dsh-peak-guard` and restart.

## Policy and scope

- The host schema is `policy: { schema: 1, mode: observe | enforce }`. Observe is the default. The previous whole-profile boolean is rejected. Settings writes use the revision of the displayed form and require host acceptance. A failed edit must be reviewed before retrying.
- The authenticated read-only GET route `./peak-guard/decision` returns protocol 1, host generation, settings revision, profile scope, mode, time, calendar state and reason, next transition, validity deadline and an action per built-in route. The client binds the relevant action to the current session's live selection. Ordinary GET requests contain no session details. During enforcement at peak, writable profile owners can also receive the optional `exceptions` projection with a serial and active session IDs, providers, models and expiry times.
- A window shares one clock and one in-flight projection across visible sessions. The projection lasts up to 60 seconds and expires at pricing boundaries. Settings changes, focus and reconnect refresh it. If missing, expired or incompatible, the client reports an unconfirmed policy and releases only its own lock. It cannot override the host. A local calendar preview is informational.
- The host rechecks the connected official origin and host time for every new stream. Unresolved routes, other providers and uncovered calendar years pass through. A denial emits `PEAK_GUARD_BLOCKED` before adapter dispatch. Built-in retry is suppressed for that code only. Already dispatched requests continue. Resume manually after the peak.
- The same rules cover subagents and automation only in the same protected stream pipeline. External HTTP requests, separate processes, independent schedulers and an adapter's internal retries are outside this control. There is no spending cap or automatic replay.

## Local display and calendar

The first load maps enabled, block and lead from `dsh-peak-guard.preferences.v1` to display, lockWhenDenied and lead in `dsh-peak-guard.preferences.v2`. The old key is left intact. Site storage is per origin. If unavailable, preferences apply to the current window only. A block from another plugin takes precedence. Unlocking never sends a draft automatically.

Choose warnings, lock on denial, or muted optional reminders. Advance notices (off, 5, 10 or 30 minutes) never block input. Amber indicates an upcoming peak, red a current peak. An unknown endpoint gets neutral guidance only. The host decides whether calls are blocked even when the composer or its slot is unavailable.

Beijing weekdays use [09:00, 12:00) and [14:00, 18:00). Weekends including make-up workdays and published Chinese breaks are off-peak. Calendar sources are the [2026 notice](https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html) and [2027 notice](https://www.gov.cn/zhengce/content/202611/content_7085101.htm). The public `./pricing` exports remain `calendarYears`, `evaluatePeak(now)` and `formatLocal(time, locale, timeZone?)`.

## Verification

`npm test` runs type checking, compilation, migration checks, offline Harness adapter tests, browser component tests and a local market index round-trip. It never publishes the package. `node scripts/check-harness.mjs <harness-checkout> [candidate-full-sha]` checks upstream source markers only. Validate the actual host and UI before expanding the supported version range.

## Manage approvals in 1.5

Open **Settings → Peak Guard → Session approvals** during peak enforcement to review this profile's pending single-use and timed approvals, even if the original composer is closed. Each entry shows the session ID, provider, model and local expiry. Entries are ordered by expiry. A listed approval is still subject to the shared quota and host checks.

Choose **Revoke** beside an entry. For two or more approvals, **Revoke all** asks for confirmation. If another window changes the list, review it again. Revocation stops future use in all windows on this host. It leaves in-flight calls, spent quota and protection settings untouched.

Only authenticated owners on writable profiles receive the list. Hosts supporting bulk revocation advertise `revokeAll: true` on the existing decision snapshot. The corresponding POST carries that flag, generation, revision, exception serial and peak end. The host checks the entire version before clearing both approval types in a single operation. Older hosts retain individual controls. No additional persistent data or migration is required.

## Session updates in 1.4

Visible composers share a single profile subscription. A change to one session's approval updates that composer. While a limit is active, the remaining count appears in Settings and on approved composers. Exhaustion or a storage error updates every affected composer. Dispatch and quota checks still run on the host for each call.

During enforcement, an owner's full protocol 1 snapshot can include `sequence`. Clients may send `X-Peak-Guard-Since: <generation>:<sequence>` on the next GET. The host keeps two projections and compares each reconstructed response to its full result. Unknown cursors and policy changes get a full snapshot. A mismatch disables deltas. On a broken patch the client discards the projection and retries one full read, without repeating any approval. Reconnects also start with a full read. Older clients and hosts use full responses. No configuration or stored quota migration is required to return to 1.3.

Run `npm test` for per-session React Profiler checks and a repeatable response-size comparison in `test/updates.test.mjs`. The comparison uses five runs of 30 reads at each session count, including an initial full response, a debit per step and a grant change every five steps. It measures uncompressed JSON bodies, excluding transport headers and compression.

## Shared peak limit in 1.3

In Settings → Peak Guard, enter the maximum exception calls per peak and save. **0 means unlimited** (default). Changes apply from the next Beijing peak. Enabling or editing the limit mid-peak never estimates prior calls or refills the current balance. Morning and afternoon peaks have separate allowances.

All sessions and both official routes on one Harness profile host share this limit. It counts stream handoffs under a timed or single-use approval, independently of tokens, charges or completion. Granting or revoking access spends nothing. When the balance reaches zero, new exception calls stop, including those covered by an existing grant. A pending approval does not reserve a slot. With active limited grants, visible windows check the balance every two seconds. Enforcement is synchronous on the host.

The optional owner projection adds `quota` with the current limit, remaining calls (null for unlimited), next limit and serial. Owner POSTs to the decision route include `generation`, `revision`, `quotaSerial` and `nextLimit`. The profile directory contains `peak-guard/quota.json` after opt-in. It stores a profile policy identifier, peak end, counts, next limit, serial and integrity checksum. No session IDs or messages are written. Updates flush a temporary file before replacing the record. Independent hosts are not coordinated.

If the clock moves into a previous window, or storage is inconsistent or fails, exceptions pause while base protection remains in force. Check the host clock and storage before restarting. Never delete the record to retry a failed approval. To downgrade, revoke all grants, stop the host and keep the quota directory unchanged. Version 1.2 ignores the limit, so leave exceptions disabled until upgrading again.

## One model call in 1.2

Choose **Allow this session → Next model call only → Allow one call**. The next eligible stream for the live session, provider and model consumes the approval at handoff. Rates remain 2×. One message can require several calls, and an automatic call without a distinct purpose can consume the approval first. Calls with an auxiliary purpose do not qualify. This is not a whole-turn cost guarantee.

An unused approval expires at peak end. Revoke before switching between timed and single-use access. Cancellation observed before handoff preserves the approval. Failure afterwards does not restore it or trigger the built-in agent retry. Consumption is synchronous on the host. Active windows refresh every two seconds while an approval is pending, so the display can briefly lag behind enforcement.

The optional `exceptions.once` array advertises support separately from timed grants. POST `minutes: "once"` uses the same generation, policy revision, peak boundary and serial checks. Replayed approvals with an old serial are rejected. Older clients see only timed grants. Before reverting to 1.1, revoke unused approvals and restart the host. No approval is converted to timed access.

## Timed session access

With peak protection enabled, choose **Allow this session** beside the blocked badge. Select and confirm 5, 15 or 30 minutes, or the remainder of this peak. The earlier of the chosen duration and peak end wins. **Multiple calls** in that live session on that provider and model may incur 2× rates, including follow-up calls. Use **Revoke** to stop new calls. Other sessions, child sessions and requests with an auxiliary purpose stay protected. The exception follows the session across windows. It is not a per-person limit within a shared session.

Only the authenticated Harness profile owner can change access on a writable host. The client POSTs the session ID, provider, model, duration, generation, revision, serial and peak end to the same route. No prompt or credential is included in the payload. The host checks the live session and selection, rejects stale changes, and rechecks every dispatch even when another window has an old display. Same-origin windows refresh via BroadcastChannel when available. Other displays may lag until focus or the next refresh.

Grants exist only in host memory. Session disposal, model selection changes, relevant policy or provider settings changes and host restart clear them. No schema migration from 1.0 is required. For rollback revoke access, stop the host, reinstall 1.0 and refresh clients. The profile policy remains intact. Older clients display the base profile decision only.
