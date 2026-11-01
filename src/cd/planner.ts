import * as path from 'node:path';
import type { Existence } from '../fs/cache.ts';
import { resolveCandidatePath } from '../fs/path.ts';

export type TargetPlan =
	| { kind: 'use'; target: string }
	| { kind: 'create'; target: string }
	| { kind: 'invalid'; target: string; reason: 'not-directory' };

export interface TargetFacts {
	existence: Existence;
}

export function planTarget(candidate: string, facts: TargetFacts): TargetPlan {
	if (facts.existence === 'dir') return { kind: 'use', target: candidate };
	if (facts.existence === 'not-dir') return { kind: 'invalid', target: candidate, reason: 'not-directory' };
	return { kind: 'create', target: candidate };
}

export function candidateFor(input: string, cwd: string): string {
	return resolveCandidatePath(input, cwd);
}

export function parentOf(candidate: string): string {
	return path.dirname(candidate);
}
