# Relate by Neo4j Hackathon 프로젝트 문서

이 문서는 Claude Code가 이 저장소에서 작업을 이어가기 위한 맥락이다.
작성 시점: 2026-11-29 (KST). 규정은 바뀔 수 있으니 중요한 판단 전에는 공식 페이지를 다시 확인할 것.

## 1. 대회 요약

- 대회: Relate by Neo4j Hackathon (주최 Neo4j, Devpost에서 진행)
- 공식 페이지: https://relate.devpost.com
- 규정: https://relate.devpost.com/rules
- 주제: "Context, connected." 연결된 데이터가 에이전트, 앱, 사람이 중요한 관계를 찾고 활용하는 데 어떻게 도움이 되는지 보여주는 프로젝트.
- 대회 기간: 2026-11-11 18:00 PST ~ 2026-12-11 18:00 PST
- 제출 마감: **2026-12-12(토) 11:00 KST**
- 내부 목표: 12-11(금) 밤까지 제출 완료.
- 심사: 12-12 ~ 12-16 (PST), 수상자 발표 12-17 (PST)
- 참가 형태: 개인. (규정상 팀은 1~4명, 한 사람이 여러 팀에 속할 수 없음)
- 등록자 약 1,000명 (11-29 기준)

## 2. 반드시 지켜야 할 규정

- **Relate를 의미 있게 사용해야 한다.** CLI, 내장 사용, WebAssembly, MCP, Bolt/HTTP, 하이브리드 검색, Neo4j/Aura 연결 등.
  Relate가 실제로 돌아가지 않는, 프롬프트나 AI 생성 글만 있는 출품은 심사 대상에서 빠진다.
- **신규 프로젝트.** 2026-11-11 이후에 시작한 프로젝트만. 본인의 이전 코드나 오픈소스 라이브러리는 밝히고 재사용할 수 있으나 대회 기간의 작업만 심사한다.
  (개요 페이지에는 기존 프로젝트 확장도 된다고 적혀 있으나 규정 페이지가 우선한다고 보고 신규로 진행한다.)
- **GitHub 공개 저장소 + 토픽 태그 `relate` 필수.** `relate-neo4j-hackathon`은 권장. 심사와 발표가 끝날 때까지 공개와 태그를 유지한다.
- **영구 저장소 파일을 저장소에 포함한다.** 메모리 모드 데이터는 앱이 꺼지면 사라져 심사자가 볼 수 없다.
- **AI 도구 사용은 허용되며, 중요한 사용은 제출물에 밝혀야 한다.**
- 유료 LLM을 쓰면 심사자가 자기 API 키를 넣는다. 제공사, 모델, 키를 넣는 위치를 안내하고 실제 키는 커밋하지 않는다. 키가 필요한 기능은 데모에서 동작을 보여준다.
- 영상은 본인 제작물이어야 하고, 제3자 음악·이미지는 허락이 필요하다.
- Relate/Neo4j 로고와 마스코트를 변형하지 않고, Neo4j가 프로젝트를 보증하는 것처럼 표현하지 않는다.

## 3. 제출물 체크리스트

- [ ] 프로젝트 제목과 설명 (무엇을 하고 왜 유용한지, 무엇이 무엇과 연결되는지)
- [ ] 공개 GitHub 저장소 링크 (토픽 태그 `relate` 확인)
- [ ] README: 공식 템플릿 항목을 모두 채움 (용도, Relate 모드와 이유, 그래프 모델, 설치·실행, 저장 파일 경로)
- [ ] 영구 Relate 저장소 (`data/` 아래 `.rl` 파일 또는 디렉터리)
- [ ] Relate가 실제로 돌아가는 동작 코드
- [ ] 데모: 2분 이하 영상(로그인·결제 없이 시청 가능) 또는 작동하는 데모 링크
- [ ] 사용한 Relate 기능, 외부 도구, AI 도구 명시
- [ ] Devpost에서 제출 (등록만으로는 참가가 완료되지 않는다)

## 4. 심사 기준 (100점)

**확정 (2026-11-29 공식 규정 5절 확인).** 아래 배점표가 기준이다. 규정은 11-24에 "개요 페이지의 심사 기준과 배점에 맞췄다"고 개정되었다.
Neo4j 공지 블로그(11-11)의 "6개 항목 동일 비중, AI·에이전트 활용 포함"은 규정 개정 전의 설명이므로 따르지 않는다. 에이전트 활용은 별도 배점 항목이 아니다.

| 항목 | 배점 | 규정이 설명하는 내용 |
|---|---|---|
| Relate 활용과 연결된 맥락 | 30 | Relate의 그래프 관계가 핵심 용도를 얼마나 잘 뒷받침하는가. **심사자가 안내를 따라 실행하고 탐색하기 쉬운지, Relate가 설명대로 동작하는지도 여기에 포함된다** |
| 기능과 완성도 | 25 | 핵심 용도가 얼마나 동작하는가 |
| 유용성 | 20 | 대상 사용자의 실제 문제를 다루는가, 누가 이득을 보는가, 그것이 분명히 드러나는가 |
| 문서화와 재현 가능성 | 15 | README가 프로젝트와 실행 방법을 얼마나 분명히 설명하는가 |
| 창의성 | 10 | 아이디어나 Relate 활용 방식이 얼마나 새로운가 |

이 프로젝트에 주는 의미:

- 실행과 탐색의 쉬움은 30점 항목과 15점 항목 양쪽에 걸린다. 합쳐서 45점에 영향을 준다. MCP 연결 없이도 뇌가 열리는 화면 전용 모드와 재생 스크립트가 필수다.
- MCP 서버 구조는 "에이전트 점수"를 위해서가 아니라 유용성(20)과 API 키가 필요 없는 재현성 때문에 유지한다.
- 수상은 1~3위 세 개뿐이다. Devpost에서 공개 투표가 열려 있으나 규정에는 그에 대한 상이 없다.

심사자가 저자에게 묻지 않고 복제 → 실행 → 그래프 확인까지 할 수 있어야 한다.
디자인 항목은 없다. 화려한 UI보다 "바로 실행되는가"가 중요하다.
심사위원은 Neo4j 제품·개발자 관계 담당 8명이다.

## 5. 상품 (현금 아님)

- 1위: Mac Studio (M5 Max, 64GB / 1TB), $3,799 상당
- 2위: Mac mini (M6, 32GB / 512GB), $1,499 상당
- 3위: Mac mini (M6, 16GB / 256GB), $899 상당
- 현금 교환·양도 불가. 배송비는 Neo4j 부담, 세금·관세·통관 수수료는 수령자 부담.
- 수상 연락 후 7일 안에 답해야 한다.

## 6. Relate 기본 정보

- 2026-11-11 출시된 Neo4j의 오픈소스 내장형 그래프 DB (Apache 2.0). 질의 언어는 Cypher.
- 문서: https://relatedb.ai / 설치: https://relatedb.ai/docs/get-started/install
- 소스: https://github.com/relatedb/relate
- 아이디어 모음: https://github.com/jexp/relate-ideas
- 일부 기능은 실험 단계라 바뀌거나 깨질 수 있다.

### 설치 (Windows, PowerShell)

```
irm https://relatedb.ai/install.ps1 | iex
relate --version
```

### 라이브러리

- Python: `pip install relate-db` (`import relate`)
- Node.js 18+: `npm install @relate/relate`
- 브라우저(WASM): `npm install @relate/relate-wasm`
- Rust 1.88+: `cargo add relate`

### 자주 쓸 명령

- 저장 방식: `--database`로 디렉터리, 단일 `.rl` 파일, `:memory:` 중 선택. 이 프로젝트는 `data/` 아래 영구 저장을 기본으로 한다.
- 질의: `relate query --database ./data/graph.rl`
- MCP 서버: `relate serve --mcp stdio --database ./data/graph.rl --read-only`
- Claude Code용 스킬: `relate skill install --agent claude-code`

### Windows 주의사항

- 설치 스크립트의 서명 확인에 OpenSSH Client가 필요하다.
- `$name` 같은 매개변수가 들어간 질의문은 작은따옴표로 감싼다 (PowerShell 변수 치환 방지).
- 확장(extensions)은 macOS/Linux용만 배포된다. 확장에 의존하는 설계는 피한다.
- `relate upgrade`는 Windows에서 오류로 끝난다. 설치 스크립트를 다시 실행해 올린다.

위 명령과 옵션은 설치 문서 요약이다. 실제 사용 전에 `relate --help`와 공식 문서로 확인한다.

## 7. 현재 상태

- [x] Devpost에서 대회 등록 (2026-11-29)
- [x] 로컬 폴더 초기 구조 생성: `data/`, `src/`, `README.md`(공식 템플릿 틀), `.gitignore`, `CLAUDE.md`
- [x] GitHub 공개 저장소: https://github.com/jomin4/hackathon-relate (MIT 라이선스, 토픽 태그 `relate`, `relate-neo4j-hackathon`)
- [x] 로컬 폴더 git 연결 (2026-11-29). 원격 `origin` = https://github.com/jomin4/hackathon-relate.git
- [x] Git 규칙 적용 (2026-11-29): 커밋 규칙, 브랜치 전략, 커밋 메시지 검사 훅. 11절 참고.
- [x] Relate 설치 확인: v1.2.0 (2026-11-29)
- [x] 아이디어 확정 (2026-11-29): 백엔드 개발자용 학습 튜터 + 3D 뇌. 12절 참고.
- [x] 언어/런타임 확정 (2026-11-29): Node.js + TypeScript. 12절 참고.
- [x] Node 프로젝트 뼈대와 패키지 설치 (2026-11-29). 13절 참고.
- [x] MCP SDK 동작 확인 (2026-11-29): `npm run smoke`가 서버를 띄워 도구 목록 조회와 호출까지 통과.
- [x] 화면 뼈대 동작 확인 (2026-11-29): `npm run web`으로 three.js 장면이 브라우저에 그려짐.
- [x] Blender 5.3.0과 MCP 애드온 설치, 프로젝트 `.mcp.json`에 연결 설정 (2026-11-29). 13절 참고.
- [x] Blender 도구 동작 확인 (2026-11-29): 앱 재시작 후 세션에서 Blender 5.3.0에 연결되어 코드 실행과 장면 조회가 된다.
- [x] 뇌 모델 `web/public/brain.glb` 제작 (2026-11-29): 약 13만 6천 삼각형, 955 KB. 화면에서 반투명으로 그려지는 것 확인. 14절 참고.
- [x] 개념 시드 53개와 스키마, 뇌 상태 질의(핵심 질의 5), HTTP API, 뇌 안의 노드·연결선 표시 (2026-11-29). 15절 참고.
- [x] 기억 알고리즘과 MCP 도구 5개 전부 (2026-11-29). 테스트 12개 통과, 실제 MCP 통신으로 확인. 16절 참고.
- [x] 재생 스크립트로 예시 뇌 다시 만들기 (2026-11-29): `npm run replay`. `data/brain.rl`은 이제 실제 알고리즘이 만든 8주치 기록이다.
- [x] Claude Code용 스킬 파일, 슬래시 명령 2개, MCP 연결 설정 예시 (2026-11-29). 17절 참고.
- [x] Claude Code에 연결해 실제 대화로 시험 (2026-11-30). 문답 두 번으로 도구 호출, 그래프 갱신, 화면 반영을 확인하고 문제 셋을 찾아 고쳤다. 18절 참고.
- [x] 뇌 열기 도구 `open_brain`, 화면 초점, 뇌 파일 지정, 포트 자동 넘김, 설치 때 화면 빌드 (2026-11-30). 18절 참고.
- [x] 공유 허브 화면 1차 (2026-11-30): 우주 배경의 격자 갤러리 `/hub`, 개별 뇌 `/hub/<id>`. 예시 뇌 9개. 19절 참고.
- [x] 분야 구조와 기록·정리·맥락·재구성 도구 (2026-11-30): 모든 분야 학습자 대상, 빈 뇌에서 시작, 도구 11개, 테스트 27개. 20절 참고.
- [x] 허브 서버와 게시 (2026-11-30): `npm run hub`, `publish_brain`, `unpublish_brain`, 갤러리 검색. 로컬에서만 확인, 배포는 아직. 21절 참고.
- [x] Render 배포 준비와 CI (2026-11-30): `render.yaml`, `docs/deploy-render.md`, GitHub Actions. 실제 배포는 사용자가 Render에서 한다. 22절 참고.
- [x] 기능 조사 1순위 (2026-12-05): 채점 기준과 저장된 질문, 오개념 추적, 세션 시작 요약 훅, 자동 수집 훅. 테스트 47개. 23절 참고.
- [ ] 훅을 실제 세션에서 확인 (설치는 사용자 승인 후), 허브 실제 배포(사용자), GitHub 로그인, 세션 두 개 처리, `npx` 설치.
- [x] 포트폴리오용 README(영문·국문), 데모 영상, GIF, 이미지 프롬프트 (2026-12-14). 24절 참고.
- [ ] ChatGPT 생성 이미지 검수와 README 반영, 새 환경에서 재현 확인
- [ ] 결합 순간 애니메이션, 시간 슬라이더
- [ ] Relate CLI를 npm 패키지와 같은 버전으로 올리기 (CLI 1.2.0, npm 1.4.0. 설치 스크립트 재실행)

## 8. 아이디어 후보 (검토 기록)

> 2026-11-29에 아래 후보 대신 12절의 아이디어로 확정했다. 제출작 110개를 조사한 결과 아래 후보는 모두 경쟁작이 많았다. 이 절은 기록으로 남긴다.

배점(Relate 활용 30, 완성도 25, 유용성 20)과 약 2주의 기간, 개인 참가를 기준으로 고른 후보.

| 후보 | 내용 | 장점 | 부담 |
|---|---|---|---|
| Dependency Radar | 의존성 파일과 취약점(CVE)을 연결해 노출 경로 질의 | 공개 데이터, 유용성이 분명 | 취약점 데이터 수집 |
| Code Graph | 저장소의 함수·호출·임포트를 그래프로 만들어 도달 가능성 질의 | 개발자 심사위원에게 와닿음 | 코드 파싱 구현 |
| Graph-Native Agent Memory | 에이전트 기억을 에피소드·개체·시점 있는 사실로 저장, MCP로 질의 | Relate 핵심 용도와 일치 | 경쟁작이 많을 분야 |
| Markdown 노트 그래프 | 마크다운 노트 폴더를 그래프로 질의 | 범위가 작고 시연이 쉬움 | 차별화 필요 |
| Decision Journal / Reading-List 추천 | 개인 기록을 그래프로 쌓아 회고·추천 | 가장 가벼움 | 유용성 점수가 낮을 수 있음 |

"관계가 핵심인 문제"를 고르는 것이 가장 중요하다. 그래프가 아니어도 되는 문제는 30점 항목에서 불리하다.

## 9. 도구와 작업 원칙

- **이 프로젝트의 구현 도구는 Claude Code다.** 이 대회는 구현 도구를 제한하지 않는다.
  (같은 사용자의 Kiroween 프로젝트는 Kiro로 구현해야 하는 별개 저장소다. 그쪽 규칙을 여기에 적용하지 않는다.)
1. AI 도구 사용 내역을 기록한다. 제출 시 "AI tools used"에 Claude Code 사용을 명시해야 한다. README의 "Tools used" 항목도 채운다.
2. `data/`의 Relate 저장 파일은 커밋한다. `.gitignore`에 `*.rl`이나 `data/`를 넣지 않는다.
3. API 키와 비밀값은 커밋하지 않는다. 공개 저장소다.
4. 2026-11-11 이전의 본인 코드를 가져오지 않는다. 가져와야 하면 README에 밝힌다.
5. README와 제출 자료는 영어로 쓴다. 심사자가 그대로 따라 실행할 수 있는 명령을 적는다.
6. 새 환경에서 README대로 복제 → 설치 → 실행이 되는지 제출 전에 실제로 확인한다 (문서화·재현성 15점).
7. 범위는 작게 잡는다. 핵심 질의 3~5개가 확실히 동작하는 것이 넓은 기능보다 낫다.
8. Relate는 신제품이라 문서와 실제 동작이 다를 수 있다. 추측하지 말고 `relate --help`와 공식 문서로 확인한다.

## 10. 권장 일정 (KST)

- ~12-05(토) 07:00: Kiroween 마감이 먼저다. 그 전에는 Relate 설치, 아이디어 확정, 데이터 조사 정도만 한다.
- 12-05(토) ~ 12-09(수): 구현. 그래프 모델 → 데이터 적재 → 핵심 질의 → 인터페이스 순서.
- 12-10(목): README 완성, 새 환경에서 재현 확인.
- 12-11(금): 데모 영상 촬영·업로드, Devpost 제출.
- 12-12(토) 11:00: 마감.

## 11. Git 규칙

영문 원본은 `CONTRIBUTING.md`다. 규칙을 바꾸면 두 파일을 함께 고친다.

### 브랜치

- `main`은 항상 실행 가능한 상태로 둔다. 심사자는 `main`을 복제한다.
- 작업은 `<type>/<짧은-설명>` 브랜치에서 한다. 예: `feat/lockfile-ingest`, `fix/path-query-order`, `docs/readme-setup`.
- `main`에는 PR을 만들어 **스쿼시 병합**한다. 병합한 브랜치는 자동으로 지워진다.
- `main`에 강제 푸시하지 않는다 (GitHub 규칙으로 막혀 있다).

### 커밋 메시지

- Conventional Commits 형식, 영어로 쓴다: `<type>(<scope>): <subject>`
- type: `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `build`, `ci`, `chore`
- scope는 선택이며 소문자: `graph`, `ingest`, `query`, `cli`, `mcp`, `data`, `readme`
- subject는 명령형, 소문자로 시작, 마침표 없음, 72자 이하.
- `data/` 저장소를 다시 만든 커밋은 `chore(data): ...`로 쓴다.
- Claude Code가 만든 커밋에는 `Co-Authored-By` 줄을 넣는다 (AI 도구 사용 공개 규정과도 맞는다).

### 로컬 설정 (복제할 때마다 한 번)

```
git config core.hooksPath .githooks
git config commit.template .gitmessage
```

- `.githooks/commit-msg`가 커밋 제목 형식을 검사한다. `--no-verify`로 건너뛰지 않는다.
- 이 저장소의 커밋 이메일은 GitHub noreply 주소로 설정했다 (공개 저장소에 개인 이메일을 남기지 않기 위함). 새로 복제하면 `git config user.email`을 다시 설정한다.

## 12. 확정된 프로젝트 (2026-11-29, 같은 날 MCP 서버 구조로 변경)

### 한 줄 설명

코딩 에이전트(Claude Code, Codex 등)에 연결하는 MCP 서버. 개발자가 에이전트와 일하며 배운 개념이 3D 뇌에 쌓인다. 에이전트의 질문에 답해 떠올릴수록 개념 사이 연결이 강해지고, 기준을 넘으면 결합해 장기기억이 된다. 복습하지 않으면 흐려진다.

- 작업용 이름: **Engram** (기억 흔적을 뜻하는 신경과학 용어). 제출 전에 바꿀 수 있다.
- 1차 대상: 백엔드 개발자. 시간이 남으면 뇌 영역을 추가하는 방식으로 분야를 넓힌다.
- 핵심 차별점: 3D 뇌 화면. 단, 화면은 그래프 상태를 그대로 보여주는 창이고, 무엇을 물을지는 그래프 질의가 정한다.

### 구조를 바꾼 이유

처음에는 자체 챗봇 앱으로 정했다가 MCP 서버로 바꿨다.

- 대회 주제("데이터가 어떻게 연결되는지 이해하는 에이전트")와 심사 항목(에이전트 활용)에 더 맞는다.
- 심사자의 에이전트가 LLM 역할을 하므로 우리 앱은 LLM을 호출하지 않는다. API 키가 필요 없다.
- 채팅 화면과 LLM 연동이 빠져 뇌 화면에 시간을 쓸 수 있다.

### 다른 에이전트 메모리 제출작과의 차이 (README와 Devpost 설명에 반드시 쓴다)

- 다른 작품: **에이전트가** 무엇을 기억하는가.
- 이 작품: **사람이** 무엇을 기억하고 있는가. 잊어버림, 복습, 선수 개념을 모델링하고, 에이전트는 그 그래프를 읽어 지금 무엇을 물어야 하는지 판단한다.

### 역할 분담

- **사용자**: 3D 모델링 도구를 연결하고 뇌 화면에 집중한다.
- **Claude Code**: 그 외 전부(그래프 모델, 기억 알고리즘, MCP 서버, 시드 데이터, 재생 스크립트, 문서)를 선정하고 구현한다.

### 구조

```
코딩 에이전트 ──MCP(stdio)──▶ Engram 서버 (Node 프로세스 하나)
                              ├─ Relate 내장, data/brain.rl을 쓰기 모드로 연다
                              ├─ MCP 도구 5개
                              └─ HTTP: 뇌 상태 API + 실시간 갱신 ──▶ 브라우저의 3D 뇌
```

- Relate 저장소는 쓰기 모드로 한 번만 열 수 있다 (단일 작성자). 그래서 프로세스 하나가 저장소를 열고 MCP와 HTTP를 함께 제공한다.
- 에이전트 없이 뇌만 볼 때는 같은 서버를 화면 전용 모드로 실행한다.
- 자유 탐색용으로 `relate serve --mcp stdio --database ./data/brain.rl --read-only`를 README에 함께 안내한다. Engram 서버가 실행 중일 때 함께 열 수 있는지는 구현 때 확인한다.

### MCP 도구

범용 `relate serve --mcp`는 에이전트가 Cypher를 직접 쓰게 한다. 기억 값을 임의로 바꿀 수 있으므로 쓰기는 아래 전용 도구만 한다. 기억 값은 코드가 계산하고 에이전트(LLM)는 바꾸지 못한다.

| 도구 | 하는 일 | 대응하는 핵심 질의 |
|---|---|---|
| `log_exposure` | 에이전트가 설명한 개념을 흐린 노드로 추가 (기존 개념이면 연결만) | 쓰기 |
| `next_question` | 지금 물어야 할 개념과 채점 기준을 반환 | 1 |
| `record_answer` | 평가(등급)를 받아 `Review`를 쓰고 기억 값 갱신, 선수 개념에 점수 전파, 연결 강화 | 2, 4 |
| `find_gap` | 틀렸을 때 가장 약한 선수 개념을 반환 | 3 |
| `brain_state` | 학습자가 아는 것과 약한 것 요약. 에이전트가 설명 수준을 맞추는 데 쓴다 | 5 |
| `open_brain` | 3D 뇌 화면을 브라우저로 연다 (2026-11-30 추가. 18절) | 5 |

- **노출과 인출을 구분한다.** 설명을 읽기만 한 개념(`log_exposure`)은 흐린 노드로 생기고, 질문에 답해 떠올렸을 때만(`record_answer`) 강해진다.
- 에이전트가 도구를 잘 쓰도록 도구 설명을 구체적으로 쓰고, Claude Code용 스킬 파일을 함께 제공한다.

### 기술 스택 (확인한 것만 적는다)

| 영역 | 선택 | 이유 |
|---|---|---|
| 런타임 | Node.js 24 + TypeScript | 서버와 화면이 한 언어. `npm install` 한 번으로 실행 |
| 그래프 | `@relate/relate` 1.4.0 내장, 단일 파일 `data/brain.rl` | "파일 하나 = 뇌 하나". Windows에서 동작 확인 |
| MCP | `@modelcontextprotocol/sdk` (예정, 구현 때 확인) | stdio 전송 |
| HTTP | Node 내장 또는 Fastify (예정) | 뇌 상태 API와 실시간 갱신 |
| 화면 | Vite + React + three.js (react-three-fiber) | 3D 모델링 도구에서 내보낸 glTF(`.glb`)를 바로 불러옴 |
| 뇌 모델 | 직접 만든 `web/public/brain.glb` | 제3자 모델은 라이선스 확인 필요 (규정 2절). 직접 제작이 안전 |
| LLM | 앱에서 호출하지 않는다 | 연결된 에이전트가 담당. API 키 불필요 |
| 검색 | 전문 검색 인덱스 (MVP), 벡터 인덱스 (확장) | 임베딩 모델이 따로 필요해 벡터는 확장으로 미룸 |

2026-11-29에 Node 바인딩으로 확인한 것: `.rl` 파일 생성과 CLI에서 다시 읽기, 벡터 인덱스 생성과 질의, 전문 검색 인덱스, 벡터 검색 결과에서 관계를 탐색하는 결합 질의, `datetime`/`duration` 연산, `exp`와 거듭제곱, `SHORTEST` 경로.

### 그래프 모델

저장소 하나가 학습자 한 명의 뇌다. 기억 상태는 노드와 관계에 직접 둔다.

| 노드 | 주요 속성 |
|---|---|
| `Region` | `name` (예: Database, Network, Concurrency, Architecture), 뇌 영역 위치 |
| `Concept` | `id`, `name`, `summary`, `stability`, `difficulty`, `lastReviewedAt`, `reps`, `lapses`, `state` (`exposed`/`learning`/`consolidated`) |
| `Session` | `startedAt`, `agent` (연결한 에이전트 이름) |
| `Review` | `at`, `rating`, `question`, `answer` (추가만 하는 기록. 수정하지 않는다) |
| `Exposure` | `at`, `context` (에이전트가 개념을 설명한 상황. 추가만 한다) |

| 관계 | 의미 |
|---|---|
| `(Concept)-[:IN_REGION]->(Region)` | 개념이 속한 뇌 영역 |
| `(Concept)-[:REQUIRES {weight}]->(Concept)` | 선수 개념. 복습 점수가 이 방향으로 흘러간다 |
| `(Concept)-[:ASSOCIATED {strength, coActivations, fusedAt}]-(Concept)` | 함께 떠올린 개념 사이의 연결. `strength`가 기준을 넘으면 결합 |
| `(Session)-[:HAS]->(Review)-[:OF]->(Concept)` | 직접 떠올린 개념 |
| `(Review)-[:CREDITED {fraction}]->(Concept)` | 선수 개념에 내려간 부분 점수 |
| `(Session)-[:HAS]->(Exposure)-[:OF]->(Concept)` | 설명을 들은 개념 |

### 핵심 질의 5개 (이것이 확실히 동작하는 것이 목표)

1. **다음 질문 고르기**: 떠올릴 확률이 기준 아래인 개념 중, 한 문제로 밀린 선수 개념을 가장 많이 덮는 개념.
2. **복습 기록과 점수 전파**: `Review`를 쓰고, `REQUIRES`를 따라 선수 개념에 부분 점수를 준다.
3. **약한 선수 개념 찾기**: 틀렸을 때 `REQUIRES`를 거슬러 올라가 가장 약한 개념을 찾는다.
4. **연결 강화와 결합**: 함께 떠올린 개념 쌍의 `ASSOCIATED.strength`를 올리고, 기준을 넘으면 `fusedAt`을 기록한다.
5. **뇌 상태 조회**: 모든 개념의 현재 떠올릴 확률과 연결 강도. `$at` 매개변수로 미래 시점도 계산한다 (시간 슬라이더용).

### 기억 알고리즘

- 개념별 상태는 FSRS 방식(안정성, 난이도, 떠올릴 확률)을 따른다. 갱신 공식은 코드가 계산한다.
- 점수 전파는 Math Academy의 FIRe 개념을 따르되 가중치는 직접 정한다 (공식이 공개되지 않았다).
- 화면의 "가까워지다 붙는다"는 은유다. README에는 실제 기전(시냅스 강화, 해마에서 피질로의 이동)을 함께 적는다.

### 범위

**MVP (반드시)**

- 백엔드 개념 시드 40~60개, 영역 4개, 선수 관계 포함 (`src/seed/`에 사람이 읽을 수 있는 파일로 둔다)
- 핵심 질의 5개와 MCP 도구 5개
- Claude Code에 연결해 문답 → 그래프 갱신 → 화면 실시간 반영
- 3D 뇌: 영역별 노드 배치, 밝기 = 떠올릴 확률, 연결선 굵기 = 강도, 결합 애니메이션
- 에이전트 없이 보는 방법 두 가지: 몇 주 학습한 상태의 예시 뇌(`data/brain.rl`)를 여는 화면 전용 모드, 도구 호출을 순서대로 재생하는 스크립트
- Claude Code용 스킬 파일과 MCP 연결 설정 예시
- README 영어 작성, 새 환경에서 재현 확인

**확장 (시간이 남으면, 이 순서로)**

1. 시간 슬라이더 (N일 뒤의 뇌 미리 보기)
2. 다른 에이전트(Codex 등) 연결 확인과 안내
3. 점수 전파 있음 대 없음의 복습 횟수 비교 (모의 학습자)
4. 오개념 노드
5. 벡터 검색, 해마에서 피질로 이동하는 연출
6. 백엔드 외 분야 추가

### 폴더 구조 (예정)

```
data/brain.rl        영구 저장소 (커밋한다)
src/server/          MCP 서버, HTTP, 기억 알고리즘
src/graph/           스키마, 핵심 질의
src/seed/            개념 시드와 적재 스크립트
scripts/replay.ts    도구 호출 재생 스크립트
skill/               Claude Code용 스킬 파일
web/                 화면 (Vite + React + three.js)
web/public/brain.glb 뇌 모델
```

### 알려진 약점

- 튜터 품질이 연결된 에이전트가 도구 설명을 얼마나 잘 따르는지에 좌우된다. 도구가 질문 대상과 채점 기준을 함께 돌려주고 스킬 파일을 제공해 줄인다.
- 심사자가 MCP 연결을 건너뛸 수 있다. 화면 전용 모드와 재생 스크립트만으로도 핵심이 보여야 한다.

### 미정

- 임베딩 모델 (확장 5번을 할 때 정한다).

## 13. 개발 환경 (2026-11-29 설정)

### 명령

| 명령 | 하는 일 |
|---|---|
| `npm install` | 서버와 화면의 패키지를 한 번에 설치하고 화면을 빌드한다 (`prepare`가 `build:web`을 실행) |
| `npm run smoke` | MCP 서버를 메모리 저장소로 띄워 도구 목록 조회와 호출을 시험 |
| `npm run mcp` | MCP 서버(stdio)와 화면용 HTTP를 함께 실행. 저장소는 `data/brain.rl`, `ENGRAM_DB`로 바꿀 수 있다 |
| `npm run view` | 화면용 HTTP만 실행 (에이전트 없이 뇌 보기). 포트 4319, `ENGRAM_PORT`로 바꿀 수 있다. 포트가 쓰이는 중이면 다음 번호로 넘어간다 |
| `npm run view -- data/my-brain.local.rl --open` | 다른 뇌 파일을 열고 브라우저도 연다. 없는 파일이면 오류로 끝난다 |
| `npm run seed` | 백엔드 커리큘럼 팩을 저장소에 적재. 기억 상태는 유지한다. `npm run seed -- backend ai frontend`처럼 팩을 고를 수 있다 |
| `npm run seed -- --reset` | 저장소를 지우고 빈 뇌로 다시 만들기 (팩 이름을 붙이면 그 팩만 적재) |
| `npm run hooks -- print` | Claude Code 훅 설정을 출력만 한다. `install`은 이 프로젝트의 `.claude/settings.local.json`에, `install --user`는 모든 프로젝트에 넣는다. `uninstall`로 뺀다 |
| `npm run hub` | 공유 허브 서버 실행 (http://localhost:4400/hub). 저장소는 `data/hub.local.rl`, 처음 뜰 때 예시 뇌 9개를 넣는다 |
| `npm run hub:start` | 배포용 허브 실행 명령 (npm 머리말 없이 node로 직접 실행). `render.yaml`이 쓴다 |
| `npm run hub:samples` | 허브 갤러리용 예시 뇌 9개를 `web/public/hub-data/`에 다시 만든다. 시계가 고정이라 결과가 같다 |
| `npm run replay` | 저장소를 지우고 모의 학습자의 8주치 학습을 재생해 예시 뇌를 만든다. 도구 호출이 한 줄씩 출력된다 (`-- --quiet`는 요약만) |
| `npm test` | 테스트 47개 (기억 알고리즘 14, 기록·맥락·재구성·마이그레이션 15, 허브 8, 채점·오개념 5, 훅 5) |
| `npm run web` | 화면 개발 서버 (http://localhost:5173) |
| `npm run build:web` | 화면 빌드 (`web/dist`, 커밋하지 않는다) |
| `npm run typecheck` | 서버와 화면의 타입 검사 |

### 설치된 버전

`@relate/relate` 1.4.0, `@modelcontextprotocol/sdk` 1.32.2, `zod` 4, `react` 19, `three` 0.187, `@react-three/fiber` 9, `@react-three/drei` 10, `vite` 8, `typescript` 7, `tsx` 4.

### 알아둘 점

- 패키지는 루트 `package.json` 하나로 관리한다. 화면 설정은 `web/vite.config.ts`, `web/tsconfig.json`에 있다.
- `@relate/relate`는 CommonJS다. `import relate from "@relate/relate"` 뒤에 `const { Database } = relate`로 꺼낸다 (`src/graph/db.ts`).
- MCP 서버에서 `console.log`를 쓰지 않는다. stdout은 MCP 통신에 쓰이므로 로그는 `console.error`로 낸다.
- `npm install` 때 `koffi`, `esbuild`의 설치 스크립트가 실행되지 않았다는 경고가 나온다. 그 상태로 시험과 빌드가 모두 통과했다. README에 경고를 무시해도 된다고 적는다.
- 이 PC는 셸마다 Node 버전이 다르다 (Git Bash 24, PowerShell 26). 둘 다 동작한다. `package.json`의 요구 버전은 20 이상이다.
- Claude Code의 화면 미리보기 설정은 `.claude/launch.json`에 있다 (`engram-web`).

### 3D 모델링 도구: Blender + MCP for Blender

- 도구: Blender와 `mcp-for-blender` (저장소 `ahujasid/blender-mcp`, 제3자 제작, GPL-3.0). Claude Code가 Blender를 조작해 모델을 만들고 glTF로 내보낸다.
- 이 도구는 모델 제작에만 쓴다. 저장소에는 결과물인 `web/public/brain.glb`만 넣는다. 제출물의 "Tools used"에 적는다.
- 2026-11-29에 한 것:
  1. Blender 5.3.0 설치 (`winget install --id BlenderFoundation.Blender -e`). 위치: `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`
  2. 애드온 설치: `uvx mcp-for-blender install-addon --addons-dir "%APPDATA%\Blender Foundation\Blender\5.3\scripts\addons"` (파일 `blender_mcp.py`)
  3. 애드온 켜기: Blender를 화면 없이 실행해 `blender_mcp`를 켜고 설정을 저장했다.
  4. 연결 설정: 프로젝트의 `.mcp.json`에 `blender` 항목 (`uvx mcp-for-blender`). 이 파일은 개발용이라 `.gitignore`에 넣었다.
- 자동 설정(`uvx mcp-for-blender setup`)은 쓰지 않았다. Claude Code를 찾지 못하고 Claude Desktop과 VS Code의 설정 파일을 바꾸려 했기 때문이다.
- 남은 것 (사용자가 직접):
  1. Claude 앱을 시스템 트레이에서 완전히 종료했다가 다시 연다. 이 프로젝트를 열 때 `blender` MCP 서버 사용을 승인한다.
  2. Blender를 연다. 3D 뷰 옆 패널(N 키)의 MCP 탭에서 서버가 켜졌는지 본다. 꺼져 있으면 시작 버튼을 누른다.
- 확인한 것 (2026-11-29): 프로젝트 `.mcp.json`이 데스크톱 앱의 Code 탭에서 읽힌다. 세션에서 `mcp__blender__*` 도구로 Blender에 코드를 실행했고, glTF 내보내기 기능이 있다.
- 데이터 수집(telemetry)은 꺼져 있다. 도구의 `user_prompt` 인자는 사용자의 말을 제3자 도구에 넘기는 항목이므로 비워 둔다.
- 외부 에셋 라이브러리와 생성기(Poly Haven, Sketchfab, 3D 생성 등)는 모두 꺼져 있다. 뇌 모델은 Blender 코드로 직접 만든다. 켜려면 라이선스와 비용을 먼저 확인한다.
- 내보내기 형식은 glTF 바이너리(`.glb`). 영역별로 메시를 나누거나 이름을 붙여 둔다.

## 14. 뇌 모델 자료 조사 (2026-11-29)

### 결론

실제 MRI에서 만든 공개 메시인 **Brainder "Brain for Blender"** 를 원본으로 쓴다. 손으로 조형하는 것보다 주름(이랑과 고랑)이 실제와 같고, 이미 영역별 파일로 나뉘어 있다.

- 출처: https://brainder.org/brain-for-blender (제작 Anderson Winkler)
- 원자료: 3T MRI T1 영상 12장 평균, FreeSurfer 5.2.0으로 표면 추출
- 라이선스: **CC BY-SA 3.0 Unported** (출처 표시, 동일 조건 변경 허락)
- 표면: pial(바깥 표면), white, inflated. 형식은 obj, ply 등. 색 정보는 없다.
- 영역 분할: Desikan-Killiany(DK), Destrieux, DKT. 영역 하나가 파일 하나.
- 피질 아래 구조 묶음(`subcortical`)이 따로 있다. 해마, 소뇌, 뇌간이 들어 있는지는 페이지에 없어 내려받아 확인해야 한다.

### 내려받을 파일 (아직 내려받지 않았다)

기준 주소: `https://s3.us-east-2.amazonaws.com/brainder/software/brain4blender/smallfiles/`

| 파일 | 용량 | 용도 |
|---|---|---|
| `pial_DK_obj.tar.bz2` | 7.8 MB | 영역별로 나뉜 바깥 표면. 주 재료 |
| `subcortical_obj.tar.bz2` | 3.2 MB | 해마 등 안쪽 구조 |
| `pial_Full_obj.tar.bz2` | 6.6 MB | 반구 전체가 한 메시. 필요할 때만 |

### 라이선스 처리

- 규정 3절: 제3자 에셋은 사용할 권리가 있고 라이선스를 지키면 쓸 수 있다.
- 코드는 MIT로 두고, 뇌 모델 파일만 CC BY-SA 3.0으로 따로 표시한다. `web/public/`에 모델용 라이선스 파일을 두고 README와 Devpost의 "Tools used"에 출처를 적는다.
- 표시 문구: "Brain surface adapted from Brain for Blender by Anderson Winkler (https://brainder.org/brain-for-blender), CC BY-SA 3.0. Changes: regions merged into lobes, decimated, exported as glTF."
- 남은 불확실성: 메시가 FreeSurfer의 출력물이라 FreeSurfer 라이선스 조건이 적용되는지 페이지만으로는 알 수 없다. 제작자가 CC BY-SA로 공개했으므로 그 조건을 따른다.

### 검토하고 쓰지 않기로 한 것

| 출처 | 라이선스 | 쓰지 않는 이유 |
|---|---|---|
| FreeSurfer fsaverage | FreeSurfer 라이선스 | 재배포 때 라이선스 본문을 함께 넣어야 하고 연구용 한정 조건이 있다 |
| NeuroJSON BrainMeshLibrary | CC BY-SA 4.0 | 사면체 메시(.jmsh)라 표면 모델로 쓰기 번거롭다 |
| BodyParts3D, Z-Anatomy | CC BY-SA 2.1 JP, CC BY-SA 4.0 | 해부도 기반 모델. Z-Anatomy의 뇌는 Brainder를 참고해 만든 것이라 원본을 쓰는 편이 낫다 |
| NIH 3D 3DPX-021161 | CC BY 4.0 | 원자료와 영역 분할 여부가 불분명하다 |
| Sketchfab의 뇌 모델들 | 모델마다 다름 | 원자료가 불분명하고 AI 생성물이 섞여 있다 |
| Blender로 직접 조형 | 없음 | 라이선스 부담은 없지만 실제 주름을 재현하기 어렵다. Brainder를 쓸 수 없을 때의 대안 |

### 해부학 기준값

- 크기: 길이 약 167 mm, 너비 약 140 mm, 높이 약 93 mm (자료에 따라 길이 172, 너비 136).
- 피질 표면의 약 3분의 2는 고랑 안쪽에 숨어 있다.
- 엽: 전두엽(앞, 가장 큼), 두정엽(위 뒤), 측두엽(옆 아래), 후두엽(뒤).
- 해마는 측두엽 안쪽에 있다. 새 기억을 장기기억으로 굳히는 데 관여한다.

### 제작 계획

1. `pial_DK`의 영역 파일(반구당 약 34개)을 Blender로 불러와 엽 단위로 합친다. 메시 이름은 해부학 이름(`frontal_L` 등)으로 둔다.
2. 백엔드 분야와 엽의 대응은 모델이 아니라 앱 설정에 둔다. 분야를 늘릴 때 모델을 다시 만들지 않기 위해서다.
3. 해마를 별도 메시로 넣는다 (새 개념이 생기는 자리).
4. 면 수를 줄인다. 목표는 전체 6만~10만 삼각형, 파일 3 MB 이하.
5. `.glb`로 내보내고 화면에서 반투명으로 그려 안쪽 노드가 보이는지 확인한다.

### 화면 표현 참고

- 반투명 껍질: `transparent`, `depthWrite: false`, 양면 그리기. 가장자리가 밝은 프레넬 효과는 직접 구현한다.
- 압축: glTF Transform의 meshopt 또는 Draco.
- 참고 구현: three-brain-js, SurfView.js (둘 다 three.js 기반 뇌 표면 뷰어).

### 제작 결과 (2026-11-29)

- 결과물: `web/public/brain.glb` (955 KB, 약 136,000 삼각형, meshopt 압축). 라이선스와 변경 내용은 `web/public/brain.LICENSE.md`.
- 빌드 스크립트: `scripts/build_brain.py`. Blender를 화면 없이 실행해 원본에서 다시 만든다. 명령은 `brain.LICENSE.md`의 Rebuild 절에 있다.
- 메시 19개: 엽 7종(`frontal`, `parietal`, `temporal`, `occipital`, `cingulate`, `insula`, `medial`)이 좌우(`_L`, `_R`)로, 그리고 `hippocampus_L/R`, `cerebellum_L/R`, `brainstem`.
- 좌표: +Y가 위, -Z가 뇌의 앞, +X가 오른쪽 반구. 1 단위는 100 mm (뇌 길이 약 1.7).
- 계획과 달라진 점: 영역별 파일(`pial_DK`)만 합치면 영역 사이에 틈이 생긴다 (경계 모서리 약 2만 6천 개). 그래서 틈 없는 반구 전체 메시(`pial_Full`, 6.6 MB)를 추가로 내려받아 형태로 쓰고, 영역 파일은 꼭짓점에 영역 이름을 입히는 데만 썼다. 꼭짓점 좌표가 정확히 일치한다.
- 면 수 줄이기는 반구 전체에 먼저 적용하고 그 뒤에 엽으로 나눴다. 순서를 바꾸면 엽 경계가 벌어진다.
- 안쪽 구조 묶음에는 해마, 소뇌, 뇌간이 모두 들어 있었다. 소뇌는 주름이 없는 매끈한 덩어리다.
- 화면: `web/src/Brain.tsx`. 가장자리가 밝은 반투명 껍질 셰이더(가산 혼합)를 쓴다. 해마만 불투명하다. 미리보기 그림은 `docs/brain-preview.jpg`.
- 원본 묶음은 저장소에 넣지 않는다. 임시 폴더에 받아 썼다.

## 15. 노드와 연결선 구현 (2026-11-29)

### 데이터 흐름

```
data/brain.rl ──Relate 질의──▶ src/graph/brainState.ts ──▶ GET /api/brain (src/server/http.ts) ──▶ web (2초마다 조회)
```

- `GET /api/brain`: 모든 개념과 지금의 떠올릴 확률, 모든 연결을 돌려준다. `?at=2027-03-01T00:00:00Z`처럼 시점을 주면 그 시점의 확률을 계산한다 (시간 슬라이더에 쓸 것).
- 떠올릴 확률은 Cypher 안에서 계산한다: `(1 + 19/81 × 지난 일수 / 안정성) ^ -0.5` (FSRS 망각 곡선).
- Engram 서버는 `web/dist`가 있으면 화면도 함께 제공한다. `npm run build:web` 뒤 `npm run view`를 실행하면 http://localhost:4319 하나로 본다.
- 개발 중에는 `npm run view`와 `npm run web`을 함께 켠다. Vite가 `/api`를 4319로 넘긴다. Claude Code 미리보기 설정은 `engram-api`, `engram-web`.
- 저장소는 쓰기 모드로 한 번만 열린다. `npm run seed`를 돌리기 전에 Engram 서버를 끈다.

### 시드

- `src/seed/concepts.ts`: 개념 53개, 영역 4개, 선수 관계 65개. 영역을 넘는 선수 관계도 있다 (예: Row locking → Mutex).
- `--demo` 상태는 고정된 난수로 만든 임시 값이다. 재생 스크립트가 생기면 실제 도구 호출 기록으로 바꾼다.
- 개념 상태: `new`(만난 적 없음), `exposed`(설명만 들음), `learning`, `consolidated`.
- 결합 기준: `ASSOCIATED.strength` 0.8 이상 (`FUSE_THRESHOLD`).

### 화면

- 분야와 엽의 대응 (`web/src/brainData.ts`의 `REGIONS`): Architecture → 전두엽, Network → 두정엽, Database → 측두엽, Concurrency → 후두엽. 분야를 늘릴 때는 여기와 시드만 고친다.
- 배치 (`web/src/layout.ts`): 개념 id의 해시로 해당 엽 표면의 한 점을 고르고 안쪽으로 당겨 놓는다. 같은 개념은 항상 같은 자리에 온다. 그다음 `ASSOCIATED` 연결의 강도만큼 두 개념을 서로 당긴다. 결합된 쌍은 거의 맞닿는다.
- 표시 (`web/src/Concepts.tsx`): 밝기 = 떠올릴 확률, 크기 = 복습 횟수. 선수 관계는 아주 흐린 선, 연결은 강도에 따라 밝아지고, 결합된 연결은 흰 선이다. 노드에 마우스를 올리면 이름, 상태, 확률, 설명이 뜬다.
- 뇌 껍질은 노드가 묻히지 않게 어둡게 낮췄다. 분야가 없는 엽은 회색이다.
- `brain.glb`는 좌표가 정수로 압축되어 있다. 꼭짓점 위치를 읽을 때는 `fromBufferAttribute` 뒤에 `matrixWorld`를 적용해야 한다.

### 아직 없는 것

- 결합되는 순간의 애니메이션 (지금은 상태가 바뀌면 위치가 바로 바뀐다).
- 실시간 갱신은 2초 간격 조회다. 필요하면 서버가 밀어 주는 방식으로 바꾼다.
- 해마에서 새 개념이 생기는 연출.

## 16. 기억 알고리즘과 MCP 도구 (2026-11-29)

### 파일

| 파일 | 내용 |
|---|---|
| `src/memory/fsrs.ts` | FSRS 공식. 복습 한 번에 안정성과 난이도가 어떻게 바뀌는지 |
| `src/memory/engine.ts` | 도구 4개의 본체: `logExposure`, `recordAnswer`, `nextQuestion`, `findGap` |
| `src/graph/recall.ts` | 떠올릴 확률을 계산하는 Cypher 식과 기준값 |
| `src/server/index.ts` | MCP 도구 등록. 본체를 얇게 감싼다 |
| `src/memory/engine.test.ts` | 테스트 12개 (메모리 저장소 사용) |
| `scripts/replay.ts` | 모의 학습자로 예시 뇌 만들기 |
| `scripts/mcp-smoke.ts` | 실제 MCP 통신으로 도구 5개를 한 번씩 호출 |

### FSRS

- 출처: "Implementing FSRS in 100 Lines" (https://borretti.me/article/implementing-fsrs-in-100-lines)에 적힌 공식과 기본 매개변수 19개. 글이 버전을 밝히지 않지만 구성으로 보아 FSRS-5다.
- 처음 기억으로 쓴 공식 중 세 군데가 출처와 달라 고쳤다: 초기 난이도 식, 난이도 갱신의 감쇠 항과 회귀 목표, 망각 후 안정성의 상한.
- 같은 날 반복 복습에 대한 단기 공식은 구현하지 않았다.
- 등급: 1 못 떠올림, 2 어렵게 떠올림, 3 떠올림, 4 쉽게 떠올림.

### 직접 정한 값 (근거 자료 없음, 조정 가능)

| 값 | 설정 | 의미 |
|---|---|---|
| `CREDIT_PER_HOP` | 0.5 | 선수 개념 1단계에 절반, 2단계에 4분의 1의 점수 |
| `CREDIT_MAX_HOPS` | 2 | 점수가 내려가는 최대 단계 |
| `ASSOCIATE_RATE` | 0.45 | 함께 떠올릴 때마다 연결이 남은 거리의 45%만큼 강해진다 |
| `ASSOCIATE_RATE_IMPLIED` | 0.25 | 명시하지 않았지만 점수를 받은 직접 선수 개념과의 연결 |
| `FUSE_THRESHOLD` | 0.8 | 결합 기준. 위 값이면 함께 3~4번 떠올리면 결합한다 |
| `DUE_BELOW` | 0.9 | 떠올릴 확률이 이 아래면 복습 대상 |
| `CONSOLIDATED_DAYS` | 21 | 안정성이 이 일수 이상이면 `consolidated` |

### 동작 규칙

- **점수 전파**: 등급 3 이상일 때만, 이미 배운 선수 개념에만 내려간다. 부분 점수는 "지금 제대로 복습했다면 얻었을 안정성"과 현재 안정성 사이를 그 비율만큼 옮기고, 마지막 복습 시각도 같은 비율만큼 앞당긴다. `(Review)-[:CREDITED {fraction, hops}]->(Concept)`로 기록한다.
- **연결 강화**: 등급 2 이상에서 `also_recalled`로 받은 개념, 그리고 점수를 받은 직접 선수 개념과의 연결이 강해진다. 기준을 처음 넘는 순간 `fusedAt`을 쓰고 결과의 `fusedNow`에 한 번만 알린다.
- **틀렸을 때**: 그 개념의 안정성만 내려간다. 연결은 약해지지 않는다 (단순화).
- **다음 질문 순서**: 흐려진 개념(한 문제로 덮는 흐려진 선수 개념이 많은 순) → 설명만 듣고 아직 답해 보지 않은 개념 → 선수 개념을 모두 배운 새 개념. 순서는 Cypher의 `ORDER BY`가 정한다.
- **쓰기는 트랜잭션 하나로 묶는다** (`conn.begin()` / `commit()` / `rollback()`).
- 빈 저장소로 서버를 시작하면 교과 시드를 자동으로 적재한다.
- 세션 노드의 `agent`에는 연결한 MCP 클라이언트 이름이 들어간다.

### 확인한 것

- `npm test`: 12개 통과. 2단계 전파 비율, 배우지 않은 선수 개념에는 점수가 가지 않음, 결합이 한 번만 보고됨, 질문 선택 우선순위, `find_gap`의 경로, 실패한 쓰기의 원상 복구.
- `npm run smoke`: 실제 MCP 통신(stdio)으로 도구 5개 호출 통과.
- 실시간 반영: MCP로 답을 기록하자 화면이 새로고침 없이 바뀌었다 (학습 44 → 49개, 연결 49 → 58개).
- `npm run replay` 결과: 세션 39회, 설명 45회, 답 148회(그중 26회 망각), 선수 개념으로 내려간 점수 203건. 53개 중 44개 학습, 연결 49개, 결합 11개.

### 알려진 한계

- 모의 학습자는 모델이 예측한 확률대로 답한다. 실제 사람의 기록이 아니다. README에 그렇게 적는다.
- 새 개념을 도구로 추가할 때 id는 `<영역 앞 4자>-<이름>` 형식으로 만든다. 영어 이름이 아니면 id가 비어 버릴 수 있다.
- 재생 스크립트는 날짜가 오늘 기준이라 실행할 때마다 `data/brain.rl`이 달라진다. 제출 직전에 한 번 다시 돌린다.

## 17. 에이전트 연결 (2026-11-29)

### 연결 설정

- 예시: `.mcp.json.example`. 저장소 루트에서 `.mcp.json`으로 복사하면 Claude Code가 프로젝트를 열 때 읽는다.
- 명령은 `node node_modules/tsx/dist/cli.mjs src/server/index.ts`다. `npm run mcp`를 쓰지 않는 이유: npm이 stdout에 머리말을 찍어 MCP 통신을 깨뜨린다.
- `ENGRAM_DB`의 상대 경로는 저장소 루트 기준으로 풀린다 (`src/graph/db.ts`).
- 예시는 개인 저장소 `data/my-brain.local.rl`을 쓴다. `*.local.rl`은 커밋하지 않는다. 심사자가 보는 예시 뇌는 `data/brain.rl`이고, 에이전트로 써 봐도 그 파일은 바뀌지 않는다.
- 이 PC의 `.mcp.json`(커밋하지 않음)에는 `blender`와 `engram`이 절대 경로로 들어 있다. 개인 저장소는 예시 뇌를 복사해 만들었다.
- MCP 서버가 화면용 HTTP(4319)도 함께 띄운다. 에이전트가 연결된 동안에는 `npm run view`를 따로 켜지 않는다.

### 에이전트가 도구를 제때 쓰게 하는 장치 세 가지

1. 서버 안내문(`instructions`)과 도구 설명: 어느 MCP 클라이언트에서나 들어간다.
2. MCP 프롬프트 2개: `quiz`(복습 세션, `region` 인자 선택), `status`(요약만). Claude Code에서는 `/mcp__engram__quiz` 같은 슬래시 명령으로 보인다.
3. Claude Code 스킬: `.claude/skills/engram/SKILL.md`. 저장소를 Claude Code로 열면 자동으로 잡힌다.

### 아직 확인하지 못한 것

- 실제 에이전트가 대화 중에 도구를 제때 호출하는지. 지금까지는 스크립트가 호출했다.
- 슬래시 명령의 정확한 이름 형식은 클라이언트 버전에 따라 다를 수 있다.

## 18. 실제 대화 시험과 뇌 열기 기능 (2026-11-30)

### 실제 대화 시험 결과

Claude Code(이 세션)가 에이전트, 사용자가 학습자가 되어 `data/my-brain.local.rl`로 문답을 두 번 했다.

- 도구 설명과 스킬 파일만으로 호출 순서(`brain_state` → `next_question` → `record_answer` → `find_gap`)를 따라갈 수 있었다.
- 답을 기록하자 화면이 새로고침 없이 바뀌었다 (학습 44 → 45개, 연결 49 → 50개).
- 찾아서 고친 문제 셋:
  1. **2점으로 겨우 답한 선수 개념이 바로 다음 개념을 열었다.** 준비 조건이 "한 번이라도 답함"이었다. 이제 선수 개념의 안정성이 `SOLID_DAYS`(2일) 이상이어야 한다. 처음 답에서 3점이면 약 3일, 2점이면 약 1일이다.
  2. **`find_gap`이 방금 복습한 약한 선수 개념을 놓쳤다.** 방금 복습하면 떠올릴 확률이 100%에 가깝기 때문이다. 이제 확률이 낮거나(`fading`), 안정성이 2일 미만이거나(`fragile`), 배운 적이 없는(`never learned`) 선수 개념을 모두 돌려주고 이유를 `why`에 적는다.
  3. **`brain_state`가 53개를 모두 돌려줘 길었다.** 인자 없이 부르면 합계, 영역별 수, 흐려지는 개념 10개까지만 준다. `region`을 주면 그 영역의 전체 목록을 준다.
- 에이전트 쪽 실수 하나: 설명하기 전에 `log_exposure`를 먼저 호출했다. 스킬 규칙에 이미 있는 내용이라 코드는 바꾸지 않았다.

### 뇌 열기

- MCP 도구는 이제 6개다. `open_brain`은 기본 브라우저로 화면을 열고 주소와 요약을 돌려준다. 기억 값은 바꾸지 않는다.
  - `concept`을 주면 `?focus=<id>`, `region`을 주면 `?region=<이름>`으로 연다.
  - 브라우저 열기: Windows `rundll32 url.dll,FileProtocolHandler`, macOS `open`, Linux `xdg-open`. `ENGRAM_NO_OPEN`을 설정하면 열지 않는다 (스모크 테스트용).
  - 화면이 빌드되지 않았으면 `ok: false`와 함께 빌드 명령을 안내한다.
- MCP 프롬프트는 3개다: `quiz`, `status`, `brain`.
- 화면 초점 (`web/src/Concepts.tsx`): 초점 밖의 노드와 선을 25%로 낮추고, 개념 하나면 카메라를 그쪽으로 한 번 돌리고 자동 회전을 끈다. 개념의 상태와 설명은 왼쪽 패널에 나온다.
  - 영역 초점은 좌우 반구에 걸쳐 중심이 정중선에 오면 카메라를 돌리지 않는다 (아래에서 올려다보는 화면이 되기 때문).
  - drei의 `Html`을 장면의 첫 렌더에서 띄우면 React 19에서 오류가 난다. 그래서 고정 표시는 패널에 넣었다.
- 포트: 4319가 쓰이는 중이면 4328까지 차례로 시도한다. `open_brain`은 실제로 잡은 포트의 주소를 준다. Vite 개발 서버의 `/api` 넘김은 4319로 고정이다.
- `web/dist`는 여전히 커밋하지 않는다. `npm install`의 `prepare`가 빌드한다. 빌드가 실패하면 설치도 실패하므로 README의 재현 확인 때 새 환경에서 반드시 본다.
- `data/brain.rl`을 새 규칙으로 다시 만들었다: 세션 45회, 답 152회(망각 28회), 내려간 점수 208건, 53개 중 44개 학습, 연결 49개, 결합 9개.

### 아직 확인하지 못한 것

- 연결된 에이전트에서 `open_brain`을 실제로 호출해 보는 것 (앱을 다시 시작해야 새 서버 코드가 올라온다).
- macOS와 Linux에서 브라우저가 열리는지.

## 19. 방향 확장과 공유 허브 (2026-11-30)

### 사용자와 합의한 방향 (아직 구현하지 않은 것 포함)

- 대상을 백엔드 개발자에서 **AI로 학습하는 모든 사람**으로 넓힌다. 새 뇌는 빈 상태로 시작하고, 백엔드 시드 53개는 선택해서 불러오는 커리큘럼 팩으로 남긴다.
- 사용자가 기록·정리를 요청하면 에이전트가 내용(개념, 정의, 선수 관계, 분야)을 정하고, 서버가 저장 방식(노드·관계, id, 중복 합치기, 기억 값, 뇌 영역 배정)을 정한다. 에이전트는 Cypher를 쓰지 않는다.
- 추가할 도구: `remember`(여러 개념과 메모를 한 번에 기록), `summarize_session`(세션 정리), `recall_context`(작업에 맞는 지식을 그래프에서 꺼냄), `reorganize`(영역 정리), `publish_brain`(허브에 게시).
- 추가할 그래프: `Project`, `Note`, 그리고 `Region` 대신 `Domain`(엽 하나, 최대 8개)과 `Topic`(엽 안의 무리).
- 쌓인 그래프를 다른 프로젝트 작업에서 에이전트의 맥락으로 쓴다.
- **공유 허브**: 사용자가 원할 때만 뇌의 공유용 사본(개념, 관계, 기억 강도만. 메모와 답변 원문 제외)을 올리고, 다른 사람이 갤러리에서 본다. 보기는 로그인 없이, 올리기는 GitHub 로그인.
- 사용자가 마감을 신경 쓰지 말라고 했다. 그래도 `main`은 항상 제출 가능한 상태로 둔다 (예시 뇌, 화면 전용 모드 유지).
- 배포는 나중에 정한다. 사용자는 Render를 쓰려 한다. 확인한 것 (2026-11-30, 공식 문서): 무료 웹 서비스는 영구 디스크를 붙일 수 없고 재시작·잠들 때 파일이 사라지며 15분 무활동 뒤 잠든다. Relate 파일을 서버에 두려면 유료 인스턴스(월 $7)와 디스크(GB당 월 $0.25)가 필요하다.

### 허브 화면 1차 (구현함)

- 경로 (`web/src/main.tsx`): `/` 내 뇌, `/hub` 갤러리, `/hub/<id>` 공유된 뇌 하나. 라우터 라이브러리 없이 `pushState`로 바꾼다. Engram 서버와 Vite 모두 없는 경로에 `index.html`을 돌려준다.
- 데이터: 허브 서버가 없어 정적 파일을 쓴다. `web/public/hub-data/index.json`(목록)과 `<id>.json`(뇌 상태, `/api/brain`과 같은 형식). `scripts/hub-samples.ts`가 모의 학습자 9명을 메모리 저장소에서 돌려 만든다. 화면에 예시 데이터라고 적혀 있다. 허브 서버가 생기면 `web/src/hub/hubData.ts`의 주소만 바꾼다.
- 갤러리 (`web/src/hub/Hub.tsx`, `GalleryScene.tsx`): 페이지 뒤에 고정된 캔버스 하나에 모든 뇌를 그린다. 직교 카메라에서 1 단위가 CSS 1픽셀이라, 매 프레임 카드의 위치를 읽어 그 자리에 뇌를 옮긴다. 화면 밖의 뇌는 그리지 않는다.
  - 뇌 모델의 형상은 공유하고 재질만 뇌마다 만든다. 개념은 점, 연결은 선으로 그린다. 만난 적 없는 개념은 그리지 않는다.
  - 껍질 셰이더에 직교 카메라용 분기(`uFlat`)가 있다.
  - 배경은 별 두 겹(스크롤할 때 다르게 움직임)과 색 구름이다.
  - 카드에 마우스를 올리면 그 뇌가 커지고 빨리 돈다.
- 개별 뇌 화면은 기존 `Brain` 컴포넌트를 그대로 쓴다. 읽기 전용 스냅숏이다.
- Claude Code의 미리보기 패널이 숨겨져 있으면 첫 장면이 10초쯤 늦게 그려진다. 코드 문제가 아니다.

### 아직 없는 것

- 허브 서버, 게시(`publish_brain`), 로그인. 지금 갤러리의 뇌는 모두 예시다.
- 갤러리 정렬·검색, 뇌 비교, 학습 경로 가져오기.
- 모바일 화면 확인.

## 20. 분야 구조와 기록·맥락 도구 (2026-11-30)

이 절이 12절, 15절, 16절의 그래프 모델과 도구 설명보다 우선한다. 앞 절의 `Region`, "MCP 도구 5개", "빈 저장소에 시드 자동 적재"는 옛 내용이다.

### 역할 분담 원칙

에이전트가 **내용**(개념 이름, 한 줄 정의, 선수 관계, 분야)을 정하고, 서버가 **저장 방식**(노드·관계, id, 중복 합치기, 기억 값, 뇌 영역 배정)을 정한다. 에이전트는 Cypher를 쓰지 않는다.

### 그래프 모델 (스키마 버전 2)

| 노드 | 주요 속성 |
|---|---|
| `Domain` | `key`(소문자 이름, 유일), `name`, `lobe`, `color`, `slot` |
| `Topic` | `id`(`<domain>/<topic>` 슬러그), `name` |
| `Concept` | 이전과 같음. `state`는 `new`/`exposed`/`learning`/`consolidated` |
| `Note` | `id`, `at`, `kind`(`note`/`summary`), `text` |
| `Project` | `key`, `name` |
| `Meta` | `id: 'engram'`, `schemaVersion` |

| 관계 | 의미 |
|---|---|
| `(Concept)-[:IN_TOPIC]->(Topic)-[:IN_DOMAIN]->(Domain)` | 개념의 자리. `IN_REGION`을 대체한다 |
| `(Session)-[:HAS]->(Note)-[:ABOUT]->(Concept)` | 사용자가 남긴 맥락 |
| `(Note)-[:IN_PROJECT]->(Project)`, `(Session)-[:IN_PROJECT]->(Project)`, `(Concept)-[:USED_IN]->(Project)` | 어디서 배우고 썼는지 |

- 분야는 엽 하나를 차지한다. 순서: frontal, temporal, parietal, occipital, cerebellum, insula, cingulate, medial. 최대 8개(`MAX_DOMAINS`)이고 넘으면 `remember`가 거절하며 기존 분야 목록을 돌려준다.
- 주제는 엽 안의 한 구역이다 (`web/src/layout.ts`: 주제 이름의 해시로 기준점을 잡고 가까운 표면 점들만 쓴다). 주제마다 분야 색에서 조금씩 다른 색을 쓴다.
- 개념 id는 `<분야 슬러그>-<이름 슬러그>`. 라틴 문자가 없는 이름(한글 등)은 해시로 만든다. 같은 이름(대소문자 무시)은 같은 개념으로 본다.
- 전문 검색 인덱스 둘: `concept_text`(이름, 정의), `note_text`(메모 본문).
- 코드: `src/graph/areas.ts`(분야·주제), `src/graph/schema.ts`(제약, 마이그레이션), `src/memory/knowledge.ts`(새 도구 본체), `src/seed/packs.ts`(커리큘럼 팩).

### MCP 도구 11개

| 도구 | 하는 일 |
|---|---|
| `remember` | 기록 요청. 개념 여러 개(최대 20), 선수 관계, 메모, 프로젝트를 한 트랜잭션으로 넣는다. 있는 개념은 재사용. 선수 관계가 고리를 만들면 그 선만 건너뛴다. 흐린 노드로만 생긴다 |
| `recall_context` | **핵심 질의 6.** 작업 설명으로 개념과 메모를 전문 검색하고, 찾은 개념에서 그래프를 따라 약한 선수 개념, 강하게 연결된 개념, 메모, 프로젝트를 모은다. 개념마다 `solid`/`shaky`/`heard`/`unknown` 수준과 설명 지침을 준다 |
| `summarize_session` | 이번 세션의 기록·답·점수 전파·결합을 돌려준다. `summary`를 주면 세션의 모든 개념에 메모로 저장 |
| `reorganize` | 개념 이동, 이름 바꾸기, 중복 합치기. 합칠 때 복습 기록과 더 강한 기억을 남긴다. 한 호출의 변경은 전부 되거나 전부 안 된다. 빈 주제·분야는 지워져 엽이 비워진다 |
| `add_curriculum` | 커리큘럼 팩(`backend` 53개, `ai` 18개, `frontend` 13개)을 배우지 않은 개념으로 불러온다 |
| `brain_state`, `open_brain`, `log_exposure`, `next_question`, `record_answer`, `find_gap` | 이전과 같다. `region` 인자는 `area`(분야 또는 주제 이름)로 바뀌었다 |

MCP 프롬프트는 4개: `remember`, `quiz`, `status`, `brain`.

### 달라진 동작

- **새 저장소는 빈 뇌다.** 시드를 자동으로 넣지 않는다. 빈 뇌에서 `next_question`은 `remember`나 `add_curriculum`을 안내한다.
- **마이그레이션**: 서버가 저장소를 열 때 버전 1(`Region`)이면 `Backend` 분야와 주제 4개로 바꾼다. 열기 전에 파일 사본을 뜨고, 마이그레이션이 필요했으면 `<파일>.v1.bak`으로 남긴다 (열린 저장소는 잠겨서 복사할 수 없다). 실제 버전 1 저장소로 확인했다: 개념 53, 학습 44, 연결 49가 그대로였다.
- 사용자의 개인 뇌 `data/my-brain.local.rl`은 다음에 에이전트가 연결될 때 자동으로 바뀐다.
- `/api/brain` 응답에 `domains`가 추가되고 노드의 `region`이 `domain`, `topic`으로 바뀌었다. 화면은 엽 색과 범례를 여기서 읽는다 (`web/src/brainData.ts`의 `REGIONS` 상수는 없앴다).
- 화면 주소의 `?region=`은 `?area=`가 되었다.
- 예시 뇌 `data/brain.rl`: 팩 세 개를 8주 학습하고, 사흘은 `remember`로 업무에서 나온 개념을 기록한 모습이다. 88개 중 62개 학습, 연결 56개, 결합 6개, 프로젝트 3개의 메모.
- 허브 예시 9개도 분야 조합이 서로 다르게 다시 만들었다.

### 확인한 것

- `npm test` 27개, `npm run typecheck`, `npm run smoke`(도구 11개를 실제 MCP 통신으로 호출) 통과.
- 브라우저: 예시 뇌에서 분야 세 개가 서로 다른 엽에 색으로 나오고, 허브 갤러리도 그려진다.
- Relate에서 동작을 확인한 것: `CALL db.index.fulltext.queryNodes(...) YIELD ... MATCH`, 가변 길이 경로로 고리 검사, `MERGE`의 `ON MATCH`, 패턴 술어 `WHERE NOT (c)-[:IN_TOPIC]->(:Topic)`.

### 알게 된 것

- `@relate/relate`의 `Database`에는 `close()`가 없다. `Database.open(path, { readOnly: true })`로 읽기 전용 핸들을 여러 개 열 수 있다. 세션 두 개 문제를 풀 때 쓸 수 있다 (두 번째 서버는 읽기 전용으로 열고 쓰기는 첫 서버에 넘김).
- 속성 이름 `order`는 Cypher 예약어와 겹쳐 `slot`으로 했다.

### 실제 대화 시험 (2026-11-30, 앱 재시작 뒤)

Claude Code(이 세션)가 에이전트가 되어 사용자의 개인 뇌 `data/my-brain.local.rl`에 새 도구를 호출했다.

- 개인 뇌가 연결 때 자동으로 버전 2가 되었다: `Backend` 분야(전두엽), 개념 53개, 학습 46개 그대로.
- `remember` 두 번: 새 분야 `AI`가 측두엽을 받았고, 한글 이름 개념이 저장되었고, 이미 있던 `REST`는 재사용되었다.
- `recall_context`: 영어와 한글 작업 설명 모두 관련 개념과 메모를 돌려주었다.
- `reorganize`(이동 2, 요약 수정 1), `open_brain`(`?area=AI`로 브라우저 열림), `next_question`, `summarize_session` 모두 동작. 화면에 분야 둘이 서로 다른 엽에 나왔다.
- 찾아서 고친 문제 둘:
  1. `recall_context`에 관련 없는 개념이 섞였다 ("on", "server" 같은 단어만 겹친 것). 불용어를 늘리고, 가장 높은 점수의 40% 미만인 결과는 버린다. 전문 검색에 어간 처리가 없어 "retries"가 "Retry"를 못 찾던 것은 영어 기본형을 함께 검색해 고쳤다.
  2. `remember`의 중복 후보가 오탐이었다 (단어 하나만 겹친 개념, 같은 호출에서 만든 형제 개념). 새 이름의 단어 절반 이상이 겹칠 때만, 그리고 이번 호출에서 만든 개념은 빼고 알린다.
- 알아둘 점: `remember`의 메모는 그 호출의 모든 개념(재사용된 것 포함)에 붙는다. 시험 중 `REST`를 배포 메모와 함께 넣어서 개인 뇌의 `REST`에 Render 메모가 붙어 있다.
- 이 세션의 도구 목록에는 `brain_state`, `next_question`의 예전 입력 형식(`region`)이 남아 있었다. 클라이언트가 세션 안에서 형식을 다시 읽지 않은 것으로 보인다. 새 세션에서는 `area`로 보일 것이다 (확인하지 못했다).

### 아직 없는 것

- 동의어 중복 감지는 전문 검색 후보 제시까지만 한다. 벡터 검색은 넣지 않았다.
- 해마에서 새 개념이 생겨 엽으로 옮겨가는 연출, 결합 애니메이션, 시간 슬라이더.
- 허브 서버, `publish_brain`, 세션 두 개 처리, `npx` 설치, CI.

## 21. 허브 서버와 게시 (2026-11-30)

### 구조

```
사용자 PC: 에이전트 ─MCP─ Engram ─ brain.rl ──publish_brain──▶ 허브 (npm run hub) ─ hub.local.rl (Relate)
                                   └ /hub 화면 ◀─ /api/hub/* 넘김 ──┘            └ 갤러리 화면 /hub
```

- 허브는 별도 프로세스이고 자기 Relate 저장소를 가진다 (`src/hub/server.ts`, `src/hub/store.ts`).
- 로컬 Engram 서버는 `/api/hub/*`의 GET을 허브로 넘긴다 (`ENGRAM_HUB_URL`, 기본 `http://localhost:4400`). 그래서 내 뇌 화면의 "Shared brains"도 실제 허브를 보여준다. 허브가 없으면 화면은 번들에 든 예시(`/hub-data`)로 돌아간다.

### 허브의 그래프

`(Member)-[:PUBLISHED]->(Brain)-[:KNOWS {state, recall}]->(SharedConcept)-[:REQUIRES]->(SharedConcept)`

- `SharedConcept`는 모든 뇌에 걸쳐 개념 이름 하나당 노드 하나다. 그래서 뇌 하나로는 못 하는 질의가 된다.
  - `GET /api/hub/search?q=`: 이 개념을 아는 뇌와 각자의 확률, 그리고 그 개념을 아는 사람들이 그다음에 배운 것.
  - `GET /api/hub/compare?a=&b=`: 두 뇌가 함께 아는 것, 한쪽만 아는 것.
- 화면이 그리는 전체 스냅숏은 `Brain` 노드의 `snapshot` 속성(JSON 문자열)에 둔다.
- 만난 적 없는 개념(`new`)은 `KNOWS`에 넣지 않는다.

### 게시

- 도구 13개가 되었다: `publish_brain`(이름, 한 줄 소개, 분야 선택), `unpublish_brain`.
- **올라가는 것**: 개념 이름과 정의, 분야·주제, 관계, 기억 강도. **올라가지 않는 것**: 메모, 질문, 답, 프로젝트 이름. 뇌 쪽에서 스냅숏을 만들 때 넣지 않고, 허브도 받은 것을 아는 필드만으로 다시 조립한다 (`sanitize`). 테스트가 둘 다 확인한다.
- 소유 확인: 첫 게시 때 허브가 비밀 키를 발급하고 해시만 보관한다. 키는 뇌 파일 옆의 `<뇌 파일>.hub.json`에 저장된다 (`.gitignore`에 넣음). 같은 이름으로 다시 올리거나 내리려면 그 키가 필요하다. GitHub 로그인은 OAuth 앱 등록이 필요해 아직 넣지 않았다.
- 제한: 업로드 2 MB, 개념 1,500개, 주소당 분당 쓰기 12회.
- 에이전트 규칙: 사용자가 요청할 때만 게시하고, 표시 이름은 사용자에게 묻는다 (도구 설명과 스킬 파일에 적음).

### 화면

- 갤러리가 허브에서 목록을 읽는다. 실제 게시된 뇌가 예시보다 앞에 오고 예시에는 `sample` 표시가 붙는다.
- 검색창("Who knows…?")에 개념을 치면 그 개념을 아는 뇌만 남고, 카드에 그 개념의 확률이 나온다. 위에는 "그다음에 배운 것"이 한 줄로 나온다.

### 확인한 것

- `npm test` 36개 (허브 7개: 스냅숏에 비밀이 없는지, 키 없는 덮어쓰기·삭제 거절, 교차 질의, HTTP 왕복, 허브가 없을 때의 안내, 예시 적재). `npm run smoke`는 도구 13개.
- 로컬에서 허브를 띄우고 예시 뇌(`data/brain.rl`의 사본)를 게시했다. 갤러리 맨 앞에 나오고, "rag"·"outbox" 검색이 맞는 뇌만 남겼다.

### 실제 게시 시험 (2026-11-30, 앱 재시작 뒤)

- `npm run hub`로 로컬 허브를 띄우고, 연결된 에이전트(이 세션)에서 `publish_brain`을 호출해 사용자의 개인 뇌를 게시했다. 표시 이름은 사용자의 GitHub 아이디로 했다.
- 결과: 분야 2개(Backend, AI), 개념 60개, 학습 46개가 올라갔고 갤러리 맨 앞에 나왔다. 카드를 누르면 3D 화면이 열린다.
- 올라간 스냅숏에 메모 본문과 프로젝트 이름이 없는 것을 확인했다.
- 허브 검색에서 "Model Context Protocol"을 찾으면 예시 뇌 셋과 함께 사용자의 뇌가 `exposed`로 나온다. 개인 뇌에만 있던 개념(`MCP tool` 등)은 "그다음에 배운 것"에 잡혔다.
- 로컬 Engram 서버(4319)의 `/api/hub/*` 넘김도 동작한다.
- 키 파일은 `data/my-brain.local.rl.hub.json`에 생겼고 git에 잡히지 않는다. 허브 저장소는 `data/hub.local.rl`이다.

### 배포할 때 필요한 것 (아직 안 함)

- 환경 변수: `PORT`(플랫폼이 줌), `ENGRAM_HUB_HOST=0.0.0.0`, `ENGRAM_HUB_DB`(디스크 경로), `ENGRAM_HUB_PUBLIC_URL`(공개 주소. 게시 결과의 링크에 쓰인다).
- 사용자 쪽은 `ENGRAM_HUB_URL`을 그 주소로 설정한다 (`.mcp.json`의 `env`).
- 기본 호스트는 `127.0.0.1`이다. 노트북에서 실수로 외부에 열리지 않게 하기 위함이다.
- 공개하기 전에 필요한 것: HTTPS(플랫폼 제공), 신고·삭제 수단, GitHub 로그인. 지금은 누구나 이름만 정하면 올릴 수 있다.

### 아직 없는 것

- 뇌 비교 화면(질의는 있음), 학습 경로 가져오기, 갤러리 정렬.

## 22. Render 배포 준비와 CI (2026-11-30)

### 만든 것

- `render.yaml`: Render 블루프린트. 웹 서비스 `engram-hub` 하나, 가장 작은 유료 인스턴스(`0.5c-512mb`), 디스크 1 GB(`/var/data`), 지역 `singapore`, 상태 확인 `/healthz`, CI가 통과한 커밋만 배포(`autoDeployTrigger: checksPass`).
- `docs/deploy-render.md`: 영어 배포 안내. 비용, 배포 순서, 사용자 쪽 `ENGRAM_HUB_URL` 설정, 운영(관리자 삭제, 백업), 아직 확인하지 못한 것.
- `.github/workflows/ci.yml`: Ubuntu와 Windows에서 설치·타입 검사·테스트·스모크. 별도 작업 `hub`가 Linux에서 배포와 같은 명령과 환경 변수로 허브를 띄워 `/healthz`를 부른다. 이 PC에는 Linux용 Node가 없어(Docker 꺼짐, WSL에 Node 없음) Linux 확인은 CI가 맡는다.

### 공개 호스트용으로 허브에 추가한 것

| 환경 변수 | 하는 일 |
|---|---|
| `ENGRAM_HUB_TRUST_PROXY=1` | 방문자 주소를 `X-Forwarded-For`의 첫 값에서 읽는다. 플랫폼 프록시 뒤에서는 모든 요청이 프록시 주소로 보이기 때문이다 |
| `ENGRAM_HUB_ADMIN_KEY` | 운영자 키(16자 이상). `x-engram-admin` 헤더로 보내면 소유자 키 없이 뇌를 지울 수 있다. 블루프린트가 자동 생성한다 |
| `ENGRAM_HUB_SAMPLES=0` | 빈 허브에 예시 뇌를 넣지 않는다 |
| `RENDER_EXTERNAL_URL` | Render가 주는 공개 주소. `ENGRAM_HUB_PUBLIC_URL`이 없으면 게시 결과의 링크에 쓴다 |

- `/healthz` 추가. 정적 자산에 캐시 헤더(해시가 붙은 파일과 `.glb`는 7일, 페이지는 매번 확인).
- 쓰기 제한 표가 무한히 커지지 않게 지난 항목을 지운다.

### 확인한 것

- `npm test` 37개 (새 테스트: 상태 확인, 프록시 뒤 방문자별 제한, 운영자 삭제, 공개 주소 링크).
- 이 PC에서 배포용 명령(`npm run hub:start`)과 환경 변수로 허브를 띄워 상태 확인, 게시, 운영자 삭제, 캐시 헤더를 확인했다 (호스트만 `127.0.0.1`).

### 확인하지 못한 것

- 블루프린트를 실제 Render 계정에 적용해 보지 않았다. 계정과 결제는 사용자의 것이다. 요금제 id와 필드 이름은 Render 블루프린트 문서에서 읽은 값이다.
- Render의 프록시가 `X-Forwarded-For`를 어떻게 넣는지는 문서에서 찾지 못했다. 첫 값은 방문자가 꾸밀 수 있으므로 쓰기 제한은 약한 방어다.
- `npm ci`가 Render 빌드에서 개발용 패키지를 설치하는지 문서에 없어, 빌드 명령에 `--include=dev`를 명시했다 (`tsx`, `vite`가 개발용 패키지다).

### 사용자가 할 일

1. Render 대시보드에서 New > Blueprint로 이 저장소를 고른다. 요금제(월 약 $7.25)와 지역을 확인하고 적용한다.
2. 뜬 주소를 `.mcp.json`의 `ENGRAM_HUB_URL`에 넣고 앱을 다시 시작한다.
3. 공개 전에 정할 것: GitHub 로그인을 넣을지, 예시 뇌를 둘지.

## 23. 조사 결과와 1순위 기능 (2026-12-05)

### 조사에서 알게 된 것 (요약)

- **핵심 아이디어는 유일하지 않다.** 가까운 MCP 서버: `tutor-mcp`(BKT+FSRS, 선수 그래프, 오개념, 고정된 채점 기준), `learn-everything`, `knowledge-graph-mcp`. README와 Devpost 설명에 차이를 적는다.
- 우리만 가진 것: 매 복습의 선수 개념 점수 전파, 함께 떠올린 개념의 결합, `recall_context`, 3D 뇌, 여러 사람을 가로지르는 허브 질의.
- 가장 큰 공백이던 것: 자동 수집, 세션 시작 시 맥락 주입, 채점 신뢰도, 오개념 추적. 이번에 구현했다.
- 유입의 전제는 `npx` 한 줄 설치와 레지스트리·플러그인 등록이다. ChatGPT와 claude.ai 웹·모바일은 원격 서버만 받는다.
- 허브 공개 전 필요한 것: 개인정보 처리방침, 약관, 만 14세 이상 명시, GitHub 로그인, Cloudflare, 백업. Stripe는 한국 사업자를 받지 않는다(Polar, GitHub Sponsors가 대안).
- Math Academy의 점수 전파는 선수 관계가 아니라 "포함 관계"(0~1 가중치) 위에서 돈다. 우리는 선수 관계에 일률 0.5를 쓴다. 다음에 고칠 것.
- 조사는 하위 에이전트가 웹에서 한 것이고 원문을 다시 확인하지 않았다.

### 채점 기준과 저장된 질문 (`src/memory/assessment.ts`)

- `record_answer`가 `points`(요점별 충족 여부, 최대 6개)를 받는다. 등급은 코드가 계산한다: 전부 충족 3, 힌트를 썼거나 절반 이상 2, 그 미만 1.
- `rating`은 선택이다. 요점이 있으면 등급을 낮추는 데만 쓰이고, 전부 충족일 때만 4로 올릴 수 있다. 요점 없이 `rating`만 주는 옛 방식도 되며 결과에 "확인되지 않은 채점"이라고 알린다.
- `Review`에 `gradedBy`(`rubric`/`rating`), `points`(JSON 문자열), `hints`가 추가됐다.
- 질문은 `(Concept)-[:HAS_QUESTION]->(Question {key, text, keyPoints, asked})`로 남는다. `remember`의 개념에 `question`과 `key_points`를 주면 첫 복습용으로 저장된다.
- `next_question`은 저장된 질문(가장 덜 물은 것), 지난번에 놓친 요점, 열린 오개념을 함께 돌려준다.

### 오개념 추적

- `(Concept)-[:HAS_MISCONCEPTION]->(Misconception {key, belief, correction, times, resolvedAt})`.
- `record_answer`의 `misconception`으로 기록하고, 같은 내용이 다시 나오면 횟수가 오르며 다시 열린다. `resolved`로 닫는다.
- 열린 오개념은 `next_question`, `find_gap`, `recall_context`(지침 포함), `brain_state`, `summarize_session`, 화면의 노드 설명에 나온다.
- 게시 스냅숏에는 들어가지 않는다 (허브가 0으로 다시 쓴다).

### 훅 (`src/hooks/`)

- **세션 시작** (`SessionStart`): 뇌 상태 요약을 세션 맥락에 넣는다. 개념 수, 흐려지는 개념, 사흘 안에 복습할 수, 연속 일수, 열린 오개념, 그리고 에이전트가 할 일. Engram에는 알림 수단이 없어 에이전트의 첫 응답이 알림 역할을 한다.
- **자동 수집** (`Stop`): 에이전트가 2,500자 넘게 썼는데 기록된 것이 없으면 종료를 한 번 막고 `remember`를 요청한다. 무엇을 기록할지는 에이전트가 정한다. 세션당 최대 3번, 에이전트가 스스로 기록하면 다시 세기 시작한다. `stop_hook_active`일 때는 묻지 않는다.
- 끄는 법: `ENGRAM_CAPTURE=off`(수집 요청만), `ENGRAM_HOOKS=off`(전부). 기준 글자 수는 `ENGRAM_CAPTURE_AFTER`.
- 훅 형식은 Claude Code 공식 문서에서 확인했다: `hookSpecificOutput.additionalContext`, `{"decision": "block", "reason": ...}`, 실행 형식(`command` + `args`), `last_assistant_message`. 대화 기록 파일의 형식은 문서에 없어 쓰지 않는다.
- **서버가 저장소를 쓰기로 열고 있으면 읽기 전용으로도 열 수 없다** (Windows에서 "internal error"). 그래서 훅은 실행 중인 서버에 HTTP로 묻는다 (`GET /api/hook/state`). 서버는 뇌 파일 옆에 `<파일>.server.json`으로 포트를 남긴다. 서버가 없으면 파일을 임시 폴더에 복사해서 읽는다. 20절의 "읽기 전용 핸들로 세션 두 개 문제를 풀 수 있다"는 메모는 틀렸다.
- 설치: `npm run hooks -- install`은 설정 파일의 `SessionStart`와 `Stop`에 항목을 더하고, 이 저장소의 스크립트를 가리키는 항목만 건드린다. 다른 설정과 훅은 그대로 둔다 (임시 폴더에서 확인).
- `brain_state`에 `habit`(연속 일수, 오늘 답했는지, 마지막 답 이후 일수, 사흘 안에 복습할 수)과 열린 오개념이 추가됐다.

### 확인한 것과 못 한 것

- `npm test` 47개, `npm run smoke`(채점 기준으로 등급이 정해지는지, 오개념이 닫히는지 포함) 통과.
- 훅 스크립트는 테스트에서 실제로 실행해 출력 형식을 확인했다. **실제 Claude Code 세션에서 훅이 걸리는지는 아직 확인하지 못했다.** 설정 파일을 바꾸는 일이라 사용자 승인 후에 설치한다.
- 예시 뇌(`npm run replay`)는 여전히 `rating`만으로 답을 기록한다. 저장된 질문과 오개념이 없다.

### 다음 후보 (조사 2순위)

- 선수 관계의 가중치와 위쪽 감점, 활동 달력과 실제 유지율 화면, 복습량 예측과 시간 슬라이더, 자신감 입력.

## 24. 포트폴리오용 README와 데모 자료 (2026-12-14)

대회 제출은 사용자가 따로 했다. 이후 이 저장소는 포트폴리오·이력서용으로 쓴다.

### 만든 것

- `README.md`(영문), `README.ko.md`(국문): 문제, 화면(GIF), 빠른 시작, 구조와 그래프 모델(Mermaid), 그래프를 쓰는 이유, 기억 모델, 도구 표, 만들면서 배운 것, 한계, 출처. 1인칭 문장("I", "제가")은 사용자의 목소리로 쓴 것이라 사용자가 확인해야 한다.
- `docs/media/`: `demo.mp4`(118초, 6.8 MB), `hero.gif`, `quiz.gif`, `fuse.gif`, `hub.gif`, 스틸 PNG 10장. 합계 약 22 MB.
- `scripts/demo/record.mjs`: 예시 뇌를 새로 만들고, 실제 Engram 서버와 허브를 띄워 MCP 도구를 호출하면서 화면을 녹화한다. 자막과 도구 호출 목록은 녹화에만 넣는 오버레이다. 실행 전 `npm i --no-save playwright-core`가 필요하고 설치된 Chrome을 쓴다.
- `scripts/demo/cut.mjs`: 녹화본을 ffmpeg로 mp4와 GIF로 자른다. 원본은 `docs/media/raw/`(git 제외).
- `docs/image-prompts.md`: ChatGPT용 프롬프트 7개(커버, 개념의 일생, 읽기와 떠올리기, 점수 전파, 누구의 기억인가, 채점 기준, 허브). 사용자의 블로그 이미지 스킬(`jomin4-image-prompts`)의 공통 스타일과 색 의미를 따랐다.

### 정한 것

- 정확해야 하는 것(화면, 구조도, 그래프 모델)은 생성하지 않는다. 화면은 녹화, 도표는 Mermaid다. 생성 이미지는 개념 설명용이다.
- 생성 이미지는 아직 없다. 검수를 통과한 것만 `docs/media/NN-이름.png`로 넣고 README에 건다 (자리 표는 프롬프트 문서 끝).
- 영상에는 음성이 없다. 자막만 있다.
- GitHub README는 저장소 안의 mp4를 바로 재생하지 못한다. 링크로 걸었다. 재생기를 넣으려면 사용자가 GitHub 편집 화면에 파일을 끌어다 놓거나 YouTube에 올려야 한다.

### 다시 만들 때

```
npm i --no-save playwright-core
node scripts/demo/record.mjs
node scripts/demo/cut.mjs
```
