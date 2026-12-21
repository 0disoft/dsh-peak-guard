# Peak Guard

[**English**](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md) · [한국어](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.ko.md) · [简体中文](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.zh.md) · [हिन्दी](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.hi.md) · [Español](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.es.md) · [Français](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.fr.md)

Peak Guard warns you when official DeepSeek API calls cost twice the off-peak rate. By default it warns you and lets calls through.

## Install

Choose **0disoft/dsh-peak-guard** in Plugin Market or run the command below for the web profile. If your profile sets `protectCalls`, [migrate the setting](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md) first.

```sh
dsh plugin --profile web add github:0disoft/dsh-peak-guard
```

For Desktop, replace `web` with `desktop`. Restart Harness and refresh your tabs.

## Peak hours

**09:00–12:00 and 14:00–18:00 on weekdays, Beijing time (UTC+8)**, wherever you are. Weekends, including make-up workdays, and Chinese holidays listed in the calendar are off-peak. The bundled calendar covers 2026 and 2027. Outside those years, calls pass through.

[DeepSeek API pricing](https://api-docs.deepseek.com/quick_start/pricing/)

## Settings → Peak Guard

Choose a language or automatic detection at the top of the page. You can ask for a reminder 5, 10 or 30 minutes before a peak.

- **Block peak model calls** — Stops new official model calls across the host profile. Calls already in progress continue. Resume work manually when the peak ends.
- **Lock on denial** — Locks the composer in this window only when the host confirms a block. Unlocking never sends your draft.

## Session exceptions

- **Allow this session** — Allow one call, 5, 15 or 30 minutes, or the rest of the peak for the selected session, provider and model. **One message can trigger several calls.** Approved calls still cost 2×.
- **Session approvals** — Review and revoke approvals across windows.
- **Shared call limit from next peak** — All sessions share the limit. It counts approved calls, not tokens or money. Set **0** for unlimited calls. Changes take effect next peak. Morning and afternoon have separate allowances.
