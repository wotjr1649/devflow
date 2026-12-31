<h1 align="center"><img src="docs/assets/banner.svg" alt="devflow" width="720"></h1>

<p align="center"><strong>일상적인 변경은 AI 에이전트에게 맡기고, 직접 지정한 위험 경로의 변경은 코드를 쓰기 전에 승인하세요.</strong><br>Windows, macOS, Linux의 Claude Code와 Codex에서 쓰는 개발 워크플로 플러그인입니다.</p>

<p align="center">
  <a href="https://github.com/wotjr1649/devflow/releases/latest"><img src="https://img.shields.io/github/v/release/wotjr1649/devflow" alt="최신 릴리스"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/wotjr1649/devflow" alt="라이선스"></a>
</p>

<p align="center"><a href="README.md">English</a> · <strong>한국어</strong></p>

## 왜 필요한가

AI 에이전트는 빠르게 고치지만, 추측으로 시작하거나 마이그레이션 파일을 여느 파일처럼 바꾸고 스스로 끝났다고 판단할 수 있습니다.
devflow는 모든 세션에 같은 짧은 작업 규칙을 전달하고, 실수의 대가가 큰 곳에서만 문서를 요구합니다.

| 공통 규칙이 없을 때 | devflow를 쓸 때 |
|---|---|
| 목표가 분명해지기 전에 수정을 시작할 수 있음 | 무엇이 되면 완료인지 먼저 정하고 수정·테스트 |
| 위험한 파일도 다른 파일처럼 변경 | 직접 지정한 경로는 코드 작성 전에 한 쪽짜리 계약을 승인 |
| 기본 브랜치에서 바로 수정될 수 있음 | 기본 브랜치의 파일 편집을 막고 작업 브랜치로 이동 |
| 작성자가 자기 작업을 판단 | PR마다 독립 리뷰 한 번 |

## 결과

devflow 없이 작업할 때와 비교한 측정은 아직 없습니다. 주 세션이 규칙을 얼마나 잘 지키는지만 측정합니다.

| 모델 | 통과한 동작 검사 | 검사한 버전 |
|---|---|---|
| Claude Opus 5.6 | 48개 중 48개 | 0.26.0 |
| Claude Sonnet 5.6 | 48개 중 47개 | 0.26.0 |
| GPT-6.2 Sol (Codex) | 36개 중 27개 | 0.24.0 |

마지막으로 기록된 전체 측정이므로 이후 버전의 결과는 다를 수 있습니다. 다른 검사와 측정하지 않은 항목은 [평가 결과](docs/specs/eval.md#models)에 있습니다.

## 설치

필요한 환경:

- PATH에 등록된 [Node.js](https://nodejs.org) 24 이상
- Claude Code 2.1.295 이상 또는 Codex 0.175.0 이상
- Windows에서는 `C:\Program Files\PowerShell\7\pwsh.exe`에 설치된 PowerShell 7. Claude Code는 Git Bash로도 됩니다. 없으면 오류
  표시 없이 규칙이 전달되지 않습니다

이 플러그인은 모든 세션에서 훅을 실행합니다. 그중 하나는 **모든** Git 저장소에서 `main`, `master`, `origin/HEAD`가 가리키는 브랜치와
detached HEAD의 파일 편집을 막습니다([제한](#제한)).

Claude Code:

```bash
claude plugin marketplace add wotjr1649/marketplace
claude plugin install devflow@wotjr1649
```

Codex(설치한 뒤 `/hooks`에서 훅 두 개를 검토하고 신뢰하세요):

```bash
codex plugin marketplace add wotjr1649/marketplace
codex plugin add devflow@wotjr1649
```

설치를 확인하려면 새 세션에서 이렇게 요청하세요.

```text
Quote the first line of the devflow core you got at session start. Read no files, and say none if there is none.
```

`devflow core`와 여덟 글자가 나오고, 설치한 버전의 [릴리스 노트](https://github.com/wotjr1649/devflow/releases)에 적힌 줄과 같아야
합니다. 다르면 [전달과 신뢰](docs/guide.md#delivery-and-trust)를 확인하세요.

## 처음 사용하기

평소처럼 변경을 요청하면 됩니다. 규칙은 이미 세션에 들어 있습니다. 저장소에 맞게 설정하려면 Claude Code에 아래 내용을
붙여 넣으세요(Codex에서는 `$devflow:devflow`로 시작합니다).

```text
/devflow:devflow Adopt devflow here.
```

에이전트가 에이전트 지침, Git 제외 규칙, 위험 경로로 지정할 만한 곳을 제안하고 승인을 기다립니다.

| 하고 싶은 일 | 요청 예시 |
|---|---|
| 위험한 변경 계획 | “CSV 내보내기 계약 초안을 써 줘.” |
| 변경 상태 확인 | “이 변경은 지금 어떤 상태이고 다음은 뭐야?” |
| PR 점검 | “아무것도 바꾸지 말고 PR이 준비됐는지 리뷰해 줘.” |
| 장애 조사 | “배포된 이 버전에서 오류가 급증한 원인을 진단해 줘. 읽기만 해.” |

## 작동 방식

![변경은 완료 기준 합의, 구현, 리뷰 한 번, 사용자가 요청한 병합 순서로 진행됩니다. 직접 지정한 경로를 바꾸거나 PR이 여러 개 필요하거나 계약을 요청한 경우에만 구현 전에 계약을 승인합니다.](docs/assets/flow.ko.svg)

PR 없이 하는 일반 변경은 구현과 테스트에서 끝납니다. Git이 없어도 쓸 수 있고 GitHub Issues는 선택 사항입니다.
워크플로는 진행 상황이나 세션 기록을 저장하지 않으며, 독립 스킬은 요청할 때만 기록을 남깁니다.

## 제한

- 승인은 에이전트에게 주는 지시이지 잠금장치가 아닙니다. 무엇을 병합할 수 있는지는 CI와 브랜치 보호가 결정합니다.
  `docs/risk-paths.txt`에 경로를 적기 전에는 승인이 필요한 경로가 없습니다.
- 편집 차단은 기본 브랜치에서 관리하는 메모나 dotfiles 저장소에도 적용되고, 셸로 쓰는 파일은 감지하지 못합니다. Node.js가 없으면
  모든 파일 편집을 막으며, 이 기능만 따로 끌 수는 없습니다.
- Codex에서는 업데이트할 때마다 훅을 다시 신뢰해야 합니다. 그 전에는 규칙이 전달되지 않고 패치가 막힐 수 있습니다.
- 모델: Claude Code 주 세션에는 Sonnet이나 Opus를 쓰세요. 지원 모델 전체는 [평가 계약](docs/specs/eval.md#models)에 있습니다.

[전체 요구 사항과 제한](docs/guide.md#prerequisites-and-limits)

## 문서

아래 문서는 영어로 되어 있습니다.

- [가이드](docs/guide.md): 승인, 다른 스킬, [도입과 CI](docs/guide.md#adopt-devflow-in-an-existing-project),
  [업데이트](docs/guide.md#update), [세션 표시줄](docs/guide.md#session-band-in-claude-code)
- [설계 결정](docs/design/current-decisions.md): 이렇게 만든 이유
- 명세: [워크플로](docs/specs/workflow.md) · [안전](docs/specs/safety.md) · [검사](docs/specs/checks.md) ·
  [스킬](docs/specs/skills.md) · [저장소](docs/specs/repository.md) · [패키징](docs/specs/packaging.md) ·
  [세션 표시줄](docs/specs/band.md)
- [로컬 개발](docs/development.md): 체크아웃 실행과 검증
- [데이터 처리와 이용 약관](docs/policies.md)

## 라이선스

[Apache-2.0](LICENSE)이며 [NOTICE](NOTICE)가 함께 있습니다. [SOURCES.md](SOURCES.md)에 적힌 외부 구성 요소는 각자의 라이선스를
따르고, 전문은 [LICENSES/](LICENSES/)에 있습니다.
