import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { findDirectories } from '../src/search/suggest.ts';
import { relocateSession } from '../src/move-session/relocate.ts';
import { createSessionInDir } from '../src/session/factory.ts';

const DIR_COUNT = 5_000;
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'pi-move-bench-'));

function bench(label: string, fn: () => void, runs: number): void {
	fn();
	const start = performance.now();
	for (let i = 0; i < runs; i++) fn();
	const ms = (performance.now() - start) / runs;
	console.log(`  ${label}: ${ms.toFixed(3)} ms/op (${runs} runs)`);
}

try {
	const cwd = path.join(ROOT, 'dirs');
	fs.mkdirSync(cwd, { recursive: true });
	for (let i = 0; i < DIR_COUNT; i++) {
		fs.mkdirSync(path.join(cwd, `project-${String(i).padStart(5, '0')}`));
	}
	console.log(`\nfindDirectories over ${DIR_COUNT} entries:`);
	bench('empty prefix', () => findDirectories('', cwd, 16), 200);
	bench('fuzzy query', () => findDirectories('proj-42', cwd, 16), 200);
	bench('no-match query', () => findDirectories('zzzzzzz', cwd, 16), 200);

	console.log('\nrelocateSession (single-shot, median of 5):');
	for (const [label, size] of [
		['1 MB session', 1],
		['10 MB session', 10],
	] as const) {
		const sampleRoot = path.join(ROOT, `reloc-${label.replace(/\W/g, '')}`);
		const targetDir = path.join(sampleRoot, 'target');
		fs.mkdirSync(targetDir, { recursive: true });
		const samples: number[] = [];
		for (let i = 0; i < 5; i++) {
			const created = createSessionInDir(path.join(sampleRoot, `src-${i}`), {
				sessionDir: path.join(sampleRoot, `src-${i}`),
			});
			const filler = JSON.stringify({
				type: 'message',
				id: 'warm-x',
				parentId: null,
				timestamp: 't',
				message: { role: 'user', content: 'x'.repeat(80) },
			});
			const needed = size * 1024 * 1024;
			let written = fs.statSync(created.file).size;
			while (written < needed) {
				fs.appendFileSync(created.file, filler + '\n');
				written += filler.length + 1;
			}
			const header = JSON.parse(fs.readFileSync(created.file, 'utf8').split('\n')[0] ?? '{}');
			const start = performance.now();
			relocateSession({
				sourceFile: created.file,
				targetFile: path.join(targetDir, `moved-${i}.jsonl`),
				targetCwd: targetDir,
				header,
				currentLeafId: null,
			});
			samples.push(performance.now() - start);
		}
		samples.sort((a, b) => a - b);
		console.log(`  ${size} MB session → new bucket: ${samples[2].toFixed(1)} ms/op (median of 5)`);
	}
} finally {
	fs.rmSync(ROOT, { recursive: true, force: true });
}
