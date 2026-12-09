import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

export const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.send'] as const;

const provider = new GoogleAuthProvider();
GMAIL_SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({
  login_hint: 'axcela.english@gmail.com',
  prompt: 'select_account',
});

let isSigningIn = false;
// In-memory token cache only (never persisted to localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export const initGmailAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const signInGmail = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Không lấy được quyền truy cập Gmail từ Google Sign-In.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGmailAccessToken = (): string | null => cachedAccessToken;

export const signOutGmail = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function encodeUtf8Base64(str: string): string {
  return uint8ToBase64(new TextEncoder().encode(str));
}

function encodeMimeHeaderUtf8(str: string): string {
  return `=?UTF-8?B?${encodeUtf8Base64(str)}?=`;
}

function toBase64Url(str: string): string {
  return encodeUtf8Base64(str)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export interface GmailSendPayload {
  accessToken: string;
  fromEmail?: string;
  toEmail: string;
  ccEmails?: string[];
  subject: string;
  htmlBody: string;
  attachmentFilename?: string;
  attachmentHtml?: string;
}

export async function sendHtmlEmailViaGmail(
  payload: GmailSendPayload
): Promise<{ id: string; threadId?: string }> {
  const boundary = `axcela_boundary_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const ccClean = (payload.ccEmails || [])
    .map((e) => e.trim())
    .filter((e, idx, arr) => Boolean(e) && arr.indexOf(e) === idx && e.toLowerCase() !== payload.toEmail.trim().toLowerCase());

  const headers: string[] = [];
  if (payload.fromEmail) {
    headers.push(`From: ${encodeMimeHeaderUtf8('Academic Team - Axcela Vietnam')} <${payload.fromEmail}>`);
  }
  headers.push(`To: ${payload.toEmail.trim()}`);
  if (ccClean.length > 0) {
    headers.push(`Cc: ${ccClean.join(', ')}`);
  }
  headers.push(`Subject: ${encodeMimeHeaderUtf8(payload.subject)}`);
  headers.push('MIME-Version: 1.0');
  headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);

  const parts: string[] = [
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodeUtf8Base64(payload.htmlBody),
  ];

  if (payload.attachmentFilename && payload.attachmentHtml) {
    parts.push(
      `--${boundary}`,
      `Content-Type: text/html; charset="UTF-8"; name="${payload.attachmentFilename}"`,
      `Content-Disposition: attachment; filename="${payload.attachmentFilename}"`,
      'Content-Transfer-Encoding: base64',
      '',
      encodeUtf8Base64(payload.attachmentHtml)
    );
  }

  parts.push(`--${boundary}--`, '');

  const rawMime = `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}`;
  const rawBase64Url = toBase64Url(rawMime);

  const res = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${payload.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: rawBase64Url }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 401 || res.status === 403) {
      cachedAccessToken = null;
      throw new Error('Phiên đăng nhập Gmail đã hết hạn. Vui lòng bấm Sign in with Google lại.');
    }
    throw new Error(`Gmail API error (${res.status}): ${errText}`);
  }

  return (await res.json()) as { id: string; threadId?: string };
}
