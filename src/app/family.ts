import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Network from 'expo-network';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { AuthRequired, CALENDAR_SCOPE, DRIVE_SCOPE, pickFiles, token } from '../auth/google';
import * as google from '../data/google';
import { HttpError } from '../data/http';
import { store, type Session, type Settings } from '../data/store';
import { localDay } from '../domain/age';
import { eventFor, eventId } from '../domain/calendar';
import { lastFeeding, nextFeedingAt } from '../domain/daily';
import { createRow, updateRow, type Fields, type Row } from '../domain/records';
import { TAB_NAMES, type TabName } from '../domain/schema';
import { acknowledge, enqueue, flush, merge, serialized } from '../domain/sync';
import { setLanguage, t } from '../i18n';

// Shows the feeding reminder even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export type Status = 'ok' | 'offline' | 'auth' | 'noAccess';
export type View = Record<TabName, Row[]>;

/** What the screens show: the last copy of the sheet, plus the entries not sent yet. */
function currentView(): View {
  const data = store.data();
  const queue = store.queue();
  return Object.fromEntries(
    TAB_NAMES.map((tab) => [tab, merge(data[tab] ?? [], queue.filter((op) => op.tab === tab).map((op) => op.row))]),
  ) as View;
}

function queueRow(tab: TabName, fields: Fields, id?: string): Row {
  const session = store.session()!;
  const known = id ? currentView()[tab].find((row) => row.id === id) : undefined;
  const row = known ? updateRow(known, fields, new Date()) : createRow(fields, session.email, id ?? Crypto.randomUUID(), new Date());
  store.setQueue(enqueue(store.queue(), { tab, row }));
  return row;
}

async function sendPhotos(email: string) {
  const folder = String(currentView().Baby[0]?.photos_folder_id ?? '');
  if (!folder) return;
  for (const photo of store.photos()) {
    try {
      const file = new File(photo.uri);
      const link = await google.uploadPhoto(email, folder, `${photo.rowId}.jpg`, await file.bytes());
      queueRow('Firsts', { photo_link: link }, photo.rowId);
      store.setPhotos(store.photos().filter((other) => other.rowId !== photo.rowId));
    } catch {
      // Kept for the next run, for example until the member allows access to the folder.
    }
  }
}

/** Each member who turns reminders on gets the events in their own calendar. */
async function updateCalendar(email: string) {
  if (!store.settings().calendar) return;
  const view = currentView();
  const sent = store.events();
  const today = localDay(new Date());
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  for (const tab of ['Appointments', 'Tasks'] as const) {
    for (const row of view[tab]) {
      if (row.kind === 'discuss' || sent[row.id] === row.updated_at) continue;
      if (row.deleted || row.done) {
        if (sent[row.id]) await google.removeEvent(email, eventId(row));
      } else {
        const event = eventFor(tab, row, timeZone);
        if (event && event.start.dateTime.slice(0, 10) >= today) await google.putEvent(email, event);
        else continue;
      }
      sent[row.id] = row.updated_at;
      store.setEvents(sent);
    }
  }
}

export async function updateFeedingReminder() {
  const settings = store.settings();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.feedingReminder || !store.session()) return;
  const last = lastFeeding(currentView().Feedings);
  if (!last) return;
  const date = nextFeedingAt(String(last.time), settings.feedingIntervalMinutes);
  if (date.getTime() <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: t('reminder.feedingTitle'), body: t('reminder.feedingBody') },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: 'default' },
  });
}

function statusOf(error: unknown): Status {
  if (error instanceof AuthRequired) return 'auth';
  if (error instanceof HttpError && (error.status === 403 || error.status === 404)) {
    return error.message.includes('ateLimit') ? 'offline' : 'noAccess';
  }
  return 'offline';
}

const runSync = serialized(async (): Promise<Status> => {
  const session = store.session();
  if (!session) return 'ok';
  const sheet = google.familySheet(session.email, session.spreadsheetId);
  const send = () =>
    flush(sheet.port, store.queue(), (sent) => {
      // Nothing is written back once the member has signed out.
      if (store.session()?.spreadsheetId !== session.spreadsheetId) return;
      store.setQueue(acknowledge(store.queue(), sent));
      const data = store.data();
      store.setData({ ...data, [sent.tab]: merge(data[sent.tab] ?? [], [sent.row]) });
    });
  try {
    await send();
    await sendPhotos(session.email);
    await send();
    const remote = await sheet.readAll();
    // The member may have signed out while the sheet was being read.
    if (store.session()?.spreadsheetId !== session.spreadsheetId) return 'ok';
    store.setData(remote);
  } catch (error) {
    return statusOf(error);
  }
  // Reminders must never block the sheet.
  await updateCalendar(session.email).catch(() => undefined);
  await updateFeedingReminder().catch(() => undefined);
  return 'ok';
});

export function useFamily() {
  const [session, setSessionState] = useState<Session | null>(store.session);
  const [settings, setSettingsState] = useState<Settings>(() => {
    const value = store.settings();
    setLanguage(value.language);
    return value;
  });
  const [status, setStatus] = useState<Status>('ok');
  const [revision, setRevision] = useState(0);
  const changed = useCallback(() => setRevision((value) => value + 1), []);

  const view = useMemo(currentView, [revision, session]);
  const pending = useMemo(() => store.queue().length + store.photos().length, [revision, session]);

  const sync = useCallback(async () => {
    setStatus(await runSync());
    changed();
  }, [changed]);

  useEffect(() => {
    if (!session) return;
    void sync();
    const timer = setInterval(sync, 60_000);
    const foreground = AppState.addEventListener('change', (state) => state === 'active' && void sync());
    const network = Network.addNetworkStateListener((state) => state.isConnected && void sync());
    return () => {
      clearInterval(timer);
      foreground.remove();
      network.remove();
    };
  }, [session, sync]);

  return {
    session,
    settings,
    status,
    pending,
    view,
    sync,
    /** The only profile row of the family. */
    baby: view.Baby.find((row) => row.id === 'baby'),
    save(tab: TabName, fields: Fields, id?: string): Row {
      const row = queueRow(tab, fields, id);
      changed();
      void sync();
      return row;
    },
    remove(tab: TabName, row: Row) {
      queueRow(tab, { deleted: true }, row.id);
      changed();
      void sync();
    },
    /** Keeps a copy of the photo until it is uploaded. */
    async addPhoto(rowId: string, uri: string) {
      const copy = new File(Paths.document, `${rowId}.jpg`);
      if (copy.exists) copy.delete();
      await new File(uri).copy(copy);
      store.setPhotos([...store.photos().filter((p) => p.rowId !== rowId), { rowId, uri: copy.uri }]);
      changed();
      void sync();
    },
    /** Opens the Google screens again after the session expired. */
    async reconnect() {
      await token(DRIVE_SCOPE, session!.email, true);
      await sync();
    },
    async allowPhotos(folderId: string) {
      await pickFiles(session!.email, { fileIds: folderId, folders: true });
      await sync();
    },
    open(next: Session) {
      store.setSession(next);
      setSessionState(next);
      changed();
    },
    signOut() {
      store.forgetFamily();
      void Notifications.cancelAllScheduledNotificationsAsync();
      setSessionState(null);
      changed();
    },
    async setSettings(next: Settings) {
      // Turning an option on asks for the matching permission at once.
      if (next.calendar && !settings.calendar) await token(CALENDAR_SCOPE, session!.email, true);
      if (next.feedingReminder && !settings.feedingReminder) {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'baby-notes',
          importance: Notifications.AndroidImportance.DEFAULT,
        });
        if (!(await Notifications.requestPermissionsAsync()).granted) return;
      }
      store.setSettings(next);
      setLanguage(next.language);
      setSettingsState(next);
      await updateFeedingReminder();
      await sync();
    },
  };
}

export type Family = ReturnType<typeof useFamily>;
