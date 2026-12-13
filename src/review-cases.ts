import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { z } from 'zod';

import { PACK_DIR } from './pack-dir.js';

const REVIEW_CASES_FILE = join('review', 'review-cases.json');
const CASE_KINDS = ['positive', 'negative'] as const;
const RUN_STATUSES = ['not_run', 'pass', 'fail'] as const;

/**
 * `review/review-cases.json`: what Microsoft's (and OpenAI's) reviewers run, and our own results.
 * `account` names a reviewer account from `review/reviewer-setup.md`; credentials never live here.
 */
export const reviewCasesSchema = z.strictObject({
  status: z.enum(['not_run', 'run']),
  cases: z
    .array(
      z.strictObject({
        id: z.string().regex(/^(positive|negative)-\d{2}$/),
        kind: z.enum(CASE_KINDS),
        account: z.enum(['admin', 'member', 'no-mcp-access']),
        description: z.string().min(1),
        prompt: z.string().min(1),
        toolsTriggered: z.array(z.string().min(1)),
        expectedBehavior: z.string().min(1),
        status: z.enum(RUN_STATUSES),
        result: z.string().min(1).optional(),
      }),
    )
    .min(1),
});
export type ReviewCases = z.infer<typeof reviewCasesSchema>;

export function loadReviewCases(packDir: string = PACK_DIR): ReviewCases {
  return reviewCasesSchema.parse(JSON.parse(readFileSync(join(packDir, REVIEW_CASES_FILE), 'utf8')));
}

/** Problems that would hand a reviewer a case they cannot run against the Copilot listing. */
export function reviewCaseProblems(reviewCases: ReviewCases, copilotToolNames: readonly string[]): string[] {
  const problems: string[] = [];
  const seenIds = new Set<string>();
  for (const reviewCase of reviewCases.cases) {
    if (seenIds.has(reviewCase.id)) problems.push(`${reviewCase.id}: duplicate id`);
    seenIds.add(reviewCase.id);
    if (!reviewCase.id.startsWith(`${reviewCase.kind}-`)) problems.push(`${reviewCase.id}: id does not match kind ${reviewCase.kind}`);
    for (const tool of reviewCase.toolsTriggered) {
      if (!copilotToolNames.includes(tool)) problems.push(`${reviewCase.id}: names "${tool}", which the Copilot listing does not carry`);
    }
    if (reviewCase.status !== 'not_run' && !reviewCase.result) problems.push(`${reviewCase.id}: has a status but no result`);
  }
  if (!reviewCases.cases.some((reviewCase) => reviewCase.kind === 'negative')) problems.push('no negative case');
  return problems;
}
