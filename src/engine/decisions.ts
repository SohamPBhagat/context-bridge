export interface ExtractedDecision {
  type: 'decision' | 'why' | 'adr';
  title: string;
  reasoning: string;
}

const DECISION_PATTERN = /^DECISION:\s*(.+)$/im;
const WHY_PATTERN = /^WHY:\s*(.+)$/im;
const ADR_PATTERN = /^ADR-\d+:\s*(.+)$/im;
const CONVENTIONAL_COMMIT_PATTERN = /^(\w+)!\?:\s*(.+)$/;

export function extractDecisions(text: string): ExtractedDecision[] {
  const decisions: ExtractedDecision[] = [];

  const lines = text.split('\n');

  let currentDecision: Partial<ExtractedDecision> | null = null;

  for (const line of lines) {
    const decisionMatch = line.match(DECISION_PATTERN);
    if (decisionMatch) {
      if (currentDecision?.title) {
        decisions.push(currentDecision as ExtractedDecision);
      }
      currentDecision = { type: 'decision', title: decisionMatch[1], reasoning: '' };
      continue;
    }

    const whyMatch = line.match(WHY_PATTERN);
    if (whyMatch && currentDecision) {
      currentDecision.reasoning += (currentDecision.reasoning ? ' ' : '') + `Why: ${whyMatch[1]}`;
      continue;
    }

    const adrMatch = line.match(ADR_PATTERN);
    if (adrMatch) {
      if (currentDecision?.title) {
        decisions.push(currentDecision as ExtractedDecision);
      }
      currentDecision = { type: 'adr', title: adrMatch[1], reasoning: '' };
      continue;
    }
  }

  if (currentDecision?.title) {
    decisions.push(currentDecision as ExtractedDecision);
  }

  const conventionalMatch = text.match(CONVENTIONAL_COMMIT_PATTERN);
  if (conventionalMatch && decisions.length === 0) {
    decisions.push({
      type: 'decision',
      title: conventionalMatch[2],
      reasoning: `Commit type: ${conventionalMatch[1]}`,
    });
  }

  return decisions;
}