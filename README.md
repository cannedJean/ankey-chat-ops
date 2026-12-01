# ankey-chat-ops

동아리 모집 안내 챗봇을 **운영하며 숫자로 개선하는 과정**을 재현한 쇼케이스입니다.
제작·검증 기간은 `2026-11-30 ~ 2026-12-01`이며, 모든 수치는 이 저장소의 TypeScript 엔진을 직접 실행해 얻은 시뮬레이션 결과입니다. 과거 운영 원시 로그나 외부 API는 사용하지 않습니다.

## 화면 구성

| 영역 | 내용 |
|---|---|
| 실시간 채팅 실험실 | 지식 모드(개선 전/후), 말투(v1 안내문/v2 마스코트), 안내 문구(A안 단답/B안 꼬리물기)를 바꿔 가며 직접 대화. 바로연결 버튼, 한글 IME 조합 중 Enter 차단, 미인식 문의 → 운영진 전달 큐(검수 완료 처리) |
| ① 40+ 발화 인식률 | 학습 발화와 분리된 검증 코퍼스(N=48)로 Baseline vs Tuned 인식률·의도별 재현율/정밀도·개선 사례·잔여 한계 |
| ② A/B 문구 실험 | 결정론적 페르소나 32명 × 2개 실험군의 대화 지속률·다음 행동 전환율·지원서 도달률 |
| ③ 퍼널·실패 로그 | 퍼널 단계별 전환/이탈, 실패 발화 검수 표(유형·권장 개선 조치), 현재 세션 로그 JSON/CSV 내보내기 |
| ④ 일 30건 절감 효과 | 일평균 30건 가중치 프로필에서 봇 자동 응대 vs 운영진 전달 비교 |

대시보드는 `npm run eval`과 **같은 함수(`runFullEvaluation`)를 브라우저에서 재실행**하므로 CLI 리포트와 수치가 1:1로 일치합니다.

## 구조

```
src/
  engine/   # 순수 TS 엔진 (DOM·Node 의존 없음): tokenizer → classifier → chatbot → simulator
  data/     # 의도·엔티티·응답 카탈로그(intents.ts), 검증/시나리오 데이터(scenarios.ts)
  cli/      # npm run eval → reports/eval-report.json, reports/EVALUATION.md
  ui/       # React 19 + Tailwind v4 화면 (useChatSession 훅, 채팅·큐·대시보드 컴포넌트)
  App.tsx, main.tsx
tests/
  engine/   # 엔진 단위 테스트 (Vitest)
  ui/       # 화면 단위 테스트 (Vitest + Testing Library, jsdom)
  e2e/      # Playwright 4-tier 시나리오 (기능 · 경계 · 조합 · 실사용 여정)
```

## 실행

```bash
npm install
npm run dev            # 개발 서버
npm run build          # 타입체크 + 프로덕션 빌드
npm test               # 엔진·UI 단위 테스트
npm run eval           # 정량 평가 리포트 재생성 (reports/)
npm run test:e2e       # Playwright E2E (빌드 후 vite preview, 설치된 Chrome 사용)
```
