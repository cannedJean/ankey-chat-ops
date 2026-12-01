export interface ExclusionSplit {
  hasExclusion: boolean;
  excludedPart: string;
  includedPart: string;
  connector?: string;
}

export interface AdditiveSplit {
  hasAdditive: boolean;
  leadingPart: string;
  trailingPart: string;
}

export interface QueryAnalysis {
  raw: string;
  normalized: string;
  strippedPreamble: string;
  includedText: string;
  excludedText: string;
  compactedIncluded: string;
  compactedExcluded: string;
  tokens: string[];
  stems: string[];
  excludedTokens: string[];
  excludedStems: string[];
  bigrams: string[];
  isEmpty: boolean;
  isGibberish: boolean;
  hasExclusion: boolean;
  exclusionConnector?: string;
  hasAdditive: boolean;
  additiveLeadingPart: string;
  additiveTrailingPart: string;
  detectedOutOfScopeCompounds: string[];
}

const CHO = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const;

const JUNG = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ',
  'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
] as const;

const JONG = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ',
  'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const;

const KNOWN_ASCII_DOMAIN_TERMS = new Set(['ot', 'pdf', 'faq', 'qna', 'ai', 'it', 'cs', 'sw']);

const FILLER_PHRASES = [
  '여쭤보고 싶은 게 있는데요',
  '질문 하나만 드릴게요',
  '바쁘신데 죄송합니다',
  '여쭤볼 게 있는데요',
  '안녕하십니까',
  '반갑습니다',
  '다름이 아니라',
  '부탁드립니다',
  '문의드립니다',
  '죄송하지만',
  '실례지만',
  '안녕하세요',
  '감사합니다',
  '수고하세요',
  '혹시',
  '저기',
];

const MULTI_SYLLABLE_JOSA = [
  '인가요', '인지요', '인데요', '이에요', '예요', '에서는', '으로는',
  '까지는', '부터는', '이라도', '이나마', '에서는', '에서', '으로',
  '부터', '까지', '한테', '에게', '처럼', '만큼', '이랑', '하고',
  '보다', '라도', '은요', '는요', '이요', '이나',
];

const SINGLE_SYLLABLE_JOSA = new Set([
  '은', '는', '이', '가', '을', '를', '도', '만', '에', '로', '의', '와', '과', '랑', '요',
]);

const ONE_SYLLABLE_DOMAIN_ROOTS = new Set(['돈']);

const ONE_SYLLABLE_MULTI_JOSA = [
  '은요', '는요', '이요', '도요', '만요', '이랑', '하고', '보다',
  '까지', '부터', '이나', '인가요', '인데요', '이에요', '예요',
];

const ONE_SYLLABLE_SINGLE_JOSA = new Set([
  '은', '는', '이', '가', '을', '를', '도', '만', '랑', '요', '좀',
]);

const CHO_INDEX = new Map<string, number>(CHO.map((ch, idx) => [ch, idx]));
const JUNG_INDEX = new Map<string, number>(JUNG.map((ch, idx) => [ch, idx]));
const JONG_INDEX = new Map<string, number>(
  JONG.map((ch, idx) => [ch, idx] as const).filter(([ch]) => ch.length > 0),
);

const COMPOUND_JUNG: Record<string, string> = {
  'ㅗㅏ': 'ㅘ',
  'ㅗㅐ': 'ㅙ',
  'ㅗㅣ': 'ㅚ',
  'ㅜㅓ': 'ㅝ',
  'ㅜㅔ': 'ㅞ',
  'ㅜㅣ': 'ㅟ',
  'ㅡㅣ': 'ㅢ',
};

const COMPOUND_JONG: Record<string, string> = {
  'ㄱㅅ': 'ㄳ',
  'ㄴㅈ': 'ㄵ',
  'ㄴㅎ': 'ㄶ',
  'ㄹㄱ': 'ㄺ',
  'ㄹㅁ': 'ㄻ',
  'ㄹㅂ': 'ㄼ',
  'ㄹㅅ': 'ㄽ',
  'ㄹㅌ': 'ㄾ',
  'ㄹㅍ': 'ㄿ',
  'ㄹㅎ': 'ㅀ',
  'ㅂㅅ': 'ㅄ',
};

export function recomposeCompatibilityJamo(text: string): string {
  if (!/[\u3131-\u3163]/.test(text)) {
    return text;
  }
  const chars = Array.from(text);
  const out: string[] = [];
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i]!;
    const choIdx = CHO_INDEX.get(ch);
    const next = i + 1 < chars.length ? chars[i + 1] : undefined;

    if (choIdx !== undefined && next !== undefined && JUNG_INDEX.has(next)) {
      let jungChar = next;
      let nextIdx = i + 2;
      if (nextIdx < chars.length) {
        const combinedJung = COMPOUND_JUNG[`${jungChar}${chars[nextIdx]!}`];
        if (combinedJung) {
          jungChar = combinedJung;
          nextIdx++;
        }
      }
      const jungIdx = JUNG_INDEX.get(jungChar)!;

      let jongIdx = 0;
      if (nextIdx < chars.length) {
        const jongCandidate = chars[nextIdx]!;
        const candidateIdx = JONG_INDEX.get(jongCandidate);
        const afterJong = nextIdx + 1 < chars.length ? chars[nextIdx + 1] : undefined;
        if (candidateIdx !== undefined && !(afterJong !== undefined && JUNG_INDEX.has(afterJong))) {
          let jongChar = jongCandidate;
          jongIdx = candidateIdx;
          nextIdx++;
          if (nextIdx < chars.length) {
            const combinedJong = COMPOUND_JONG[`${jongChar}${chars[nextIdx]!}`];
            const afterCombined = nextIdx + 1 < chars.length ? chars[nextIdx + 1] : undefined;
            if (
              combinedJong &&
              JONG_INDEX.has(combinedJong) &&
              !(afterCombined !== undefined && JUNG_INDEX.has(afterCombined))
            ) {
              jongChar = combinedJong;
              jongIdx = JONG_INDEX.get(jongChar)!;
              nextIdx++;
            }
          }
        }
      }

      out.push(String.fromCharCode(0xac00 + choIdx * 588 + jungIdx * 28 + jongIdx));
      i = nextIdx;
    } else {
      out.push(ch);
      i++;
    }
  }

  return out.join('');
}

const PROTECTED_WORDS = new Set([
  '활동비', '참가비', '가입비', '등록비', '입회비', '부담금',
  '동아리비', '모임비', '운영비', '월회비',
  '지원서', '지원자', '지원자격', '전공자', '비전공자', '휴학생',
  '졸업생', '졸업유예', '졸업유예생', '복학생', '재학생', '신입생',
  '일정표', '면접관', '동아리', '마감일', '새내기', '초보자', '모집기간',
  '모집일정', '합격발표', '결과발표', '기출질문', '기출문제', '지원링크',
]);

export const OUT_OF_SCOPE_COMPOUNDS = [
  '활동복', '단체복', '과잠', '유니폼',
  '회식', '뒤풀이', '엠티',
  '일정표',
  '복장', '드레스코드', '정장', '캐주얼', '면접복장',
  '동방', '동아리방', '동아리실', '비밀번호', '맥북', '노트북', '주차', '주차장', '주차권', '봉사시간', '학점',
] as const;

export function normalizeKorean(text: string): string {
  const cleaned = text
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .toLowerCase()
    .replace(/[^\uAC00-\uD7A3\u3131-\u318E\u1100-\u11FFa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return recomposeCompatibilityJamo(cleaned);
}

export const normalizeText = normalizeKorean;

function detectGibberish(normalized: string): boolean {
  if (normalized.length === 0) {
    return false;
  }
  const syllableMatches = normalized.match(/[\uAC00-\uD7A3]/g) ?? [];
  const jamoMatches = normalized.match(/[\u3131-\u318E\u1100-\u11FF]/g) ?? [];
  const asciiWords = normalized.match(/[a-z0-9]+/g) ?? [];
  const hasKnownAscii = asciiWords.some((w) => KNOWN_ASCII_DOMAIN_TERMS.has(w));

  if (syllableMatches.length === 0 && !hasKnownAscii) {
    return true;
  }
  if (jamoMatches.length >= 3 && syllableMatches.length === 0) {
    return true;
  }
  return false;
}

function stripFillerEdges(normalizedClause: string): string {
  let cleaned = normalizedClause;
  let changed = true;
  while (changed) {
    changed = false;
    for (const phrase of FILLER_PHRASES) {
      if (cleaned === phrase) {
        cleaned = '';
        changed = true;
      } else if (cleaned.startsWith(`${phrase} `)) {
        cleaned = cleaned.slice(phrase.length).trim();
        changed = true;
      } else if (cleaned.endsWith(` ${phrase}`)) {
        cleaned = cleaned.slice(0, cleaned.length - phrase.length).trim();
        changed = true;
      }
    }
  }
  return cleaned;
}

const CLOSING_OR_GREETING_CLAUSE_RE =
  /^(?:오늘도\s*좋은\s*하루\s*보내세요|좋은\s*하루\s*보내세요|좋은\s*하루\s*되세요|건강\s*조심하세요|감사합니다|고맙습니다|수고하세요|잘\s*부탁드립니다|안녕하세요|안녕하십니까|반갑습니다|미리\s*감사드립니다)(?:\s+.*)?$/;

export function stripPreambles(raw: string): string {
  const nfc = raw
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .trim();
  let working = nfc;

  if (nfc.length > 160) {
    const rawClauses = (nfc.match(/[^.?!\n]+[.?!\n]*/g) ?? [])
      .map((c) => c.trim())
      .filter((c) => /[\uAC00-\uD7A3a-zA-Z0-9]/.test(c));

    if (rawClauses.length >= 2) {
      const substantiveClauses = rawClauses.filter((clause) => {
        const normClause = stripFillerEdges(normalizeKorean(clause));
        if (normClause.length === 0) return false;
        if (!clause.includes('?') && CLOSING_OR_GREETING_CLAUSE_RE.test(normClause)) {
          return false;
        }
        return true;
      });

      const questionClauses = substantiveClauses.filter((clause) => {
        if (clause.includes('?')) return true;
        const normClause = normalizeKorean(clause);
        return /(?:인가요|나요|까요|어요|에요|예요|인지|알려|궁금|부탁|주세요|얼마|어디|언제|며칠|가능|되나요)/.test(
          normClause,
        );
      });

      const selected =
        questionClauses.length > 0
          ? questionClauses
          : substantiveClauses.length > 0
            ? substantiveClauses
            : rawClauses;
      const joined = selected.join(' ').trim();
      if (/[\uAC00-\uD7A3]/.test(joined)) {
        working = joined;
      }
    }
  }

  const cleaned = stripFillerEdges(normalizeKorean(working));
  return cleaned.length > 0 ? cleaned : normalizeKorean(raw);
}

export function splitAdditiveClauses(text: string): AdditiveSplit {
  const spacedMatch = text.match(/^(.+?)\s+(?:이|가|은|는)?\s*말고도\s+(.+)$/);
  if (spacedMatch && spacedMatch[1] && spacedMatch[2]) {
    return {
      hasAdditive: true,
      leadingPart: spacedMatch[1].trim(),
      trailingPart: spacedMatch[2].trim(),
    };
  }
  const attachedMatch = text.match(/^([\uAC00-\uD7A3a-z0-9]+?)말고도\s+(.+)$/);
  if (attachedMatch && attachedMatch[1] && attachedMatch[2]) {
    return {
      hasAdditive: true,
      leadingPart: attachedMatch[1].trim(),
      trailingPart: attachedMatch[2].trim(),
    };
  }
  return {
    hasAdditive: false,
    leadingPart: '',
    trailingPart: '',
  };
}

export function splitExclusionClauses(text: string): ExclusionSplit {
  const spacedRegex =
    /^(.+?)\s+(제외하고|이\s*아니라|가\s*아니라|은\s*아는데|는\s*아는데|은\s*알겠고|는\s*알겠고|은\s*됐고|는\s*됐고|말고는|말고야|말고(?!도)|말구|빼고|아니라)\s+(.+)$/;
  const spacedMatch = text.match(spacedRegex);
  if (spacedMatch && spacedMatch[1] && spacedMatch[2] && spacedMatch[3]) {
    return {
      hasExclusion: true,
      excludedPart: spacedMatch[1].trim(),
      connector: spacedMatch[2].trim(),
      includedPart: spacedMatch[3].trim(),
    };
  }

  const attachedRegex =
    /^([\uAC00-\uD7A3a-z0-9]+?)(?:이|가|은|는)?(말고는|말고야|말고(?!도)|말구|빼고|제외하고)\s+(.+)$/;
  const attachedMatch = text.match(attachedRegex);
  if (attachedMatch && attachedMatch[1] && attachedMatch[2] && attachedMatch[3]) {
    return {
      hasExclusion: true,
      excludedPart: attachedMatch[1].trim(),
      connector: attachedMatch[2].trim(),
      includedPart: attachedMatch[3].trim(),
    };
  }

  return {
    hasExclusion: false,
    excludedPart: '',
    includedPart: text,
  };
}

export function stripKoreanJosa(token: string): string {
  let current = token;
  for (let pass = 0; pass < 2; pass++) {
    if (PROTECTED_WORDS.has(current)) {
      break;
    }

    if (current.length >= 2 && ONE_SYLLABLE_DOMAIN_ROOTS.has(current[0]!)) {
      const rest = current.slice(1);
      if (
        ONE_SYLLABLE_MULTI_JOSA.includes(rest) ||
        (rest.length === 1 && ONE_SYLLABLE_SINGLE_JOSA.has(rest))
      ) {
        return current[0]!;
      }
    }

    let stripped = false;
    for (const suffix of MULTI_SYLLABLE_JOSA) {
      if (current.endsWith(suffix) && current.length - suffix.length >= 2) {
        current = current.slice(0, current.length - suffix.length);
        stripped = true;
        break;
      }
    }
    if (stripped) continue;

    if (current.length >= 3) {
      const lastChar = current[current.length - 1];
      if (lastChar && SINGLE_SYLLABLE_JOSA.has(lastChar) && !PROTECTED_WORDS.has(current)) {
        current = current.slice(0, current.length - 1);
        stripped = true;
      }
    }
    if (!stripped) break;
  }
  return current;
}

export function extractStems(tokens: string[]): string[] {
  const out = new Set<string>();
  for (const token of tokens) {
    if (token.length === 0) continue;
    out.add(token);
    const stem = stripKoreanJosa(token);
    if (stem.length > 0) {
      out.add(stem);
    }
  }
  return Array.from(out);
}

export function extractBigrams(text: string): string[] {
  const compacted = text.replace(/\s+/g, '');
  if (compacted.length < 2) {
    return compacted.length === 1 ? [compacted] : [];
  }
  const bigrams = new Set<string>();
  for (let i = 0; i < compacted.length - 1; i++) {
    bigrams.add(compacted.slice(i, i + 2));
  }
  return Array.from(bigrams);
}

export function detectOutOfScopeCompounds(compactedText: string, tokens: string[]): string[] {
  const found: string[] = [];
  for (const compound of OUT_OF_SCOPE_COMPOUNDS) {
    if (compound.length <= 2) {
      if (
        tokens.some(
          (t) =>
            (t === compound || t.startsWith(compound)) &&
            !(compound === '주차' && /^주차별/.test(t)),
        )
      ) {
        found.push(compound);
      }
    } else if (tokens.includes(compound) || compactedText.includes(compound)) {
      found.push(compound);
    }
  }
  return found;
}

export function decomposeHangulToJamo(text: string): string[] {
  const out: string[] = [];
  for (const ch of text.normalize('NFC')) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const offset = code - 0xac00;
      const cho = Math.floor(offset / 588);
      const jung = Math.floor((offset % 588) / 28);
      const jong = offset % 28;
      const choChar = CHO[cho];
      const jungChar = JUNG[jung];
      const jongChar = JONG[jong];
      if (choChar) out.push(choChar);
      if (jungChar) out.push(jungChar);
      if (jong > 0 && jongChar) out.push(jongChar);
    } else if (!/\s/.test(ch)) {
      out.push(ch);
    }
  }
  return out;
}

export function jamoEditDistance(a: string, b: string): number {
  const jA = decomposeHangulToJamo(a);
  const jB = decomposeHangulToJamo(b);
  const m = jA.length;
  const n = jB.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));

  for (let i = 0; i <= m; i++) {
    const row = dp[i];
    if (row) row[0] = i;
  }
  for (let j = 0; j <= n; j++) {
    const row = dp[0];
    if (row) row[j] = j;
  }

  for (let i = 1; i <= m; i++) {
    const row = dp[i]!;
    const prevRow = dp[i - 1]!;
    for (let j = 1; j <= n; j++) {
      const cost = jA[i - 1] === jB[j - 1] ? 0 : 1;
      row[j] = Math.min(
        (prevRow[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (prevRow[j - 1] ?? 0) + cost,
      );
    }
  }
  return dp[m]![n] ?? 0;
}

export function isFuzzyHangulMatch(token: string, anchor: string): boolean {
  const recomposedToken = recomposeCompatibilityJamo(token);
  const recomposedAnchor = recomposeCompatibilityJamo(anchor);

  for (const compound of OUT_OF_SCOPE_COMPOUNDS) {
    if (recomposedToken === compound || recomposedToken.includes(compound)) {
      return false;
    }
  }
  if (recomposedToken === recomposedAnchor) {
    return true;
  }

  const jToken = decomposeHangulToJamo(recomposedToken);
  const jAnchor = decomposeHangulToJamo(recomposedAnchor);
  if (jToken.length === 0 || jAnchor.length === 0) {
    return false;
  }

  if (recomposedAnchor.length === 2 && recomposedToken.length === 2) {
    const dist = jamoEditDistance(recomposedToken, recomposedAnchor);
    return dist <= 1 && jToken[0] === jAnchor[0];
  }

  if (recomposedAnchor.length >= 3 && Math.abs(recomposedToken.length - recomposedAnchor.length) <= 1) {
    const dist = jamoEditDistance(recomposedToken, recomposedAnchor);
    const maxLen = Math.max(jToken.length, jAnchor.length);
    const sim = 1 - dist / maxLen;
    return dist <= 2 && sim >= 0.8;
  }

  return false;
}

export function collapseSpacedHangulRuns(text: string): string {
  return text.replace(
    /(?:^|\s)([\uAC00-\uD7A3](?:\s+[\uAC00-\uD7A3])+)(?=$|\s)/g,
    (match) => {
      const leadingSpace = match.startsWith(' ') ? ' ' : '';
      return leadingSpace + match.trim().replace(/\s+/g, '');
    },
  );
}

export function analyzeQuery(raw: string): QueryAnalysis {
  const normalized = normalizeKorean(raw);
  const isEmpty = normalized.length === 0;
  const isGibberish = detectGibberish(normalized);
  const strippedPreamble = isEmpty ? '' : stripPreambles(raw);
  const split = splitExclusionClauses(strippedPreamble);
  const additive = split.hasExclusion
    ? { hasAdditive: false, leadingPart: '', trailingPart: '' }
    : splitAdditiveClauses(split.includedPart);

  let includedText = split.includedPart;
  const rawIncludedTokens = includedText.length > 0 ? includedText.split(' ').filter(Boolean) : [];
  let fullyCollapsed = false;
  if (rawIncludedTokens.length >= 3) {
    const singleSyllableHangulCount = rawIncludedTokens.filter((t) => /^[\uAC00-\uD7A3]$/.test(t)).length;
    if (singleSyllableHangulCount / rawIncludedTokens.length >= 0.75) {
      includedText = includedText.replace(/(?<=[\uAC00-\uD7A3])\s+(?=[\uAC00-\uD7A3])/g, '');
      fullyCollapsed = true;
    }
  }
  const excludedText = split.excludedPart;
  const compactedIncluded = includedText.replace(/\s+/g, '');
  const compactedExcluded = excludedText.replace(/\s+/g, '');

  const tokens = includedText.length > 0 ? includedText.split(' ').filter(Boolean) : [];
  if (!fullyCollapsed && rawIncludedTokens.length >= 2) {
    let run: string[] = [];
    const flushRun = () => {
      if (run.length >= 2) {
        const joined = run.join('');
        if (!tokens.includes(joined)) {
          tokens.push(joined);
        }
      }
      run = [];
    };
    for (const tok of rawIncludedTokens) {
      if (/^[\uAC00-\uD7A3]$/.test(tok)) {
        run.push(tok);
      } else {
        flushRun();
      }
    }
    flushRun();
  }
  const stems = extractStems(tokens);
  const excludedTokens = excludedText.length > 0 ? excludedText.split(' ').filter(Boolean) : [];
  const excludedStems = extractStems(excludedTokens);
  const bigrams = extractBigrams(includedText);
  const detectedOutOfScopeCompounds = detectOutOfScopeCompounds(compactedIncluded, tokens);

  return {
    raw,
    normalized,
    strippedPreamble,
    includedText,
    excludedText,
    compactedIncluded,
    compactedExcluded,
    tokens,
    stems,
    excludedTokens,
    excludedStems,
    bigrams,
    isEmpty,
    isGibberish,
    hasExclusion: split.hasExclusion,
    exclusionConnector: split.connector,
    hasAdditive: additive.hasAdditive,
    additiveLeadingPart: additive.leadingPart,
    additiveTrailingPart: additive.trailingPart,
    detectedOutOfScopeCompounds,
  };
}
