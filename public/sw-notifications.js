/* Service Worker notification, schedule sync, & push handlers for Smart Quran (المصحف الذكي) */

const scheduledTimers = new Map();
const latestScheduledItems = new Map();

function buildNotificationOptions(payload) {
  const options = {
    body: payload.body || 'حان وقت ذكرك اليومي من القرآن الكريم والأذكار.',
    icon: payload.icon || '/pwa-192x192.png',
    badge: payload.badge || '/pwa-192x192.png',
    tag: payload.tag || `smart-quran-reminder-${payload.slot || 'daily'}`,
    renotify: true,
    vibrate: [150, 80, 150],
    dir: 'rtl',
    lang: 'ar',
    data: {
      url: payload.url || '/azkar?tab=morning',
      slot: payload.slot || 'morning',
      title: payload.title || 'تذكير المصحف الذكي',
      body: payload.body || '',
      actions: Array.isArray(payload.actions) ? payload.actions : undefined
    }
  };

  if (Array.isArray(payload.actions) && payload.actions.length > 0) {
    options.actions = payload.actions;
  }

  return options;
}

function clearScheduledTimers() {
  for (const timerId of scheduledTimers.values()) {
    clearTimeout(timerId);
  }
  scheduledTimers.clear();
}

async function scheduleNotificationTriggerIfSupported(item) {
  if (
    typeof TimestampTrigger === 'undefined' ||
    typeof Notification === 'undefined' ||
    !('showTrigger' in Notification.prototype)
  ) {
    return false;
  }

  try {
    const existing = await self.registration.getNotifications({
      tag: item.tag,
      includeTriggered: true
    });
    for (const notif of existing) {
      notif.close();
    }

    const options = buildNotificationOptions(item);
    options.showTrigger = new TimestampTrigger(item.triggerAtMs);
    await self.registration.showNotification(item.title || 'تذكير المصحف الذكي', options);
    return true;
  } catch {
    return false;
  }
}

async function syncReminderSchedule(items) {
  clearScheduledTimers();
  latestScheduledItems.clear();

  if (!Array.isArray(items) || items.length === 0) {
    return;
  }

  const now = Date.now();
  for (const item of items) {
    if (!item || !item.slot || typeof item.triggerAtMs !== 'number') {
      continue;
    }

    latestScheduledItems.set(item.slot, item);
    const delayMs = item.triggerAtMs - now;

    if (delayMs > 0) {
      await scheduleNotificationTriggerIfSupported(item);

      if (delayMs <= 2147483647) {
        const timerId = setTimeout(() => {
          scheduledTimers.delete(item.slot);
          const options = buildNotificationOptions(item);
          void self.registration.showNotification(item.title || 'تذكير المصحف الذكي', options);
        }, delayMs);
        scheduledTimers.set(item.slot, timerId);
      }
    }
  }
}

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }

  const title = payload.title || 'تذكير الأذكار — المصحف الذكي';
  const options = buildNotificationOptions({
    ...payload,
    url: payload.url || '/azkar?tab=morning',
    actions: payload.actions || [
      { action: 'open', title: 'فتح الأذكار الآن' },
      { action: 'snooze', title: 'تأجيل 15 دقيقة' }
    ]
  });

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || !data.type) {
    return;
  }

  if (data.type === 'SHOW_REMINDER_NOTIFICATION') {
    const title = data.title || 'تذكير المصحف الذكي';
    const options = buildNotificationOptions(data);
    event.waitUntil(self.registration.showNotification(title, options));
    return;
  }

  if (data.type === 'SYNC_REMINDER_SCHEDULE') {
    event.waitUntil(syncReminderSchedule(data.items || []));
  }
});

self.addEventListener('notificationclick', (event) => {
  const notifData = event.notification.data || {};
  const targetUrl = notifData.url || '/azkar?tab=morning';
  const slot = notifData.slot || 'morning';
  event.notification.close();

  if (event.action === 'snooze') {
    const snoozeMinutes = 15;
    const snoozeAtMs = Date.now() + snoozeMinutes * 60 * 1000;
    const snoozeItem = {
      slot,
      triggerAtMs: snoozeAtMs,
      title: event.notification.title || notifData.title || 'تذكير الأذكار المؤجّل',
      body: event.notification.body || notifData.body || 'حان موعد الذكر المؤجّل.',
      url: targetUrl,
      tag: event.notification.tag || `smart-quran-reminder-${slot}`,
      actions: notifData.actions
    };

    event.waitUntil(
      Promise.all([
        scheduleNotificationTriggerIfSupported(snoozeItem).then((scheduledNative) => {
          if (!scheduledNative) {
            const existingTimer = scheduledTimers.get(slot);
            if (existingTimer) {
              clearTimeout(existingTimer);
            }
            const timerId = setTimeout(() => {
              scheduledTimers.delete(slot);
              void self.registration.showNotification(
                snoozeItem.title,
                buildNotificationOptions(snoozeItem)
              );
            }, snoozeMinutes * 60 * 1000);
            scheduledTimers.set(slot, timerId);
          }
        }),
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
          for (const client of clientList) {
            client.postMessage({
              type: 'REMINDER_SNOOZED',
              slot,
              minutes: snoozeMinutes
            });
          }
        })
      ])
    );
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({ type: 'REMINDER_NAVIGATE', url: targetUrl });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
