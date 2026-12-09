<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 사람이 읽기 쉬운 코드

코드를 작성하거나 수정할 때 [코드 컨벤션](docs/code-conventions.md)을 따른다.

- 대상과 역할이 드러나는 이름을 쓴다: `movie`, `filmLog`, `userId`, `groupId`, `selectedListId`.
- 함수는 동작과 대상을 표현한다. 조회·저장·삭제, 순수 판정·예외를 던지는 검사를 이름으로 구분한다.
- 한 줄에 여러 상태 선언·문장·분기·긴 JSX를 압축하지 않는다. 중첩 삼항 연산자를 피한다.
- 불리언, ID, 단위, 페이지 인덱스가 이름에서 구분되게 한다. 모호한 선택적 인자·불리언 조합은 옵션 객체를 검토한다.
- UI 안에 복잡한 이벤트 처리를 넣지 않는다. 서로 다른 상태·작업이 모인 컴포넌트는 책임별로 분리한다.
- DB·JSON·localStorage·API 계약을 이름 정리만을 위해 바꾸지 않는다. 기존 동작과 다른 작업의 변경을 보존한다.
- 포맷 변경, 이름 변경, 기능 변경을 구분하고 변경에 맞는 기존 테스트·타입 검사·lint를 수행한다.

기존 개선 지점은 [2026-12-08 가독성 점검](docs/readability-audit-2026-12-08.md)을 참고한다.
