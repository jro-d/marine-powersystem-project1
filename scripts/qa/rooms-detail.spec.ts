import { expect, test } from './no-mouse';

// Switches, sockets, curtains and pictures are hung by code. In every room of the house they must be there, on a wall, and never in a doorway.
test('each room of the house has its small things, and none of them hangs in a doorway or outside the room', async ({ page }) => {
  await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 }); await page.locator('#startWalk').click();
  await page.waitForFunction(() => { const w = (window as any).app.vessel.walk; return w?.group.visible && [1, 2, 3, 4, 5, 6, 7, 8].every((n) => w.has(n)); }, null, { timeout: 60_000 });
  const decks = await page.evaluate(() => {
    const { app } = window as any, walk = app.vessel.walk, found = new Map<number, { name: string; at: number[] }[]>();
    walk.group.traverse((o: any) => { if (o.userData.small) found.set(o.userData.level ?? found.size + 1, o.userData.small); });
    return [...found].map(([n, list]) => {
      const rooms = app.ROOMS.filter((r: any) => r.level === String(n) && r.id !== 'r-emergency'), own = walk.walker.doors.get(n) as any[], of = (name: string) => list.filter((p) => p.name === name).length;
      const inRoom = (r: any, [x, , z]: number[]) => x > r.box[0] - 0.1 && x < r.box[1] + 0.15 && z > r.box[2] - 0.1 && z < r.box[3] + 0.1, wall = ['switch', 'outlet', 'thermostat', 'phone', 'clock', 'painting', 'chart', 'hooks', 'towels'];
      return { n, total: list.length, curtains: of('curtain'), bare: rooms.filter((r: any) => !list.some((p) => inRoom(r, p.at))).map((r: any) => r.id), outside: list.filter((p) => !rooms.some((r: any) => inRoom(r, p.at))).map((p) => `${p.name} ${p.at.map((v) => v.toFixed(1))}`),
        inDoor: list.filter((p) => wall.includes(p.name) && own.some((d) => { const [across, along] = d.along === 'z' ? [p.at[0], p.at[2]] : [p.at[2], p.at[0]]; return Math.abs(across - d.at) < 0.15 && Math.abs(along - d.mid) < d.width / 2; })).map((p) => `${p.name} ${p.at.map((v) => v.toFixed(1))}`) };
    });
  });
  console.log(decks.map((d) => `deck ${d.n}: ${d.total}`).join(', ')); expect(decks.map((d) => d.n).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  for (const d of decks) { expect(d.total).toBeGreaterThan(40); expect(d.bare).toEqual([]); expect(d.outside).toEqual([]); expect(d.inDoor).toEqual([]); expect(d.curtains % 2).toBe(0); }
});
