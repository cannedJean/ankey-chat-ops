import { describe, expect, it } from 'vitest';
import { TRAINING_UTTERANCES } from '../../src/data/intents';
import { EVAL_UTTERANCES } from '../../src/data/scenarios';
import { classifyIntent } from '../../src/engine/classifier';
import { normalizeKorean } from '../../src/engine/tokenizer';

describe('classifier: zero-leakage & baseline vs tuned NLU', () => {
  it('maintains strict zero-leakage between TRAINING_UTTERANCES and EVAL_UTTERANCES (exact, normalized, and whitespace-stripped)', () => {
    const trainAll = Object.values(TRAINING_UTTERANCES).flat();
    expect(trainAll.length).toBeGreaterThanOrEqual(48);
    expect(trainAll.length).toBe(62);
    expect(EVAL_UTTERANCES).toHaveLength(48);

    const trainNorm = new Set(trainAll.map((u) => normalizeKorean(u)));
    const trainCompact = new Set(
      trainAll.map((u) => normalizeKorean(u).replace(/\s+/g, '')),
    );

    for (const evalItem of EVAL_UTTERANCES) {
      const norm = normalizeKorean(evalItem.query);
      const compact = norm.replace(/\s+/g, '');
      expect(trainNorm.has(norm), `Normalized overlap found: "${evalItem.query}"`).toBe(false);
      expect(trainCompact.has(compact), `Whitespace-stripped overlap found: "${evalItem.query}"`).toBe(false);
    }
  });

  it('expands @회비_동의어 and colloquial fee expressions in tuned mode while baseline misses them', () => {
    const colloquialFees = [
      '돈 내야 하나요?',
      '참가비 있어요?',
      '가입비 있나요',
      '무료로 활동할 수 있나요?',
    ];

    for (const query of colloquialFees) {
      const base = classifyIntent(query, 'baseline');
      const tuned = classifyIntent(query, 'tuned');
      expect(base.intent).toBe('fallback');
      expect(tuned.intent).toBe('fee');
      expect(tuned.confidence).toBeGreaterThanOrEqual(0.55);
      expect(tuned.entities.some((e) => e.startsWith('@회비_동의어'))).toBe(true);
    }

    expect(classifyIntent('회비 얼마인가요', 'tuned').intent).toBe('fee');
  });

  it('classifies colloquial schedule, eligibility, interview_tips, and apply_link queries in tuned mode', () => {
    expect(classifyIntent('서류 마감이 며칠까지예요?', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('언제 뽑는지 궁금해요', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('1학년 새내기도 뽑나요?', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('코딩 전혀 못해도 들어갈 수 있나요?', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('다른 동아리랑 겹쳐도 상관없나요?', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('작년 기출 질문 뭐 나왔어요?', 'tuned').intent).toBe('interview_tips');
    expect(classifyIntent('떨리는데 합격 꿀팁 있나요', 'tuned').intent).toBe('interview_tips');
    expect(classifyIntent('구글폼 주소 알려주세요', 'tuned').intent).toBe('apply_link');
    expect(classifyIntent('지원하기 버튼이 안 보여요', 'tuned').intent).toBe('apply_link');
  });

  it('handles negation/exclusion clauses while preserving conditional eligibility queries', () => {
    expect(classifyIntent('일정 말고 회비', 'tuned').intent).toBe('fee');
    expect(classifyIntent('일정 말고 회비 알려줘', 'tuned').intent).toBe('fee');
    expect(classifyIntent('일정 빼고 활동비', 'tuned').intent).toBe('fee');
    expect(classifyIntent('회비 말고 모집 일정만 알려줘', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('일정 말고 면접 잘 보는 법 알려줘', 'tuned').intent).toBe('interview_tips');
    expect(classifyIntent('일정 말고도 회비 알려줘', 'tuned').intent).toBe('fee');
    expect(classifyIntent('일정 말고도 지원자격 알려줘', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('일정표 말고 모집 일정 알려주세요', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('회비 말고 참가비 있나요?', 'tuned').intent).toBe('fee');
    expect(classifyIntent('일정 말고 면접 날짜 알려줘', 'tuned').intent).toBe('schedule');

    expect(classifyIntent('비전공자도 지원 가능한가요?', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('휴학생은 안 되나요?', 'tuned').intent).toBe('eligibility');
  });

  it('guards against substring false positives, out-of-scope compounds, and gibberish', () => {
    const fallbackCases = [
      '활동복 사이즈 어떻게 돼요?',
      '활 동 복 있 나 요',
      '회식 자주 하나요?',
      '일정표 PDF 어디서 받나요',
      '면접 복장은 정장 입어야 하나요?',
      '동방 위치가 어디예요?',
      '노트북 꼭 맥북이어야 하나요?',
      '동아리실 비밀번호 뭐예요?',
      '질문과 답변 게시판 어디예요?',
      '입문 과정 커리큘럼 알려주세요',
      '오리엔테이션 준비용품 있나요?',
      '장비용 가방 따로 챙겨야 하나요?',
      'notion 알려주세요',
      'chatbot 개발 궁금해요',
      '일정 부분이 궁금해요',
      '일정 수준 이상 알려줘',
      'ㅁㄴㅇㄹ',
      'asdfqwer1234',
    ];

    for (const query of fallbackCases) {
      const res = classifyIntent(query, 'tuned');
      expect(res.intent, `Expected fallback for "${query}"`).toBe('fallback');
    }

    expect(classifyIntent('일정 수준 이상 실력이 있어야 하나요?', 'tuned').intent).toBe(
      'eligibility',
    );
  });

  it('supports 1-syllable 돈 with josa, spaced syllables, collapsed queries, and unseen paraphrases', () => {
    for (const query of [
      '돈은요?',
      '돈은',
      '돈이',
      '돈도',
      '돈만',
      '돈내야하나요?',
      '회 비 있 나 요',
      '활동비랑 동방 위치 알려주세요',
      '동아리비 얼마예요?',
      '금전적 부담 있나요?',
      '월 얼마씩 내나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fee for "${query}"`).toBe('fee');
    }

    for (const query of [
      '선발 시기 언제예요?',
      '리크루팅 언제 시작해요?',
      '모집 공고 언제 올라와요?',
      '언제까지 서류 내야 하나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected schedule for "${query}"`).toBe(
        'schedule',
      );
    }

    for (const query of [
      '타 동아리 병행 가능할까요?',
      '다른 학회랑 같이 해도 되나요?',
      '프로그래밍 하나도 몰라도 괜찮나요?',
      '개발 경험 전무한데 지원 되나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected eligibility for "${query}"`).toBe(
        'eligibility',
      );
    }

    expect(classifyIntent('인터뷰 족보 있나요?', 'tuned').intent).toBe('interview_tips');
    expect(classifyIntent('기출 질문 알려줘', 'tuned').intent).toBe('interview_tips');
    expect(classifyIntent('지원 링크가 안 눌려요', 'tuned').intent).toBe('apply_link');
    expect(classifyIntent('지원서 작성 링크 어디서 보나요?', 'tuned').intent).toBe('apply_link');
    expect(classifyIntent('어디로 제출하나요?', 'tuned').intent).toBe('apply_link');
  });

  it('handles Iteration 3 regressions: OOS+josa, spaced-syllable josa/partial runs, 일정 determiners, 질문 scoping, 말고는, non-major & compatibility Jamo', () => {
    // Challenge 1: OOS compounds with josa/adverbs or generic 비용/돈 must fallback
    for (const query of [
      '활동복에 비용 있나요?',
      '회식에 비용이 드나요?',
      '엠티에 비용 따로 내야 하나요?',
      '활동복이 언제 나오나요?',
      '회식 때 돈 내야 하나요?',
      '엠티 갈 때 비용 따로 내나요?',
      '활 동 복 얼마예요?',
      '활 동 복 에 비용 있나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe('fallback');
    }
    expect(classifyIntent('활동비랑 동방 위치 알려주세요', 'tuned').intent).toBe('fee');

    // Challenge 2: Spaced syllables with josa/fillers and partial spaced runs
    for (const query of [
      '회 비 는 얼 마 예 요',
      '회 비 좀 알 려 주 세 요',
      '돈 좀 내 야 하 나 요',
      '회 비 얼마 내나요?',
      '회 비 는 얼마나 내나요?',
      '돈 좀 있 어 요',
      '돈 좀 있나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fee for "${query}"`).toBe('fee');
    }

    // Challenge 3: 일정 determiner guard & 질문 scoping
    expect(classifyIntent('일정 기준 이상이어야 지원 가능한가요?', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('일정 조건 충족해야 지원 가능한가요?', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('일정 점수 이상 받아야 합격인가요?', 'tuned').intent).not.toBe('schedule');
    expect(classifyIntent('질문 있어요 언제 뽑나요?', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('질문 하나 있는데요 서류 마감이 언제예요?', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('궁금한 질문인데 면접 날짜가 언제인가요?', 'tuned').intent).toBe('schedule');

    // Challenge 4: 말고는/말고야, non-major cues, compatibility Jamo recomposition
    expect(classifyIntent('일정 말고는 지원자격 궁금해요', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('일정 말고야 지원자격 궁금해요', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('전공과 상관없이 지원 가능한가요?', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('전공은 아닌데 지원 가능한가요?', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('제가 전공은 아닌데 지원 가능한가요?', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('전공자가 아닌데 지원 되나요?', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('ㅇㅣㄹㅈㅓㅇ 알려줘', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('ㅇㅣㄹㅈㅓㅇ', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('ㅇㅣㄹㅈㅓ 알려줘', 'tuned').intent).toBe('schedule');
  });

  it('handles Iteration 4 regressions: bounded 질문 scoping, OOS schedule guard, and morphological tails', () => {
    // Major 1: conversational 질문 lead-ins before schedule queries vs interview_tips & fallback
    for (const query of [
      '질문 있어요 언제 시작하나요?',
      '질문 있는데요 언제 시작하나요?',
      '질문 하나 있는데 언제 뽑나요?',
      '질문 하나 할게요 언제 뽑나요?',
      '질문하고 싶은 게 있는데 면접 언제예요?',
      '질문 하나만 할게요 언제 뽑나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected schedule for "${query}"`).toBe(
        'schedule',
      );
    }
    expect(classifyIntent('면접 질문 뭐 나와요?', 'tuned').intent).toBe('interview_tips');
    expect(classifyIntent('질문과 답변 게시판 어디예요?', 'tuned').intent).toBe('fallback');

    // Major 2: OOS compound + intervening noun + 언제예요 must fallback unless explicit club-schedule subject
    for (const query of [
      '노트북 대여는 언제예요?',
      '동아리방 개방은 언제예요?',
      '활동복 배송은 언제예요?',
      '엠티 출발은 언제예요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }
    expect(classifyIntent('주차별 활동 일정이 어떻게 되나요?', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('일정표 말고 모집 일정 알려주세요', 'tuned').intent).toBe('schedule');

    // Minor 3 & Challenger 1 Low notes: morphological tails, stacked josa, non-major forms
    for (const query of [
      '회 비 도 내 나 요',
      '돈 좀 알 려 주 세 요',
      '회 비 가 좀 있 나 요',
      '돈 안 내 도 되 나 요',
      '돈 좀 들 어 가 나 요',
      '회 비 는 어 떻 게 내 나 요',
      '회 비 어 떻 게 되 나 요',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fee for "${query}"`).toBe('fee');
    }
    expect(classifyIntent('일 정 어 떻 게 되 나 요', 'tuned').intent).toBe('schedule');

    for (const query of [
      '전공은 아니지만 지원해도 되나요?',
      '전공이랑 달라도 지원 가능한가요?',
      '전공이 아니더라도 지원 되나요?',
      '전공 아니면 안 되나요?',
      '일정 조건 충족해야 하나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected eligibility for "${query}"`).toBe(
        'eligibility',
      );
    }
  });

  it('handles Iteration 5 regressions: OOS schedule/eligibility bypasses, non-policy fee queries, and 일정 충족 조건 determiners', () => {
    // Challenge 1: OOS schedule queries via 면접복장/정장 or intervening logistics/notice nouns must fallback
    for (const query of [
      '면접 복장 공지 언제예요?',
      '면접 정장 대여는 언제예요?',
      '면접 복장 배송은 언제예요?',
      '면접 복장 안내 언제 올라와요?',
      '면접복장 수령 언제예요?',
      '모집 회식 날짜 언제예요?',
      '선발 엠티 출발은 언제예요?',
      '공고 나온 동아리방 개방은 언제예요?',
      '노트북 지원서 제출 언제예요?',
      '동아리방 개방 일정은 언제예요?',
      '활동복 배송 일정이 언제인가요?',
      '엠티 출발 일정은 언제예요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }
    for (const query of [
      '활동복 사이즈 말고 모집 일정 언제예요?',
      '동방 위치 말고 면접 일정 언제인가요?',
      '주차별 활동 일정이 어떻게 되나요?',
      '일정표 말고 모집 일정 알려주세요',
      '동방 위치랑 면접 날짜 알려주세요',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected schedule for "${query}"`).toBe(
        'schedule',
      );
    }

    // Challenge 2: Non-policy fee queries (refund, receipt, money management) must fallback while payment manner stays fee
    for (const query of [
      '돈만 있으면 되나요?',
      '돈 어떻게 써요?',
      '돈 어떻게 벌어요?',
      '활동비 환불 되나요?',
      '돈 어떻게 환불받나요?',
      '회비 어떻게 환불하나요?',
      '회 비 어 떻 게 환 불 하 나 요',
      '회비 영수증 어떻게 발급받나요?',
      '회비 환불 규정이 어떻게 되나요?',
      '회비 영수증 발급 방법이 어떻게 되나요?',
      '동아리 돈 관리 어떻게 하나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }
    for (const query of [
      '활동비 어떻게 내나요?',
      '회 비 어 떻 게 되 나 요',
      '회 비 는 어 떻 게 내 나 요',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fee for "${query}"`).toBe('fee');
    }

    // Challenge 3: OOS compounds paired with eligibility cues must fallback unless genuine club application
    for (const query of [
      '비전공자도 활동복 주나요?',
      '휴학생도 엠티 갈 수 있나요?',
      '휴학생도 회식 참여하나요?',
      '신입생도 노트북 주나요?',
      '전공과 무관하게 활동복 주나요?',
      '면접 복장 조건 충족해야 하나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }
    for (const query of [
      '전공은 아니지만 지원해도 되나요?',
      '비전공자도 지원 가능한가요?',
      '일정 조건 충족해야 지원 가능한가요?',
      '활동복 사이즈 말고 비전공자도 지원 가능한가요?',
      '일정 수준 충족해야 하나요?',
      '일정 점수 충족해야 하나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected eligibility for "${query}"`).toBe(
        'eligibility',
      );
    }

    // Challenge 4: 일정 determiner guard with intervening 충족/달성
    for (const query of [
      '선발 일정 충족 조건이 뭔가요?',
      '지원 일정 충족 조건이 뭔가요?',
    ]) {
      const res = classifyIntent(query, 'tuned');
      expect(res.intent, `Expected fallback for "${query}"`).toBe('fallback');
      expect(res.entities).not.toContain('@일정_핵심:일정');
    }
  });

  it('handles Iteration 6 regressions: HOM-3 병행, non-policy fee guards, 주차장/주차권/면접복장 OOS schedule, status-modifier OOS eligibility, Safe-Fallback & determiner margins', () => {
    // HOM-3: academic workload compatibility (병행) stays eligibility while credit/GPA OOS fallbacks
    for (const query of [
      '학점 관리랑 병행 가능한가요?',
      '학점 유지하면서 동아리 병행 되나요?',
      '학점 관리랑 병행 할 수 있나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected eligibility for "${query}"`).toBe(
        'eligibility',
      );
    }
    for (const query of [
      '학점 인정 되나요?',
      '비전공자도 학점 주나요?',
      '학점 몇 점 이상이어야 지원 가능한가요?',
      '비전공자도 학점 몇 점 이상이어야 지원 가능한가요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }

    // Challenge 1 + r5_2 Challenge 1 + r5_1 Auditor: Non-policy fee guards (mixed cues, spaced <75%, spending/management)
    for (const query of [
      '회비 환불 얼마 받을 수 있나요?',
      '납부한 회비 환불되나요?',
      '회비 납부 영수증 발급되나요?',
      '납부한 회비 환불 규정 알려주세요',
      '동아리 회비 환 불 어떻게 되나요?',
      '활동비 정 산 내역 어떻게 되나요?',
      '회비 어떻게 쓰나요?',
      '활동비 관리 어떻게 하나요?',
      '회비 어디에 쓰이나요?',
      '활동비 지출 내역 알 수 있나요?',
      '동아리 돈 어떻게 관리하나요?',
      '회비는 어떻게 관리하나요?',
      '회비 어디에 쓰나요?',
      '돈만 많이 있으면 뽑히나요?',
      '일정 말고도 회비 환불 되나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }
    for (const query of [
      '회비 얼마예요? 환불도 되나요?',
      '활동비 어떻게 내나요?',
      '회 비 어 떻 게 되 나 요',
      '회 비 는 어 떻 게 내 나 요',
      '돈만 내면 되나요?',
      '동아리비 관리비도 있나요?',
      '회비 납부 방법과 영수증 발급 알려주세요',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fee for "${query}"`).toBe('fee');
    }

    // Challenge 2 + r5_2 Challenge 2 + r5_1 Auditor: 주차장/주차권, unlisted OOS+일정, non-adjacent 면접 ... 복장/정장
    for (const query of [
      '주차장 일정 언제예요?',
      '주차권 발급 일정 언제예요?',
      '교내주차장 개방 일정 언제예요?',
      '동아리방 주말 개방 일정 언제예요?',
      '활동복 단체 배송 일정은 언제인가요?',
      '동아리방 청소 일정은 언제예요?',
      '면접 때 복장 규정 언제 올라와요?',
      '면접 날 정장 규정 언제 나오나요?',
      '서류 합격 후 면접 때 복장 규정 언제 올라와요?',
      '주차권 신청 가능해요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }
    for (const query of [
      '주차별 활동 일정이 어떻게 되나요?',
      '주차별 정기 활동 일정 알려주세요',
      '주차별 일정표 말고 모집 일정 알려주세요',
      '동방 위치랑 면접 날짜 알려주세요',
      '면접 날짜 언제예요?',
      '면접 일정 알려주세요',
      '면접 날짜랑 복장 규정 알려주세요',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected schedule for "${query}"`).toBe(
        'schedule',
      );
    }
    expect(classifyIntent('주차별 활동비 얼마예요?', 'tuned').intent).toBe('fee');
    expect(classifyIntent('주차별 스터디 지원자격 알려주세요', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('면접 때 무슨 질문 나와요?', 'tuned').intent).toBe('interview_tips');

    // Challenge 3 + R5-OOS-10/r5_2 Safe-Fallback consistency: OOS perks with modifiers & laptop/uniform prerequisites
    for (const query of [
      '휴학생도 엠티비 지원 신청 가능해요?',
      '선발된 비전공자도 활동복 따로 주시나요?',
      '모집된 신입생한테도 노트북 빌려주나요?',
      '가입한 휴학생도 엠티 꼭 가야 하나요?',
      '지원자 중에 비전공자도 회식 필수인가요?',
      '선발된 비전공자도 활동복 챙겨가나요?',
      '가입한 휴학생도 엠티 빠져도 되나요?',
      '노트북 없어도 동아리 지원 가능한가요?',
      '노트북 없어도 지원 가능한가요?',
      '비전공자도 노트북 없어도 지원 가능한가요?',
      '활동복 안 사도 지원 되나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }
    for (const query of [
      '전공은 아니지만 지원해도 되나요?',
      '활동복 사이즈 말고 비전공자도 지원 가능한가요?',
      '동방 위치랑 지원자격 알려주세요',
      '일정 수준 이상 실력이 있어야 하나요?',
      '일정 수준 달성해야 지원할 수 있나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected eligibility for "${query}"`).toBe(
        'eligibility',
      );
    }

    // Determiner margin hardening & r5_1 Auditor note
    for (const query of [
      '선발에 일정 이상의 점수가 필요한가요?',
      '일정 실력 기준이 있나요?',
      '일정 실력 기준이 궁금해요',
    ]) {
      const res = classifyIntent(query, 'tuned');
      expect(res.intent, `Expected fallback for "${query}"`).toBe('fallback');
      expect(res.confidence).toBeLessThan(0.2);
      expect(res.entities).not.toContain('@일정_핵심:일정');
    }
    const auditorDeterminerRes = classifyIntent('서류 일정 달성 기준이 뭔가요?', 'tuned');
    expect(auditorDeterminerRes.intent).toBe('fallback');
    expect(auditorDeterminerRes.entities).not.toContain('@일정_핵심:일정');
  });

  it('handles Iteration 7 regressions: OOS 지원 가능, numeric GPA cutoffs, non-policy fee compounds/conditionals/synonyms, OOS 장소/위치 & 3-noun schedule guards, and positive controls', () => {
    // Cluster 1: OOS + 지원 가능해요 must fallback
    for (const query of [
      '휴학생도 엠티비 지원 가능해요?',
      '비전공자도 활동복 지원 가능해요?',
      '신입생도 노트북 대여 지원 가능해요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }

    // Cluster 2: Numeric GPA cutoffs must fallback while HOM-3 병행 stays eligibility
    for (const query of [
      '비전공자도 학점 3.5 이상이어야 동아리 지원 가능한가요?',
      '비전공자도 학점 3점 이상이어야 지원 가능한가요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }
    for (const query of [
      '학점 관리랑 병행 가능한가요?',
      '학점 유지하면서 동아리 병행 되나요?',
      '학점 관리하면서 동아리 활동 병행할 수 있을까요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected eligibility for "${query}"`).toBe(
        'eligibility',
      );
    }

    // Cluster 3 + r6_2 Low note: unspaced refund amount, conditional refund clause, refund/purpose/settlement synonyms
    for (const query of [
      '회비 환불금액얼마예요?',
      '환불 시 회비는 어떻게 되나요?',
      '회비 환급 되나요?',
      '회비 얼마 돌려받나요?',
      '활동비 용도가 어떻게 되나요?',
      '활동비 얼마나 정산되나요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }
    for (const query of [
      '회비 얼마예요? 환불도 되나요?',
      '환불도 되나요? 회비 얼마예요?',
      '활동비 내야 하나요? 영수증도 주나요?',
      '활동비랑 동방 위치 알려주세요',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fee for "${query}"`).toBe('fee');
    }

    // Cluster 4: 오티/면접 + OOS + 장소/위치 or 3-noun chains + 일정/언제 must fallback
    for (const query of [
      '오티 날 뒤풀이 장소 일정 언제 나오나요?',
      '면접 날 주차장 위치 일정 언제 나오나요?',
      '면접 끝나고 회식 장소 일정 언제 공지되나요?',
      '면접 전날 동아리방 이용 가능 시간 언제예요?',
    ]) {
      expect(classifyIntent(query, 'tuned').intent, `Expected fallback for "${query}"`).toBe(
        'fallback',
      );
    }

    // Positive controls for additive/location queries
    expect(classifyIntent('동방 위치랑 비전공자도 지원 가능한지 알려주세요', 'tuned').intent).toBe(
      'eligibility',
    );
    expect(classifyIntent('동방 위치랑 지원자격 알려주세요', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('동방 위치랑 면접 날짜 알려주세요', 'tuned').intent).toBe('schedule');
  });

  it('tolerates Jamo typos, ZWSP characters, missing spaces, and long preambles/closings (>500 chars)', () => {
    expect(classifyIntent('일저', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('일저 알려줘', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('일저 언제에요', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('일\u200B저 언제에요', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('면잡날짜 알려줘', 'tuned').intent).toBe('schedule');
    expect(classifyIntent('활돈비', 'tuned').intent).toBe('fee');
    expect(classifyIntent('활동비얼마', 'tuned').intent).toBe('fee');
    expect(classifyIntent('참가비있어요', 'tuned').intent).toBe('fee');
    expect(classifyIntent('지언자격 궁금해요', 'tuned').intent).toBe('eligibility');
    expect(classifyIntent('신청링크어디', 'tuned').intent).toBe('apply_link');

    const emptyRes = classifyIntent('   ', 'tuned');
    expect(emptyRes.intent).toBe('fallback');
    expect(emptyRes.confidence).toBe(0);

    const longPreamble =
      '안녕하세요! 다름이 아니라 제가 이번에 동아리에 정말 관심이 많이 생겨서 '.repeat(16) +
      '혹시 활동하는데 돈 내야 하나요?';
    expect(longPreamble.length).toBeGreaterThan(500);
    expect(classifyIntent(longPreamble, 'tuned').intent).toBe('fee');

    const questionFirstLongClosing =
      '활동비 얼마인가요? ' + '오늘도 좋은 하루 보내세요. 감사합니다! '.repeat(35);
    expect(questionFirstLongClosing.length).toBeGreaterThan(500);
    expect(classifyIntent(questionFirstLongClosing, 'tuned').intent).toBe('fee');

    const oosPreambleBeforeValidQuestion =
      '어제 친구들이랑 회식 이야기를 했는데요. '.repeat(30) +
      '이번 기수 모집 일정이 언제인가요?';
    expect(classifyIntent(oosPreambleBeforeValidQuestion, 'tuned').intent).toBe('schedule');
  });

  it('always satisfies ClassifyResult contract invariants', () => {
    const samples = ['일정 안내', '돈 내야 하나요?', 'ㅁㄴㅇㄹ', ''];
    for (const mode of ['baseline', 'tuned'] as const) {
      for (const query of samples) {
        const res = classifyIntent(query, mode);
        expect(res.confidence).toBeGreaterThanOrEqual(0);
        expect(res.confidence).toBeLessThanOrEqual(1);
        expect(res.matchedRule.length).toBeGreaterThan(0);
        expect(res.reason.length).toBeGreaterThan(0);
        expect(Array.isArray(res.entities)).toBe(true);
      }
    }
  });
});
