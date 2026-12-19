# Peak Guard 0.1.0

Open **Settings → Peak Guard** in DeepSeek Harness to see the [official DeepSeek API](https://api-docs.deepseek.com/quick_start/pricing/) token pricing period and the next transition in your local time. The panel uses the device clock and bundled calendars. It reads no messages, credentials, usage or provider configuration. The schedule may not apply to your selected model or gateway.

설정 → 피크 가드에서 공식 API 요금 시간대와 다음 전환 시각을 확인할 수 있습니다. 현재 버전은 입력이나 API 호출을 차단하지 않습니다.

## Local installation

Build with Node 24 or newer and npm. Run `npm ci`, `npm test` and `npm pack` in this directory. Install the resulting archive from an absolute path. The example uses PowerShell.

```powershell
$archive = (Resolve-Path ./0disoft-dsh-peak-guard-0.1.0.tgz).Path
dsh plugin --profile web add "$archive"
```

Restart the web host. For Desktop, initialize it once and fully quit it before substituting `desktop` for `web`. To remove the plugin, run `dsh plugin --profile web remove @0disoft/dsh-peak-guard` for the corresponding profile and restart. Compatibility checks target Harness 0.3.0-rc.4.

## Schedule and limits

Peak rates are twice the off-peak rates. Beijing weekdays use [09:00, 12:00) and [14:00, 18:00). Weekends including make-up workdays and published Chinese holidays are off-peak. The calendar uses the full published breaks for [2026](https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html) and [2027](https://www.gov.cn/zhengce/content/202611/content_7085101.htm). Outside these years the panel reports missing calendar coverage. Check DeepSeek for billing changes.

The browser bundle and the `./pricing` export share `src/shared/pricing.ts`. To add a year, record the source and inclusive ranges under `data/holidays`, register the file in the evaluator and extend the calendar tests.

## Planned behavior

- Give the chat composer a subtle red tint during peak hours and show when the higher rate ends in the placeholder.
- Optionally lock input and sending during peak hours. Preserve drafts and unlock automatically when rates drop.
- Follow the Beijing schedule and Chinese public holiday exceptions. Display times in the user's local time zone.

Composer warnings and locking are future work. Locking the composer alone would leave running agents and scheduled tasks active.
