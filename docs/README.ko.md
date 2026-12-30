# Peak Guard

[English](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md) · [**한국어**](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.ko.md) · [简体中文](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.zh.md) · [हिन्दी](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.hi.md) · [Español](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.es.md) · [Français](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.fr.md)

DeepSeek 공식 API의 피크 시간을 로컬에서 계산하고, 요금이 2배인 시간대에 신규 모델 호출을 선택적으로 차단하는 DeepSeek Harness 플러그인(`@0disoft/dsh-peak-guard`)입니다. 기본 모드(`observe`)에서는 경고만 표시하고 호출은 허용합니다.

## 설치

플러그인 마켓에서 **0disoft/dsh-peak-guard**를 선택하거나 CLI로 설치합니다.

```sh
dsh plugin --profile web add github:0disoft/dsh-peak-guard
```

Desktop에서 CLI로 설치하거나 삭제할 때는 먼저 앱을 한 번 열어 프로필을 초기화하고 완전히 종료하세요. 데스크톱 프로필은 `web`을 `desktop`으로 바꿉니다. 설치 후 Harness를 다시 시작하고 열려 있는 탭을 새로고침합니다. 사전 빌드 번들이 포함되어 있어 빌드 스크립트 승인이 필요하지 않습니다.

기존 설정에 레거시 `protectCalls` 항목이 있다면 설치 전에 [설정을 이전](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md)해야 합니다.

제거:

```sh
dsh plugin --profile web remove @0disoft/dsh-peak-guard
```

제거 후 Harness를 다시 시작합니다.

## 피크 시간 및 적용 범위

- **피크 시간:** 평일 **09:00–12:00**, **14:00–18:00** (베이징 시간 `UTC+8`, 한국 시간 `10:00–13:00`, `15:00–19:00`).
- **DeepSeek API · 비피크 시간:** 주말(대체 근무일 포함) 및 `data/holidays/`에 등록된 중국 공휴일.
- **DeepSeek API · 달력 범위:** `2026`, `2027`. 범위를 벗어나면 경고와 차단이 비활성화되며 호출이 통과됩니다.
- **참고:** [DeepSeek API 요금표](https://api-docs.deepseek.com/quick_start/pricing/).
- **적용 대상 라우트:** `https://api.deepseek.com/anthropic`을 대상으로 하는 `deepseek-official` 및 `deepseek-account`.
- **[Command Code · DeepSeek V4.1 Flash 1214](https://commandcode.ai/models/deepseek-v4-1-flash-1214)** — `commandcode` / `deepseek/deepseek-v4.1-flash`. 이 제공자와 모델 ID 조합에만 적용합니다. 한국 시간 월~금 10~13시와 15~19시입니다. 공휴일 예외가 명시되지 않아 중국 공휴일도 평일이면 적용합니다. 예외 호출 한도는 공식 경로와 공유합니다.
- **[Alibaba Cloud Model Studio](https://www.alibabacloud.com/help/en/model-studio/model-pricing)** — 차단 대상 제공자와 모델 ID · `alibaba`, `alibaba-cn` / `deepseek-v4.1-flash`, `deepseek-v4.1-flash-1214`, `deepseek-v4.1-flash-1017`. Alibaba Cloud Model Studio의 지원 대상 Flash 모델도 이 시간표를 따릅니다. 응답 종료 시점에 과금하므로 진행 중인 호출에도 할증이 붙을 수 있습니다. 중국 공휴일과 주말은 DeepSeek 공식 경로와 동일하게 제외합니다.

### 선택형 시간대 알림 · DeepSeek V4.1 Flash

기본값은 꺼짐입니다. 설정 → 피크 가드에서 공급자별로 켜세요. 표시 이름이 아닌 정확한 ID로 구분합니다. 아래 공급자는 공통 할증 시간표가 확인되지 않았습니다. 선택하면 DeepSeek 공식 시간표를 참고용으로만 표시합니다. 입력과 호출은 차단하지 않습니다.

- [OpenCode Zen](https://opencode.ai/console/models) (`opencode`) · [Go](https://opencode.ai/docs/console/go/) (`opencode-go`)
- [OpenRouter](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214) (`openrouter`)
- [Vercel AI Gateway](https://vercel.com/ai-gateway/models/deepseek/deepseek-v4.1-flash-1214) (`vercel`)
- [DeepInfra](https://deepinfra.com/deepseek-ai/DeepSeek-V4.1-Flash-1214) (`deepinfra`)

[차단 대상 제공자와 모델 ID](https://github.com/0disoft/dsh-peak-guard/blob/main/src/shared/catalog.ts)

공동 한도는 베이징 시간 기준 평일 오전·오후 피크마다 새로 적용됩니다. 공급자별 요금 규칙상 피크인 경로의 승인 호출만 차감합니다. 빌드 시 달력 검토일과 누락 연도를 표시합니다.

## 설정

**설정 → 피크 가드**를 엽니다.

입력창 옆 **호출 차단** 같은 상태 문구를 누르면 현재 세션의 공급자·모델, 호스트 판정과 입력창 설정을 확인할 수 있습니다. 상태 표시가 없으면 **피크 가드**를 누르세요. 조회만으로 메시지를 보내거나 호출을 승인하지 않습니다. 설정에서는 요금과 다음 전환 시각이 같은 경로를 묶어 표시합니다. 로컬 미리보기만으로는 보호 여부를 확인할 수 없습니다.
오프라인에서도 Command Code 일정과 중국 공휴일을 반영한 일정을 비교할 수 있습니다. 이때 실제 호출 차단 여부는 확인할 수 없습니다.

| 설정 | 선택값 | 기본값 | 적용 범위 |
| --- | --- | --- | --- |
| **언어** | `자동`, `한국어`, `EN`, `简体中文`, `हिन्दी`, `Español`, `Français` | `자동` | 브라우저 출처 |
| **입력창 보호** | `경고`, `차단 시 입력 잠금`, `선택 알림 끔` | `경고` | 브라우저 출처 |
| **사전 알림** | `끔`, 피크 시작 `5`, `10`, `30`분 전 | `끔` | 브라우저 출처 |
| **피크 시간 모델 호출 차단** | 켬(`enforce`) / 끔(`observe`) | 끔(`observe`) | 호스트 프로필 |

- **피크 시간 모델 호출 차단**은 하위 작업과 자동화를 포함해 호스트 프로필 전체의 보호 대상 모델의 신규 호출을 중단합니다. 이미 진행 중인 호출은 계속되며, 피크 종료 후 작업을 직접 재개해야 합니다. 차단 오류(`PEAK_GUARD_BLOCKED`)는 호스트 런타임 언어와 UTC 기준 종료 시각을 사용합니다.
- **차단 시 입력 잠금**은 호스트가 차단을 확인한 경우에만 현재 창의 입력창을 잠급니다. 잠금이 풀려도 초안은 자동 전송되지 않습니다. 브라우저 설정만으로 프로필 전체 차단이 켜지지는 않습니다.
- **선택 알림 끔**은 호스트의 차단 상태를 숨기지 않고 알림 배지만 숨깁니다.
- **자동**은 Harness 언어를 따르며, Harness가 일치하는 언어 팩 없이 영어로 동작할 때는 브라우저 언어로, 지원하지 않는 언어는 영어로 폴백합니다.

## 작업 시간 미리보기

설정 → 피크 가드에서 공급자, 현지 시작 시각, 예상 소요 시간(1~1,440분)을 입력하세요. 처음 피크와 겹치는 시각과 총 겹침 시간, 14일 안에 작업을 마칠 수 있는 가장 이른 연속 비피크 구간을 계산합니다. 기기에서만 계산하며 작업 예약, 한도 차감, 승인 변경은 없습니다.

겹친 시간만으로 청구액을 알 수 없습니다. Alibaba Cloud는 피크 시작 정각에 응답이 끝나면 겹친 시간이 0분이어도 피크 요금이 적용됩니다. 알림 전용 공급자는 DeepSeek 시간표로만 비교합니다.

## 세션별 예외

`enforce` 모드의 피크 시간 동안 쓰기 가능한 호스트의 인증된 프로필 소유자만 사용할 수 있습니다.

- **이 세션만 허용** — 선택한 활성 세션·제공자·모델에 대해 **다음 모델 호출 1건**(`once`), `5`·`15`·`30`분 또는 피크 종료 시점까지 허용합니다.
  - 허용된 호출에도 2배 요금이 적용될 수 있습니다. 메시지 하나로 여러 번 호출될 수 있습니다.
  - 하위 세션과 보조 목적 요청은 계속 차단됩니다.
  - 단발성 승인은 요청이 실패해도 스트림 전달 시점에 소모되며, 해당 실패의 자동 재시도가 억제됩니다.
  - 승인은 호스트 메모리에만 유지되며 세션 종료, 모델 변경, 관련 정책·제공자 설정 변경, 호스트 재시작 시 초기화됩니다.
- **세션별 예외** — 다른 창을 포함한 활성 예외 목록을 확인하고 개별 철회하거나 **전체 철회**할 수 있습니다.
- **다음 피크부터 적용할 공동 호출 한도** — 베이징 기준 오전·오후 피크마다 프로필 전체 세션이 공유하는 예외 호출(스트림 전달) 횟수 한도를 설정합니다(`0` = 무제한, 기본값). 토큰 수나 금액은 제한하지 않습니다. 변경 사항은 다음 피크부터 적용됩니다. 최초 설정 이후 `<profile>/peak-guard/quota.json`에 체크섬과 함께 저장되며(세션 ID·프롬프트 미저장), 저장소 오류나 시스템 시계 역행 시 기본 차단은 유지된 채 예외만 중지됩니다.

응답이 끊기면 같은 요청을 다시 보내지 않고 호스트 상태를 조회합니다. 목록에서 사라진 일회성 승인은 이미 사용됐을 수 있습니다. 요청한 기간과 만료 시각이 맞지 않는 시간제 승인은 미확인으로 표시합니다. 다시 승인하기 전에 대상 모델과 만료 시각을 확인하세요.

## 구성

프로필의 `cordis.patch.yml`에서 호스트 정책을 직접 재정의할 수 있습니다.

```yaml
- id: peak-guard
  name: '@0disoft/dsh-peak-guard'
  config:
    policy: { schema: 1, mode: observe } # observe | enforce
```

레거시 `protectCalls` 항목은 스키마에서 거부됩니다. 변환 및 롤백 절차는 [마이그레이션 안내](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md)를 참고하세요.

## 개발

```sh
npm run check   # TypeScript 타입 검사
npm run build   # 공휴일 달력 검증 및 dist/ 빌드
npm test        # check, build 및 Node 테스트 실행
```

소스 변경 시 사전 빌드 번들(`dist/`)도 함께 커밋합니다. 공휴일 달력은 `data/holidays/<year>.json`에 있으며 `npm run build` 과정에서 `scripts/calendar.mjs`로 검증합니다.

## 라이선스

`UNLICENSED`
