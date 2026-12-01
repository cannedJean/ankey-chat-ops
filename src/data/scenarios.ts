import type { IntentId, UtteranceCategory } from '../engine/types';

export interface LabeledUtterance {
  id: string;
  query: string;
  expectedIntent: IntentId;
  category: UtteranceCategory;
  knownHardEdge?: boolean;
  notes: string;
}

export interface ABUserPersona {
  id: string;
  personaLabel: string;
  initialInput: {
    text: string;
    inputType: 'button' | 'text';
    payloadIntent?: IntentId;
  };
  patience: 'low' | 'medium' | 'high';
  followUpPropensity: 'needs_hook' | 'self_motivated' | 'single_turn_only';
  preferredCta: 'interview_tips' | 'apply_link';
}

export interface DailyWorkloadItem {
  id: string;
  bucket: 'core_3_intents' | 'long_tail_or_oos';
  inputType: 'button' | 'text';
  query: string;
  payloadIntent?: IntentId;
  expectedIntent: IntentId;
}

/**
 * Held-out utterance evaluation corpus (N = 48).
 * Strictly disjoint from TRAINING_UTTERANCES in src/data/intents.ts.
 */
export const EVAL_UTTERANCES: LabeledUtterance[] = [
  // Schedule (9)
  {
    id: 'u_sch_01',
    query: '서류 마감이 며칠까지예요?',
    expectedIntent: 'schedule',
    category: 'core_colloquial',
    notes: 'Baseline misses 마감/며칠; tuned matches deadline cue',
  },
  {
    id: 'u_sch_02',
    query: '언제 뽑는지 궁금해요',
    expectedIntent: 'schedule',
    category: 'core_colloquial',
    notes: 'Colloquial schedule inquiry (언제 뽑)',
  },
  {
    id: 'u_sch_03',
    query: '면접날짜가 어떻게 되나요?',
    expectedIntent: 'schedule',
    category: 'core_colloquial',
    notes: 'Compacted 면접날짜',
  },
  {
    id: 'u_sch_04',
    query: '합격 발표 언제 나요?',
    expectedIntent: 'schedule',
    category: 'core_colloquial',
    notes: 'Canonical announcement date query',
  },
  {
    id: 'u_sch_05',
    query: '모집일정 알려주세요',
    expectedIntent: 'schedule',
    category: 'core_colloquial',
    notes: 'Canonical schedule anchor without space',
  },
  {
    id: 'u_sch_06',
    query: '일저 언제에요',
    expectedIntent: 'schedule',
    category: 'typo_spacing',
    notes: 'Jamo typo 일저 -> 일정',
  },
  {
    id: 'u_sch_07',
    query: '면접일정언제임',
    expectedIntent: 'schedule',
    category: 'typo_spacing',
    notes: 'No-space informal schedule inquiry',
  },
  {
    id: 'u_sch_08',
    query: '회비 말고 모집 일정만 알려줘',
    expectedIntent: 'schedule',
    category: 'negation_exclusion',
    notes: 'Exclusion split ignores 회비 and classifies schedule',
  },
  {
    id: 'u_sch_09',
    query: '이번 주 주말까지 내면 되는 거 맞죠?',
    expectedIntent: 'schedule',
    category: 'hard_edge_case',
    knownHardEdge: true,
    notes: 'Implicit deadline phrasing without explicit schedule keywords',
  },

  // Fee (10)
  {
    id: 'u_fee_01',
    query: '돈 내야 하나요?',
    expectedIntent: 'fee',
    category: 'entity_synonym',
    notes: '@회비_동의어 colloquial fee query',
  },
  {
    id: 'u_fee_02',
    query: '참가비 있어요?',
    expectedIntent: 'fee',
    category: 'entity_synonym',
    notes: '@회비_동의어 참가비 query',
  },
  {
    id: 'u_fee_03',
    query: '가입비 있나요',
    expectedIntent: 'fee',
    category: 'entity_synonym',
    notes: '@회비_동의어 가입비 query',
  },
  {
    id: 'u_fee_04',
    query: '회비 얼마인가요',
    expectedIntent: 'fee',
    category: 'entity_synonym',
    notes: 'Fee amount inquiry',
  },
  {
    id: 'u_fee_05',
    query: '활동비 얼마나 들어요?',
    expectedIntent: 'fee',
    category: 'core_colloquial',
    notes: 'Canonical 활동비 query',
  },
  {
    id: 'u_fee_06',
    query: '무료로 활동할 수 있나요?',
    expectedIntent: 'fee',
    category: 'entity_synonym',
    notes: '@회비_동의어 무료 query',
  },
  {
    id: 'u_fee_07',
    query: '비용부담 있나요',
    expectedIntent: 'fee',
    category: 'typo_spacing',
    notes: 'Compound no-space 비용부담',
  },
  {
    id: 'u_fee_08',
    query: '활동비얼마',
    expectedIntent: 'fee',
    category: 'typo_spacing',
    notes: 'No-space short fee query',
  },
  {
    id: 'u_fee_09',
    query: '일정 말고 회비',
    expectedIntent: 'fee',
    category: 'negation_exclusion',
    notes: 'Exclusion split ignores 일정 and selects fee',
  },
  {
    id: 'u_fee_10',
    query: '지갑 열어야 되나요 ㅠㅠ',
    expectedIntent: 'fee',
    category: 'hard_edge_case',
    knownHardEdge: true,
    notes: 'Idiomatic slang phrasing without fee entities',
  },

  // Eligibility (9)
  {
    id: 'u_eli_01',
    query: '지원자격이 어떻게 되나요?',
    expectedIntent: 'eligibility',
    category: 'core_colloquial',
    notes: 'Canonical eligibility query',
  },
  {
    id: 'u_eli_02',
    query: '비전공자도 지원 가능한가요?',
    expectedIntent: 'eligibility',
    category: 'conditional_eligibility',
    notes: 'Conditional non-major eligibility query',
  },
  {
    id: 'u_eli_03',
    query: '휴학생은 안 되나요?',
    expectedIntent: 'eligibility',
    category: 'conditional_eligibility',
    notes: 'Conditional leave-of-absence eligibility query',
  },
  {
    id: 'u_eli_04',
    query: '1학년 새내기도 뽑나요?',
    expectedIntent: 'eligibility',
    category: 'core_colloquial',
    notes: 'Freshman eligibility query',
  },
  {
    id: 'u_eli_05',
    query: '지언자격 궁금해요',
    expectedIntent: 'eligibility',
    category: 'typo_spacing',
    notes: 'Jamo typo 지언자격 -> 지원자격',
  },
  {
    id: 'u_eli_06',
    query: '코딩 전혀 못해도 들어갈 수 있나요?',
    expectedIntent: 'eligibility',
    category: 'core_colloquial',
    notes: 'Beginner prerequisite query',
  },
  {
    id: 'u_eli_07',
    query: '다른 동아리랑 겹쳐도 상관없나요?',
    expectedIntent: 'eligibility',
    category: 'core_colloquial',
    notes: 'Dual-membership eligibility query',
  },
  {
    id: 'u_eli_08',
    query: '전공 무관으로 누구나 신청 되나요',
    expectedIntent: 'eligibility',
    category: 'core_colloquial',
    notes: 'Major-agnostic eligibility query',
  },
  {
    id: 'u_eli_09',
    query: '졸업유예생인데 껴주시나요',
    expectedIntent: 'eligibility',
    category: 'hard_edge_case',
    knownHardEdge: true,
    notes: 'Colloquial slang 껴주시나요 lowers confidence',
  },

  // Follow-up intents (11: 6 interview_tips + 5 apply_link)
  {
    id: 'u_tip_01',
    query: '면접 팁 좀 주세요',
    expectedIntent: 'interview_tips',
    category: 'followup_intent',
    notes: 'Canonical interview tips query',
  },
  {
    id: 'u_tip_02',
    query: '작년 기출 질문 뭐 나왔어요?',
    expectedIntent: 'interview_tips',
    category: 'followup_intent',
    notes: 'Colloquial past interview questions inquiry',
  },
  {
    id: 'u_tip_03',
    query: '면접 준비 어떻게 해야 하나요?',
    expectedIntent: 'interview_tips',
    category: 'followup_intent',
    notes: 'Interview preparation inquiry',
  },
  {
    id: 'u_tip_04',
    query: '면접때 뭐 물어보나요',
    expectedIntent: 'interview_tips',
    category: 'typo_spacing',
    notes: 'No-space 면접때 + 물어보나요',
  },
  {
    id: 'u_tip_05',
    query: '일정 말고 면접 잘 보는 법 알려줘',
    expectedIntent: 'interview_tips',
    category: 'negation_exclusion',
    notes: 'Exclusion split ignores 일정 and selects interview_tips',
  },
  {
    id: 'u_tip_06',
    query: '떨리는데 합격 꿀팁 있나요',
    expectedIntent: 'interview_tips',
    category: 'followup_intent',
    notes: 'Colloquial 꿀팁 synonym',
  },
  {
    id: 'u_app_01',
    query: '지원서 링크 주세요',
    expectedIntent: 'apply_link',
    category: 'followup_intent',
    notes: 'Canonical apply link query',
  },
  {
    id: 'u_app_02',
    query: '어디서 신청하나요?',
    expectedIntent: 'apply_link',
    category: 'followup_intent',
    notes: 'Colloquial application route query',
  },
  {
    id: 'u_app_03',
    query: '구글폼 주소 알려주세요',
    expectedIntent: 'apply_link',
    category: 'followup_intent',
    notes: 'Form link synonym query',
  },
  {
    id: 'u_app_04',
    query: '지원하기 버튼이 안 보여요',
    expectedIntent: 'apply_link',
    category: 'followup_intent',
    notes: 'Application button troubleshooting query',
  },
  {
    id: 'u_app_05',
    query: '신청링크어디',
    expectedIntent: 'apply_link',
    category: 'typo_spacing',
    notes: 'No-space short apply link query',
  },

  // Fallback / Out-of-Scope / Substring traps (9)
  {
    id: 'u_oos_01',
    query: '활동복 사이즈 어떻게 돼요?',
    expectedIntent: 'fallback',
    category: 'oos_substring_trap',
    notes: 'Substring trap: 활동 in 활동복 must not trigger fee',
  },
  {
    id: 'u_oos_02',
    query: '회식 자주 하나요?',
    expectedIntent: 'fallback',
    category: 'oos_substring_trap',
    notes: 'Substring trap: 회 in 회식 must not trigger fee',
  },
  {
    id: 'u_oos_03',
    query: '동방 위치가 어디예요?',
    expectedIntent: 'fallback',
    category: 'oos_general',
    notes: 'Out-of-scope club room location query',
  },
  {
    id: 'u_oos_04',
    query: 'ㅁㄴㅇㄹ',
    expectedIntent: 'fallback',
    category: 'oos_gibberish',
    notes: 'Pure Hangul jamo gibberish',
  },
  {
    id: 'u_oos_05',
    query: '면접 복장은 정장 입어야 하나요?',
    expectedIntent: 'fallback',
    category: 'oos_general',
    notes: 'Out-of-scope dress code query',
  },
  {
    id: 'u_oos_06',
    query: '노트북 꼭 맥북이어야 하나요?',
    expectedIntent: 'fallback',
    category: 'oos_general',
    notes: 'Out-of-scope hardware requirement query',
  },
  {
    id: 'u_oos_07',
    query: '일정표 PDF 어디서 받나요',
    expectedIntent: 'fallback',
    category: 'oos_substring_trap',
    notes: 'Substring trap: 일정 in 일정표 PDF must not trigger schedule',
  },
  {
    id: 'u_oos_08',
    query: '동아리실 비밀번호 뭐예요?',
    expectedIntent: 'fallback',
    category: 'oos_general',
    notes: 'Out-of-scope club room password query',
  },
  {
    id: 'u_oos_09',
    query: 'asdfqwer1234',
    expectedIntent: 'fallback',
    category: 'oos_gibberish',
    notes: 'Latin alphanumeric gibberish',
  },
];

/**
 * Deterministic A/B applicant persona suite (N = 32).
 * Every persona is executed through processUserTurn() under Arm A and Arm B.
 */
export const AB_SCENARIOS: ABUserPersona[] = [
  // 16 needs_hook personas (schedule 6, fee 5, eligibility 5)
  {
    id: 'ab_01',
    personaLabel: '일정 버튼 클릭 후 기출 질문에 반응하는 지원자',
    initialInput: { text: '일정 안내', inputType: 'button', payloadIntent: 'schedule' },
    patience: 'medium',
    followUpPropensity: 'needs_hook',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_02',
    personaLabel: '서류 마감 문의 후 기출·지원서까지 이어보는 적극 지원자',
    initialInput: { text: '서류 마감이 며칠까지예요?', inputType: 'text' },
    patience: 'high',
    followUpPropensity: 'needs_hook',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_03',
    personaLabel: '면접 날짜만 보려다 꼬리물기에 반응하는 지원자',
    initialInput: { text: '면접날짜가 어떻게 되나요?', inputType: 'text' },
    patience: 'low',
    followUpPropensity: 'needs_hook',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_04',
    personaLabel: '합격 발표 일정 확인 후 지원 링크로 이동하는 지원자',
    initialInput: { text: '합격 발표 언제 나요?', inputType: 'text' },
    patience: 'medium',
    followUpPropensity: 'needs_hook',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_05',
    personaLabel: '일정 버튼으로 진입해 바로 지원서를 확인하는 고관여 지원자',
    initialInput: { text: '일정 안내', inputType: 'button', payloadIntent: 'schedule' },
    patience: 'high',
    followUpPropensity: 'needs_hook',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_06',
    personaLabel: '모집일정 직접 입력 후 면접 팁을 눌러보는 지원자',
    initialInput: { text: '모집일정 알려주세요', inputType: 'text' },
    patience: 'medium',
    followUpPropensity: 'needs_hook',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_07',
    personaLabel: '활동비 버튼 클릭 후 안내 문구 유도 시 지원서로 이동하는 지원자',
    initialInput: { text: '활동비 안내', inputType: 'button', payloadIntent: 'fee' },
    patience: 'medium',
    followUpPropensity: 'needs_hook',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_08',
    personaLabel: '돈 내야 하는지 물은 뒤 기출 팁을 눌러보는 지원자',
    initialInput: { text: '돈 내야 하나요?', inputType: 'text' },
    patience: 'high',
    followUpPropensity: 'needs_hook',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_09',
    personaLabel: '참가비 확인 후 칩 유도가 있을 때만 계속 탐색하는 지원자',
    initialInput: { text: '참가비 있어요?', inputType: 'text' },
    patience: 'low',
    followUpPropensity: 'needs_hook',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_10',
    personaLabel: '무료 여부 질문 후 마스코트 안내를 따라 지원서로 이동하는 지원자',
    initialInput: { text: '무료로 활동할 수 있나요?', inputType: 'text' },
    patience: 'medium',
    followUpPropensity: 'needs_hook',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_11',
    personaLabel: '활동비 버튼 확인 뒤 기출과 지원서를 모두 보는 지원자',
    initialInput: { text: '활동비 안내', inputType: 'button', payloadIntent: 'fee' },
    patience: 'high',
    followUpPropensity: 'needs_hook',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_12',
    personaLabel: '지원자격 버튼 클릭 후 면접 준비 팁에 반응하는 지원자',
    initialInput: { text: '지원자격 안내', inputType: 'button', payloadIntent: 'eligibility' },
    patience: 'medium',
    followUpPropensity: 'needs_hook',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_13',
    personaLabel: '비전공자 가능 여부 확인 후 기출 질문까지 확인하는 지원자',
    initialInput: { text: '비전공자도 지원 가능한가요?', inputType: 'text' },
    patience: 'high',
    followUpPropensity: 'needs_hook',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_14',
    personaLabel: '휴학생 가능 여부 확인 후 칩 클릭으로만 이어가는 지원자',
    initialInput: { text: '휴학생은 안 되나요?', inputType: 'text' },
    patience: 'low',
    followUpPropensity: 'needs_hook',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_15',
    personaLabel: '지원자격 버튼 후 바로 지원서 링크를 여는 지원자',
    initialInput: { text: '지원자격 안내', inputType: 'button', payloadIntent: 'eligibility' },
    patience: 'medium',
    followUpPropensity: 'needs_hook',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_16',
    personaLabel: '초보자 가능 여부 확인 뒤 1버튼 유도에 반응하는 지원자',
    initialInput: { text: '코딩 전혀 못해도 들어갈 수 있나요?', inputType: 'text' },
    patience: 'low',
    followUpPropensity: 'needs_hook',
    preferredCta: 'interview_tips',
  },

  // 10 self_motivated personas (high 6, medium 2, low 2)
  {
    id: 'ab_17',
    personaLabel: '일정 확인 후 직접 기출 질문까지 찾아보는 능동 지원자',
    initialInput: { text: '일정 안내', inputType: 'button', payloadIntent: 'schedule' },
    patience: 'high',
    followUpPropensity: 'self_motivated',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_18',
    personaLabel: '모집 일정 확인 뒤 바로 지원서 링크를 요청하는 능동 지원자',
    initialInput: { text: '언제 뽑는지 궁금해요', inputType: 'text' },
    patience: 'high',
    followUpPropensity: 'self_motivated',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_19',
    personaLabel: '일정 조회 후 직접 입력으로 면접 팁을 묻는 지원자',
    initialInput: { text: '면접날짜가 어떻게 되나요?', inputType: 'text' },
    patience: 'medium',
    followUpPropensity: 'self_motivated',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_20',
    personaLabel: '인내심이 낮아 버튼이 없으면 이탈하는 능동형 지원자 1',
    initialInput: { text: '일정 안내', inputType: 'button', payloadIntent: 'schedule' },
    patience: 'low',
    followUpPropensity: 'self_motivated',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_21',
    personaLabel: '회비 확인 뒤 기출 질문과 지원서까지 진행하는 지원자',
    initialInput: { text: '회비 얼마인가요', inputType: 'text' },
    patience: 'high',
    followUpPropensity: 'self_motivated',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_22',
    personaLabel: '활동비 확인 후 지원서 작성을 요청하는 지원자',
    initialInput: { text: '활동비 안내', inputType: 'button', payloadIntent: 'fee' },
    patience: 'high',
    followUpPropensity: 'self_motivated',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_23',
    personaLabel: '인내심이 낮아 CTA 칩이 있을 때만 전환되는 능동형 지원자 2',
    initialInput: { text: '가입비 있나요', inputType: 'text' },
    patience: 'low',
    followUpPropensity: 'self_motivated',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_24',
    personaLabel: '지원자격 확인 후 기출 질문까지 탐색하는 지원자',
    initialInput: { text: '지원자격 안내', inputType: 'button', payloadIntent: 'eligibility' },
    patience: 'high',
    followUpPropensity: 'self_motivated',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_25',
    personaLabel: '신입생 자격 확인 뒤 지원서 링크로 이동하는 지원자',
    initialInput: { text: '1학년 새내기도 뽑나요?', inputType: 'text' },
    patience: 'medium',
    followUpPropensity: 'self_motivated',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_26',
    personaLabel: '전공 무관 확인 후 바로 지원서까지 완주하는 지원자',
    initialInput: { text: '전공 무관으로 누구나 신청 되나요', inputType: 'text' },
    patience: 'high',
    followUpPropensity: 'self_motivated',
    preferredCta: 'apply_link',
  },

  // 6 single_turn_only personas (fact checkers who leave after Turn 1 in both arms)
  {
    id: 'ab_27',
    personaLabel: '일정만 단건 확인하고 종료하는 방문자 1',
    initialInput: { text: '일정 안내', inputType: 'button', payloadIntent: 'schedule' },
    patience: 'low',
    followUpPropensity: 'single_turn_only',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_28',
    personaLabel: '합격 발표일만 빠르게 확인하고 종료하는 방문자 2',
    initialInput: { text: '합격 발표 언제 나요?', inputType: 'text' },
    patience: 'low',
    followUpPropensity: 'single_turn_only',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_29',
    personaLabel: '활동비 금액만 확인하고 종료하는 방문자 3',
    initialInput: { text: '활동비 안내', inputType: 'button', payloadIntent: 'fee' },
    patience: 'low',
    followUpPropensity: 'single_turn_only',
    preferredCta: 'apply_link',
  },
  {
    id: 'ab_30',
    personaLabel: '비용 부담 여부만 확인하고 이탈하는 방문자 4',
    initialInput: { text: '비용부담 있나요', inputType: 'text' },
    patience: 'low',
    followUpPropensity: 'single_turn_only',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_31',
    personaLabel: '지원자격만 확인하고 종료하는 방문자 5',
    initialInput: { text: '지원자격 안내', inputType: 'button', payloadIntent: 'eligibility' },
    patience: 'low',
    followUpPropensity: 'single_turn_only',
    preferredCta: 'interview_tips',
  },
  {
    id: 'ab_32',
    personaLabel: '동아리 중복 가능 여부만 묻고 종료하는 방문자 6',
    initialInput: { text: '다른 동아리랑 겹쳐도 상관없나요?', inputType: 'text' },
    patience: 'low',
    followUpPropensity: 'single_turn_only',
    preferredCta: 'apply_link',
  },
];

/**
 * Daily 30-inquiry weighted workload profile (N = 30).
 * 21 core 3 intents (70.0%): schedule 8, fee 7, eligibility 6.
 * 9 long-tail/follow-up/OOS (30.0%): follow-up 4, valid OOS 5.
 */
export const DAILY_WORKLOAD_30: DailyWorkloadItem[] = [
  // Core 3 intents: 21/30 (70%)
  // Schedule (8: 3 button + 5 text, including 1 hard-edge schedule query)
  { id: 'w_01', bucket: 'core_3_intents', inputType: 'button', query: '일정 안내', payloadIntent: 'schedule', expectedIntent: 'schedule' },
  { id: 'w_02', bucket: 'core_3_intents', inputType: 'button', query: '일정 안내', payloadIntent: 'schedule', expectedIntent: 'schedule' },
  { id: 'w_03', bucket: 'core_3_intents', inputType: 'button', query: '일정 안내', payloadIntent: 'schedule', expectedIntent: 'schedule' },
  { id: 'w_04', bucket: 'core_3_intents', inputType: 'text', query: '모집일정 알려주세요', expectedIntent: 'schedule' },
  { id: 'w_05', bucket: 'core_3_intents', inputType: 'text', query: '면접날짜가 어떻게 되나요?', expectedIntent: 'schedule' },
  { id: 'w_06', bucket: 'core_3_intents', inputType: 'text', query: '이번 주 주말까지 내면 되는 거 맞죠?', expectedIntent: 'schedule' },
  { id: 'w_07', bucket: 'core_3_intents', inputType: 'text', query: '일저 언제에요', expectedIntent: 'schedule' },
  { id: 'w_08', bucket: 'core_3_intents', inputType: 'text', query: '합격 발표 언제 나요?', expectedIntent: 'schedule' },

  // Fee (7: 3 button + 4 text)
  { id: 'w_09', bucket: 'core_3_intents', inputType: 'button', query: '활동비 안내', payloadIntent: 'fee', expectedIntent: 'fee' },
  { id: 'w_10', bucket: 'core_3_intents', inputType: 'button', query: '활동비 안내', payloadIntent: 'fee', expectedIntent: 'fee' },
  { id: 'w_11', bucket: 'core_3_intents', inputType: 'button', query: '활동비 안내', payloadIntent: 'fee', expectedIntent: 'fee' },
  { id: 'w_12', bucket: 'core_3_intents', inputType: 'text', query: '돈 내야 하나요?', expectedIntent: 'fee' },
  { id: 'w_13', bucket: 'core_3_intents', inputType: 'text', query: '참가비 있어요?', expectedIntent: 'fee' },
  { id: 'w_14', bucket: 'core_3_intents', inputType: 'text', query: '가입비 있나요', expectedIntent: 'fee' },
  { id: 'w_15', bucket: 'core_3_intents', inputType: 'text', query: '일정 말고 회비', expectedIntent: 'fee' },

  // Eligibility (6: 2 button + 4 text)
  { id: 'w_16', bucket: 'core_3_intents', inputType: 'button', query: '지원자격 안내', payloadIntent: 'eligibility', expectedIntent: 'eligibility' },
  { id: 'w_17', bucket: 'core_3_intents', inputType: 'button', query: '지원자격 안내', payloadIntent: 'eligibility', expectedIntent: 'eligibility' },
  { id: 'w_18', bucket: 'core_3_intents', inputType: 'text', query: '비전공자도 지원 가능한가요?', expectedIntent: 'eligibility' },
  { id: 'w_19', bucket: 'core_3_intents', inputType: 'text', query: '휴학생은 안 되나요?', expectedIntent: 'eligibility' },
  { id: 'w_20', bucket: 'core_3_intents', inputType: 'text', query: '1학년 새내기도 뽑나요?', expectedIntent: 'eligibility' },
  { id: 'w_21', bucket: 'core_3_intents', inputType: 'text', query: '지언자격 궁금해요', expectedIntent: 'eligibility' },

  // Long-tail / Follow-up / Out-of-Scope: 9/30 (30%)
  { id: 'w_22', bucket: 'long_tail_or_oos', inputType: 'button', query: '지원서 작성 링크 보기', payloadIntent: 'apply_link', expectedIntent: 'apply_link' },
  { id: 'w_23', bucket: 'long_tail_or_oos', inputType: 'text', query: '작년 기출 질문 뭐 나왔어요?', expectedIntent: 'interview_tips' },
  { id: 'w_24', bucket: 'long_tail_or_oos', inputType: 'text', query: '어디서 신청하나요?', expectedIntent: 'apply_link' },
  { id: 'w_25', bucket: 'long_tail_or_oos', inputType: 'text', query: '면접 팁 좀 주세요', expectedIntent: 'interview_tips' },
  { id: 'w_26', bucket: 'long_tail_or_oos', inputType: 'text', query: '동방 위치가 어디예요?', expectedIntent: 'fallback' },
  { id: 'w_27', bucket: 'long_tail_or_oos', inputType: 'text', query: '활동복 사이즈 어떻게 돼요?', expectedIntent: 'fallback' },
  { id: 'w_28', bucket: 'long_tail_or_oos', inputType: 'text', query: '노트북 꼭 맥북이어야 하나요?', expectedIntent: 'fallback' },
  { id: 'w_29', bucket: 'long_tail_or_oos', inputType: 'text', query: '회식 자주 하나요?', expectedIntent: 'fallback' },
  { id: 'w_30', bucket: 'long_tail_or_oos', inputType: 'text', query: '면접 복장은 정장 입어야 하나요?', expectedIntent: 'fallback' },
];
