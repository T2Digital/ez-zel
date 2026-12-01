import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { titoStudioApi } from './titoStudioApiClient';

export const STUDIO_DELEGATION_QUEUE_NAME = 't2-studio-delegation-queue';

let sharedQueue: Queue | null = null;

function getDelegationQueue(): Queue | null {
  if (sharedQueue) return sharedQueue;
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl || !redisUrl.startsWith('redis')) return null;
  try {
    const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
    sharedQueue = new Queue(STUDIO_DELEGATION_QUEUE_NAME, { connection: connection as any });
    return sharedQueue;
  } catch {
    return null;
  }
}

export async function enqueueStudioDelegationJob(
  type: 'generate_strategy' | 'dispatch_scheduled_posts',
  payload: Record<string, any>
): Promise<{ queued: boolean; jobId?: string }> {
  const queue = getDelegationQueue();
  if (!queue) return { queued: false };
  try {
    const job = await queue.add(type, payload, {
      attempts: 4,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 50,
      removeOnFail: 100,
    });
    return { queued: true, jobId: String(job.id || '') };
  } catch {
    return { queued: false };
  }
}

export async function processStudioDelegationJob(name: string, data: Record<string, any>): Promise<any> {
  if (name === 'generate_strategy') {
    return titoStudioApi.generateFullStrategyAndPlan(data as any);
  }
  if (name === 'dispatch_scheduled_posts') {
    return titoStudioApi.processScheduledPosts();
  }
  return { skipped: true, reason: `Unknown delegation job: ${name}` };
}
