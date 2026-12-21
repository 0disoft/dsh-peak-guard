# Peak Guard

[English](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md) · [한국어](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.ko.md) · [**简体中文**](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.zh.md) · [हिन्दी](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.hi.md) · [Español](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.es.md) · [Français](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.fr.md)

高峰守卫会在 DeepSeek 官方 API 费率达到非高峰时段的两倍时提醒你。默认只提醒，允许调用。

## 安装

在插件市场选择 **0disoft/dsh-peak-guard**，或为网页版运行以下命令。如果配置中已有 `protectCalls`，请先[迁移设置](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md)。

```sh
dsh plugin --profile web add github:0disoft/dsh-peak-guard
```

桌面版请将 `web` 替换为 `desktop`。安装后重启 Harness 并刷新已打开的标签页。

## 高峰时段

全球统一按**北京时间（UTC+8）周一至周五 09:00–12:00 和 14:00–18:00** 计算。周末（含调休上班日）及日历中列出的中国节假日均为非高峰时段。内置日历覆盖 2026 和 2027 年，其他年份不拦截调用。

[DeepSeek API 价格](https://api-docs.deepseek.com/quick_start/pricing/)

## 设置 → 高峰守卫

在页面顶部选择语言或启用自动检测。可在高峰开始前 5、10 或 30 分钟收到提醒。

- **高峰时段阻止模型调用** — 拦截同一主机配置下所有会话的新官方模型调用。已发出的调用会继续执行。高峰结束后请手动恢复任务。
- **拦截时锁定输入** — 仅在主机确认拦截时锁定当前窗口的输入框。解锁后不会自动发送草稿。

## 会话例外

- **仅允许此会话** — 可为选定的会话、服务商和模型放行一次，或放行 5、15、30 分钟，或直到本次高峰结束。**一条消息可能触发多次调用。** 放行后仍按两倍费率计费。
- **会话许可** — 查看或撤销各窗口中的许可。
- **下次高峰起的共享调用上限** — 所有会话共享放行次数上限，不限制令牌数或金额。**0 表示不限次数**。修改从下次高峰起生效，上午和下午分别计数。
