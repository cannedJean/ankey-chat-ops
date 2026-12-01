import {
  BASELINE_KEYWORDS,
  ENTITY_DICTIONARY,
  FUZZY_ANCHORS,
  TRAINING_UTTERANCES,
} from '../data/intents';
import {
  analyzeQuery,
  collapseSpacedHangulRuns,
  detectOutOfScopeCompounds,
  extractBigrams,
  extractStems,
  isFuzzyHangulMatch,
  normalizeKorean,
  type QueryAnalysis,
} from './tokenizer';
import type { ClassifyResult, IntentId, KnowledgeMode } from './types';

export const TUNED_CONFIDENCE_THRESHOLD = 0.55;

type ActiveIntent = Exclude<IntentId, 'fallback'>;

const ACTIVE_INTENTS: ActiveIntent[] = [
  'schedule',
  'fee',
  'eligibility',
  'interview_tips',
  'apply_link',
];

const TIE_BREAK_PRIORITY: ActiveIntent[] = [
  'fee',
  'schedule',
  'eligibility',
  'interview_tips',
  'apply_link',
];

interface PrecomputedUtterance {
  stems: Set<string>;
  bigrams: Set<string>;
}

const TRAINING_CACHE: Record<ActiveIntent, PrecomputedUtterance[]> = {
  schedule: [],
  fee: [],
  eligibility: [],
  interview_tips: [],
  apply_link: [],
};

for (const intent of ACTIVE_INTENTS) {
  TRAINING_CACHE[intent] = TRAINING_UTTERANCES[intent].map((utt) => {
    const norm = normalizeKorean(utt);
    const tokens = norm.split(' ').filter(Boolean);
    return {
      stems: new Set(extractStems(tokens)),
      bigrams: new Set(extractBigrams(norm)),
    };
  });
}

function jaccardSet(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

const EXPLICIT_FEE_SUBJECTS = new Set([
  '회비',
  '활동비',
  '동아리비',
  '모임비',
  '운영비',
  '월회비',
  '참가비',
  '참가비용',
  '가입비',
  '등록비',
  '입회비',
  '부담금',
]);

const DETERMINER_ILJEONG_RE =
  /일정\s*(?:(?:충족|달성)\s*)?(?:(?:이상(?:의)?|정도(?:의)?|실력|역량|능력|경력|성적|경험)\s*)?(?:수준|부분|량|비율|점수|기준|조건|정도|요건)|일정\s*이상의/;

const ACADEMIC_CREDIT_GPA_RE =
  /학점(?:은|는|이|가|도|을|를|만)?\s*(?:(?:\d+(?:\s+\d+)?\s*(?:점|학점)?\s*)?(?:인정|주나|주시|줘요|주세|받나|받을|몇\s*점|기준|이상|미만|넘|이하|제한|컷|충족|필요|있어야))/;

const EXPLICIT_SCHEDULE_SUBJECT_ENTITIES = new Set([
  '모집기간',
  '모집일정',
  '서류일정',
  '서류마감',
  '지원마감',
  '접수마감',
  '면접일',
  '면접일정',
  '면접날짜',
  '합격발표',
  '결과발표',
  '오티',
  'ot',
  'ot날짜',
  '리크루팅',
  '모집공고',
  '선발시기',
]);

const NON_POLICY_FEE_RE =
  /(?:환불|환급|반환|돌려받|영수증|발급|정산|결산|용도|사용\s*목적|사용처|쓰임새|사용\s*내역|지출(?:\s*내역)?|돈(?:은|는|이|가|도|만|을|를|좀)?\s*(?:(?:어떻게|어디(?:에|서|로|다)?)\s*)?(?:관리(?!비)|써|벌(?:어|고|기|수|면)?|쓰|모(?:아|으|을|았))|(?:회비|활동비|동아리비|모임비|운영비|월회비|참가비|참가비용|가입비|등록비|입회비|부담금|비용)(?:은|는|이|가|도|만|을|를|좀)?\s*(?:(?:어떻게|어디(?:에|서|로|다)?|뭐에|무엇에)\s*)?(?:관리(?!비)|사용처|지출|정산|결산|쓰이|쓰여|쓰나|쓰는|써요|쓰고|사용하|사용되)|(?:어떻게|어디(?:에|서|로|다)?|뭐에|무엇에)\s*(?:관리(?!비)|쓰(?:이|여|나|는|고)?|써(?:요)?|사용(?:하|되)?)|돈\s*만\s*(?:(?:많이|조금|충분히|넉넉히|좀|그냥)\s*){0,2}(?:있|많))/;

const NON_POLICY_FEE_COMPACT_RE =
  /(?:환불|환급|반환|돌려받|영수증|발급|정산|결산|용도|사용목적|사용처|쓰임새|사용내역|지출내역|관리(?:하|해|되|돼|법|방법|어떻게)|(?:돈|회비|활동비|동아리비|모임비|운영비|월회비|참가비|참가비용|가입비|등록비|입회비|부담금)(?:은|는|이|가|도|만|을|를|좀)?(?:어떻게|어디(?:에|서|로|다)?|뭐에|무엇에)?관리(?!비)|돈(?:은|는|이|가|도|만|을|를|좀)?(?:어떻게|어디(?:에|서|로|다)?)?(?:써|벌(?:어|고|기|수|면)|쓰(?:이|여|나|는|고)|모(?:아|으|을|았))|(?:회비|활동비|동아리비|모임비|운영비|월회비|참가비|참가비용|가입비|등록비|입회비|부담금)(?:은|는|이|가|도|만|을|를|좀)?(?:어떻게|어디(?:에|서|로|다)?|뭐에|무엇에)?(?:지출|쓰이|쓰여|쓰나|쓰는|써요|쓰고|사용하|사용되)|(?:어떻게|어디(?:에|서|로|다)?|뭐에|무엇에)(?:쓰(?:이|여|나|는|고)?|써(?:요)?|사용(?:하|되)?)|돈만(?:많이|조금|충분히|넉넉히|좀|그냥){0,2}(?:있|많))/;

const NON_POLICY_FEE_AMOUNT_MASK_RE =
  /(?:환불|환급|반환|정산|영수증)(?:금액|금|수수료|내역|비용)?\s*(?:(?!(?:회비|활동비|동아리비|모임비|운영비|월회비|참가비|가입비|등록비|입회비|[\uAC00-\uD7A3]*(?:나요|까요|어요|예요|에요|해요|죠)))(?:[\uAC00-\uD7A3a-z0-9]{1,8}\s+|[은는이가도를을]{1,2}\s*)){0,4}(?:(?:금액|금|수수료|내역|비용)\s*)?얼마(?:나|씩|까지|쯤)?|얼마(?:나|까지|쯤)?\s*(?:환불|환급|반환|정산|영수증|돌려받)/g;

const CONDITIONAL_NON_POLICY_FEE_CLAUSE_RE =
  /(?:환불|환급|반환|정산|결산|영수증)\s*(?:시(?:에|에는|에도)?|후(?:에|에는|에도)?|전에|할\s*때|될\s*때|받을\s*때|(?:하는|되는|받는|할|될)?\s*경우(?:에|에는|에도)?)\s*(?:(?:회비|활동비|동아리비|모임비|운영비|월회비|참가비|참가비용|가입비|등록비|입회비|부담금|돈)(?:은|는|이|가|도|만)?\s*)?(?:어떻게\s*(?:되|돼)|얼마(?:나|씩|까지|쯤)?)/g;

const EXPLICIT_FEE_POLICY_CUE_RE =
  /(?:얼마|내야|내요|내나|내는\s*(?:건|거|지)|납부\s*(?:해야|하나|할\s*수|방법|여부)|무료|공짜|비용\s*부담|어떻게\s*(?:내|납부|책정)|(?:회비|활동비|동아리비|모임비|운영비|월회비|참가비|가입비|등록비|입회비|돈)(?:은|는|이|가|도|만)?\s*어떻게\s*(?:되|돼))/;

function stripOosPhrases(text: string, compounds: string[]): string {
  let stripped = text.replace(
    /면접\s*(?:(?:때|날|시|당일|전날|전|에서(?:의)?|에|관련|관한|(?:볼|갈)\s*때|보는\s*날)\s*)?(?:(?:입을|입는|착용할|착용하는)\s*)?(?:면접복장|복장|정장|드레스\s*코드|드레스코드|캐주얼)/g,
    ' ',
  );
  const sorted = [...compounds].sort((a, b) => b.length - a.length);
  for (const comp of sorted) {
    stripped =
      comp === '주차'
        ? stripped.replace(/주차(?!별)/g, ' ')
        : stripped.replaceAll(comp, ' ');
  }
  return stripped.replace(/\s+/g, ' ').trim();
}

const SHORT_COLLAPSED_TAIL_RE =
  /^(?:은|는|이|가|도|만|좀){0,2}(?:얼마|언제|며칠|날짜|일정|있나|있어|내야|내나|내요|부담|인가|예요|에요|인지|알려|궁금|어떻게(?:내|납부|되|돼|책정))/;

function matchesEntityTerm(
  term: string,
  stems: string[],
  tokens: string[],
  compacted: string,
  detectedCompounds: string[],
  includedText: string,
): boolean {
  if (term === '일정' && DETERMINER_ILJEONG_RE.test(includedText)) {
    return false;
  }

  if (stems.includes(term)) {
    return true;
  }

  if (term === 'ot') {
    return tokens.some(
      (t) =>
        t === 'ot' ||
        /^ot(?:날짜|일정|언제|시간|장소|은|는|이|가|도|만)/.test(t),
    );
  }

  if (term === '돈') {
    return tokens.some((t) =>
      /^돈(?:은|는|이|가|도|만|좀){0,2}(?:내야|내나|내요|내는|안내|드나|들어요|들어가|받나|있나|있어|얼마|인가|궁금|알려)/.test(
        t,
      ),
    );
  }

  if (term.length === 2) {
    return tokens.some(
      (t) =>
        t.startsWith(term) &&
        SHORT_COLLAPSED_TAIL_RE.test(t.slice(term.length)) &&
        !detectedCompounds.some((comp) => t.startsWith(comp)),
    );
  }

  if (term.length >= 3 && compacted.includes(term)) {
    const blockedByCompound = detectedCompounds.some(
      (comp) => comp.includes(term) && !compacted.replaceAll(comp, '').includes(term),
    );
    if (!blockedByCompound) {
      return true;
    }
  }
  return false;
}

export function classifyBaseline(query: string): ClassifyResult {
  const normalized = normalizeKorean(query);
  if (normalized.length === 0) {
    return {
      intent: 'fallback',
      confidence: 0,
      matchedRule: 'baseline:empty',
      entities: [],
      reason: '빈 입력',
    };
  }

  for (const intent of ACTIVE_INTENTS) {
    for (const kw of BASELINE_KEYWORDS[intent]) {
      if (normalized.includes(kw)) {
        return {
          intent,
          confidence: 0.78,
          matchedRule: `baseline:literal:${kw}`,
          entities: [],
          reason: `초기 키워드 일치("${kw}")`,
        };
      }
    }
  }

  return {
    intent: 'fallback',
    confidence: 0.22,
    matchedRule: 'baseline:no_match',
    entities: [],
    reason: '초기 등록 키워드 미일치',
  };
}

function computeContextualBoost(
  intent: ActiveIntent,
  includedText: string,
  compacted: string,
  stems: string[],
  hasMatchedEntity: boolean,
): { boost: number; cueLabel?: string; isStrongCue?: boolean } {
  switch (intent) {
    case 'fee': {
      const hasAmountCue =
        /얼마|내야|내요|내나|있나요|있어요|받나요|드나요|들어요|들어가|부담|무료|공짜|씩|알려|궁금|안내|어떻게(?:내|납부|되|돼|책정)/.test(
          compacted,
        );
      if (hasMatchedEntity && hasAmountCue) {
        return { boost: 0.24, cueLabel: 'cue:fee_colloquial' };
      }
      if (hasMatchedEntity && stems.includes('돈')) {
        return { boost: 0.08, cueLabel: 'cue:fee_money_root' };
      }
      if (
        /(?:금전.*?(?:부담|있|되)|(?:^|\s)비용.*?(?:부담|내|들|있|되)|월\s*얼마|얼마씩\s*내|돈\s*내|동아리비|참가비|가입비|무료로\s*활동|비용\s*부담)/.test(
          includedText,
        ) ||
        /돈내야|참가비|가입비|회비얼마|동아리비|무료로활동|비용부담/.test(compacted)
      ) {
        return { boost: 0.48, cueLabel: 'cue:fee_phrase', isStrongCue: true };
      }
      return { boost: 0 };
    }
    case 'schedule': {
      const isInterviewTipQuestion =
        /(?:면접|기출|예상).*질문|질문.{0,3}(?:뭐|나오|하나\s*알려|리스트|목록)|질문뭐|어떤질문|(?:기출|면접)질문|기출|팁|꿀팁|족보|물어보|준비.*어떻게|어떻게.*준비/.test(
          compacted,
        );
      const isApplyWhereQuestion =
        /지원서어디|어디서내|어디로제출|어디서신청|링크|구글폼|신청링크|지원하기버튼|접수페이지/.test(
          compacted,
        );
      if (isInterviewTipQuestion || isApplyWhereQuestion) {
        return { boost: 0 };
      }
      const isDeterminerScheduleUse =
        DETERMINER_ILJEONG_RE.test(includedText) && !hasMatchedEntity;
      if (isDeterminerScheduleUse) {
        return { boost: 0 };
      }
      if (
        /(?:선발|모집|리크루팅|공고).*(?:시기|언제|시작|올라|기간)/.test(includedText) ||
        /언제뽑|언제나|언제임|언제예요|언제에요|언제시작|언제올라|며칠까지|몇일까지/.test(compacted)
      ) {
        return { boost: 0.54, cueLabel: 'cue:schedule_time', isStrongCue: true };
      }
      if (
        /(?:서류|지원서|원서|접수).*(?:언제까지|마감|며칠|까지\s*내|제출)|(?:언제까지|며칠까지).*(?:서류|지원서|원서|접수|내야|제출)/.test(
          includedText,
        )
      ) {
        return { boost: 0.54, cueLabel: 'cue:schedule_deadline', isStrongCue: true };
      }
      if (includedText.includes('면접') && /날짜|일정|언제|며칠/.test(compacted)) {
        return { boost: 0.3, cueLabel: 'cue:schedule_interview_date', isStrongCue: true };
      }
      if (hasMatchedEntity && /알려|궁금|확인|보나요|언제|며칠|인가요|되나요/.test(compacted)) {
        return { boost: 0.18, cueLabel: 'cue:schedule_inquiry' };
      }
      return { boost: 0 };
    }
    case 'eligibility': {
      const hasApplicantGroup =
        /비전공|타전공|휴학생|새내기|신입생|학년|초보자|전공무관|졸업생|복학생|재학생/.test(
          compacted,
        ) ||
        /(?:전공|학과)(?:은|이|가|이랑|랑|과|와)?(?:아닌|아니지만|아니어도|아니라도|아니더라도|아니면|달라도|다른데)|전공자가?아닌/.test(
          compacted,
        ) ||
        stems.includes('문과') ||
        stems.includes('문과생');
      const hasSkillLackOrReq =
        /(?:프로그래밍|개발|코딩|실력|경험|수준).*(?:몰라|없|처음|전무|못|모르|부족|있어야|필요)/.test(
          compacted,
        ) ||
        /(?:수준|점수|기준|조건).*(?:이상이어야|충족|달성|맞아야|되어야|돼야).*(?:지원|신청|하나|되나|해야)/.test(
          compacted,
        );
      if (hasApplicantGroup || hasSkillLackOrReq) {
        const hasPermissiveVerb =
          /가능|되나요|되죠|뽑나요|괜찮|들어갈수|할수|신청|있어야|필요|충족|달성/.test(compacted);
        return {
          boost: hasPermissiveVerb ? 0.56 : 0.36,
          cueLabel: 'cue:eligibility_applicant',
          isStrongCue: hasPermissiveVerb,
        };
      }
      if (
        /(?:병행|같이|겹).*(?:가능|해도|되|될|할\s*수|괜찮|상관)|(?:타\s*동아리|다른\s*동아리|다른\s*학회).*(?:가능|되|상관|괜찮)|(?:전공|학과).*(?:상관없|무관)|누구나\s*(?:신청|지원)/.test(
          includedText,
        )
      ) {
        return { boost: 0.62, cueLabel: 'cue:eligibility_membership', isStrongCue: true };
      }
      if (/지원가능|들어갈수있|뽑나요|자격/.test(compacted) && !compacted.includes('언제')) {
        return { boost: 0.22, cueLabel: 'cue:eligibility_possible' };
      }
      return { boost: 0 };
    }
    case 'interview_tips': {
      if (
        /(?:족보|인터뷰|면접).*(?:기출|질문|팁|꿀팁|준비|물어|어떻게|잘보는법)|꿀팁|합격팁|면접팁|기출질문/.test(
          compacted,
        )
      ) {
        return { boost: 0.56, cueLabel: 'cue:interview_tips', isStrongCue: true };
      }
      return { boost: 0 };
    }
    case 'apply_link': {
      if (
        /(?:지원|신청|접수|지원서|구글폼).*(?:링크|페이지|버튼|폼|주소).*(?:안|어디|열|눌|주|보|확인|알려|부탁)/.test(
          includedText,
        ) ||
        /어디로\s*제출|어디서\s*신청|어디서\s*지원|어디로\s*지원|지원서\s*어디|지원하기\s*버튼|신청\s*링크|지원서\s*링크|구글폼/.test(
          includedText,
        ) ||
        /어디서신청|어디서지원|어디로지원|어디로제출|지원서어디|지원하기버튼|신청링크|지원서링크|구글폼/.test(
          compacted,
        )
      ) {
        return { boost: 0.56, cueLabel: 'cue:apply_link', isStrongCue: true };
      }
      if (compacted.includes('링크') && /지원|신청|접수/.test(compacted)) {
        return { boost: 0.45, cueLabel: 'cue:apply_link_pair', isStrongCue: true };
      }
      return { boost: 0 };
    }
  }
}

function scoreAnalysis(analysis: QueryAnalysis): ClassifyResult {
  if (analysis.isEmpty || analysis.isGibberish) {
    return {
      intent: 'fallback',
      confidence: analysis.isEmpty ? 0 : 0.05,
      matchedRule: 'tuned:guard_empty_or_gibberish',
      entities: [],
      reason: analysis.isEmpty ? '빈 입력' : '의미 없는 자모/문자열(Gibberish) 차단',
    };
  }

  const queryStemsSet = new Set(analysis.stems);
  const queryBigramsSet = new Set(analysis.bigrams);
  const excludedOosCompounds =
    analysis.hasExclusion && analysis.excludedText.length > 0
      ? detectOutOfScopeCompounds(analysis.compactedExcluded, analysis.excludedTokens)
      : [];

  const scores = new Map<ActiveIntent, number>();
  const matchedEntitiesMap = new Map<ActiveIntent, string[]>();
  const matchedRulesMap = new Map<ActiveIntent, string[]>();
  const strongSignalMap = new Map<ActiveIntent, boolean>();

  for (const intent of ACTIVE_INTENTS) {
    let score = 0;
    const entities: string[] = [];
    const rules: string[] = [];

    const entityGroups = ENTITY_DICTIONARY.filter((g) => g.intent === intent);
    let hasEntityHit = false;
    for (const group of entityGroups) {
      for (const term of group.terms) {
        if (
          matchesEntityTerm(
            term,
            analysis.stems,
            analysis.tokens,
            analysis.compactedIncluded,
            analysis.detectedOutOfScopeCompounds,
            analysis.includedText,
          )
        ) {
          score += group.weight;
          entities.push(`${group.entityName}:${term}`);
          rules.push(`entity:${group.entityName}:${term}`);
          hasEntityHit = true;
          break;
        }
      }
    }

    const { boost, cueLabel, isStrongCue } = computeContextualBoost(
      intent,
      analysis.includedText,
      analysis.compactedIncluded,
      analysis.stems,
      hasEntityHit,
    );
    if (boost > 0) {
      score += boost;
      if (cueLabel) rules.push(cueLabel);
    }

    let maxSim = 0;
    for (const utt of TRAINING_CACHE[intent]) {
      const tokenSim = jaccardSet(queryStemsSet, utt.stems);
      const bigramSim = jaccardSet(queryBigramsSet, utt.bigrams);
      const combined = 0.65 * tokenSim + 0.35 * bigramSim;
      if (combined > maxSim) maxSim = combined;
    }
    if (maxSim > 0) {
      score += 0.38 * maxSim;
      rules.push(`sim:${maxSim.toFixed(2)}`);
    }

    let hasFuzzyHit = false;
    const isDeterminerSchedule =
      intent === 'schedule' && DETERMINER_ILJEONG_RE.test(analysis.includedText);
    if (!hasEntityHit && analysis.detectedOutOfScopeCompounds.length === 0) {
      const anchors = FUZZY_ANCHORS[intent];
      let fuzzyMatched: string | undefined;
      for (const stem of analysis.stems) {
        if (stem.length < 2) continue;
        if (isDeterminerSchedule && stem === '일정') continue;
        for (const anchor of anchors) {
          if (isFuzzyHangulMatch(stem, anchor)) {
            fuzzyMatched = `${stem}~${anchor}`;
            break;
          }
        }
        if (fuzzyMatched) break;
      }
      if (fuzzyMatched) {
        score += 0.56;
        rules.push(`fuzzy_jamo:${fuzzyMatched}`);
        hasFuzzyHit = true;
      }
    }

    if (analysis.hasExclusion && analysis.excludedStems.length > 0) {
      const excludedHit = entityGroups.some((group) =>
        group.terms.some((term) =>
          matchesEntityTerm(
            term,
            analysis.excludedStems,
            analysis.excludedTokens,
            analysis.compactedExcluded,
            excludedOosCompounds,
            analysis.excludedText,
          ),
        ),
      );
      if (excludedHit && !hasEntityHit && !isStrongCue && !hasFuzzyHit) {
        score -= 0.9;
        rules.push(`excluded:${intent}`);
      }
    }

    scores.set(intent, score);
    matchedEntitiesMap.set(intent, entities);
    matchedRulesMap.set(intent, rules);
    strongSignalMap.set(intent, hasEntityHit || Boolean(isStrongCue) || hasFuzzyHit);
  }

  const ranked = [...ACTIVE_INTENTS].sort((a, b) => {
    const diff = (scores.get(b) ?? 0) - (scores.get(a) ?? 0);
    if (Math.abs(diff) > 1e-6) return diff;
    return TIE_BREAK_PRIORITY.indexOf(a) - TIE_BREAK_PRIORITY.indexOf(b);
  });

  const topIntent = ranked[0]!;
  const rawScore = scores.get(topIntent) ?? 0;
  const confidence = Math.max(0, Math.min(0.99, Number(rawScore.toFixed(2))));
  const topEntities = matchedEntitiesMap.get(topIntent) ?? [];
  const topRules = matchedRulesMap.get(topIntent) ?? [];
  const hasStrongSignal = strongSignalMap.get(topIntent) ?? false;

  if (analysis.detectedOutOfScopeCompounds.length > 0) {
    const oosDirectlyPaired = analysis.detectedOutOfScopeCompounds.some((comp) => {
      const compPattern =
        comp === '주차'
          ? '주차(?:장|권|비|비용|증|요금|등록|안내|할인|료)?'
          : `${comp}(?:비|비용|장|권|금|료)?`;
      const pairRe = new RegExp(
        `${compPattern}(?:은|는|이|가|에|의|도|만|을|를|이나|랑|한테|에게)?\\s*(?:따로|별도|추가|꼭|필수로|반드시|무조건|같이)?\\s*(?:(?:공지|안내|배송|대여|수령|개방|출발|지급|배부|반납|예약|이용|사용|가능|여부|지원서|신청서|지원|제출|날짜|시간|장소|위치|발급|청소|점검|규정|기준|제한|정책|주말|단체|이용시간|개방시간|사이즈|종류|인정|제공|나눠|몇\\s*점)(?:은|는|이|가|에|의|도|만|을|를)?\\s*){0,3}(?:비용|가격|금액|링크|언제|일정|기간|있|드나|내야|얼마|사이즈|주나|줘요|주세|주시|빌려|빌릴|가야|가도|가는|필수|의무|인정|없어도|없으면|안\\s*사도|안\\s*입어도|안\\s*가도|필요|받나|받을|참여|참석|갈\\s*수|가나|가요|조건|입어야|신청|지원\\s*(?:신청|가능|할\\s*수|되|해|받|하|금|여부))`,
      );
      const academicCreditGpaRe =
        comp === '학점' && ACADEMIC_CREDIT_GPA_RE.test(analysis.includedText);
      return (
        academicCreditGpaRe ||
        pairRe.test(analysis.includedText) ||
        pairRe.test(analysis.compactedIncluded)
      );
    });
    const feeWithoutExplicitClubSubject =
      topIntent === 'fee' &&
      !topEntities.some((ent) => {
        const term = ent.split(':')[1] ?? '';
        return EXPLICIT_FEE_SUBJECTS.has(term);
      });
    const strippedForOosSubject = stripOosPhrases(
      analysis.includedText,
      analysis.detectedOutOfScopeCompounds,
    );
    const hasExplicitScheduleEntity = topEntities.some((ent) => {
      const term = ent.split(':')[1] ?? '';
      return EXPLICIT_SCHEDULE_SUBJECT_ENTITIES.has(term);
    });
    const scheduleWithoutExplicitScheduleSubject =
      topIntent === 'schedule' &&
      !hasExplicitScheduleEntity &&
      !/(?:모집|서류|면접|합격|선발|리크루팅|지원서|공고|오티|ot)/.test(strippedForOosSubject);
    const isAcademicParallelQuery =
      analysis.detectedOutOfScopeCompounds.every((c) => c === '학점') &&
      /(?:병행|같이\s*(?:활동|참여|해도|할|다닐)|동시에)/.test(analysis.includedText) &&
      !ACADEMIC_CREDIT_GPA_RE.test(analysis.includedText);
    const hasExplicitEligibilitySubject =
      /(?:지원\s*자격|자격\s*요건|지원\s*조건|모집\s*대상)/.test(strippedForOosSubject) ||
      /(?:동아리\s*(?:에|도)?\s*(?:지원|신청|가입|합류)|(?:지원|신청|가입|합류)\s*(?:가능|되나요|되죠|될까|할\s*수|해도|하나요)|뽑나요)/.test(
        strippedForOosSubject,
      );
    const eligibilityWithoutExplicitClubSubject =
      topIntent === 'eligibility' &&
      !isAcademicParallelQuery &&
      !hasExplicitEligibilitySubject;
    if (
      !hasStrongSignal ||
      confidence < TUNED_CONFIDENCE_THRESHOLD ||
      oosDirectlyPaired ||
      feeWithoutExplicitClubSubject ||
      scheduleWithoutExplicitScheduleSubject ||
      eligibilityWithoutExplicitClubSubject
    ) {
      return {
        intent: 'fallback',
        confidence: 0.18,
        matchedRule: `tuned:guard_out_of_scope:${analysis.detectedOutOfScopeCompounds.join(',')}`,
        entities: [],
        reason: `범위 외 복합어(${analysis.detectedOutOfScopeCompounds.join(', ')}) 부분문자열 오탐 방어`,
      };
    }
  }

  if (topIntent === 'fee') {
    const collapsedIncluded = collapseSpacedHangulRuns(analysis.includedText);
    const isNonPolicyFee =
      NON_POLICY_FEE_RE.test(analysis.includedText) ||
      NON_POLICY_FEE_RE.test(collapsedIncluded) ||
      NON_POLICY_FEE_COMPACT_RE.test(analysis.compactedIncluded);
    if (isNonPolicyFee) {
      const maskedForPolicyCue = collapsedIncluded
        .replace(NON_POLICY_FEE_AMOUNT_MASK_RE, ' ')
        .replace(CONDITIONAL_NON_POLICY_FEE_CLAUSE_RE, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!EXPLICIT_FEE_POLICY_CUE_RE.test(maskedForPolicyCue)) {
        return {
          intent: 'fallback',
          confidence: 0.18,
          matchedRule: 'tuned:guard_non_policy_fee',
          entities: [],
          reason: '회비 금액·납부 정책 외 금전 질의(환불·영수증·관리 등) 운영진 전달',
        };
      }
    }
  }

  if (confidence < TUNED_CONFIDENCE_THRESHOLD) {
    return {
      intent: 'fallback',
      confidence,
      matchedRule: 'tuned:below_threshold',
      entities: [],
      reason: `최고 점수(${confidence.toFixed(2)})가 임계값(${TUNED_CONFIDENCE_THRESHOLD}) 미만으로 운영진 전달`,
    };
  }

  return {
    intent: topIntent,
    confidence,
    matchedRule: `tuned:${topRules.slice(0, 3).join('+') || 'scored'}`,
    entities: topEntities,
    reason:
      topEntities.length > 0
        ? `엔티티(${topEntities.join(', ')}) 및 확장 발화 패턴 일치`
        : analysis.hasExclusion
          ? `제외 구문("${analysis.exclusionConnector}") 후단 의도 인식`
          : `확장 발화·문맥 규칙 일치(${topRules[0] ?? 'tuned'})`,
  };
}

export function classifyTuned(query: string): ClassifyResult {
  const analysis = analyzeQuery(query);

  if (analysis.hasAdditive && analysis.additiveTrailingPart.length > 0) {
    const trailingResult = scoreAnalysis(analyzeQuery(analysis.additiveTrailingPart));
    if (
      trailingResult.intent !== 'fallback' ||
      trailingResult.matchedRule.startsWith('tuned:guard_out_of_scope') ||
      trailingResult.matchedRule === 'tuned:guard_non_policy_fee'
    ) {
      return {
        ...trailingResult,
        reason:
          trailingResult.intent === 'fallback'
            ? trailingResult.reason
            : `추가 질의("말고도") 후단 의도 우선 인식(${trailingResult.matchedRule})`,
      };
    }
  }

  return scoreAnalysis(analysis);
}

export function classifyIntent(query: string, mode: KnowledgeMode): ClassifyResult {
  return mode === 'baseline' ? classifyBaseline(query) : classifyTuned(query);
}
