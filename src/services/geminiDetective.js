const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

const MATCH_SYNONYMS = {
  headphones: 'headphone',
  headset: 'headphone',
  headsets: 'headphone',
  earphones: 'headphone',
  earbuds: 'earbud',
  airpods: 'earbud',
  pods: 'earbud',
  chargers: 'charger',
  cables: 'cable',
  wallets: 'wallet',
  bottles: 'bottle',
  flasks: 'bottle',
  hydroflask: 'bottle',
  keys: 'key',
  bags: 'bag',
  backpacks: 'backpack',
};

const MATCH_STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'near',
  'left',
  'found',
  'lost',
  'item',
  'floor',
  'room',
  'building',
  '1st',
  '2nd',
  '3rd',
]);

const normalizeTokens = (text = '') =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);

const normalizeMatchTokens = (text = '') =>
  normalizeTokens(text)
    .filter((token) => !MATCH_STOP_WORDS.has(token))
    .map((token) => MATCH_SYNONYMS[token] || token);

const tokenOverlapScore = (a = '', b = '') => {
  const setA = new Set(normalizeMatchTokens(a));
  const setB = new Set(normalizeMatchTokens(b));
  if (!setA.size || !setB.size) return 0;
  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared += 1;
  }
  return shared / Math.max(1, Math.min(setA.size, setB.size));
};

const parseHoursAgo = (timestamp = '', explicitHours) => {
  if (typeof explicitHours === 'number') return explicitHours;
  const lower = timestamp.toLowerCase();
  if (lower.includes('just now') || lower.includes('min')) return 0.5;
  if (lower.includes('today')) return 3;
  if (lower.includes('yesterday')) return 24;
  return 12;
};

/**
 * Local pre-filter by category + location/time proximity before calling Gemini.
 * Keeps prompt payload tiny and saves tokens.
 */
export function preFilterCandidates(lostItems = [], foundItems = []) {
  const pairs = [];

  for (const lost of lostItems) {
    if (!lost || lost.status === 'recovered') continue;
    const lostHours = parseHoursAgo(lost.timestamp, lost.hoursAgo);

    for (const found of foundItems) {
      if (!found || found.executiveStatus === 'handed_over') continue;

      const sameCategory =
        !found.category ||
        !lost.category ||
        lost.category.toLowerCase() === found.category.toLowerCase();

      const locScore = tokenOverlapScore(
        `${lost.location || ''} ${lost.locationDetail || ''}`,
        found.location || ''
      );
      const descScore = tokenOverlapScore(
        `${lost.title || ''} ${lost.description || ''}`,
        `${found.title || ''} ${found.description || ''}`
      );
      const foundHours = parseHoursAgo(found.timestamp, found.hoursAgo);
      const timeDiffHours = Math.abs(lostHours - foundHours);
      const withinTimeWindow = timeDiffHours <= 48;

      if (sameCategory && withinTimeWindow && (locScore > 0 || descScore >= 0.2)) {
        const recencyBonus = foundHours <= 0.5 ? 2 : 0;
        const unlinkedBonus =
          !found.executiveStatus || found.executiveStatus === 'none' ? 5 : 0;
        pairs.push({
          lost,
          found,
          localScore: Math.min(
            100,
            Math.round((locScore * 0.45 + descScore * 0.55) * 100) +
              recencyBonus +
              unlinkedBonus
          ),
        });
      }
    }
  }

  const totalPossible = lostItems.length * Math.max(1, foundItems.length);
  return {
    pairs: pairs.sort((a, b) => b.localScore - a.localScore).slice(0, 6),
    stats: {
      totalChecked: totalPossible,
      passedPreFilter: pairs.length,
      filteredOut: Math.max(0, totalPossible - pairs.length),
    },
  };
}

function parseDataUrl(dataUrl) {
  if (!dataUrl || !dataUrl.startsWith('data:')) return null;
  const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i);
  if (!match) return null;
  return {
    mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
    data: match[3],
  };
}

async function callGeminiFlash({ apiKey, parts, responseSchema }) {
  const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey.trim())}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 350,
        responseMimeType: 'application/json',
        responseSchema,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 140)}`);
  }

  const json = await res.json();
  const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error('Empty Gemini response');
  return JSON.parse(raw);
}

export async function detectMatchesWithAI({
  lostItems = [],
  foundItems = [],
  apiKey,
  demoMode,
  focusFoundItem = null,
  focusLostItem = null,
}) {
  const targetLost = focusLostItem ? [focusLostItem] : lostItems;
  const targetFound = focusFoundItem ? [focusFoundItem] : foundItems;
  const { pairs, stats } = preFilterCandidates(targetLost, targetFound);

  if (!pairs.length) {
    return { matches: [], stats, usedMode: demoMode || !apiKey ? 'demo' : 'gemini' };
  }

  if (!demoMode && apiKey && apiKey.trim().length > 10) {
    try {
      const compactCandidates = pairs.map((p, idx) => ({
        pairIdx: idx,
        lostId: p.lost.id,
        lostTitle: p.lost.title,
        lostDesc: p.lost.description,
        lostLoc: p.lost.locationDetail || p.lost.location,
        lostTime: p.lost.timestamp,
        foundId: p.found.id,
        foundTitle: p.found.title || '',
        foundDesc: p.found.description,
        foundLoc: p.found.location,
        foundTime: p.found.timestamp,
      }));

      const parts = [
        {
          text: `Match pre-filtered lost and found items. Return only likely matches (confidence >= 65).\nCandidates:\n${JSON.stringify(
            compactCandidates
          )}`,
        },
      ];

      const imageCandidates = [focusFoundItem?.image, focusLostItem?.image].filter(
        Boolean
      );
      for (const rawImg of imageCandidates) {
        const img = parseDataUrl(rawImg);
        if (img) {
          parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
        }
      }

      const schema = {
        type: 'OBJECT',
        properties: {
          matches: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                lostId: { type: 'STRING' },
                foundId: { type: 'STRING' },
                confidence: { type: 'INTEGER' },
                reason: { type: 'STRING' },
              },
              required: ['lostId', 'foundId', 'confidence', 'reason'],
            },
          },
        },
        required: ['matches'],
      };

      const data = await callGeminiFlash({ apiKey, parts, responseSchema: schema });
      return {
        matches: (data.matches || []).filter((m) => m.confidence >= 65),
        stats,
        usedMode: 'gemini',
      };
    } catch (err) {
      return {
        matches: buildFallbackMatches(pairs),
        stats,
        usedMode: 'fallback',
        warning: err.message,
      };
    }
  }

  return {
    matches: buildFallbackMatches(pairs),
    stats,
    usedMode: 'demo',
  };
}

function buildFallbackMatches(pairs) {
  return pairs
    .map(({ lost, found, localScore }) => {
      const confidence = Math.min(98, Math.max(68, localScore + 48));
      return {
        lostId: lost.id,
        foundId: found.id,
        confidence,
        reason: `Matched ${lost.category} category, proximity near ${found.location}, and overlapping item cues ("${found.description}").`,
      };
    })
    .filter((m) => m.confidence >= 70);
}

const DEFAULT_VERIFICATION_QUESTIONS = [
  '1. What specific items or accessories were inside or attached to the item?',
  '2. Are there any unique scratches, markings, or stickers on the exterior?',
];

export async function generateVerificationQuestions({
  lostItem,
  foundItem,
  apiKey,
  demoMode,
}) {
  const privateSummary = lostItem?.privateDetails?.summary || '';
  if (!demoMode && apiKey && apiKey.trim().length > 10 && privateSummary) {
    try {
      const schema = {
        type: 'OBJECT',
        properties: {
          questions: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
        },
        required: ['questions'],
      };
      const parts = [
        {
          text: `Generate 2 concise ownership verification questions based ONLY on these private owner details, WITHOUT revealing the answers.\nItem: ${lostItem.title}\nFound note: ${foundItem?.description || 'N/A'}\nPrivate details: ${privateSummary}`,
        },
      ];
      const data = await callGeminiFlash({ apiKey, parts, responseSchema: schema });
      if (Array.isArray(data.questions) && data.questions.length >= 2) {
        return {
          questions: data.questions.slice(0, 2).map((q, i) =>
            /^\d+\./.test(q.trim()) ? q.trim() : `${i + 1}. ${q.trim()}`
          ),
          usedMode: 'gemini',
        };
      }
    } catch {
      // Fall back cleanly
    }
  }

  return {
    questions:
      lostItem?.privateDetails?.defaultQuestions?.length >= 2
        ? lostItem.privateDetails.defaultQuestions
        : DEFAULT_VERIFICATION_QUESTIONS,
    usedMode: 'demo',
  };
}

export async function evaluateOwnershipAnswers({
  lostItem,
  foundItem,
  questions,
  answers,
  apiKey,
  demoMode,
}) {
  const combinedAnswers = (answers || []).join(' ').trim();
  if (!combinedAnswers) {
    return {
      verified: false,
      score: 0,
      reason: 'Please answer both verification questions before submitting.',
      handoffInstructions: '',
      usedMode: 'demo',
    };
  }

  const privateSummary = lostItem?.privateDetails?.summary || '';

  if (!demoMode && apiKey && apiKey.trim().length > 10 && privateSummary) {
    try {
      const schema = {
        type: 'OBJECT',
        properties: {
          verified: { type: 'BOOLEAN' },
          score: { type: 'INTEGER' },
          reason: { type: 'STRING' },
          handoffInstructions: { type: 'STRING' },
        },
        required: ['verified', 'score', 'reason', 'handoffInstructions'],
      };

      const parts = [
        {
          text: `Evaluate claimant answers against private owner ground truth.\nItem: ${lostItem.title}\nGround truth: ${privateSummary}\nQ1: ${questions[0]}\nA1: ${answers[0]}\nQ2: ${questions[1]}\nA2: ${answers[1]}\nPickup desk: ${foundItem?.handoffLocation || lostItem.location}`,
        },
      ];

      const data = await callGeminiFlash({ apiKey, parts, responseSchema: schema });
      return { ...data, usedMode: 'gemini' };
    } catch {
      // Fall back cleanly to deterministic check
    }
  }

  const answerTokens = new Set(normalizeMatchTokens(combinedAnswers));
  const rawKeywords = lostItem?.privateDetails?.keywords?.length
    ? lostItem.privateDetails.keywords
    : Array.from(
        new Set(
          normalizeMatchTokens(
            privateSummary ||
              `${lostItem?.title || ''} ${lostItem?.description || ''} ${
                lostItem?.location || ''
              }`
          )
        )
      );
  const keywords = Array.from(
    new Set(rawKeywords.map((kw) => MATCH_SYNONYMS[kw.toLowerCase()] || kw.toLowerCase()))
  );
  let hits = 0;
  for (const kw of keywords) {
    if (answerTokens.has(kw)) hits += 1;
  }

  const verified = keywords.length <= 1 ? hits >= 1 : hits >= 2;
  const score = verified
    ? Math.min(99, 76 + hits * 6)
    : Math.max(15, hits * 25);

  return {
    verified,
    score,
    reason: verified
      ? `Ownership verified (${hits} private detail signals matched). Finder & owner notified for safe handoff.`
      : 'Submitted details did not sufficiently match the private item markers on file. Try adding specific accessories, marks, or stickers.',
    handoffInstructions: verified
      ? `Confirmed for pickup at ${foundItem?.handoffLocation || `${lostItem.location} Security Desk`}.`
      : '',
    usedMode: 'demo',
  };
}
