# Peak Guard

[English](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md) · [한국어](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.ko.md) · [**简体中文**](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.zh.md) · [हिन्दी](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.hi.md) · [Español](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.es.md) · [Français](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.fr.md)

DeepSeek Harness 插件（`@0disoft/dsh-peak-guard`），用于在本地计算 DeepSeek 官方 API 高峰时段，并可选地在双倍计费时段阻止新的模型调用。默认模式为 `observe`，仅显示提醒并允许调用。

## 安装

在插件市场中选择 **0disoft/dsh-peak-guard**，或通过 CLI 安装：

```sh
dsh plugin --profile web add github:0disoft/dsh-peak-guard
```

在桌面端使用 CLI 前，请先打开一次 Harness Desktop 初始化配置，然后完全退出。 桌面版将 `web` 替换为 `desktop`。安装后重启 Harness 并刷新已打开的标签页。安装包已包含预构建产物，无需批准构建脚本。

如果配置中存在旧版 `protectCalls` 设置，请先按[迁移说明](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md)完成转换。

卸载：

```sh
dsh plugin --profile web remove @0disoft/dsh-peak-guard
```

卸载后重启 Harness。

## 高峰时段与适用范围

- **高峰时段：** 周一至周五 **09:00–12:00** 和 **14:00–18:00**（北京时间 `UTC+8`）。
- **DeepSeek API · 空闲时段：** 周末（含调休上班日）及 `data/holidays/` 中列出的中国法定节假日。
- **DeepSeek API · 日历范围：** `2026` 和 `2027`。超出覆盖年份时，提醒和拦截均停用，调用直接放行。
- **参考：** [DeepSeek API 价格](https://api-docs.deepseek.com/quick_start/pricing/)。
- **受控路由：** 指向 `https://api.deepseek.com/anthropic` 的 `deepseek-official` 和 `deepseek-account`。
- **[Command Code · DeepSeek V4.1 Flash 1214](https://commandcode.ai/models/deepseek-v4-1-flash-1214)** — `commandcode` / `deepseek/deepseek-v4.1-flash`. 仅匹配此提供商和模型 ID。按上述周一至周五的时段执行，未注明中国节假日例外，因此包括平日的节假日。例外调用与官方路由共享额度。
- **[Alibaba Cloud Model Studio](https://www.alibabacloud.com/help/en/model-studio/model-pricing)** — 受保护的服务商与模型 ID · `alibaba`, `alibaba-cn` / `deepseek-v4.1-flash`, `deepseek-v4.1-flash-1214`, `deepseek-v4.1-flash-1017`. 阿里云百炼适用的 Flash 模型也使用此时间表。按响应结束时间计费，进行中的调用可能按高峰价收费。 与 DeepSeek 官方相同，周末和中国法定节假日除外。

### 可选时段提醒 · DeepSeek V4.1 Flash

默认关闭。在设置 → 高峰守卫中按服务商开启。仅按 ID 精确匹配，不使用显示名称。 以下服务商未确认统一的高峰加价时段。仅参考 DeepSeek 官方时间表提醒，不锁定输入或拦截调用。

- [OpenCode Zen](https://opencode.ai/console/models) (`opencode`) · [Go](https://opencode.ai/docs/console/go/) (`opencode-go`)
- [OpenRouter](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214) (`openrouter`)
- [Vercel AI Gateway](https://vercel.com/ai-gateway/models/deepseek/deepseek-v4.1-flash-1214) (`vercel`)
- [DeepInfra](https://deepinfra.com/deepseek-ai/DeepSeek-V4.1-Flash-1214) (`deepinfra`)

[受保护的服务商与模型 ID](https://github.com/0disoft/dsh-peak-guard/blob/main/src/shared/catalog.ts)

共享调用上限按北京时间周一至周五的上午和下午时段分别重置。仅扣减按服务商规则处于高峰期的已批准调用。构建时会报告日历审核日期和缺失年份。

## 设置

打开 **设置 → 高峰守卫**。

点击输入框旁的状态文字（无状态时点击**高峰守卫**），查看当前会话的服务商、模型、主机判定和本地设置。查看不会发送消息或批准调用。设置会合并费率与切换时间相同的路由。本地预览无法确认主机保护状态。
离线时仍可比较 Command Code 和考虑中国节假日的时间表，但无法确认是否会拦截调用。

| 设置 | 选项 | 默认值 | 作用域 |
| --- | --- | --- | --- |
| **语言** | `自动`、`한국어`、`EN`、`简体中文`、`हिन्दी`、`Español`、`Français` | `自动` | 浏览器源 |
| **输入框保护** | `提醒`、`拦截时锁定输入`、`关闭可选提醒` | `提醒` | 浏览器源 |
| **提前提醒** | `关闭`、高峰前 `5`、`10`、`30` 分钟 | `关闭` | 浏览器源 |
| **高峰时段阻止模型调用** | 开启（`enforce`）/ 关闭（`observe`） | 关闭（`observe`） | 主机配置 |

- **高峰时段阻止模型调用**会拦截同一主机配置下的受保护模型的新调用，包括子任务和自动化。进行中的调用会继续执行，高峰结束后需手动恢复任务。拒绝消息（`PEAK_GUARD_BLOCKED`）使用主机运行时语言，并以 UTC 显示结束时间。
- **拦截时锁定输入**仅在主机确认拦截时锁定当前窗口的输入框。解锁后不会自动发送草稿。浏览器偏好设置不会开启配置级拦截。
- **关闭可选提醒**仅隐藏提醒标记，不会隐藏主机已确认的拦截状态。
- **自动**跟随 Harness 语言；当 Harness 因缺少对应语言包而默认使用英语时，回退到浏览器语言，不支持的语言回退到英语。

## 任务时间预览

在设置 → Peak Guard 中选择服务商、本地开始时间和时长（1–1,440 分钟）。预览显示首次与高峰重叠的时间、重叠总分钟数和未来 14 天内最早可用的连续非高峰时段。计算在本地完成，不会安排任务、消耗额度或更改授权。

重叠时间不能确定实际费用。阿里云响应即使仅在高峰开始时结束，重叠为零分钟，也按高峰计费。仅提供提醒的服务商使用 DeepSeek 时间表作参考。

## 会话例外

仅在 `enforce` 模式的高峰时段内，由可写主机上经认证的配置所有者操作。

- **仅允许此会话** — 允许选定的活动会话、服务商和模型执行**仅下一次模型调用**（`once`），或放行 `5`、`15`、`30` 分钟，或直到本次高峰结束。
  - 放行后的调用仍可能按双倍费率计费。一条消息可能触发多次调用。
  - 子会话和辅助用途请求仍会被拦截。
  - 单次许可在请求移交至流时消耗，即使调用失败也不会恢复，并抑制该次失败的自动重试。
  - 许可仅保存在主机内存中，会话销毁、模型切换、相关策略或服务商配置更新、或主机重启后清除。
- **会话许可** — 查看所有窗口中的有效许可，支持单项撤销或**全部撤销**。
- **下次高峰起的共享调用上限** — 按北京时间上午或下午高峰分别限制配置内所有会话共享的例外调用（流移交）次数（`0` = 不限，默认值）。不限制令牌数或费用。修改从下次高峰起生效。首次配置后，状态与校验和一并写入 `<profile>/peak-guard/quota.json`（不保存会话 ID 或提示词）；发生存储错误或时钟回退时，例外许可会暂停，基础拦截仍保持生效。

响应丢失时，插件只查询主机状态，不会重复提交。消失的单次授权可能已被使用。若到期时间不符，限时授权无法确认。请核对模型和到期时间后再授权。

## 配置

在配置文件的 `cordis.patch.yml` 中覆盖主机策略：

```yaml
- id: peak-guard
  name: '@0disoft/dsh-peak-guard'
  config:
    policy: { schema: 1, mode: observe } # observe | enforce
```

架构会拒绝旧版 `protectCalls` 字段。转换和回滚步骤请参阅[迁移说明](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md)。

## 开发

```sh
npm run check   # TypeScript 类型检查
npm run build   # 校验节假日日历并构建 dist/
npm test        # 执行 check、build 和 Node 测试套件
```

修改源码后需一并提交 `dist/` 中的预构建产物。节假日日历位于 `data/holidays/<year>.json`，在 `npm run build` 期间通过 `scripts/calendar.mjs` 校验。

## 许可证

`UNLICENSED`
