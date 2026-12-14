<div align="center">

# Engram

**AI 에이전트와 일하며 배운 것을 그래프로 저장하고, 잊어 가는 뇌로 보여 줍니다.**

Neo4j의 내장형 그래프 데이터베이스 [Relate](https://relatedb.ai) 위에 만든 MCP 서버입니다.

<img src="docs/media/hero.gif" alt="천천히 도는 3D 뇌. 빛나는 점은 개념이고 선은 개념 사이의 연결이다." width="560">

[2분 데모 영상](docs/media/demo.mp4) · [English](README.md) · [빠른 시작](#빠른-시작) · [동작 방식](#동작-방식)

</div>

---

## 어떤 문제를 푸는가

AI 에이전트가 설명해 주면 그때는 이해한 것 같은데, 일주일 뒤 같은 질문을 다시 합니다. 에이전트 메모리
도구는 *에이전트를 위해* 사용자에 대한 사실을 기억할 뿐, **사용자가 지금 무엇을 기억하고 있는지**는
아무도 추적하지 않습니다.

Engram은 코딩 에이전트(Claude Code, Cursor 등 MCP를 지원하는 도구)에 연결하는 작은 서버입니다.

- 일하면서 만난 개념이 선수 관계와 함께 그래프의 노드로 **기록**됩니다.
- 에이전트가 대화 중에 **질문**하고, 직접 떠올렸을 때만 기억이 강해집니다.
- 복습하지 않으면 망각 곡선에 따라 **흐려집니다**.
- 에이전트는 설명하거나 작업을 시작하기 전에 **사용자가 이미 아는 것을 그래프에 묻습니다**.
- 그래프는 **3D 뇌**로 그려집니다. 분야마다 엽 하나, 개념마다 밝기 하나입니다.

자체적으로 모델을 호출하지 않아 API 키가 필요 없습니다. 언어 모델은 사용자의 에이전트이고, Engram은 기억입니다.

| 다른 에이전트 메모리 도구 | Engram |
|---|---|
| **에이전트**가 기억하는 것 | **사람**이 기억하는 것 |
| 사실을 저장하고 꺼낸다 | 지식이 흐려지고, 시험받고, 강화된다 |
| 무엇이 맞는지 모델이 정한다 | 모델은 작은 관찰만 보고하고, 기억 값은 서버가 계산한다 |

## 화면

### 1. 채점 기준으로 채점하는 질문

무엇을 물을지는 그래프가 고릅니다. 에이전트는 답을 읽기 *전에* 요점 2~4개를 정하고, 각 요점이 답에
있었는지만 표시합니다. 등급은 서버가 계산하므로 에이전트가 후하게 줄 수 없습니다. 아래에서 에이전트는
4점을 주장했지만 요점 3개 중 2개만 맞아 2점이 기록되고, 답에서 드러난 잘못된 믿음은 오개념으로 저장됩니다.

<img src="docs/media/quiz.gif" alt="에이전트가 저장된 질문을 하고, 요점 2개만 맞은 답과 완전한 답을 차례로 기록한다. 노드가 밝아진다." width="760">

### 2. 떠올리면 아래 개념도 강해지고, 연결이 결합한다

개념을 맞히면 선수 개념으로 부분 점수가 내려가고, 함께 떠올린 개념 사이의 연결이 자랍니다. 기준을
넘으면 연결이 **결합**합니다(흰 선).

<img src="docs/media/fuse.gif" alt="함께 한 번 더 떠올리자 연결이 기준을 넘어 두 개념이 결합한다." width="760">

### 3. 새 분야가 엽 하나를 차지한다

"방금 배운 로그인 보안 내용 기록해 줘." 내용(이름, 한 문장 정의, 선수 관계)은 에이전트가 정하고,
저장 방식(id, 중복 처리, 기억 값, 어느 엽에 둘지)은 서버가 정합니다. 새 개념은 떠올리기 전까지 흐립니다.

<img src="docs/media/new-domain.png" alt="네 번째 분야 Security가 후두엽에 켜진 뇌." width="760">

### 4. 설명하기 전에 사용자가 아는 것을 먼저 묻는다

`recall_context`는 개념과 메모를 검색한 뒤, 찾은 개념에서 그래프를 따라갑니다. 아래에 깔린 약한 선수
개념, 결합된 개념, 다른 프로젝트에서 남긴 메모를 모읍니다.

<img src="docs/media/context-captioned.png" alt="오른쪽 도구 호출 목록에 recall_context가 개념별 수준을 돌려준 것이 보인다." width="760">

### 5. 뇌를 공유하는 허브

스냅숏을 게시하면 갤러리에 올라갑니다. 허브는 모든 뇌에 걸쳐 개념 이름 하나당 노드 하나를 두는 별도의
Relate 그래프라서, 뇌 하나로는 답할 수 없는 질문에 답합니다. *RAG를 아는 사람은 누구이고, 그다음에 무엇을 배웠나?*

<img src="docs/media/hub.gif" alt="작은 3D 뇌들이 놓인 갤러리. rag를 입력하면 아는 뇌만 남고, 하나를 누르면 열린다." width="720">

## 빠른 시작

Node.js 20 이상이 필요합니다. CI는 Windows와 Linux에서 돕니다.

```bash
git clone https://github.com/jomin4/hackathon-relate.git
cd hackathon-relate
npm install        # 3D 화면도 함께 빌드합니다
npm run view       # 예시 뇌를 제공합니다. http://localhost:4319 를 여세요
```

`npm install` 중 `koffi`, `esbuild`의 설치 스크립트가 실행되지 않았다는 경고는 무시해도 됩니다.

예시 뇌는 [`data/brain.rl`](data/brain.rl) 파일입니다. MCP 도구가 부르는 것과 같은 함수로 모의 학습자의
8주 학습을 재생해 만들었습니다. 실제 뇌처럼 날이 지날수록 흐려지며, `npm run replay`로 오늘 기준으로 다시 만듭니다.

### 에이전트에 연결하기

```bash
cp .mcp.json.example .mcp.json     # Claude Code가 폴더를 열 때 읽습니다
```

내 뇌는 `data/my-brain.local.rl`에서 빈 상태로 시작합니다(커밋되지 않음). 그다음은 말로 하면 됩니다.

| 이렇게 말하면 | 에이전트가 부르는 도구 |
|---|---|
| "X에 대해 배운 것 기록해 줘" | `remember` |
| "퀴즈 내 줘" | `next_question`, `record_answer`, `find_gap` |
| "내 뇌 보여 줘" | `open_brain` |
| "백엔드 공부할 경로 줘" | `add_curriculum` (`backend`, `ai`, `frontend`) |
| "오늘 배운 것 정리해 줘" | `summarize_session` |
| "내 뇌 공유해 줘" | `publish_brain` |

### 선택: 훅 (요청하지 않아도 동작하게)

```bash
npm run hooks -- install    # 이 프로젝트만. `--user`는 모든 프로젝트, `uninstall`로 제거
```

- **세션 시작**: 흐려지는 개념, 연속 일수, 열린 오개념을 에이전트에 알려 주고 2분 복습을 제안하게 합니다.
- **종료 시**: 많이 설명했는데 기록한 것이 없으면 새로 배운 것을 기록하라고 한 번 요청합니다.

### 선택: 허브

```bash
npm run hub                 # http://localhost:4400/hub, 예시 뇌 9개로 시작
```

공개 배포 방법은 [docs/deploy-render.md](docs/deploy-render.md)에 있습니다.

## 동작 방식

### 구조

```mermaid
flowchart TB
  subgraph local["내 PC"]
    agent["에이전트"]
    hooks["훅"]
    browser["3D 화면"]
    subgraph server["Engram 서버"]
      tools["MCP 도구"]
      engine["기억 엔진"]
      http["HTTP API"]
    end
    brain[("brain.rl")]
  end
  subgraph shared["허브"]
    hub["허브 서버"]
    hubdb[("hub.rl")]
    visitors["방문자"]
  end
  agent -- "MCP" --> tools
  tools --> engine --> brain
  http --> brain
  browser -- "조회" --> http
  hooks -- "상태" --> http
  hooks -. "요약" .-> agent
  tools -- "스냅숏" --> hub
  hub --> hubdb
  visitors --> hub
```

| 구성 | 설명 |
|---|---|
| 에이전트 | Claude Code, Cursor 등 MCP 클라이언트. 언어 모델 역할은 에이전트가 하고 Engram은 모델을 호출하지 않습니다 |
| MCP 도구 | 도구 13개 (stdio) |
| 기억 엔진 | FSRS 갱신, 선수 개념 점수 전파, 결합, 채점 기준 계산 |
| HTTP API | 화면용 `/api/brain`(2초마다 조회)과 훅용 `/api/hook/state` |
| brain.rl | Relate 파일 하나 = 한 사람의 뇌 |
| 훅 | `SessionStart`는 뇌 상태 요약을 넣고, `Stop`은 기록이 없을 때 기록을 요청합니다 |
| 허브 | 선택 사항. `publish_brain`이 올린 스냅숏을 자체 Relate 그래프에 보관합니다 |

Relate는 쓰기를 한 프로세스만 할 수 있어서, 프로세스 하나가 저장소를 열고 MCP 도구와 화면을 함께
제공합니다. 그래서 답을 기록하면 화면의 뇌가 바로 바뀝니다.

### 그래프 모델

저장소 하나가 한 사람의 뇌입니다. 기억 상태는 노드와 관계에 직접 들어 있습니다.

```mermaid
flowchart LR
  Session -- HAS --> Review -- OF --> Concept
  Session -- HAS --> Exposure -- OF --> Concept
  Session -- HAS --> Note -- ABOUT --> Concept
  Review -- CREDITED --> Concept
  Concept -- REQUIRES --> Concept
  Concept -- ASSOCIATED --- Concept
  Concept -- IN_TOPIC --> Topic -- IN_DOMAIN --> Domain
  Concept -- HAS_QUESTION --> Question
  Concept -- HAS_MISCONCEPTION --> Misconception
  Concept -- USED_IN --> Project
  Note -- IN_PROJECT --> Project
```

### 왜 그래프이고, 왜 Relate인가

핵심 동작이 모두 조회가 아니라 탐색입니다.

1. **다음 질문 고르기**: 떠올릴 확률이 90% 아래로 내려간 개념 중, `REQUIRES*1..2` 범위에 흐려진 선수
   개념이 가장 많은 것을 고릅니다. 한 문제로 여러 개를 되살립니다.
2. **점수 전파**: 맞힌 답은 `REQUIRES`를 따라 내려가며 배운 선수 개념에 몫을 줍니다(단계마다 절반).
3. **빈틈 찾기**: 틀린 뒤 `REQUIRES*1..4`를 따라가 가장 약한 선수 개념과 그 경로를 돌려줍니다.
4. **결합**: 함께 떠올린 개념의 `ASSOCIATED`가 강해지고 0.8에서 결합으로 표시됩니다.
5. **임의 시점의 상태**: 떠올릴 확률을 Cypher 안에서 `$at`으로 계산하므로 같은 질의로 오늘과 한 달 뒤를 봅니다.
6. **작업 맥락**: 전문 검색으로 시작점을 찾고 나머지는 주변 그래프에서 가져옵니다.

Relate를 고른 이유는 뇌가 **내가 가진 파일**이어야 하기 때문입니다. 서버 프로세스에 내장되어 따로 띄울
데이터베이스가 없고, `data/brain.rl`은 복사하고 커밋하고 공유할 수 있습니다.

사용한 Relate 기능: 내장형 단일 파일 저장소, 트랜잭션, 유일성 제약, 전문 검색 인덱스 2개, 가변 길이 경로, 시간 함수.

### 기억 모델

- **개념별 기억**: [FSRS](https://github.com/open-spaced-repetition/fsrs4anki)(안정성, 난이도, 떠올릴 확률), 공개된 기본 매개변수.
- **읽은 것과 떠올린 것은 다릅니다.** 설명만 들은 개념은 기억 강도가 없는 흐린 노드입니다.
- **등급은 채점 기준에서 나옵니다.** 요점을 모두 충족하면 3, 힌트를 썼거나 절반 이상이면 2, 그 미만은 1입니다.
  에이전트의 점수는 등급을 낮추거나, 전부 충족한 3을 4로 올리는 데만 쓰입니다.
- **선수 개념 점수 전파**는 Math Academy의 FIRe 개념을 따랐고, 가중치(단계마다 0.5, 두 단계)는 직접 정했습니다.
- **불안한 선수 개념 위에는 새 개념을 쌓지 않습니다.** 안정성이 이틀 미만이면 다음 개념을 열지 않습니다.

"가까워지다 결합한다"는 기억이 굳는 과정을 나타낸 그림이지 뉴런에 대한 주장이 아닙니다. 엽은 배치일 뿐,
어느 분야가 어느 엽에 놓이는지는 실제 뇌 기능과 무관합니다.

## 만들면서 배운 것

- **쓰기로 열린 저장소는 다른 프로세스가 읽기 전용으로도 열 수 없습니다.** 훅이 파일을 직접 읽게 설계했다가
  Windows에서 실패했습니다. 지금은 실행 중인 서버에 HTTP로 묻고, 서버가 없을 때만 파일 사본을 읽습니다.
- **모델이 등급을 정하게 두면 그 뒤가 전부 오염됩니다.** 첫 실사용에서 겨우 떠올린 선수 개념이 곧바로 다음
  개념을 열었습니다. 지금은 요점별 확인에서 등급이 나오고, 선수 개념이 이틀 이상 안정되어야 그 위에 쌓습니다.
- **게시 스냅숏은 걸러내는 것이 아니라 다시 조립합니다.** 허브가 아는 항목만으로 업로드를 재구성하므로 메모,
  답변, 프로젝트 이름이 함께 올라갈 수 없습니다. 몰래 끼워 넣어 보는 테스트가 있습니다.
- **마이그레이션은 사본을 남깁니다.** 열린 저장소는 잠기므로 열기 전에 사본을 뜨고, 변환이 필요했을 때만 남깁니다.
- **캔버스 하나로 여러 뇌를 그립니다.** 갤러리는 1 단위가 CSS 1픽셀인 직교 카메라로, 각 뇌를 카드 위치로 옮깁니다.
- **CI가 내 PC에서 못 본 문제를 찾았습니다.** 테스트는 모두 통과했는데 Windows 러너에서만 파일이 실패했습니다.
  종료 시 HTTP 연결이 열려 있던 것이 원인이었습니다.

## 테스트와 CI

```bash
npm test          # 메모리 저장소 위의 테스트 47개
npm run smoke     # 실제 MCP 서버를 띄워 도구 13개를 stdio로 호출
npm run typecheck
```

CI는 Ubuntu와 Windows에서 셋을 모두 실행하고, 별도 작업이 허브를 배포 설정 그대로 띄워 봅니다.

## 한계

- 예시 뇌와 허브의 예시는 사람이 아니라 모의 학습자의 기록입니다.
- 채점은 여전히 에이전트가 요점을 정직하게 표시하는 데 달려 있습니다. 채점 기준은 판단의 폭을 줄일 뿐 없애지 않습니다.
- 표기가 다른 같은 개념("Vector search", "벡터 검색")은 자동으로 합쳐지지 않습니다. 벡터 검색은 아직 없습니다.
- 뇌 파일 하나에 에이전트 세션은 한 번에 하나입니다.
- 허브에 로그인이 아직 없습니다. 첫 게시 때 받은 키로 소유를 확인합니다.
- 훅은 Claude Code용입니다.

## 만든 방법과 출처

- [Relate by Neo4j Hackathon](https://relate.devpost.com)(2026년 11~12월) 출품작입니다.
- **AI 도구**: [Claude Code](https://claude.com/claude-code)로 작성했습니다. 방향을 정하고 결과를 검토하는 일은
  제가 했고, 코드·테스트·문서의 대부분은 Claude가 썼습니다. 커밋에 `Co-Authored-By`가 남아 있습니다.
- **뇌 모델**: `web/public/brain.glb`는 Anderson Winkler의 [Brain for Blender](https://brainder.org/brain-for-blender)
  (CC BY-SA 3.0)를 가공한 것이며 같은 라이선스로 배포합니다. 자세한 내용은 [web/public/brain.LICENSE.md](web/public/brain.LICENSE.md).
- **알고리즘**: FSRS (Jarrett Ye 외), [Implementing FSRS in 100 Lines](https://borretti.me/article/implementing-fsrs-in-100-lines) 참고.
- 데모 영상과 GIF는 [`scripts/demo/record.mjs`](scripts/demo/record.mjs)가 실제 앱을 구동해 녹화한 것입니다.

코드는 MIT, 뇌 모델은 CC BY-SA 3.0입니다.
