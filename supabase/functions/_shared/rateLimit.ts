import type { Db } from 'npm:mongodb@6';

interface RateLimitDoc {
  _id: string;
  count: number;
  resetAt: number;
}

export async function checkRateLimit(
  db: Db,
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<boolean> {
  const now = Date.now();
  const col = db.collection<RateLimitDoc>('rate_limits');
  const existing = await col.findOne({ _id: key });

  if (!existing || existing.resetAt <= now) {
    await col.updateOne(
      { _id: key },
      { $set: { count: 1, resetAt: now + windowMs } },
      { upsert: true },
    );
    return true;
  }

  if (existing.count >= maxRequests) {
    return false;
  }

  await col.updateOne({ _id: key }, { $inc: { count: 1 } });
  return true;
}
