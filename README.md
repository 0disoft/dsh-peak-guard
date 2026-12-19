# Peak Guard 0.2.0

Peak Guard shows [DeepSeek API peak hours](https://api-docs.deepseek.com/quick_start/pricing/) in the Harness composer. Open **Settings → Peak Guard** to see the schedule and next transition in local time. The plugin uses the device clock, bundled calendars, session model selection and the host's redacted settings mirror. It does not inspect messages or request credentials.

공식 API 주소를 확인하면 피크 시간에 입력창이 붉어지고 종료 시각과 남은 시간이 표시됩니다. 주소가 확인되지 않으면 시간대만 안내합니다. 입력이나 API 호출을 차단하지 않습니다.

## Local installation

Build with Node 24 or newer and npm. Run `npm ci`, `npm test` and `npm pack` in this directory. Install the resulting archive from an absolute path. The example uses PowerShell.

```powershell
$archive = (Resolve-Path ./0disoft-dsh-peak-guard-0.2.0.tgz).Path
dsh plugin --profile web add "$archive"
```

Restart the web host. For Desktop, initialize it once and fully quit it before substituting `desktop` for `web`. To remove the plugin, run `dsh plugin --profile web remove @0disoft/dsh-peak-guard` for the corresponding profile and restart. Compatibility checks target Harness 0.3.0-rc.4.

## Schedule and limits

Peak rates are twice the off-peak rates. Beijing weekdays use [09:00, 12:00) and [14:00, 18:00). Weekends including make-up workdays and published Chinese holidays are off-peak. The calendar uses the full published breaks for [2026](https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html) and [2027](https://www.gov.cn/zhengce/content/202611/content_7085101.htm). Outside these years the panel reports missing calendar coverage. Check DeepSeek for billing changes.

The browser bundle and the `./pricing` export share `src/shared/pricing.ts`. To add a year, record the source and inclusive ranges under `data/holidays`, register the file in the evaluator and extend the calendar tests.

## Composer behavior

- For a routable built-in DeepSeek account or API provider with an explicit official HTTPS base URL, the card turns light red during peak hours. The empty editor shows the local end time and a 2× badge remains while typing. Narrow windows shorten the badge. Hover for the full message.
- If the host omits the address, a launch environment override is possible. Even a default installation may therefore show only a neutral schedule reminder. A known custom address, another provider, no model, or a missing calendar suppresses warnings.
- Warnings yield to the host's workspace and steering prompts. The tint depends on the Harness card selector and CSS support for :has and color-mix. When the period ends, native styling and placeholders return without changing drafts.

This version is advisory. It never blocks sending, stops agents or changes providers.
