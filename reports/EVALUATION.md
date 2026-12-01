# ANKEY AX 면접 대비 챗봇 정량 평가 리포트 (`ankey-chat-ops`)

- **프로젝트 제작·검증 기간:** `2026-11-30 ~ 2026-12-01`
- **리포트 생성 시각 (UTC):** `2026-12-01T04:34:18.760Z`
- **정직성 및 출처 고지:** 본 리포트는 2026-11-30 ~ 2026-12-01 기간 중 ANKEY AX 면접 대비를 위해 지원 후 자소서("엔키했던 순간")의 챗봇 문제 해결 구조·수치·개선 루프를 프로젝트 내부 TypeScript 엔진 실행으로 재현·검증한 실측 결과입니다. 과거 운영 원시 로그나 외부 API 호출은 포함하지 않습니다.

---

## 1. 40+ 유사 발화 학습 전/후 의도 인식률 비교

- **표본 수 (`sampleSize`):** `N = 48` (학습 발화 `intents.ts`와 100% 분리된 검증 코퍼스)
- **데이터셋 (`datasetLabel`):** `held_out_utterance_corpus_v1 (src/data/scenarios.ts, zero overlap with intents.ts)`
- **측정 조건 (`conditions`):** classifyIntent(query, baseline|tuned) executed directly in-repo without external APIs; buildPeriod 2026-11-30 ~ 2026-12-01

| 구분 | 정분류 건수 | 전체 인식률 | 비고 |
|---|---|---|---|
| **Baseline (초기 키워드)** | 19 / 48 | **39.6%** | 좁은 키워드 매칭, 동의어·오타·제외구문 미지원 |
| **Tuned (40+ 발화 & 엔티티 확장)** | 45 / 48 | **93.8%** | `@회비_동의어`, 자모 오타 보정, 제외 구문 분리, 복합어 가드 |
| **개선 폭 (Lift)** | +26건 | **+54.2%p** | 역전(회귀) 케이스: 0건 |

### 의도별 정확도 세부 표

| 의도 | 표본 수 | Baseline 정확도 | Tuned 정확도 | Tuned Precision | Tuned Recall |
|---|---|---|---|---|---|
| 일정(schedule) | 9 | 4/9 (44.4%) | 8/9 (88.9%) | 100.0% | 88.9% |
| 활동비(fee) | 10 | 3/10 (30.0%) | 9/10 (90.0%) | 100.0% | 90.0% |
| 지원자격(eligibility) | 9 | 1/9 (11.1%) | 8/9 (88.9%) | 100.0% | 88.9% |
| 면접 팁(interview_tips) | 6 | 2/6 (33.3%) | 6/6 (100.0%) | 100.0% | 100.0% |
| 지원서 링크(apply_link) | 5 | 1/5 (20.0%) | 5/5 (100.0%) | 100.0% | 100.0% |
| 미인식/범위외(fallback) | 9 | 8/9 (88.9%) | 9/9 (100.0%) | 75.0% | 100.0% |

### 주요 개선 사례 (Baseline 실패 → Tuned 성공: 총 26건 중 상위 12건)

| ID | 발화 | 기대 의도 | Baseline | Tuned (신뢰도) | 매칭 규칙 |
|---|---|---|---|---|---|
| `u_sch_01` | 서류 마감이 며칠까지예요? | `schedule` | `fallback` | `schedule` (0.99) | `tuned:entity:@일정_핵심:서류마감+cue:schedule_time+sim:0.18` |
| `u_sch_02` | 언제 뽑는지 궁금해요 | `schedule` | `fallback` | `schedule` (0.66) | `tuned:cue:schedule_time+sim:0.31` |
| `u_sch_03` | 면접날짜가 어떻게 되나요? | `schedule` | `fallback` | `schedule` (0.82) | `tuned:entity:@일정_핵심:면접날짜+cue:schedule_interview_date+sim:0.06` |
| `u_sch_06` | 일저 언제에요 | `schedule` | `fallback` | `schedule` (0.99) | `tuned:cue:schedule_time+sim:0.14+fuzzy_jamo:일저~일정` |
| `u_fee_01` | 돈 내야 하나요? | `fee` | `fallback` | `fee` (0.97) | `tuned:entity:@회비_동의어:돈+cue:fee_colloquial+sim:0.56` |
| `u_fee_02` | 참가비 있어요? | `fee` | `fallback` | `fee` (0.83) | `tuned:entity:@회비_동의어:참가비+cue:fee_colloquial+sim:0.18` |
| `u_fee_03` | 가입비 있나요 | `fee` | `fallback` | `fee` (0.90) | `tuned:entity:@회비_동의어:가입비+cue:fee_colloquial+sim:0.38` |
| `u_fee_06` | 무료로 활동할 수 있나요? | `fee` | `fallback` | `fee` (0.99) | `tuned:entity:@회비_동의어:무료+cue:fee_colloquial+sim:0.64` |
| `u_fee_07` | 비용부담 있나요 | `fee` | `fallback` | `fee` (0.88) | `tuned:entity:@회비_동의어:비용+cue:fee_colloquial+sim:0.32` |
| `u_fee_09` | 일정 말고 회비 | `fee` | `schedule` | `fee` (0.60) | `tuned:entity:@회비_동의어:회비+sim:0.21` |
| `u_eli_02` | 비전공자도 지원 가능한가요? | `eligibility` | `fallback` | `eligibility` (0.99) | `tuned:entity:@지원자격_핵심:비전공자+cue:eligibility_applicant+sim:0.38` |
| `u_eli_03` | 휴학생은 안 되나요? | `eligibility` | `fallback` | `eligibility` (0.99) | `tuned:entity:@지원자격_핵심:휴학생+cue:eligibility_applicant+sim:0.21` |

### 잔여 한계 및 운영진 보완 후보 (3건)

- **`u_sch_09` "이번 주 주말까지 내면 되는 거 맞죠?"**: 기대 `schedule` / 예측 `fallback` (0.03) — 최고 점수(0.03)가 임계값(0.55) 미만으로 운영진 전달 → 개선안: 암묵적 기한·은유 표현 패턴을 운영진 검수 큐 기반 추가 학습 후보로 등록
- **`u_fee_10` "지갑 열어야 되나요 ㅠㅠ"**: 기대 `fee` / 예측 `fallback` (0.08) — 최고 점수(0.08)가 임계값(0.55) 미만으로 운영진 전달 → 개선안: 암묵적 기한·은유 표현 패턴을 운영진 검수 큐 기반 추가 학습 후보로 등록
- **`u_eli_09` "졸업유예생인데 껴주시나요"**: 기대 `eligibility` / 예측 `fallback` (0.54) — 최고 점수(0.54)가 임계값(0.55) 미만으로 운영진 전달 → 개선안: 구어체 표현("껴주시나요") 동의어 확장 및 신뢰도 임계값 경계 튜닝

---

## 2. 핵심 안내 문구 2종 A/B 비교 실험

- **표본 수 (`sampleSize`):** `N = 32` (동일 지원자 페르소나 32명씩 A/B 양쪽 실행)
- **데이터셋 (`datasetLabel`):** `deterministic_ab_persona_journeys_v1 (N=32 per arm)`
- **측정 조건 (`conditions`):** processUserTurn(tuned) across 32 deterministic applicant personas; Arm A=(variant_a_dry, v1_stiff) vs Arm B=(variant_b_hook, v2_mascot); 2026-11-30 ~ 2026-12-01

| 실험군 | 대화 지속률 (2턴 이상) | 다음 행동 전환율 (기출/지원서) | 지원서 링크 도달율 | 평균 턴 수 |
|---|---|---|---|---|
| **A안: v1 건조한 단답형 안내** | 8/32 (**25.0%**) | 8/32 (**25.0%**) | 21.9% | 1.34 |
| **B안: v2 마스코트 + 꼬리물기 유도** | 26/32 (**81.3%**) | 26/32 (**81.3%**) | 56.3% | 2.03 |
| **개선 효과 (B - A)** | **+56.3%p** | **+56.3%p** | — | **+0.69턴** |

---

## 3. 퍼널 단계별 이탈 현황 및 답변 실패 질문 표

- **표본 수 (`sampleSize`):** `N = 133`
- **데이터셋 (`datasetLabel`):** `ab_funnel_and_processUserTurn_failure_logs_v1`
- **측정 조건 (`conditions`):** Funnel N=32 per arm (64 sessions) from A/B simulation logs; Failure triage evaluated across N=48 held-out + N=21 free-text workload processUserTurn logs (global dedup by normalized query); 2026-11-30 ~ 2026-12-01

### 퍼널 단계별 전환·이탈 현황

| 퍼널 단계 | Arm A (건조한 단답) | Arm B (마스코트+꼬리물기) | Arm B 전 단계 대비 이탈 |
|---|---|---|---|
| 1. 진입 (Entry) | 32/32 (100.0%) | 32/32 (100.0%) | 0건 (0.0%) |
| 2. 3대 핵심 의도 응답 (Core Intent) | 32/32 (100.0%) | 32/32 (100.0%) | 0건 (0.0%) |
| 3. 꼬리물기 유도 노출 (Follow-up Hook) | 0/32 (0.0%) | 32/32 (100.0%) | 0건 (0.0%) |
| 4. 다음 행동 전환 완료 (CTA Completed) | 8/32 (25.0%) | 26/32 (81.3%) | 6건 (18.8%) |
| 이탈/미인식 운영진 전달 (Fallback Handoff) | 0/32 (0.0%) | 0/32 (0.0%) | 0건 (0.0%) |

> 참고: Arm A(단답형)에서는 꼬리물기 유도 칩이 노출되지 않아 3단계(`followup_hook`) 노출은 0건이며, 4단계(`cta_completed`) 8건은 유도 없이 스스로 후속 질문을 입력한 자발적 사용자(`self_motivated`)의 직접 전환입니다.

### 답변 실패·우회 질문 검수 표 (상위 15건 / 전체 37건)

| 질문 발화 | 기대 의도 | Baseline | Tuned | 상태 | 권장 개선 조치 |
|---|---|---|---|---|---|
| 서류 마감이 며칠까지예요? | `schedule` | `fallback` | `schedule` | 해결됨 | schedule 의도 구어체 유사 발화 추가 학습 |
| 언제 뽑는지 궁금해요 | `schedule` | `fallback` | `schedule` | 해결됨 | schedule 의도 구어체 유사 발화 추가 학습 |
| 면접날짜가 어떻게 되나요? | `schedule` | `fallback` | `schedule` | 해결됨 | schedule 의도 구어체 유사 발화 추가 학습 |
| 일저 언제에요 | `schedule` | `fallback` | `schedule` | 해결됨 | 띄어쓰기 정규화 및 한글 자모(Jamo) 편집거리 오타 보정 적용 |
| 이번 주 주말까지 내면 되는 거 맞죠? | `schedule` | `fallback` | `fallback` | 잔여 보완 | 암묵적 기한·은유 표현 패턴을 운영진 검수 큐 기반 추가 학습 후보로 등록 |
| 돈 내야 하나요? | `fee` | `fallback` | `fee` | 해결됨 | @회비_동의어 엔티티 및 구어체 발화("돈", "참가비", "가입비") 확장 |
| 참가비 있어요? | `fee` | `fallback` | `fee` | 해결됨 | @회비_동의어 엔티티 및 구어체 발화("돈", "참가비", "가입비") 확장 |
| 가입비 있나요 | `fee` | `fallback` | `fee` | 해결됨 | @회비_동의어 엔티티 및 구어체 발화("돈", "참가비", "가입비") 확장 |
| 무료로 활동할 수 있나요? | `fee` | `fallback` | `fee` | 해결됨 | @회비_동의어 엔티티 및 구어체 발화("돈", "참가비", "가입비") 확장 |
| 비용부담 있나요 | `fee` | `fallback` | `fee` | 해결됨 | 띄어쓰기 정규화 및 한글 자모(Jamo) 편집거리 오타 보정 적용 |
| 일정 말고 회비 | `fee` | `schedule` | `fee` | 해결됨 | 제외 접속어("말고", "빼고") 전·후단 분리 및 후단 의도 우선 가중치 |
| 지갑 열어야 되나요 ㅠㅠ | `fee` | `fallback` | `fallback` | 잔여 보완 | 암묵적 기한·은유 표현 패턴을 운영진 검수 큐 기반 추가 학습 후보로 등록 |
| 비전공자도 지원 가능한가요? | `eligibility` | `fallback` | `eligibility` | 해결됨 | 지원자격(비전공자·휴학생·병행 등) 구어체 조건 표현 추가 학습 |
| 휴학생은 안 되나요? | `eligibility` | `fallback` | `eligibility` | 해결됨 | 지원자격(비전공자·휴학생·병행 등) 구어체 조건 표현 추가 학습 |
| 1학년 새내기도 뽑나요? | `eligibility` | `fallback` | `eligibility` | 해결됨 | 지원자격(비전공자·휴학생·병행 등) 구어체 조건 표현 추가 학습 |

---

## 4. 일평균 30건 기준 단순 문의 절감 효과

- **표본 수 (`sampleSize`):** `N = 30` (3대 핵심 의도 70% = 21건, 롱테일·범위외 30% = 9건)
- **데이터셋 (`datasetLabel`):** `daily_workload_30_weighted_model_v1 (21 core=70%, 9 long-tail/OOS=30%)`
- **측정 조건 (`conditions`):** 30-inquiry/day weighted profile executed via processUserTurn in baseline vs tuned; 2026-11-30 ~ 2026-12-01

| 운영 모드 | 버튼 자동 응대 | 자유입력 자동 응대 | 정확 자동 응대율 | 오탐 건수 | 운영진 전달 건수(비율) |
|---|---|---|---|---|---|
| **Baseline (초기)** | 9건 | 5건 | 13/30 (**43.3%**) | 1건 | 16건 (53.3%) |
| **Tuned (개선)** | 9건 | 15건 | 24/30 (**80.0%**) | 0건 | 6건 (20.0%) |
| **개선 효과** | — | +10건 | **+36.7%p** (+11건) | -1건 감소 | 미인식·범위외 정확 분류 |

### 일평균 30건 의도 분포 및 자동 응대 내역

| 의도 분류 | 일평균 비중 | Baseline 자동 응대 | Tuned 자동 응대 |
|---|---|---|---|
| 일정(schedule) | 8건 (26.7%) | 5건 | 7건 |
| 활동비(fee) | 7건 (23.3%) | 3건 | 7건 |
| 지원자격(eligibility) | 6건 (20.0%) | 2건 | 6건 |
| 면접 팁(interview_tips) | 2건 (6.7%) | 2건 | 2건 |
| 지원서 링크(apply_link) | 2건 (6.7%) | 1건 | 2건 |
| 미인식/범위외(fallback) | 5건 (16.7%) | 0건 | 0건 |
