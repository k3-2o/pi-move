import * as fs from 'node:fs';
import { SessionManager, type SessionHeader } from '@earendil-works/pi-coding-agent';
import { removeFileBestEffort } from '../fs/cache.ts';

export interface CreatedSession {
	file: string;
	header: SessionHeader;
	abandon(): void;
}

export interface CreateSessionOptions {
	parentSessionFile?: string;
	sessionDir?: string;
}

export function createSessionInDir(targetDir: string, options: CreateSessionOptions = {}): CreatedSession {
	const parent = options.parentSessionFile;
	const manager = SessionManager.create(
		targetDir,
		options.sessionDir,
		parent === undefined ? undefined : { parentSession: parent },
	);
	const header = manager.getHeader();
	const file = manager.getSessionFile();
	if (!header || !file) throw new Error('Failed to allocate a new session');
	fs.writeFileSync(file, JSON.stringify(header) + '\n', 'utf-8');
	return { file, header, abandon: () => removeFileBestEffort(file) };
}
