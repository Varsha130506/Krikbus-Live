// Redis pub/sub so a second "hub" instance (ROLE=hub) can fan out the same live messages
export const isHub = process.env.ROLE === 'hub';
export async function connectBus(onMessage) {
  const url = process.env.REDIS_URL;
  if (!url) { if (isHub) throw new Error('ROLE=hub needs REDIS_URL'); return null; }
  const { createClient } = await import('redis');
  const pub = createClient({ url }), sub = pub.duplicate();
  for (const c of [pub, sub]) c.on('error', e => console.error('Redis:', e.message));
  await Promise.all([pub.connect(), sub.connect()]);
  if (isHub) await sub.subscribe('krikbuzz', m => onMessage(JSON.parse(m)));
  console.log(`Redis connected (${isHub ? 'hub' : 'primary'})`);
  return data => pub.publish('krikbuzz', JSON.stringify(data)).catch(e => console.error('Redis:', e.message));
}
