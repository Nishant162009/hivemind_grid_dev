import { Hono } from 'hono';

export const api = new Hono();

function getDevvitContext(c: any): any {
  return c.env || c.req?.raw || c.var || {};
}

async function getGridState(redis: any): Promise<number[]> {
  if (!redis) return Array(256).fill(0);
  try {
    const data = await redis.get('hivemind_grid');
    return data ? JSON.parse(data) : Array(256).fill(0);
  } catch {
    return Array(256).fill(0);
  }
}

api.get('/init', async (c) => {
  try {
    const ctx = getDevvitContext(c);
    const redis = ctx.redis;
    
    const grid = await getGridState(redis);
    const userId = ctx.userId || 'anonymous';
    
    let hasPlayed = false;
    if (redis && userId !== 'anonymous') {
      const record = await redis.get(`played:${userId}`);
      hasPlayed = !!record;
    }

    return c.json({ grid, hasPlayed });
  } catch (error) {
    return c.json({ error: 'Failed to initialize state' }, 500);
  }
});

api.post('/click', async (c) => {
  try {
    const ctx = getDevvitContext(c);
    const redis = ctx.redis;
    const userId = ctx.userId || 'anonymous';
    
    if (redis && userId !== 'anonymous') {
      const alreadyPlayed = await redis.get(`played:${userId}`);
      if (alreadyPlayed) {
        return c.json({ status: 'error', message: 'Already played' }, 400);
      }
    }

    const { index } = await c.req.json() as { index: number };
    const grid = await getGridState(redis);

    // Toggle tile state
    grid[index] = grid[index] === 0 ? 1 : 0;

    if (redis) {
      await redis.set('hivemind_grid', JSON.stringify(grid));
      if (userId !== 'anonymous') {
        await redis.set(`played:${userId}`, 'true', { expiration: 86400 });
      }
    }

    return c.json({ status: 'success', grid });
  } catch (error) {
    return c.json({ status: 'error', message: 'Failed to process click' }, 500);
  }
});