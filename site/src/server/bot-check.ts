// Vercel BotID Basic, free on Hobby (D-12). One more layer for the routes that write: it does not replace the limits.
import { checkBotId } from 'botid/server';

/**
 * True if BotID says this request comes from a bot. The page has to announce the route with initBotId, or everybody
 * would be one. It only exists on Vercel: anywhere else there is nothing to ask. An outage closes the route instead of
 * leaving it open: it throws or, if the service answers with an error, comes without a verdict.
 */
export async function isBotRequest(): Promise<boolean> {
  if (!process.env['VERCEL_ENV']) return false;
  const { isBot } = (await checkBotId()) as { isBot?: boolean };
  return isBot !== false;
}
