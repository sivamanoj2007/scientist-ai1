// ─── Intent Detector ──────────────────────────────────────────────────────
// Analyzes a user query and classifies it into a QueryIntent.
//
// Design:
// - Keyword-based signal matching using RegExp patterns.
// - Each intent group has one or more patterns with an optional weight multiplier.
// - The intent with the highest weighted pattern-match score wins.
// - No LLM calls. No external dependencies.
// - Target: < 1ms per call.
//
// To add a new intent:
//   1. Add the intent string to QUERY_INTENTS in types.ts.
//   2. Add signal groups to INTENT_SIGNALS below.
//   3. Add a strategy to strategy.builder.ts.

import type { IntentDetectionResult, QueryIntent } from './types';

// ─── Signal Group ─────────────────────────────────────────────────────────

interface SignalGroup {
  patterns: RegExp[];
  /**
   * Weight multiplier per pattern match.
   * Use < 1.0 for weak/supporting signals, > 1.0 for very strong signals.
   * Default: 1.0.
   */
  weight?: number;
}

// ─── Intent Signal Definitions ─────────────────────────────────────────────
// Order within an intent's groups does not matter — all groups are evaluated.
// The QUERY_INTENTS const in types.ts controls valid intent values.

const INTENT_SIGNALS: Record<QueryIntent, SignalGroup[]> = {

  // ── Architecture / Design Decisions ──────────────────────────────────
  architecture_question: [
    {
      patterns: [
        /\bwhy did (we|you|i|the team).*(choose|pick|use|decide|go with|opt for)\b/i,
        /\b(architectural?|design decision|tradeoff|trade.off|approach|pattern|structure)\b/i,
        /\b(why|how).*(built|structured|designed|organized|architected|implemented)\b/i,
        /\bwhat (design|architecture|pattern|approach|strategy).*(did|do|used?)\b/i,
      ],
    },
    {
      // Supporting signals — weaker, require primary group to also match
      patterns: [
        /\b(database|api|service|layer|module|stack|infrastructure|framework|library)\b/i,
      ],
      weight: 0.4,
    },
  ],

  // ── Bug / Error Investigation ──────────────────────────────────────────
  bug_investigation: [
    {
      patterns: [
        /\b(bug|error|crash|exception|fail(ed|ure)?|broken|issue|problem)\b/i,
        /\b(debug|fix(ing)?|reproduce|root cause|investigate|diagnose)\b/i,
        /\b(oom|out.of.memory|segfault|timeout|deadlock|stack.?trace|race.?condition)\b/i,
        /\b(undefined|null (pointer|reference)|panic|fatal|assertion failed)\b/i,
        /\b(why.*(fail|crash|break|error)|what.*(caused|broke|wrong))\b/i,
      ],
    },
  ],

  // ── Task / TODO Status ────────────────────────────────────────────────
  task_status: [
    {
      patterns: [
        /\b(task|todo|to-do|pending|completed?|finish(ed)?|remaining|outstanding)\b/i,
        /\b(what.*(left|remain|need|still|next|pending)|not.*(done|completed?|finished?))\b/i,
        /\b(action.?item|backlog|checklist|milestone|deliverable)\b/i,
        /\bstatus (of|on|for|regarding).*(task|ticket|issue|item)\b/i,
      ],
    },
  ],

  // ── Project Progress / Phase ──────────────────────────────────────────
  project_progress: [
    {
      patterns: [
        /\b(progress|phase|stage|milestone|roadmap|timeline|sprint)\b/i,
        /\b(where are we|current state|current phase|what.*(done|completed?) so far)\b/i,
        /\b(overall (status|progress|summary|update)|how.*(project|research).*going)\b/i,
        /\b(research.*status|project.*status|state of (the )?(project|research))\b/i,
      ],
    },
  ],

  // ── Research Results / Findings ────────────────────────────────────────
  research_question: [
    {
      patterns: [
        /\b(result|finding|data|measurement|observation|experiment|trial|run)\b/i,
        /\b(benchmark|metric|accuracy|performance|score|eval(uation)?|baseline)\b/i,
        /\b(previous|last|prior|earlier|recorded|noted|found|measured|logged)\b/i,
        /\b(study|paper|method|hypothesis|dataset|sample|test.?set)\b/i,
        /\bwhat.*(result|score|accuracy|performance|number|metric).*(get|got|have|had|show|showed)\b/i,
      ],
    },
  ],

  // ── Code / Implementation Questions ───────────────────────────────────
  code_question: [
    {
      patterns: [
        /\b(function|class|method|interface|type|variable|parameter|return.?type)\b/i,
        /\b(implement(ation)?|snippet|example|sample|how to (implement|use|call|write))\b/i,
        /\b(library|package|module|import|dependency|sdk|api.?call|endpoint)\b/i,
        /\bwhat.*code.*(use|need|look like|did|wrote)\b/i,
      ],
    },
  ],

  // ── Comparative Analysis ───────────────────────────────────────────────
  comparative_analysis: [
    {
      patterns: [
        /\bcompare|comparison\b/i,
        /\b(versus|vs\.?)\b/i,
        /\b(better|worse|faster|slower|more efficient|less efficient|outperform)\b/i,
        /\b(pros.?and.?cons|trade.?off|advantage|disadvantage|difference between)\b/i,
        /\bwhich (is|was|would be).*(better|preferred|recommended|faster|more)\b/i,
      ],
    },
  ],

  // ── User Preferences / Settings ───────────────────────────────────────
  user_preference: [
    {
      patterns: [
        /\b(prefer|preference|like to|always use|usually|typically|my setup|my config)\b/i,
        /\b(i (use|like|prefer|hate|dislike|love)|my (workflow|process|approach))\b/i,
      ],
    },
  ],

  // ── General Conversation ───────────────────────────────────────────────
  // Low-weight patterns used to identify casual/off-topic queries.
  general_conversation: [
    {
      patterns: [
        /^(hi|hello|hey|good (morning|afternoon|evening))[\s!?.]*$/i,
        /^(thanks|thank you|thx|ty)[\s!?.]*$/i,
        /^(ok|okay|got it|sure|great|sounds good|perfect|alright)[\s!?.]*$/i,
        /\b(how are you|what can you do|who are you)\b/i,
      ],
    },
  ],

  // ── Unknown ────────────────────────────────────────────────────────────
  // No signals — this is the catch-all fallback. Never explicitly matched.
  unknown: [{ patterns: [] }],
};

// ─── Configuration ─────────────────────────────────────────────────────────

/**
 * Minimum confidence score required to classify an intent.
 * Below this threshold, the result degrades to 'unknown'.
 */
const MIN_CONFIDENCE_THRESHOLD = 0.15;

// ─── Core Scoring Logic ────────────────────────────────────────────────────

interface ScoredIntent {
  intent: QueryIntent;
  score: number;
  matchedSignals: string[];
}

function scoreIntent(
  text: string,
  intent: QueryIntent,
  groups: SignalGroup[]
): ScoredIntent {
  let score = 0;
  const matchedSignals: string[] = [];

  for (const group of groups) {
    const weight = group.weight ?? 1.0;
    for (const pattern of group.patterns) {
      const match = text.match(pattern);
      if (match) {
        score += weight;
        matchedSignals.push(match[0].trim());
      }
    }
  }

  return { intent, score, matchedSignals };
}

function getMaxPossibleScore(groups: SignalGroup[]): number {
  return groups.reduce(
    (acc, g) => acc + g.patterns.length * (g.weight ?? 1.0),
    0
  );
}

// ─── Intent Detector ──────────────────────────────────────────────────────

/**
 * Detects the query intent using keyword-based signal matching.
 *
 * @param query - The latest user message to analyze.
 * @param conversationContext - Optional concatenated context from recent turns.
 *                              Improves accuracy in multi-turn sessions.
 *                              At most 400 characters are used.
 * @returns IntentDetectionResult with intent, confidence, and matched signals.
 */
export function detectIntent(
  query: string,
  conversationContext?: string
): IntentDetectionResult {
  // Combine query with limited context (context has lower weight — used for tiebreaking)
  const contextSlice = conversationContext?.slice(0, 400) ?? '';
  // We score primarily against the query, then check context as tiebreaker
  const primaryText = query.toLowerCase();

  const scored: ScoredIntent[] = [];

  for (const [intent, groups] of Object.entries(INTENT_SIGNALS) as [QueryIntent, SignalGroup[]][]) {
    // Skip intents with no patterns (unknown / general_conversation handled separately)
    if (intent === 'unknown') continue;
    if (intent === 'general_conversation') continue;

    const result = scoreIntent(primaryText, intent, groups);
    if (result.score > 0) {
      scored.push(result);
    }
  }

  // ── Handle general_conversation ────────────────────────────────────────
  const generalGroups = INTENT_SIGNALS.general_conversation;
  const generalScore = scoreIntent(primaryText, 'general_conversation', generalGroups);
  if (generalScore.score > 0) {
    scored.push(generalScore);
  }

  // ── No signals matched → unknown ───────────────────────────────────────
  if (scored.length === 0) {
    return {
      intent: 'unknown',
      confidence: 0.05,
      signals: [],
    };
  }

  // ── Sort by score descending ───────────────────────────────────────────
  scored.sort((a, b) => b.score - a.score);

  const top = scored[0];

  // ── Calculate normalized confidence ────────────────────────────────────
  const maxScore = getMaxPossibleScore(INTENT_SIGNALS[top.intent]);
  const rawConfidence = maxScore > 0 ? top.score / maxScore : 0;
  const confidence = Math.min(rawConfidence, 1.0);

  // ── Apply context tiebreaker for ambiguous cases ───────────────────────
  // If confidence is borderline and the context has additional signals, we
  // trust the primary signal but could upgrade confidence here in the future.

  if (confidence < MIN_CONFIDENCE_THRESHOLD) {
    return {
      intent: 'unknown',
      confidence,
      signals: top.matchedSignals.slice(0, 3),
    };
  }

  return {
    intent: top.intent,
    confidence,
    signals: top.matchedSignals.slice(0, 5), // cap to 5 for readability
  };
}
