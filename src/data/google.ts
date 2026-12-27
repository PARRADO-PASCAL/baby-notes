import { CALENDAR_SCOPE, DRIVE_SCOPE } from '../auth/google';
import { fromCells, type Row } from '../domain/records';
import { columnsOf, TAB_NAMES, type TabName } from '../domain/schema';
import type { SheetPort } from '../domain/sync';
import { call, HttpError, type Request } from './http';

const DRIVE = 'https://www.googleapis.com/drive/v3';
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const CALENDAR = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const SPREADSHEET_TYPE = 'application/vnd.google-apps.spreadsheet';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';

async function drive<T>(email: string | null, url: string, request?: Request): Promise<T> {
  const response = await call(email, DRIVE_SCOPE, url, request);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** The address of the account that granted this token. Works with drive.file alone. */
export async function accountEmail(access: string): Promise<string> {
  const response = await fetch(`${DRIVE}/about?fields=user(emailAddress)`, { headers: { Authorization: `Bearer ${access}` } });
  if (!response.ok) throw new HttpError(response.status, await response.text());
  return ((await response.json()) as { user: { emailAddress: string } }).user.emailAddress;
}

function newFile(email: string, name: string, mimeType: string, parent?: string) {
  return drive<{ id: string }>(email, `${DRIVE}/files`, {
    method: 'POST',
    json: { name, mimeType, parents: parent ? [parent] : undefined },
  });
}

/** Creates the family folder and, inside it, the family sheet with one tab per type. */
export async function createFamily(email: string): Promise<{ spreadsheetId: string; folderId: string }> {
  const folder = await newFile(email, 'baby-notes', FOLDER_TYPE);
  const sheet = await newFile(email, 'baby-notes', SPREADSHEET_TYPE, folder.id);
  const url = `${SHEETS}/${sheet.id}`;
  const current = await drive<{ sheets: { properties: { sheetId: number } }[] }>(email, `${url}?fields=sheets.properties`);
  await drive(email, `${url}:batchUpdate`, {
    method: 'POST',
    json: {
      requests: [
        ...TAB_NAMES.map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })),
        { deleteSheet: { sheetId: current.sheets[0]!.properties.sheetId } },
      ],
    },
  });
  await drive(email, `${url}/values:batchUpdate`, {
    method: 'POST',
    json: { valueInputOption: 'RAW', data: TAB_NAMES.map((tab) => ({ range: `${tab}!A1`, values: [columnsOf(tab)] })) },
  });
  return { spreadsheetId: sheet.id, folderId: folder.id };
}

/** Whether a picked file is a sheet made by this app. */
export async function isFamilySheet(email: string, fileId: string): Promise<boolean> {
  try {
    const sheet = await drive<{ sheets: { properties: { title: string } }[] }>(email, `${SHEETS}/${fileId}?fields=sheets.properties.title`);
    const titles = sheet.sheets.map((s) => s.properties.title);
    return TAB_NAMES.every((tab) => titles.includes(tab));
  } catch (error) {
    if (error instanceof HttpError && (error.status === 400 || error.status === 404)) return false;
    throw error;
  }
}

/** The family sheet seen as rows. Also reads every tab at once for the periodic refresh. */
export function familySheet(email: string, spreadsheetId: string) {
  const url = `${SHEETS}/${spreadsheetId}/values`;
  const headers = new Map<TabName, string[]>();
  const rowsOf = (tab: TabName, values: unknown[][] = []) => {
    const header = (values[0] as string[] | undefined) ?? columnsOf(tab);
    headers.set(tab, header);
    return values.slice(1).map((cells) => fromCells(header, cells));
  };
  // A null cell is left untouched by the API: columns added by hand are preserved.
  const cells = (tab: TabName, row: Row) => {
    const known = columnsOf(tab);
    return (headers.get(tab) ?? known).map((column) => (known.includes(column) ? (row[column] ?? '') : null));
  };

  const port: SheetPort = {
    async read(tab) {
      const data = await drive<{ values?: unknown[][] }>(email, `${url}/${tab}?valueRenderOption=UNFORMATTED_VALUE`);
      return rowsOf(tab, data.values);
    },
    async append(tab, row) {
      await drive(email, `${url}/${tab}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
        method: 'POST',
        json: { values: [cells(tab, row)] },
      });
    },
    async update(tab, index, row) {
      await drive(email, `${url}/${tab}!A${index + 2}?valueInputOption=RAW`, {
        method: 'PUT',
        json: { values: [cells(tab, row)] },
      });
    },
  };

  async function readAll(): Promise<Record<TabName, Row[]>> {
    const query = TAB_NAMES.map((tab) => `ranges=${tab}`).join('&');
    const data = await drive<{ valueRanges: { values?: unknown[][] }[] }>(
      email,
      `${url}:batchGet?${query}&valueRenderOption=UNFORMATTED_VALUE`,
    );
    return Object.fromEntries(
      TAB_NAMES.map((tab, i) => [tab, rowsOf(tab, data.valueRanges[i]?.values).filter((row): row is Row => !!row)]),
    ) as Record<TabName, Row[]>;
  }

  return { port, readAll };
}

export type Member = { id: string; emailAddress: string; role: string; displayName?: string };

/** Who can see the family data. Only Drive sharing gives access: nothing is public. */
export async function members(email: string, folderId: string): Promise<Member[]> {
  const data = await drive<{ permissions: Member[] }>(
    email,
    `${DRIVE}/files/${folderId}/permissions?fields=permissions(id,emailAddress,role,displayName)`,
  );
  return data.permissions;
}

export function invite(email: string, folderId: string, guest: string) {
  return drive(email, `${DRIVE}/files/${folderId}/permissions?sendNotificationEmail=true`, {
    method: 'POST',
    json: { type: 'user', role: 'writer', emailAddress: guest },
  });
}

export function removeMember(email: string, folderId: string, permissionId: string) {
  return drive(email, `${DRIVE}/files/${folderId}/permissions/${permissionId}`, { method: 'DELETE' });
}

/** Uploads a photo into the family folder and returns its link, readable by the folder members only. */
export async function uploadPhoto(email: string, folderId: string, name: string, bytes: Uint8Array): Promise<string> {
  const session = await call(email, DRIVE_SCOPE, 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=webViewLink', {
    method: 'POST',
    json: { name, parents: [folderId] },
    headers: { 'X-Upload-Content-Type': 'image/jpeg' },
  });
  const file = await drive<{ webViewLink: string }>(email, session.headers.get('location')!, {
    method: 'PUT',
    body: bytes,
    headers: { 'Content-Type': 'image/jpeg' },
  });
  return file.webViewLink;
}

export type ExportedFile = { id: string; name: string; createdTime: string; webViewLink: string };

/** The `exports` folder inside the family folder, created on first use. */
async function exportsFolder(email: string, familyFolderId: string): Promise<string> {
  const query = encodeURIComponent(`'${familyFolderId}' in parents and name='exports' and mimeType='${FOLDER_TYPE}' and trashed=false`);
  const found = await drive<{ files: { id: string }[] }>(email, `${DRIVE}/files?q=${query}&fields=files(id)`);
  return found.files[0]?.id ?? (await newFile(email, 'exports', FOLDER_TYPE, familyFolderId)).id;
}

/** Stores a PDF report in the family Drive, in `exports`, and returns the saved file. */
export async function saveExport(email: string, familyFolderId: string, name: string, bytes: Uint8Array): Promise<ExportedFile> {
  const folder = await exportsFolder(email, familyFolderId);
  const fields = 'id,name,createdTime,webViewLink';
  const session = await call(email, DRIVE_SCOPE, `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=${fields}`, {
    method: 'POST',
    json: { name, parents: [folder] },
    headers: { 'X-Upload-Content-Type': 'application/pdf' },
  });
  return drive<ExportedFile>(email, session.headers.get('location')!, {
    method: 'PUT',
    body: bytes,
    headers: { 'Content-Type': 'application/pdf' },
  });
}

/** Reports saved so far, newest first. Only the files this app can see, as drive.file allows. */
export async function listExports(email: string, familyFolderId: string): Promise<ExportedFile[]> {
  const folder = await exportsFolder(email, familyFolderId);
  const query = encodeURIComponent(`'${folder}' in parents and trashed=false`);
  const data = await drive<{ files: ExportedFile[] }>(
    email,
    `${DRIVE}/files?q=${query}&orderBy=createdTime%20desc&pageSize=50&fields=files(id,name,createdTime,webViewLink)`,
  );
  return data.files;
}

/** Moves a report to the Drive bin, where it can still be restored. */
export function deleteExport(email: string, fileId: string) {
  return drive(email, `${DRIVE}/files/${fileId}`, { method: 'PATCH', json: { trashed: true } });
}

/** Creates or replaces a calendar event; the fixed id makes retries harmless. */
export async function putEvent(email: string, event: { id: string }) {
  try {
    await call(email, CALENDAR_SCOPE, CALENDAR, { method: 'POST', json: event });
  } catch (error) {
    if (!(error instanceof HttpError && error.status === 409)) throw error;
    await call(email, CALENDAR_SCOPE, `${CALENDAR}/${event.id}`, { method: 'PUT', json: event });
  }
}

export async function removeEvent(email: string, id: string) {
  try {
    await call(email, CALENDAR_SCOPE, `${CALENDAR}/${id}`, { method: 'DELETE' });
  } catch (error) {
    if (!(error instanceof HttpError && (error.status === 404 || error.status === 410))) throw error;
  }
}
