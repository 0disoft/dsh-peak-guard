# Peak Guard 0.6.0

Peak Guard shows [DeepSeek API peak hours](https://api-docs.deepseek.com/quick_start/pricing/) in the Harness composer. Open **Settings → Peak Guard** to see the schedule and next transition in local time. The plugin uses the device clock, bundled calendars, session model selection and the host's redacted settings mirror. It does not inspect messages or request credentials.

공식 API 주소를 확인하면 피크 시간에 입력창이 붉어지고 종료 시각과 남은 시간이 표시됩니다. **설정 → 피크 가드 → 입력창 보호 → 입력 금지**를 선택하면 피크 시간에 입력과 전송이 잠깁니다. 주소를 확인할 수 없으면 시간대만 안내합니다. 실행 중인 작업과 자동화는 계속될 수 있습니다.

## Model call protection

**Settings → Peak Guard → Block peak model calls** is off by default. This switch is stored in the current Harness host profile and affects everyone using it, even if they turn composer warnings off. The web and desktop profiles have independent settings. A read-only profile cannot change this setting.

At the start of each model stream the host checks its own clock and bundled calendar. For the built-in DeepSeek API and account routes it uses the connected deployment's destination check. This can confirm the official origin even when the browser sees no explicit URL. No credential lookup or network probe is needed. An unknown calendar, unresolved deployment, custom provider or different origin passes through.

During peak hours a protected stream ends before adapter dispatch with `PEAK_GUARD_BLOCKED` and the end time in UTC. Harness skips its built-in retry handler for that code. Resume manually after the peak. Running streams are left alone. This does not roll back tool actions, refund usage or pause and resume a job.

The same check covers subagents, scheduled jobs and background requests **only when they use the protected profile's llm/stream pipeline**. Other processes, direct HTTP calls, independent task schedulers and retries inside an already dispatched adapter are outside this control. A scheduler can still start another job.

**설정 → 피크 가드 → 피크 시간 모델 호출 차단**은 기본적으로 꺼져 있습니다. 켜면 해당 호스트 프로필의 모든 사용자에게 적용됩니다. 피크 시간에 공식 경로로 나가는 새 모델 호출을 중단하며, 중단된 작업은 직접 재개해야 합니다. 이미 전송된 요청은 계속 진행됩니다.

## Warning preferences

In **Settings → Peak Guard → Composer protection**, choose **Warn** (default), **Block input** or **Off**. The schedule stays available when warnings are off. Advance notice defaults to off. Choose 5, 10 or 30 minutes for an amber reminder before each confirmed peak. Advance notice never locks the editor. Unverified routes receive neutral schedule information only.

**Block input** uses the Harness composer block for each displayed session. It keeps the draft and attachments in the editor. The lock clears when the peak ends, you switch to another route or you disable blocking. Unlocking does not submit the draft. A block owned by Harness or another plugin takes precedence. If the registry cannot preserve block identity, Peak Guard falls back to warnings.

Preferences are stored in local storage for this Harness origin and shared by tabs on that origin. A different browser profile, desktop installation or web port can have separate settings. If storage is unavailable, changes apply in memory for the current window. No system notification permission is needed.

**설정 → 피크 가드**에서 입력창 경고를 끄거나 피크 시작 5·10·30분 전 알림을 선택할 수 있습니다. 공식 연결의 사전 알림은 노란색으로, 피크 시간은 붉은색으로 표시됩니다.

## Local installation

Build with Node 24 or newer and npm. Run `npm ci`, `npm test` and `npm pack` in this directory. Install the resulting archive from an absolute path. The example uses PowerShell.

```powershell
$archive = (Resolve-Path ./0disoft-dsh-peak-guard-0.6.0.tgz).Path
dsh plugin --profile web add "$archive"
```

Restart the web host. For Desktop, initialize it once and fully quit it before substituting `desktop` for `web`. To remove the plugin, run `dsh plugin --profile web remove @0disoft/dsh-peak-guard` for the corresponding profile and restart. Compatibility checks target Harness 0.3.0-rc.4.

## Compatibility and verification

The declared Harness version is **0.3.0-rc.4**. Settings remain available if the composer services cannot mount. Without the badge slot, composer protection stays inactive. If the placeholder slot changes, the badge still works. Missing styling support affects the tint only. The settings page shows calendar coverage, warns when the next year is missing, and reports when the current year is unsupported.

Run `npm test` with Node 24+, npm and tar available. It builds the plugin, checks calendar and compatibility regressions, packs a local archive and validates its files and localized metadata with the official market index parser. The test index stays in memory. It does not publish a package.

For an optional source comparison run `node scripts/check-harness.mjs <harness-checkout> [candidate-full-sha]`. The checkout must contain the release and candidate commits. The default comparison uses 22a53e17 and 9e7a0955. This checks source markers only. Confirm both web and desktop behavior before expanding the version range.

## Schedule and limits

Peak rates are twice the off-peak rates. Beijing weekdays use [09:00, 12:00) and [14:00, 18:00). Weekends including make-up workdays and published Chinese holidays are off-peak. The calendar uses the full published breaks for [2026](https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html) and [2027](https://www.gov.cn/zhengce/content/202611/content_7085101.htm). Outside these years the panel reports missing calendar coverage. Check DeepSeek for billing changes.

The browser bundle and the `./pricing` export share `src/shared/pricing.ts`. To add a year, record the source and inclusive ranges under `data/holidays`, register the file in the evaluator and extend the calendar tests.

## Composer behavior

- For a routable built-in DeepSeek account or API provider with an explicit official HTTPS base URL, the card turns light red during peak hours. The empty editor shows the local end time and a 2× badge remains while typing. Narrow windows shorten the badge. Hover for the full message.
- If the host omits the address, a launch environment override is possible. Even a default installation may therefore show only a neutral schedule reminder. A known custom address, another provider, no model, or a missing calendar suppresses warnings.
- Warnings yield to the host's workspace and steering prompts. The tint depends on the Harness card selector and CSS support for :has and color-mix. When the period ends, native styling and placeholders return without changing drafts.

Composer protection alone leaves running agents and previously queued work untouched. Enable model call protection separately to cover subsequent requests on supported routes.
