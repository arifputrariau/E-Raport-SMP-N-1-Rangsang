import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  onAuthStateChanged,
  signInWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export interface AuthProfile {
  email: string;
  displayName: string;
  photoURL?: string;
}

const USER_HINT_STORAGE_KEY = 'erapor_user_hint';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

let auth: Auth;
try {
  auth = initializeAuth(app, {
    persistence: [browserLocalPersistence, browserSessionPersistence, inMemoryPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
} catch {
  auth = getAuth(app);
}

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
] as const;

function createGoogleProvider(loginHint?: string): GoogleAuthProvider {
  const prov = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    prov.addScope(scope);
  }
  if (loginHint) {
    prov.setCustomParameters({
      login_hint: loginHint,
    });
  } else {
    prov.setCustomParameters({
      prompt: 'select_account',
    });
  }
  return prov;
}

let isSigningIn = false;
// Access token is strictly stored in JS memory only (never in localStorage/sessionStorage).
let cachedAccessToken: string | null = null;
let cachedProfile: AuthProfile | null = null;
let activeAuthMode: 'firebase' | 'gis' | null = null;
let serverSessionActive = false;

export function saveRememberedUserHint(profile: AuthProfile): void {
  try {
    localStorage.setItem(
      USER_HINT_STORAGE_KEY,
      JSON.stringify({
        email: profile.email,
        displayName: profile.displayName,
        photoURL: profile.photoURL,
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function getRememberedUserHint(): AuthProfile | null {
  try {
    const raw = localStorage.getItem(USER_HINT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthProfile>;
    if (!parsed.email) return null;
    return {
      email: parsed.email,
      displayName: parsed.displayName || parsed.email.split('@')[0] || 'Pengguna',
      photoURL: parsed.photoURL,
    };
  } catch {
    return null;
  }
}

export function clearRememberedUserHint(): void {
  try {
    localStorage.removeItem(USER_HINT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function setServerSessionActive(active: boolean): void {
  serverSessionActive = active;
}

export function hasServerSession(): boolean {
  return serverSessionActive;
}

function mapAuthErrorToIndonesian(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const message = err instanceof Error ? err.message : String(err || '');

  if (code === 'auth/popup-blocked') {
    return 'Jendela popup login diblokir oleh browser. Izinkan popup untuk situs ini atau gunakan tombol Masuk Alternatif di bawah.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Jendela login ditutup sebelum selesai. Silakan coba masuk kembali.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `Domain (${window.location.hostname}) belum terdaftar di Firebase Auth. Silakan gunakan tombol Masuk Alternatif (Google OAuth) di bawah.`;
  }
  if (
    code === 'auth/internal-error' ||
    code === 'auth/web-storage-unsupported' ||
    code === 'auth/operation-not-supported-in-this-environment'
  ) {
    return 'Browser membatasi penyimpanan popup Firebase di dalam iframe. Gunakan tombol Masuk Alternatif (Google OAuth) atau izinkan cookie pihak ketiga.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi jaringan ke layanan autentikasi Google gagal. Periksa koneksi internet Anda.';
  }
  if (message.includes('access_denied')) {
    return 'Izin akses Google Sheets ditolak. Anda perlu menyetujui izin Google Sheets agar aplikasi dapat menyimpan data.';
  }
  return message || 'Gagal masuk dengan akun Google.';
}

function isGisReady(): boolean {
  return Boolean(typeof window !== 'undefined' && (window as any).google?.accounts?.oauth2);
}

function isFirebasePopupLikelyAuthorizedDomain(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname.toLowerCase();
  const authDomain = (firebaseConfig as { authDomain?: string }).authDomain?.toLowerCase() || '';
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    (Boolean(authDomain) && host === authDomain) ||
    host.endsWith('.firebaseapp.com') ||
    host.endsWith('.web.app') ||
    host.endsWith('.run.app')
  );
}

async function ensureGisScriptLoaded(): Promise<void> {
  if (isGisReady()) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(
      'script[src="https://accounts.google.com/gsi/client"]'
    ) as HTMLScriptElement | null;
    if (existing) {
      let elapsed = 0;
      const timer = window.setInterval(() => {
        if (isGisReady()) {
          window.clearInterval(timer);
          resolve();
        } else if (elapsed >= 10000) {
          window.clearInterval(timer);
          reject(new Error('Skrip Google Identity Services gagal dimuat.'));
        }
        elapsed += 100;
      }, 100);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat Google Identity Services.'));
    document.head.appendChild(script);
  });
}

// Preload GIS script immediately so button clicks trigger requestAccessToken synchronously
if (typeof window !== 'undefined') {
  void ensureGisScriptLoaded().catch(() => {
    // Will retry on explicit user click
  });
}

export async function googleGisSignIn(loginHint?: string): Promise<{
  profile: AuthProfile;
  accessToken: string;
}> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  if (!clientId) {
    throw new Error('oAuthClientId belum dikonfigurasi pada proyek ini.');
  }

  // Only await if GIS script isn't ready yet; otherwise preserve synchronous user click gesture
  if (!isGisReady()) {
    await ensureGisScriptLoaded();
  }

  const token = await new Promise<string>((resolve, reject) => {
    try {
      const tokenClient = (window as any).google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: `${WORKSPACE_SCOPES.join(' ')} openid email profile`,
        hint: loginHint || undefined,
        prompt: loginHint ? '' : 'select_account',
        callback: (resp: { access_token?: string; error?: string; error_description?: string }) => {
          if (resp?.error) {
            reject(
              new Error(
                resp.error === 'popup_closed_by_user' || resp.error === 'access_denied'
                  ? `Login dibatalkan atau ditolak (${resp.error}).`
                  : resp.error_description || resp.error
              )
            );
            return;
          }
          if (!resp?.access_token) {
            reject(new Error('Token akses Google tidak diterima dari jendela OAuth.'));
            return;
          }
          resolve(resp.access_token);
        },
        error_callback: (err: { type?: string; message?: string }) => {
          reject(
            new Error(
              err?.type === 'popup_closed'
                ? 'Jendela login Google ditutup sebelum selesai.'
                : err?.type === 'popup_failed_to_open'
                ? 'Popup login Google diblokir oleh browser. Izinkan popup pada browser Anda.'
                : err?.message || 'Gagal membuka popup login Google.'
            )
          );
        },
      });
      tokenClient.requestAccessToken({
        prompt: loginHint ? '' : 'select_account',
        hint: loginHint || undefined,
      });
    } catch (err) {
      reject(err);
    }
  });

  // Resolve user email & name from Google userinfo/tokeninfo
  let email = '';
  let displayName = 'Pengguna Google';
  let photoURL: string | undefined;

  try {
    const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (infoRes.ok) {
      const info = (await infoRes.json()) as {
        email?: string;
        name?: string;
        picture?: string;
      };
      email = info.email || '';
      displayName = info.name || email.split('@')[0] || displayName;
      photoURL = info.picture;
    }
  } catch {
    // Fallback to tokeninfo
  }

  if (!email) {
    const tiRes = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(token)}`
    );
    if (tiRes.ok) {
      const ti = (await tiRes.json()) as { email?: string };
      email = ti.email || '';
      displayName = email ? email.split('@')[0] : displayName;
    }
  }

  if (!email) {
    throw new Error('Email akun Google tidak terbaca. Pastikan Anda menyetujui izin akses.');
  }

  const profile: AuthProfile = { email, displayName, photoURL };
  cachedAccessToken = token;
  cachedProfile = profile;
  activeAuthMode = 'gis';
  saveRememberedUserHint(profile);
  return { profile, accessToken: token };
}

export const initAuth = (
  onAuthSuccess?: (profile: AuthProfile, token: string) => void,
  onAuthFailure?: (profile: AuthProfile | null) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (activeAuthMode === 'gis' && cachedAccessToken && cachedProfile) {
      onAuthSuccess?.(cachedProfile, cachedAccessToken);
      return;
    }

    if (serverSessionActive) {
      return;
    }

    if (user) {
      const profile: AuthProfile = {
        email: user.email || '',
        displayName: user.displayName || user.email?.split('@')[0] || 'Pengguna',
        photoURL: user.photoURL || undefined,
      };
      saveRememberedUserHint(profile);
      if (cachedAccessToken) {
        cachedProfile = profile;
        onAuthSuccess?.(profile, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(profile);
      }
    } else {
      if (activeAuthMode !== 'gis' && !serverSessionActive) {
        cachedAccessToken = null;
        cachedProfile = null;
        onAuthFailure?.(getRememberedUserHint());
      }
    }
  });
};

export const googleSignIn = async (
  loginHint?: string
): Promise<{
  profile: AuthProfile;
  accessToken: string;
}> => {
  // On external hosting (e.g. *.vercel.app, custom domains) not pre-authorized in Firebase Auth,
  // skip Firebase signInWithPopup so we don't lose the browser's user-click gesture before opening GIS popup.
  if (!isFirebasePopupLikelyAuthorizedDomain()) {
    try {
      isSigningIn = true;
      return await googleGisSignIn(loginHint);
    } catch (gisErr) {
      throw new Error(mapAuthErrorToIndonesian(gisErr));
    } finally {
      isSigningIn = false;
    }
  }

  try {
    isSigningIn = true;
    const provider = createGoogleProvider(loginHint);
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      // Fallback to direct GIS token popup if Firebase credential omitted accessToken
      return await googleGisSignIn(loginHint || result.user.email || undefined);
    }

    const profile: AuthProfile = {
      email: result.user.email || '',
      displayName:
        result.user.displayName || result.user.email?.split('@')[0] || 'Pengguna',
      photoURL: result.user.photoURL || undefined,
    };

    cachedAccessToken = credential.accessToken;
    cachedProfile = profile;
    activeAuthMode = 'firebase';
    saveRememberedUserHint(profile);
    return { profile, accessToken: cachedAccessToken };
  } catch (error: any) {
    const code = error?.code || '';
    // Automatic fallback to Google Identity Services OAuth popup for iframe/domain/storage errors
    const shouldTryGisFallback = [
      'auth/unauthorized-domain',
      'auth/internal-error',
      'auth/web-storage-unsupported',
      'auth/operation-not-supported-in-this-environment',
      'auth/network-request-failed',
      'auth/operation-not-allowed',
    ].includes(code);

    if (shouldTryGisFallback) {
      try {
        return await googleGisSignIn(loginHint);
      } catch (gisErr) {
        const msg = mapAuthErrorToIndonesian(gisErr);
        if (msg.includes('diblokir oleh browser')) {
          throw new Error(
            'Popup login diblokir setelah percobaan ulang. Silakan izinkan popup untuk situs ini lalu klik tombol "Masuk Alternatif (Google OAuth)" langsung.'
          );
        }
        throw new Error(msg);
      }
    }

    throw new Error(mapAuthErrorToIndonesian(error));
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearCachedToken = (): void => {
  cachedAccessToken = null;
  serverSessionActive = false;
  if (activeAuthMode === 'gis') {
    activeAuthMode = null;
    cachedProfile = null;
  }
};

export const logout = async (): Promise<void> => {
  activeAuthMode = null;
  cachedAccessToken = null;
  cachedProfile = null;
  serverSessionActive = false;
  clearRememberedUserHint();
  try {
    await auth.signOut();
  } catch {
    // ignore signOut errors when using GIS mode
  }
};
