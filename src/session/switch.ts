import type { ExtensionCommandContext } from '@earendil-works/pi-coding-agent';
import { createSessionInDir, type CreateSessionOptions } from './factory.ts';

export type CdOutcome = 'switched' | 'cancelled' | 'failed';

export function notifyBestEffort(
	ctx: ExtensionCommandContext,
	message: string,
	level: 'info' | 'warning' | 'error',
): void {
	try {
		ctx.ui.notify(message, level);
	} catch {}
}

export async function switchToFreshSession(
	targetDir: string,
	ctx: ExtensionCommandContext,
	options: CreateSessionOptions = {},
	onSwitched?: (freshCtx: ExtensionCommandContext) => void | Promise<void>,
): Promise<CdOutcome> {
	let created;
	try {
		created = createSessionInDir(targetDir, options);
	} catch (err) {
		ctx.ui.notify(`Failed to create session: ${err instanceof Error ? err.message : String(err)}`, 'error');
		return 'failed';
	}
	try {
		const result = await ctx.switchSession(created.file, {
			withSession: async (freshCtx) => {
				try {
					await onSwitched?.(freshCtx);
				} catch {}
			},
		});
		if (result.cancelled) {
			created.abandon();
			return 'cancelled';
		}
		return 'switched';
	} catch (err) {
		created.abandon();
		notifyBestEffort(ctx, `Failed to switch: ${err instanceof Error ? err.message : String(err)}`, 'error');
		return 'failed';
	}
}
