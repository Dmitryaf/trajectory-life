import { createClient } from 'npm:@supabase/supabase-js@2';
import webPush from 'npm:web-push@3.6.7';
import { createReminderPushHandler, type ClaimedPush, type DuePush } from './handler.ts';

const url = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const subject = Deno.env.get('REMINDER_VAPID_SUBJECT');
const publicKey = Deno.env.get('REMINDER_VAPID_PUBLIC_KEY');
const privateKey = Deno.env.get('REMINDER_VAPID_PRIVATE_KEY');
const secret = Deno.env.get('REMINDER_DISPATCH_KEY');

// Pause existing subscriptions without deleting device registrations.
if (Deno.env.get('REMINDER_DISPATCH_ENABLED') !== 'true') {
  Deno.serve(() => new Response(null, { status: 204 }));
} else if (!url || !serviceKey || !subject || !publicKey || !privateKey || !secret) {
  Deno.serve(() => new Response(null, { status: 503 }));
} else {
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  webPush.setVapidDetails(subject, publicKey, privateKey);
  Deno.serve(
    createReminderPushHandler({
      secret,
      async due() {
        const { data, error } = await admin.rpc('due_reminder_push');
        if (error) {
          throw error;
        }
        return data as DuePush[];
      },
      async claim(slot) {
        const { data, error } = await admin
          .rpc('claim_reminder_push', {
            p_id: slot.id,
            p_kind: slot.kind,
            p_day: slot.day,
            p_period: slot.period,
            p_version: slot.configuration_version,
          })
          .maybeSingle();
        if (error) {
          throw error;
        }
        return (data as ClaimedPush | null) ?? undefined;
      },
      async remove(id, endpoint) {
        const { error } = await admin.from('reminder_push_devices').delete().eq('id', id).eq('endpoint', endpoint);
        if (error) {
          throw error;
        }
      },
      async send(push, message) {
        await webPush.sendNotification(
          { endpoint: push.endpoint, keys: { auth: push.auth_key, p256dh: push.public_key } },
          JSON.stringify(message),
          { TTL: 300, urgency: 'normal', timeout: 5000 },
        );
      },
    }),
  );
}
