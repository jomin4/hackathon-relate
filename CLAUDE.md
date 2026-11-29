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

| 항목 | 배점 |
|---|---|
| Relate 활용과 연결된 맥락 | 30 |
| 기능과 완성도 | 25 |
| 유용성 | 20 |
| 문서화와 재현 가능성 | 15 |
| 창의성 | 10 |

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
- [ ] 아이디어 확정
- [ ] 언어/런타임 확정 (Python, Node.js, 브라우저 WASM 중)

## 8. 아이디어 후보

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
