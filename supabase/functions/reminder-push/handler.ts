export type DuePush = { id: string; kind: string; day: string; period: string; configuration_version: string };
export type ClaimedPush = { endpoint: string; auth_key: string; public_key: string; sound: boolean };
type PushMessage = { kind: string; period: string; sound: boolean };
type Dispatcher = {
  secret: string | undefined;
  due: () => Promise<DuePush[]>;
  claim: (slot: DuePush) => Promise<ClaimedPush | undefined>;
  remove: (id: string, endpoint: string) => Promise<void>;
  send: (push: ClaimedPush, message: PushMessage) => Promise<void>;
};

const knownHosts = new Set(['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com']);
const knownSuffixes = ['.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com'];

export function isBrowserPushEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.hash &&
      url.pathname !== '/' &&
      (knownHosts.has(url.hostname) || knownSuffixes.some((suffix) => url.hostname.endsWith(suffix)))
    );
  } catch {
    return false;
  }
}

function matchesSecret(header: string, secret: string) {
  if (header.length !== secret.length) {
    return false;
  }
  let mismatch = 0;
  for (let index = 0; index < secret.length; index += 1) {
    mismatch |= header.charCodeAt(index) ^ secret.charCodeAt(index);
  }
  return mismatch === 0;
}

export function createReminderPushHandler(dispatcher: Dispatcher) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') {
      return new Response(null, { status: 405 });
    }
    if (!dispatcher.secret || dispatcher.secret.length < 32) {
      return new Response(null, { status: 503 });
    }
    if (!matchesSecret(request.headers.get('x-reminder-dispatch-key') ?? '', dispatcher.secret)) {
      return new Response(null, { status: 401 });
    }
    try {
      const due = await dispatcher.due();
      const counts = { due: due.length, sent: 0, expired: 0, failed: 0 };
      for (let start = 0; start < due.length; start += 10) {
        await Promise.all(
          due.slice(start, start + 10).map(async (slot) => {
            try {
              const push = await dispatcher.claim(slot);
              if (!push) {
                return;
              }
              if (!isBrowserPushEndpoint(push.endpoint)) {
                await dispatcher.remove(slot.id, push.endpoint);
                counts.expired += 1;
                return;
              }
              try {
                await dispatcher.send(push, { kind: slot.kind, period: slot.period, sound: push.sound });
                counts.sent += 1;
              } catch (reason) {
                const status = (reason as { statusCode?: number } | null)?.statusCode;
                if (status !== 404 && status !== 410) {
                  throw reason;
                }
                await dispatcher.remove(slot.id, push.endpoint);
                counts.expired += 1;
              }
            } catch {
              counts.failed += 1;
            }
          }),
        );
      }
      return Response.json(counts, { status: counts.failed ? 502 : 200 });
    } catch {
      return new Response(null, { status: 503 });
    }
  };
}
