# Peak Guard

[English](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md) · [**한국어**](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.ko.md) · [简体中文](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.zh.md) · [हिन्दी](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.hi.md) · [Español](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.es.md) · [Français](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.fr.md)

피크 가드는 DeepSeek 공식 API 요금이 평소의 2배가 되는 시간을 알려줍니다. 기본 설정에서는 경고만 표시하고 호출은 허용합니다.

## 설치

플러그인 마켓에서 **0disoft/dsh-peak-guard**를 선택하거나 웹 프로필에서 아래 명령을 실행하세요. 기존 설정에 `protectCalls`가 있다면 먼저 [설정을 이전하세요](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md).

```sh
dsh plugin --profile web add github:0disoft/dsh-peak-guard
```

데스크톱에서는 `web`을 `desktop`으로 바꾸세요. 설치 후 하네스를 다시 시작하고 열려 있는 탭을 새로고침하세요.

## 피크 시간

어느 나라에서 사용하든 **베이징 시간(UTC+8) 기준 평일 09:00–12:00, 14:00–18:00**입니다. 한국 시간으로는 **10:00–13:00, 15:00–19:00**입니다. 대체 근무일을 포함한 주말과 달력에 등록된 중국 공휴일은 제외됩니다. 달력 범위인 2026~2027년을 벗어나면 호출을 차단하지 않습니다.

[DeepSeek API 요금표](https://api-docs.deepseek.com/quick_start/pricing/)

## 설정 → 피크 가드

화면 상단에서 언어를 직접 선택하거나 자동 감지를 켜세요. 피크 시작 5분, 10분, 30분 전에 미리 알림을 받을 수 있습니다.

- **피크 시간 모델 호출 차단** — 같은 호스트 프로필 전체에서 새로운 공식 모델 호출을 차단합니다. 이미 시작된 호출은 계속됩니다. 피크가 끝나면 작업을 직접 재개하세요.
- **차단 시 입력 잠금** — 호스트가 차단을 확인한 경우에만 현재 창의 입력란을 잠급니다. 잠금이 풀려도 초안은 자동 전송되지 않습니다.

## 세션별 예외

- **이 세션만 허용** — 선택한 세션·제공자·모델에 한해 한 번만 허용하거나 5분, 15분, 30분 또는 피크 종료까지 허용합니다. **메시지 하나로 여러 번 호출될 수 있습니다.** 허용한 호출에도 2배 요금이 적용됩니다.
- **세션별 예외** — 다른 창에서 승인한 예외도 확인하고 취소할 수 있습니다.
- **다음 피크부터 적용할 공동 호출 한도** — 같은 프로필의 모든 세션이 예외 호출 횟수를 공유합니다. 토큰 수나 금액에는 제한을 두지 않습니다. **0은 무제한**입니다. 변경한 한도는 다음 피크부터 적용되며 오전과 오후에 각각 새로 시작합니다.
