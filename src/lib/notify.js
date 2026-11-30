import { supabase } from './supabase';

/**
 * Sends a Web Push notification to one member (or all approved members) through the
 * `send-push` Supabase Edge Function. Failures are swallowed on purpose: a missing
 * push subscription or an undeployed function must never break the coach's workflow.
 */
export async function notifyMember(memberId, { title, body, url = '/' }) {
  if (!memberId) return { sent: 0 };
  try {
    const { data, error } = await supabase.functions.invoke('send-push', {
      body: { target: 'member', member_id: memberId, title, body, url },
    });
    if (error) return { sent: 0 };
    return data || { sent: 0 };
  } catch {
    return { sent: 0 };
  }
}

export async function notifyAllMembers({ title, body, url = '/' }) {
  try {
    const { data, error } = await supabase.functions.invoke('send-push', {
      body: { target: 'all', title, body, url },
    });
    if (error) {
      return { sent: 0, error: error.message || 'send_failed' };
    }
    return data || { sent: 0 };
  } catch (err) {
    return { sent: 0, error: err?.message || 'send_failed' };
  }
}
