import type {
  IntentId,
  QuickReplyChip,
  ResponseCatalog,
  ToneGuide,
  ToneMode,
} from '../engine/types';

export const SHOWCASE_BOT_NAME = '동아리 모집 안내 챗봇 검증 쇼케이스';

export const REQUIRED_VERBATIM_SCHEDULE_HOOK =
  '면접은 O일이에요! 긴장되시죠? 작년 기출 질문을 살짝 알려드릴게요';

export const REQUIRED_VERBATIM_FALLBACK =
  '앗, 제가 아직 모르는 내용이에요. 운영진에게 바로 전달할게요!';

export const BASELINE_KEYWORDS: Record<Exclude<IntentId, 'fallback'>, string[]> = {
  schedule: ['일정', '모집 기간', '면접 날짜', '합격 발표'],
  fee: ['활동비', '회비'],
  eligibility: ['지원자격', '지원 자격', '자격 요건'],
  interview_tips: ['기출 질문', '면접 팁'],
  apply_link: ['지원서 링크', '신청 링크'],
};

export interface EntityGroup {
  entityName: string;
  intent: Exclude<IntentId, 'fallback'>;
  terms: string[];
  weight: number;
}

export const ENTITY_DICTIONARY: EntityGroup[] = [
  {
    entityName: '@회비_동의어',
    intent: 'fee',
    terms: [
      '활동비', '회비', '동아리비', '모임비', '운영비', '월회비',
      '참가비', '참가비용', '가입비', '등록비', '입회비',
      '돈', '비용', '비용부담', '금액', '유료', '무료', '공짜', '부담금', '납부',
    ],
    weight: 0.52,
  },
  {
    entityName: '@일정_핵심',
    intent: 'schedule',
    terms: [
      '일정', '모집기간', '모집일정', '서류일정', '서류마감', '지원마감', '접수마감',
      '마감일', '마감', '면접일', '면접일정', '면접날짜', '합격발표', '결과발표',
      '오티', 'ot', 'ot날짜', '리크루팅', '모집공고', '선발시기',
    ],
    weight: 0.5,
  },
  {
    entityName: '@지원자격_핵심',
    intent: 'eligibility',
    terms: [
      '지원자격', '자격요건', '지원조건', '모집대상', '비전공자', '타전공',
      '문과', '문과생', '휴학생', '졸업생', '졸업유예', '복학생', '신입생', '재학생',
      '새내기', '초보자', '코딩경험', '전공무관', '병행',
    ],
    weight: 0.5,
  },
  {
    entityName: '@면접팁_핵심',
    intent: 'interview_tips',
    terms: [
      '기출질문', '기출문제', '면접팁', '꿀팁', '합격꿀팁', '면접꿀팁',
      '면접준비', '면접질문', '예상질문', '면접족보', '족보',
    ],
    weight: 0.54,
  },
  {
    entityName: '@지원링크_핵심',
    intent: 'apply_link',
    terms: [
      '지원서링크', '신청링크', '접수링크', '지원링크', '접수페이지',
      '지원페이지', '지원하기버튼', '구글폼', '지원방법', '신청방법',
    ],
    weight: 0.54,
  },
];

export const FUZZY_ANCHORS: Record<Exclude<IntentId, 'fallback'>, string[]> = {
  schedule: ['일정', '모집일정', '면접날짜', '서류마감', '합격발표'],
  fee: ['활동비', '회비', '동아리비', '참가비', '가입비'],
  eligibility: ['지원자격', '자격요건', '비전공자', '휴학생'],
  interview_tips: ['면접팁', '기출질문', '면접준비'],
  apply_link: ['지원서링크', '신청링크', '구글폼'],
};

/**
 * OpenBuilder-style block sample utterances (62 training utterances).
 * Strictly disjoint from EVAL_UTTERANCES in src/data/scenarios.ts (zero normalized overlap).
 */
export const TRAINING_UTTERANCES: Record<Exclude<IntentId, 'fallback'>, string[]> = {
  schedule: [
    '모집 기간 안내 부탁드려요',
    '서류 접수 기간이 언제예요?',
    '지원 마감 날짜가 며칠인가요?',
    '면접 일정 언제인지 궁금해요',
    '최종 합격 발표는 언제 나요?',
    '이번 기수 모집 언제까지예요?',
    '오티 날짜 정해졌나요?',
    '결과 발표 며칠이에요?',
    '서류는 언제까지 제출하나요?',
    '면접 며칠에 보나요?',
    '모집 시작이랑 마감 일정 알려줘',
    '언제 지원 시작하나요?',
    '면접 시간대는 언제예요?',
    '대면 면접 날짜 확인하고 싶어요',
    '리크루팅 공고 올라오는 시기 알려주세요',
    '선발 기간이 언제부터 언제까지인가요?',
  ],
  fee: [
    '활동비 얼마예요?',
    '동아리 회비 있나요?',
    '참가비 내야 하나요?',
    '가입비 따로 받나요?',
    '활동하는 데 돈 드나요?',
    '무료로 참여할 수 있나요?',
    '학기별 회비 금액이 궁금해요',
    '비용 부담이 큰 편인가요?',
    '등록비나 재료비 같은 게 있나요?',
    '회비는 언제 납부하나요?',
    '공짜로 활동할 수 있는 건가요?',
    '참가 비용 안내 부탁드려요',
    '유료 동아리인가요?',
    '매달 돈 내는 건가요?',
    '동아리비 매월 얼마씩 내야 하나요?',
    '운영비나 모임비 별도로 걷나요?',
  ],
  eligibility: [
    '지원 요건 안내해 주세요',
    '비전공자도 지원할 수 있나요?',
    '휴학생도 참여 가능한가요?',
    '학년 제한이 따로 있나요?',
    '코딩 경험 없어도 괜찮을까요?',
    '문과생도 뽑나요?',
    '타전공생 지원 조건 알려주세요',
    '1학년 신입생도 지원 되나요?',
    '졸업유예생 자격 요건 되나요?',
    '복학생인데 신청할 수 있어요?',
    '포트폴리오 없어도 지원 가능한가요?',
    '초보자도 함께할 수 있나요?',
    '나이 제한 있는지 궁금합니다',
    '재학생만 지원할 수 있나요?',
    '다른 학회와 병행해도 괜찮나요?',
    '개발 실력 부족해도 신청 가능할까요?',
    '타 동아리랑 같이 활동해도 되나요?',
  ],
  interview_tips: [
    '작년 면접 기출 질문 알려주세요',
    '면접 준비 팁 좀 주실 수 있나요?',
    '면접에서 주로 뭐 물어보나요?',
    '면접 예상 질문 보고 싶어요',
    '인터뷰 준비 방향이나 족보 공유되나요?',
    '면접 팁이나 분위기 미리 알 수 있을까요?',
  ],
  apply_link: [
    '지원서 링크 어디 있나요?',
    '신청 폼 주소 알려주세요',
    '어디로 들어가서 지원하나요?',
    '구글폼 접수 링크 부탁해요',
    '접수 페이지 링크가 열리지 않아요',
    '지원서 작성 페이지 어디로 제출하나요?',
    '온라인 신청 버튼 주소 확인하고 싶어요',
  ],
};

export const ENTRY_QUICK_REPLIES: readonly QuickReplyChip[] = [
  { id: 'qr-schedule', label: '일정 안내', payload: '일정 안내', intentHint: 'schedule' },
  { id: 'qr-fee', label: '활동비 안내', payload: '활동비 안내', intentHint: 'fee' },
  { id: 'qr-eligibility', label: '지원자격 안내', payload: '지원자격 안내', intentHint: 'eligibility' },
];

export const FOLLOWUP_CHIPS = {
  interviewTips: {
    id: 'qr-interview-tips',
    label: '작년 기출 질문 보기',
    payload: '작년 기출 질문 보기',
    intentHint: 'interview_tips',
  } satisfies QuickReplyChip,
  applyLink: {
    id: 'qr-apply-link',
    label: '지원서 작성 링크 보기',
    payload: '지원서 작성 링크 보기',
    intentHint: 'apply_link',
  } satisfies QuickReplyChip,
  otherQuestion: {
    id: 'qr-other-question',
    label: '다른 질문하기',
    payload: '다른 질문하기',
  } satisfies QuickReplyChip,
} as const;

export const RESPONSE_CATALOG: ResponseCatalog = {
  schedule: {
    v1_stiff: {
      variant_a_dry: {
        text: '서류 접수는 모집 공고 마감일 자정까지이며, 면접 전형은 O일 진행 예정입니다. 세부 일정 변동 시 공지사항을 확인하시기 바랍니다.',
        quickReplies: [FOLLOWUP_CHIPS.otherQuestion],
      },
      variant_b_hook: {
        text: '서류 접수는 모집 공고 마감일 자정까지이며, 면접 전형은 O일 진행 예정입니다. 이어서 면접 기출 질문 및 지원서 작성 경로를 확인하실 수 있습니다.',
        quickReplies: [FOLLOWUP_CHIPS.interviewTips, FOLLOWUP_CHIPS.applyLink, FOLLOWUP_CHIPS.otherQuestion],
      },
    },
    v2_mascot: {
      variant_a_dry: {
        text: '서류는 모집 마감일 밤 12시까지 제출하시면 되고, 면접은 O일에 진행돼요! 😊 일정 관련해서 궁금한 점이 있으면 편하게 더 물어봐 주세요.',
        quickReplies: [FOLLOWUP_CHIPS.otherQuestion],
      },
      variant_b_hook: {
        text: '서류는 모집 마감일 밤 12시까지 제출하시면 돼요! 그리고 면접은 O일이에요! 긴장되시죠? 작년 기출 질문을 살짝 알려드릴게요 😊 아래 버튼에서 바로 확인해 보세요!',
        quickReplies: [FOLLOWUP_CHIPS.interviewTips, FOLLOWUP_CHIPS.applyLink, FOLLOWUP_CHIPS.otherQuestion],
      },
    },
  },
  fee: {
    v1_stiff: {
      variant_a_dry: {
        text: '활동비는 학기당 O만원(운영 및 스터디 실비 기준)으로 책정되어 있습니다. 납부 방법 및 기한은 최종 합격자 대상 별도 안내됩니다.',
        quickReplies: [FOLLOWUP_CHIPS.otherQuestion],
      },
      variant_b_hook: {
        text: '활동비는 학기당 O만원(운영 및 스터디 실비 기준)으로 책정되어 있습니다. 세부 납부 안내는 합격 후 공지되며, 아래 메뉴에서 지원자격과 면접 안내를 이어서 확인하시기 바랍니다.',
        quickReplies: [
          ENTRY_QUICK_REPLIES[2]!,
          FOLLOWUP_CHIPS.interviewTips,
          FOLLOWUP_CHIPS.applyLink,
          FOLLOWUP_CHIPS.otherQuestion,
        ],
      },
    },
    v2_mascot: {
      variant_a_dry: {
        text: '활동비는 학기당 O만원이에요! 😊 스터디·모임 운영 실비로만 투명하게 사용되고, 합격하시면 납부 방법을 따로 안내해 드려요.',
        quickReplies: [FOLLOWUP_CHIPS.otherQuestion],
      },
      variant_b_hook: {
        text: '활동비는 학기당 O만원이에요! 부담이 크지 않도록 스터디·세미나 운영 실비로만 쓰고 있어요 😊 지원자격도 딱 맞는지, 작년 면접 분위기는 어땠는지 궁금하시죠? 바로 확인해 보세요!',
        quickReplies: [
          ENTRY_QUICK_REPLIES[2]!,
          FOLLOWUP_CHIPS.interviewTips,
          FOLLOWUP_CHIPS.applyLink,
          FOLLOWUP_CHIPS.otherQuestion,
        ],
      },
    },
  },
  eligibility: {
    v1_stiff: {
      variant_a_dry: {
        text: '지원 자격은 학과 및 전공 무관하게 활동 기간 내 정기 모임 참여가 가능한 분입니다. 비전공자 및 휴학생도 지원 가능 대상에 포함됩니다.',
        quickReplies: [FOLLOWUP_CHIPS.otherQuestion],
      },
      variant_b_hook: {
        text: '지원 자격은 전공 무관하며 정기 모임 참여가 가능한 분(비전공자·휴학생 포함)입니다. 지원 의사가 있으시면 면접 기출 안내 또는 지원서 작성 링크로 이동하시기 바랍니다.',
        quickReplies: [
          FOLLOWUP_CHIPS.interviewTips,
          FOLLOWUP_CHIPS.applyLink,
          ENTRY_QUICK_REPLIES[0]!,
          FOLLOWUP_CHIPS.otherQuestion,
        ],
      },
    },
    v2_mascot: {
      variant_a_dry: {
        text: '전공 상관없이 누구나 지원 가능해요! 비전공자도, 휴학생도 정기 모임만 함께할 수 있다면 모두 환영합니다 🙌',
        quickReplies: [FOLLOWUP_CHIPS.otherQuestion],
      },
      variant_b_hook: {
        text: '전공은 전혀 안 봐요! 비전공자도, 휴학생도 열정만 있다면 모두 환영이에요 ✨ 조건이 맞으신다면 면접은 어떻게 준비하는지 살짝 보고 지원서까지 둘러보실래요?',
        quickReplies: [
          FOLLOWUP_CHIPS.interviewTips,
          FOLLOWUP_CHIPS.applyLink,
          ENTRY_QUICK_REPLIES[0]!,
          FOLLOWUP_CHIPS.otherQuestion,
        ],
      },
    },
  },
  interview_tips: {
    v1_stiff: {
      variant_a_dry: {
        text: '[면접 기출 안내] 주요 질문 항목: (1) 지원 동기 및 관심 분야, (2) 협업 중 문제 해결 경험, (3) 정기 활동 참여 계획. 핵심 내용 위주로 간결히 답변하시기 바랍니다.',
        quickReplies: [FOLLOWUP_CHIPS.otherQuestion],
      },
      variant_b_hook: {
        text: '[면접 기출 안내] 주요 질문 항목은 (1) 지원 동기, (2) 협업·문제 해결 경험, (3) 활동 참여 계획입니다. 준비가 되셨다면 아래 지원서 작성 링크에서 접수를 진행하시기 바랍니다.',
        quickReplies: [FOLLOWUP_CHIPS.applyLink, ENTRY_QUICK_REPLIES[0]!, FOLLOWUP_CHIPS.otherQuestion],
      },
    },
    v2_mascot: {
      variant_a_dry: {
        text: '작년 기출 핵심은 딱 3가지였어요! 💡 ① 지원 동기, ② 팀 활동에서 부딪혔던 문제를 푼 경험, ③ 이번 학기에 해보고 싶은 활동! 진심을 담아 편하게 이야기해 주시면 돼요 😊',
        quickReplies: [FOLLOWUP_CHIPS.otherQuestion],
      },
      variant_b_hook: {
        text: '작년 면접에서는 이런 질문이 자주 나왔어요! 💡 ① 왜 함께하고 싶은지 ② 팀 활동 중 문제를 풀었던 경험 ③ 같이 해보고 싶은 프로젝트! 외우기보다 편하게 들려주세요 😊 이제 지원서 쓰러 가볼까요?',
        quickReplies: [FOLLOWUP_CHIPS.applyLink, ENTRY_QUICK_REPLIES[0]!, FOLLOWUP_CHIPS.otherQuestion],
      },
    },
  },
  apply_link: {
    v1_stiff: {
      variant_a_dry: {
        text: '[지원서 제출 안내] 모집 기간 내 온라인 양식([모집 지원서 양식 (쇼케이스 데모 링크)])을 작성하여 제출하시기 바랍니다. 제출 완료 후 수정은 제한됩니다.',
        quickReplies: [...ENTRY_QUICK_REPLIES],
      },
      variant_b_hook: {
        text: '[지원서 제출 안내] 아래 온라인 양식([모집 지원서 양식 (쇼케이스 데모 링크)])에서 약 5분 내외로 작성·제출하실 수 있습니다. 제출 전 다른 안내 항목이 필요하시면 아래 메뉴를 선택하십시오.',
        quickReplies: [...ENTRY_QUICK_REPLIES, FOLLOWUP_CHIPS.otherQuestion],
      },
    },
    v2_mascot: {
      variant_a_dry: {
        text: '여기에서 바로 지원서를 작성하실 수 있어요! 📝 [모집 지원서 양식 (쇼케이스 데모 링크)] 천천히 작성해서 제출해 보세요 😊',
        quickReplies: [...ENTRY_QUICK_REPLIES],
      },
      variant_b_hook: {
        text: '멋진 도전 응원해요! 🎉 아래 [모집 지원서 양식 (쇼케이스 데모 링크)]에서 5분이면 바로 제출할 수 있어요! 혹시 제출 전에 일정이나 활동비가 헷갈리시면 언제든 다시 물어봐 주세요 😊',
        quickReplies: [...ENTRY_QUICK_REPLIES, FOLLOWUP_CHIPS.otherQuestion],
      },
    },
  },
  fallback: {
    v1_stiff: {
      variant_a_dry: {
        text: '앗, 제가 아직 모르는 내용이에요. 운영진에게 바로 전달할게요! [자동 안내] 해당 질의는 운영진 검토 대기열에 접수되었습니다. 아래 기본 안내 항목을 선택해 주시기 바랍니다.',
        quickReplies: [...ENTRY_QUICK_REPLIES],
      },
      variant_b_hook: {
        text: '앗, 제가 아직 모르는 내용이에요. 운영진에게 바로 전달할게요! [자동 안내] 문의 내용은 운영진 전달 큐에 기록되었습니다. 기다리시는 동안 아래 자주 묻는 항목을 먼저 확인해 보시기 바랍니다.',
        quickReplies: [...ENTRY_QUICK_REPLIES],
      },
    },
    v2_mascot: {
      variant_a_dry: {
        text: '앗, 제가 아직 모르는 내용이에요. 운영진에게 바로 전달할게요! 😅 방금 질문은 운영진 전달함에 잘 담아 두었어요. 아래 대표 메뉴도 한 번 눌러 보실래요?',
        quickReplies: [...ENTRY_QUICK_REPLIES],
      },
      variant_b_hook: {
        text: '앗, 제가 아직 모르는 내용이에요. 운영진에게 바로 전달할게요! 🙇‍♂️ 금방 확인해서 반영해 둘게요! 기다리시는 동안 아래 자주 묻는 질문부터 먼저 둘러보시겠어요?',
        quickReplies: [...ENTRY_QUICK_REPLIES],
      },
    },
  },
};

export const WELCOME_COPY: Record<ToneMode, Record<'variant_a_dry' | 'variant_b_hook', string>> = {
  v1_stiff: {
    variant_a_dry:
      '안녕하십니까. 동아리 모집 안내 챗봇 검증 쇼케이스입니다. 아래 메뉴 버튼을 선택하거나 질문을 입력하시기 바랍니다.',
    variant_b_hook:
      '안녕하십니까. 동아리 모집 안내 챗봇 검증 쇼케이스입니다. 아래 메뉴 버튼을 선택하거나 질문을 입력하시기 바랍니다.',
  },
  v2_mascot: {
    variant_a_dry:
      '안녕하세요! 동아리 모집 안내 챗봇 검증 쇼케이스 마스코트예요 😊 궁금한 항목을 아래 버튼에서 골라 주세요!',
    variant_b_hook:
      '반가워요! 동아리 모집 안내 챗봇 검증 쇼케이스 마스코트예요 ✨ 일정·활동비·지원자격 중 가장 궁금한 것부터 눌러 보실래요?',
  },
};

export const MENU_RESET_COPY: Record<ToneMode, string> = {
  v1_stiff:
    '확인하고자 하는 안내 항목을 아래 버튼에서 선택하거나 직접 입력해 주시기 바랍니다.',
  v2_mascot:
    '다른 궁금한 점도 바로 골라 보세요! 아래 버튼이나 직접 입력으로 편하게 물어보시면 돼요 😊',
};

export const TONE_GUIDES: Record<ToneMode, ToneGuide> = {
  v1_stiff: {
    mode: 'v1_stiff',
    label: 'v1 초기 딱딱한 안내문',
    personaName: '공식 안내문(초기 버전)',
    summary: '초기 운영 시 사용하던 격식체·단답형 공지 문체',
    sentenceEndings: ['~입니다', '~하시기 바랍니다', '~제한됩니다'],
    emoticonPolicy: '사용 금지 (0개)',
    negativeRules: ['구어체·공감 추임새 배제', '후속 질문 유도 최소화'],
  },
  v2_mascot: {
    mode: 'v2_mascot',
    label: 'v2 마스코트 페르소나',
    personaName: '안내 마스코트(개선 버전)',
    summary: '친근한 구어체와 적절한 이모티콘으로 대화를 이어가는 마스코트 톤 가이드',
    sentenceEndings: ['~해요!', '~예요', '~보실래요?'],
    emoticonPolicy: '턴당 1~2개 제한 (😊, 💡, ✨, 🎉, 🙇‍♂️), 남발 금지',
    negativeRules: [
      '"이해하지 못했습니다" 기계적 거절 금지',
      '"저는 AI입니다" 메타 해명 금지',
      '근거 없는 가짜 동아리명·과거 날짜 생성 금지',
    ],
  },
};
