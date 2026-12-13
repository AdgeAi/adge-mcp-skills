import { describe, expect, it } from 'vitest';

import { copilotTools } from './build-pack.js';
import { loadSkillPack } from './load-pack.js';
import { reviewCaseProblems } from './review-cases.js';
import { loadToolSnapshot } from './tool-snapshot.js';

import type { ReviewCases } from './review-cases.js';

type ReviewCase = ReviewCases['cases'][number];

const pack = loadSkillPack();
const listedTools = loadToolSnapshot().tools.filter((tool) => !pack.manifest.excludedTools.includes(tool.name));
const copilotToolNames = copilotTools(pack.manifest, listedTools).map((tool) => tool.name);

function reviewCase(overrides: Partial<ReviewCase> = {}): ReviewCase {
  return {
    id: 'negative-01',
    kind: 'negative',
    account: 'member',
    description: 'Example.',
    prompt: 'Example.',
    toolsTriggered: ['nexus_list_personas'],
    expectedBehavior: 'Example.',
    status: 'not_run',
    ...overrides,
  };
}

function problemsFor(...cases: ReviewCase[]): string[] {
  return reviewCaseProblems({ status: 'not_run', cases }, copilotToolNames);
}

describe('the checked-in review cases', () => {
  it('should name only tools the Copilot listing carries', () => {
    expect(reviewCaseProblems(pack.reviewCases, copilotToolNames)).toEqual([]);
  });
});

describe('reviewCaseProblems', () => {
  it('should report a tool the Copilot listing leaves out', () => {
    expect(problemsFor(reviewCase({ toolsTriggered: ['nexus_call_bot'] }))).toEqual([
      'negative-01: names "nexus_call_bot", which the Copilot listing does not carry',
    ]);
  });

  it('should report an id that does not match its kind', () => {
    expect(problemsFor(reviewCase({ id: 'positive-01' }))).toEqual(['positive-01: id does not match kind negative']);
  });

  it('should report a duplicate id', () => {
    expect(problemsFor(reviewCase(), reviewCase())).toEqual(['negative-01: duplicate id']);
  });

  it('should report a run case with no recorded result', () => {
    expect(problemsFor(reviewCase({ status: 'pass' }))).toEqual(['negative-01: has a status but no result']);
  });

  it('should report a set with no negative case', () => {
    expect(problemsFor(reviewCase({ id: 'positive-01', kind: 'positive' }))).toEqual(['no negative case']);
  });
});
