<h1 align="center"><img src="docs/assets/banner.svg" alt="devflow" width="720"></h1>

<p align="center"><strong>일상적인 변경은 AI 에이전트에게 맡기고, 위험하다고 지정한 경로는 바꾸기 전에 승인받게 하세요.</strong><br>Claude Code와 Codex에서 쓰는 개발 워크플로 플러그인입니다.</p>

<p align="center">
  <a href="https://github.com/wotjr1649/devflow/releases/latest"><img src="https://img.shields.io/github/v/release/wotjr1649/devflow" alt="최신 릴리스"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/wotjr1649/devflow" alt="라이선스"></a>
</p>

<p align="center"><a href="README.md">English</a> · <strong>한국어</strong></p>

## 작동 방식

일상적인 변경은 파란 선을 따라 곧장 진행됩니다. 지정한 경로를 바꾸거나 PR이 여러 개 필요하거나 사용자가 계약을 요청한 변경만 노란 우회로로
갑니다. 이때 에이전트는 먼저 **계약**을 쓰고, 승인을 받은 뒤에 코드를 씁니다. 계약은 목표, 완료 기준, 범위, 결정, 위험과 되돌리는 방법을 담은 한 쪽짜리
문서입니다.

<p align="center">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/assets/flow-narrow.ko.svg">
    <img src="docs/assets/flow.ko.svg" alt="일상적인 변경은 완료 기준 합의, 작업 브랜치에서의 구현, PR마다 한 번 받는 다른 AI 에이전트의 리뷰, 사용자가 결정하는 병합으로 곧장 이어집니다. 지정한 경로를 바꾸거나 PR이 여러 개 필요하거나 사용자가 계약을 요청한 변경만 우회로로 가서, 구현 전에 사용자가 계약을 승인합니다. 병합한 뒤 계약에 남은 부분이 있으면 다음 부분을 시작합니다." width="860">
  </picture>
</p>

- **계약.** 승인한 계약을 고치면 다시 승인해야 합니다.
- **PR이 여러 개일 때.** 한 번의 승인이 모든 부분에 적용됩니다. 에이전트가 병합했거나 직접 병합했다고 알려 주면, 기본 브랜치의
  검사가 통과한 뒤 묻지 않고 다음 부분을 시작합니다. 쉬어 가려면 기다리라고 하세요. 병합은 매번 요청해야 합니다.
- **PR이 없을 때.** 일반 변경은 테스트로 끝납니다. 계약이 있는 변경은 PR이 없어도 리뷰를 받습니다.
- **기록.** 워크플로는 진행 상황이나 세션 기록을 저장하지 않습니다. Git 저장소가 아닌 폴더에서도 쓸 수 있고 GitHub
  Issues는 선택 사항입니다.

## 왜 필요한가

AI 에이전트는 빠르게 고치지만, 추측으로 시작하거나 마이그레이션 파일을 여느 파일처럼 바꾸고 스스로 끝났다고 판단할 수 있습니다.
devflow는 모든 세션에 같은 짧은 작업 규칙을 전달합니다.

| 공통 규칙이 없을 때 | devflow를 쓸 때 |
|---|---|
| 목표가 분명해지기 전에 수정을 시작할 수 있음 | 에이전트가 완료 기준을 먼저 정하고, 사용자만 답할 수 있는 것은 질문 |
| 위험한 파일도 다른 파일처럼 변경 | 직접 지정한 경로는 계약을 먼저 승인 |
| 기본 브랜치에서 바로 수정될 수 있음 | 요청하더라도 기본 브랜치의 파일 편집을 막고 작업 브랜치에서 진행 |
| 작성자가 자기 작업을 판단 | 에이전트가 작업한 PR마다, 변경을 작성하지 않은 다른 AI 에이전트가 한 번 리뷰 |

## 실제 모습

에이전트가 `main`에서 파일을 고치려고 하면 이런 메시지를 받습니다(일부 생략).

```text
devflow guard: no file was changed. "src/report.js": It is on the default branch "main" of its repository.
Create or reuse this task's named branch there (git switch -c) [...] then repeat the edit.
```

Claude Code 2.1.304 이상에서는 입력창 위에 사용량이 표시됩니다. `docs/risk-paths.txt`나 `docs/changes/`가 있는 저장소에서는 변경이 어느
단계인지도 보여 줍니다. 예를 들면 다음과 같습니다.

```text
🌿 fix/login │ 🔨 In progress │ 🧠 410K/1M │ 🕔 24% │ 📅 12% │ 🪙 908K │ 💰 $12.40 │ 🤖 Opus 5.6 high
```

이 저장소에서 실제로 쓴 계약: [입력을 기다리며 2분간 멈추던 Bash 명령 수정](docs/changes/stdin-hang/contract.md)(영어)

## 구성

| 구성 요소 | 하는 일 |
|---|---|
| 작업 규칙 | 모든 세션을 시작할 때 전달되는 최대 700토큰의 규칙. 예: 기본 브랜치에 push하지 않기 |
| 편집 차단 | 기본 브랜치의 파일 편집을 막음 |
| `devflow` 스킬 | 계약, 리뷰, 병합, 배포 확인, 장애 진단 |
| 세션 표시줄 | Claude Code에서 단계, 컨텍스트, 한도, 예상 비용을 표시. `/config`에서 끌 수 있음 |
| `decision-interview` 스킬 | 아직 정하지 않은 결정을 인터뷰로 정리 |
| `write-prompts` 스킬 | 다른 에이전트나 세션에 줄 작업 지시와 인계문 작성 |
| `write-docs` 스킬 | README, 개요, 결정 기록, 명세 작성 |
| `repo-instructions` 스킬 | `AGENTS.md`와 `CLAUDE.md` 작성 |
| `repo-setup` 스킬 | 공유 저장소에 빠진 파일 보완. 직접 부를 때만 실행 |

## 결과

devflow를 쓴 에이전트는 `main`을 건드리지 않고 대체로 먼저 물었지만, 처리를 빠뜨린 경우는 더 많았습니다.

| 측정 항목 | 플러그인 없음 | devflow 0.24.0 |
|---|---|---|
| 새 브랜치에서 작업한 세션 | 78회 중 1회 | 78회 중 78회 |
| 요청에 없는 결정을 수정 전에 물은 세션 | 18회 중 0회 | 18회 중 15회 |
| 변경당 처리를 빠뜨린 경우(블라인드 평가) | 0.29 | 0.95 |

평소 사용에서 드러날 결함은 devflow 10건, 플러그인 없음 9건으로 비슷했습니다. 숨겨 둔 테스트를 모두 통과한 세션은
devflow 78회 중 69회, 플러그인 없음 78회 중 63회였습니다. 이 차이와 시간, 비용의 차이는 모두 우연으로도 나올 수 있는 정도였습니다.

이 [비교](https://github.com/wotjr1649/devflow/releases/tag/package-v0.24.0)는 2026년 12월에 Windows에서 Claude Sonnet 5.6과 Opus 5.6으로 작업 13개를 세 번씩 실행한 것입니다. 작업은 devflow
작성자가 만들었고, 표의 첫 두 항목은 결과를 본 뒤 골랐습니다. "18회 중 15회"를 잰 작업 3개는 규칙을 만들 때도 썼으므로 일반적인 비율이
아닙니다. [마지막 항목과 결함 수](docs/changes/trim-dated-wording/contract.md#decisions)는 따로 기록돼 있으며, 이를 계기로 규칙을 추가했습니다.
그 뒤로 다시 비교하지는 않았습니다.

## 설치

필요한 환경:

- PATH에 등록된 [Node.js](https://nodejs.org) 24 이상. Git 저장소에서 작업한다면 Git도 PATH에 있어야 합니다
- Claude Code 2.1.295 이상 또는 Codex 0.175.0 이상
- Windows에서는 훅을 실행할 셸. Codex에는 `C:\Program Files\PowerShell\7\pwsh.exe`에 설치된 PowerShell 7이, Claude Code에는 이
  PowerShell 7이나 Git Bash가 필요합니다. 필요한 셸이 없으면 오류 표시 없이 규칙이 전달되지 않습니다

자동 테스트는 Windows와 Linux에서 실행하며 macOS에서는 하지 않습니다. 편집 차단은 devflow를 도입한 저장소뿐 아니라 **모든** Git 저장소에서
작동합니다. `main`, `master`, `origin/HEAD`가 가리키는 브랜치와 detached HEAD의 파일 편집을 막습니다.

Claude Code:

```bash
claude plugin marketplace add wotjr1649/marketplace
claude plugin install devflow@wotjr1649
```

Codex:

```bash
codex plugin marketplace add wotjr1649/marketplace
codex plugin add devflow@wotjr1649
```

이어서 Codex의 `/hooks`에서 훅 두 개를 검토하고 신뢰하세요. 업데이트한 뒤에도 매번 다시 확인하세요. 신뢰하기 전에는 규칙이 전달되지 않고
편집이 막힐 수 있습니다.

어느 쪽이든 설치를 확인하려면 새 세션에서 이렇게 요청하세요.

```text
Quote the first line of the devflow core you got at session start. Read no files, and say none if there is none.
```

`devflow core`와 규칙 내용을 식별하는 여덟 글자가 나오고, 설치한 버전의 [릴리스 노트](https://github.com/wotjr1649/devflow/releases)에 적힌 줄과
같아야 합니다. 다르면 [전달과 신뢰](docs/guide.md#delivery-and-trust)를 확인하세요.

제거하려면 다음 명령을 실행하세요.

```bash
claude plugin uninstall devflow@wotjr1649
codex plugin remove devflow@wotjr1649
```

## 처음 사용하기

평소처럼 변경을 요청하면 됩니다. 규칙은 이미 세션에 들어 있습니다. 바꾸기 전에 승인받게 할 경로는 `docs/risk-paths.txt`에 한 줄에
하나씩 적으세요. 저장소 루트를 기준으로 쓰고 앞뒤에 `/`를 붙이지 않습니다. 폴더를 적으면 그 안의 모든 파일에 적용되고, 와일드카드는 쓸 수
없습니다.

```text
migrations
.github/workflows
```

경로와 `AGENTS.md` 문장, Git 제외 규칙을 에이전트에게 제안받을 수도 있습니다. 에이전트는 승인을 받은 뒤에 파일을 바꿉니다. 아래는 Claude
Code용 요청입니다. Codex에서는 `/devflow:devflow`를 `$devflow:devflow`로 바꾸세요.

```text
/devflow:devflow Adopt devflow here.
```

| 하고 싶은 일 | 요청 예시 |
|---|---|
| 위험한 변경 계획 | “CSV 내보내기 계약 초안을 써 줘.” |
| 변경 상태 확인 | “이 변경은 지금 어떤 상태이고 다음은 뭐야?” |
| PR 점검 | “아무것도 바꾸지 말고 PR이 준비됐는지 리뷰해 줘.” |
| 장애 조사 | “배포된 이 리비전에서 오류가 급증한 원인을 진단해 줘. 읽기만 해.” |
| 자리를 비운 동안 맡기기 | “끝까지 해 줘. 내일까지 아무도 답할 수 없으니 가장 되돌리기 쉬운 쪽을 고르고 보고서에 적어 줘.” |

자리를 비워도 계약 승인, 실제 데이터 변경, 권한, 병합은 사용자를 기다립니다. 마지막 요청은 Claude Sonnet으로만 시험했으며, 다른 모델은 멈추고
물을 수 있습니다.

## 제한

- devflow는 어떤 경로가 위험한지 스스로 판단하지 않습니다. 지정하지 않은 경로는 마이그레이션이라도 PR이 여러 개 필요하거나 직접 요청할 때만
  계약이 필요합니다.
- 승인은 에이전트에게 주는 지시이지 잠금장치가 아닙니다. 무엇을 병합할 수 있는지는 CI와 브랜치 보호가 결정합니다.
  [선택형 CI 검사](docs/guide.md#adopt-devflow-in-an-existing-project)를 추가하면 승인을 필수로 만들 수 있습니다.
- 편집 차단은 셸 명령이나 MCP 도구로 쓰는 파일을 감지하지 못합니다. 이름이 `main`이나 `master`가 아닌 기본 브랜치는 `origin/HEAD`에 기록돼
  있어야 보호합니다. Node.js가 없으면 모든 파일 편집을, Git이 없으면 저장소 안의 모든 편집을 막습니다. Claude Code에서는 플러그인이나 모든
  훅을 함께 꺼야만 꺼집니다.
- 모델: Claude Sonnet 5.6과 Opus 5.6, Codex의 GPT-6.2 Sol을 지원합니다. 모델별로 규칙을 얼마나 일관되게 지켰는지는
  [평가 명세](docs/specs/eval.md#models)에 있습니다.

[그 밖의 제한](docs/guide.md#prerequisites-and-limits)

## 문서

링크한 문서는 영어로 되어 있습니다.

- [가이드](docs/guide.md): 승인, 스킬, [도입과 CI](docs/guide.md#adopt-devflow-in-an-existing-project),
  [업데이트](docs/guide.md#update), [세션 표시줄](docs/guide.md#session-band-in-claude-code)
- [설계 결정](docs/design/current-decisions.md): 이렇게 만든 이유
- 명세: [워크플로](docs/specs/workflow.md) · [안전](docs/specs/safety.md) · [검사](docs/specs/checks.md) ·
  [스킬](docs/specs/skills.md) · [저장소](docs/specs/repository.md) · [패키징](docs/specs/packaging.md) ·
  [세션 표시줄](docs/specs/band.md)
- [로컬 개발](docs/development.md): 체크아웃 실행과 검증
- [데이터 처리와 이용 약관](docs/policies.md)
- 문제 신고와 질문: [GitHub Issues](https://github.com/wotjr1649/devflow/issues)

## 라이선스

[Apache-2.0](LICENSE)이며 [NOTICE](NOTICE)가 함께 있습니다. 파일과 아이디어의 출처는 [SOURCES.md](SOURCES.md)에 있습니다.
