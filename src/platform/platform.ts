import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Geolocation } from '@capacitor/geolocation';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import { App } from '@capacitor/app';
import { AppLauncher } from '@capacitor/app-launcher';
import type { KV } from '../domain/types';

export type GeoReason = 'denied' | 'off' | 'timeout' | 'unavailable' | 'approx';
export type PositionResult =
  | { ok: true; lat: number; lng: number; acc: number }
  | { ok: false; reason: GeoReason };
export type ShareResult = { ok: true } | { ok: false; reason: 'cancel' | 'error' };

export const isNative = (): boolean => Capacitor.isNativePlatform();

/** Same (default) Preferences group as v1, so v1 keys remain readable. */
export const prefsKV: KV = {
  async get(key) {
    const r = await Preferences.get({ key });
    return r.value ?? null;
  },
  async set(key, value) {
    await Preferences.set({ key, value });
  },
};

const TAIL = ' Escolha o posto na lista de nomes ou digite.';
export function geoMessage(reason: GeoReason): string {
  switch (reason) {
    case 'denied': return 'A permissão de localização está bloqueada. Abra Configurações > Apps > Combustível > Permissões e ative Localização.' + TAIL;
    case 'approx': return 'Você permitiu só a localização aproximada, que não basta para reconhecer o posto. Em Configurações > Apps > Combustível > Permissões > Localização, ative "Usar localização precisa".' + TAIL;
    case 'off': return 'O GPS está desligado. Ligue a localização do aparelho e tente de novo.' + TAIL;
    case 'timeout': return 'Não consegui sinal de GPS a tempo. Tente num lugar mais aberto.' + TAIL;
    default: return 'Não consegui pegar a localização aqui.' + TAIL;
  }
}

function mapGeoError(e: unknown): GeoReason {
  const m = String((e as any)?.message ?? e ?? '').toLowerCase();
  if (/location services|disabled|not enabled|turned off/.test(m)) return 'off';
  if (/timeout|timed out/.test(m)) return 'timeout';
  if (/denied|permission/.test(m)) return 'denied';
  return 'unavailable';
}

export interface GeoLike {
  checkPermissions(): Promise<{ location: string; coarseLocation: string }>;
  requestPermissions(o: { permissions: ('location' | 'coarseLocation')[] }): Promise<{ location: string; coarseLocation: string }>;
  getCurrentPosition(o: { enableHighAccuracy: boolean; timeout: number; maximumAge: number }): Promise<{ coords: { latitude: number; longitude: number; accuracy: number } }>;
}
export interface GeoDeps { geo?: GeoLike; isNative?: boolean }

export async function getPosition(deps: GeoDeps = {}): Promise<PositionResult> {
  const native = deps.isNative ?? isNative();
  if (native) {
    const G = deps.geo ?? (Geolocation as unknown as GeoLike);
    try {
      let pm = await G.checkPermissions();
      if (pm.location !== 'granted' && pm.coarseLocation !== 'granted') {
        pm = await G.requestPermissions({ permissions: ['location', 'coarseLocation'] });
      }
      if (pm.location !== 'granted') {
        return { ok: false, reason: pm.coarseLocation === 'granted' ? 'approx' : 'denied' };
      }
      const p = await G.getCurrentPosition({ enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
      return { ok: true, lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy };
    } catch (e) {
      return { ok: false, reason: mapGeoError(e) };
    }
  }
  return new Promise(resolve => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({ ok: false, reason: 'unavailable' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      p => resolve({ ok: true, lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      e => resolve({ ok: false, reason: e?.code === 1 ? 'denied' : e?.code === 3 ? 'timeout' : 'unavailable' }),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });
}

export async function openExternal(url: string): Promise<void> {
  if (isNative()) {
    try { await AppLauncher.openUrl({ url }); return; }
    catch { window.open(url, '_system'); return; }
  }
  window.open(url, '_blank', 'noopener');
}

export function shareFailureReason(e: unknown): 'cancel' | 'error' {
  return /cancel/i.test(String((e as any)?.message ?? e ?? '')) ? 'cancel' : 'error';
}

function webDownload(fileName: string, blob: Blob): ShareResult {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

async function shareFile(fileName: string, data: string, encoding: Encoding | undefined, title: string): Promise<ShareResult> {
  try {
    const w = await Filesystem.writeFile({
      path: fileName, data, directory: Directory.Cache,
      ...(encoding ? { encoding } : {}),
    });
    await Share.share({ title, files: [w.uri] });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: shareFailureReason(e) };
  }
}

export async function shareCSV(fileName: string, text: string): Promise<ShareResult> {
  if (isNative()) return shareFile(fileName, text, Encoding.UTF8, 'Backup Combustível');
  return webDownload(fileName, new Blob([text], { type: 'text/csv;charset=utf-8' }));
}

export async function shareImage(fileName: string, pngBase64: string): Promise<ShareResult> {
  if (isNative()) return shareFile(fileName, pngBase64, undefined, 'Combustível');
  try {
    const bin = atob(pngBase64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return webDownload(fileName, new Blob([bytes], { type: 'image/png' }));
  } catch {
    return { ok: false, reason: 'error' };
  }
}

export async function shareText(title: string, text: string): Promise<ShareResult> {
  try {
    if (isNative()) {
      await Share.share({ title, text });
      return { ok: true };
    }
    if (typeof navigator !== 'undefined' && navigator.share) {
      await navigator.share({ title, text });
      return { ok: true };
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return { ok: true };
    }
    return { ok: false, reason: 'error' };
  } catch (e) {
    return { ok: false, reason: (e as any)?.name === 'AbortError' ? 'cancel' : shareFailureReason(e) };
  }
}

export async function applyStatusBar(dark: boolean): Promise<void> {
  if (!isNative()) return;
  try {
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: dark ? '#101412' : '#f4f6f4' });
  } catch { /* best effort, as in v1 */ }
}

export function onBack(handler: () => void): void {
  if (!isNative()) return;
  void App.addListener('backButton', handler);
}

export function exitApp(): void {
  if (!isNative()) return;
  void App.exitApp();
}
