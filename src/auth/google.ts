import { requireNativeModule } from 'expo';

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

type Grant = { accessToken: string; pickedIds: string[] };

type Native = {
  authorize(scopes: string[], email: string | null, interactive: boolean): Promise<Grant>;
  pickFiles(scope: string, email: string, fileIds: string | null, mimeTypes: string | null, folders: boolean): Promise<Grant>;
  clearToken(token: string): Promise<void>;
};

const native = () => requireNativeModule<Native>('GoogleAuth');

/** The user has to go through a Google screen again. */
export class AuthRequired extends Error {}

export async function token(scope: string, email: string | null, interactive = false): Promise<string> {
  try {
    return (await native().authorize([scope], email, interactive)).accessToken;
  } catch (error) {
    if ((error as { code?: string }).code === 'E_CONSENT_REQUIRED') throw new AuthRequired();
    throw error;
  }
}

export const forgetToken = (value: string) => native().clearToken(value);

export async function pickFiles(
  email: string,
  options: { fileIds?: string; mimeTypes?: string; folders?: boolean } = {},
): Promise<string[]> {
  const grant = await native().pickFiles(
    DRIVE_SCOPE,
    email,
    options.fileIds ?? null,
    options.mimeTypes ?? null,
    options.folders ?? false,
  );
  return grant.pickedIds;
}
