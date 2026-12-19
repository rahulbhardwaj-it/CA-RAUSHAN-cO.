import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '@/src/lib/firebase';
import type { AdminNotificationEventType } from '@/src/types/firm';

export interface NotifyAdminPayload {
  eventType: AdminNotificationEventType;
  actorName: string;
  actorEmail: string;
  actorPhone?: string;
  summary: string;
  details?: Record<string, string>;
}

export async function dispatchAdminNotification(
  payload: NotifyAdminPayload,
): Promise<{ emailed: boolean; logged: boolean }> {
  let emailed = false;

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch('/api/notify-admin', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as { emailed?: boolean };
      emailed = Boolean(data.emailed);
    }
  } catch {
    emailed = false;
  }

  let logged = false;
  try {
    const notifId = `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const ownerId =
      auth.currentUser && auth.currentUser.emailVerified ? auth.currentUser.uid : 'guest';

    // Guests are allowed to log live_desk_lead notifications; verified users log all event types
    if (ownerId !== 'guest' || payload.eventType === 'live_desk_lead') {
      await setDoc(doc(db, 'adminNotifications', notifId), {
        ownerId,
        eventType: payload.eventType,
        actorName: payload.actorName.trim().slice(0, 100) || 'Visitor',
        actorEmail: payload.actorEmail.trim().slice(0, 120) || 'no-email@provided.local',
        actorPhone: (payload.actorPhone || '').trim().slice(0, 20),
        summary: payload.summary.trim().slice(0, 300),
        emailDispatched: emailed,
        createdAt: serverTimestamp(),
      });
      logged = true;
    }
  } catch {
    logged = false;
  }

  return { emailed, logged };
}
