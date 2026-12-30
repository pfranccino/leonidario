import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isBotRequest } from '../../src/server/bot-check';

const checkBotId = vi.hoisted(() => vi.fn());
vi.mock('botid/server', () => ({ checkBotId }));

describe('isBotRequest', () => {
  beforeEach(() => vi.stubEnv('VERCEL_ENV', 'preview'));
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    [{ isBot: false }, false],
    [{ isBot: true }, true],
    // What BotID gives when its service answers with an error.
    [{ isBot: undefined }, true],
  ])('with %o answers %s', async (verdict, expected) => {
    checkBotId.mockResolvedValue(verdict);
    expect(await isBotRequest()).toBe(expected);
  });

  it('asks nothing outside Vercel', async () => {
    vi.stubEnv('VERCEL_ENV', '');
    expect(await isBotRequest()).toBe(false);
  });
});
