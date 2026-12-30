# Peak Guard

[**English**](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md) · [한국어](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.ko.md) · [简体中文](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.zh.md) · [हिन्दी](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.hi.md) · [Español](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.es.md) · [Français](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.fr.md)

DeepSeek Harness plugin (`@0disoft/dsh-peak-guard`) that tracks official DeepSeek API peak hours locally and optionally blocks new model calls during 2× billing windows. By default (`observe` mode), it displays warnings and allows calls through.

## Install

Select **0disoft/dsh-peak-guard** in Plugin Market, or install via CLI:

```sh
dsh plugin --profile web add github:0disoft/dsh-peak-guard
```

Before using the Desktop CLI, open Harness Desktop once to initialize its profile, then quit it completely. Replace `web` with `desktop` for the desktop profile. Restart Harness and refresh open tabs. Prebuilt bundles are included, so no build-script approval is required.

Profiles with a legacy `protectCalls` override must [migrate that setting](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md) before installing.

To uninstall:

```sh
dsh plugin --profile web remove @0disoft/dsh-peak-guard
```

Restart Harness after removal.

## Peak schedule and scope

- **Peak hours:** Monday–Friday, **09:00–12:00** and **14:00–18:00**, Beijing time (`UTC+8`).
- **DeepSeek API · Off-peak:** Weekends (including make-up workdays) and Chinese public holidays listed in `data/holidays/`.
- **DeepSeek API · Calendar coverage:** `2026` and `2027`. Outside those years, warnings and blocking are disabled and calls pass through.
- **Reference:** [DeepSeek API pricing](https://api-docs.deepseek.com/quick_start/pricing/).
- **Enforced routes:** `deepseek-official` and `deepseek-account` targeting `https://api.deepseek.com/anthropic`.
- **[Command Code · DeepSeek V4.1 Flash 1214](https://commandcode.ai/models/deepseek-v4-1-flash-1214)** — `commandcode` / `deepseek/deepseek-v4.1-flash`. Only this exact provider and model pair is protected on Command Code. The same weekday hours apply, including Chinese weekday holidays because no holiday exemption is published. Approvals share the profile quota.
- **[Alibaba Cloud Model Studio](https://www.alibabacloud.com/help/en/model-studio/model-pricing)** — Protected provider and model IDs · `alibaba`, `alibaba-cn` / `deepseek-v4.1-flash`, `deepseek-v4.1-flash-1214`, `deepseek-v4.1-flash-1017`. Alibaba Cloud Model Studio follows these hours for eligible Flash models. Billing uses response completion time. Calls already in progress may incur peak rates. Same Chinese holiday exclusions as DeepSeek.

### Optional schedule reminders · DeepSeek V4.1 Flash

Off by default. Enable providers separately in Settings → Peak Guard. Matching uses exact IDs, not display names. Use DeepSeek’s official schedule as a reference. These providers have no verified common surcharge. Reminders never lock input or block calls.

- [OpenCode Zen](https://opencode.ai/console/models) (`opencode`) · [Go](https://opencode.ai/docs/console/go/) (`opencode-go`)
- [OpenRouter](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214) (`openrouter`)
- [Vercel AI Gateway](https://vercel.com/ai-gateway/models/deepseek/deepseek-v4.1-flash-1214) (`vercel`)
- [DeepInfra](https://deepinfra.com/deepseek-ai/DeepSeek-V4.1-Flash-1214) (`deepinfra`)

[Protected provider and model IDs](https://github.com/0disoft/dsh-peak-guard/blob/main/src/shared/catalog.ts)

The shared call limit resets separately for each Beijing weekday window. It only counts approved calls on routes whose own pricing rules are active. The build reports calendar review dates and missing years.

## Settings

Open **Settings → Peak Guard**.

Select the status beside the composer (or **Peak Guard** when no status is shown) to check this session’s provider, model, host decision and local preferences. This view sends no message and grants no access. Settings group identical rates and transition times. A local preview cannot confirm host protection.
Offline, the local preview still compares Command Code with the Chinese holiday calendar. It cannot confirm whether calls will be blocked.

| Setting | Options | Default | Scope |
| --- | --- | --- | --- |
| **Language** | `Auto`, `한국어`, `EN`, `简体中文`, `हिन्दी`, `Español`, `Français` | `Auto` | Browser origin |
| **Composer protection** | `Warn`, `Lock on denial`, `Mute reminders` | `Warn` | Browser origin |
| **Advance notice** | `Off`, `5`, `10`, `30` min before peak | `Off` | Browser origin |
| **Block peak model calls** | On (`enforce`) / Off (`observe`) | Off (`observe`) | Host profile |

- **Block peak model calls** stops new calls on protected routes across the host profile, including subtasks and automations. In-flight calls continue; resume tasks manually after the peak ends. Rejection messages (`PEAK_GUARD_BLOCKED`) use the host runtime locale with the end time in UTC.
- **Lock on denial** locks the composer in the current window only when the host confirms a denial. Unlocking never auto-sends drafts. Browser preferences never enable profile-wide blocking.
- **Mute reminders** hides reminder badges without suppressing confirmed host denials.
- **Auto** follows the Harness locale, falls back to the browser language when Harness defaults to English without a matching language pack, and otherwise uses English.

## Plan a task

In Settings → Peak Guard, choose a provider, a local start time and 1–1,440 minutes. The preview shows the first peak overlap, total peak minutes and the earliest continuous off-peak slot within 14 days. It runs locally without scheduling a task, spending quota or changing approvals.

Overlap measures time only. For Alibaba Cloud, a response finishing exactly at the start of a peak is billed at the peak rate even with zero overlap. Reminder-only providers use the DeepSeek calendar for comparison.

## Session exceptions

Available in `enforce` mode during peak hours for an authenticated profile owner on a writable host.

- **Allow this session** — Permits the selected live session, provider, and model for **Next model call only** (`once`), `5`, `15`, or `30` minutes, or the remainder of the current peak.
  - Approved calls can still incur 2× rates. One message can trigger multiple calls.
  - Child sessions and requests with an auxiliary purpose remain blocked.
  - A single-use approval is consumed at stream handoff even if the request fails, and automatic retry is suppressed for that failure.
  - Grants live in host memory and clear on session disposal, model selection change, relevant policy or provider settings updates, or host restart.
- **Session approvals** — Lists active grants across windows and supports individual revocation or **Revoke all**.
- **Shared call limit from next peak** — Sets a profile-wide cap on exception stream handoffs per Beijing morning or afternoon peak (`0` = unlimited, default). Counts calls, not tokens or cost. Changes apply starting at the next peak. Once configured, state is stored in `<profile>/peak-guard/quota.json` with a checksum (no session IDs or prompts); storage errors or clock regressions pause exceptions while base blocking remains active.

If a reply is lost, Peak Guard checks the host without repeating the request. A missing one-call approval may already have been used. A different expiry cannot confirm a timed approval. Check the model and expiry before approving again.

## Configuration

Override the host policy in a profile's `cordis.patch.yml`:

```yaml
- id: peak-guard
  name: '@0disoft/dsh-peak-guard'
  config:
    policy: { schema: 1, mode: observe } # observe | enforce
```

Legacy `protectCalls` entries are rejected by the schema. See the [migration guide](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md) for conversion and rollback instructions.

## Development

```sh
npm run check   # TypeScript type check
npm run build   # Validate holiday calendars and rebuild dist/
npm test        # Run check, build, and Node test suite
```

Prebuilt bundles in `dist/` are committed alongside source changes. Holiday calendars reside in `data/holidays/<year>.json` and are validated during `npm run build` (`scripts/calendar.mjs`).

## License

`UNLICENSED`
