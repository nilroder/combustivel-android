import { describe, it, expect } from 'vitest';
import { geoMessage, getPosition, shareFailureReason } from '../src/platform/platform';

const TAIL = ' Escolha o posto na lista de nomes ou digite.';

function mockGeo(perm: any, afterRequest?: any) {
  const calls = { req: 0, get: 0 };
  const geo = {
    checkPermissions: async () => perm,
    requestPermissions: async () => { calls.req++; return afterRequest ?? perm; },
    getCurrentPosition: async () => { calls.get++; return { coords: { latitude: 1, longitude: 2, accuracy: 5 } }; },
  };
  return { geo, calls };
}

describe('geoMessage', () => {
  it('covers denied, off and timeout', () => {
    expect(geoMessage('denied')).toContain('Configurações');
    expect(geoMessage('denied')).toContain('Localização');
    expect(geoMessage('off')).toContain('GPS');
    expect(geoMessage('timeout')).toContain('sinal');
    for (const r of ['denied', 'off', 'timeout', 'unavailable'] as const)
      expect(geoMessage(r)).toMatch(/(digite|escolha).*(lista|posto)|lista.*digite/i);
  });
  it('approx explains precise location and keeps the tail', () => {
    const m = geoMessage('approx');
    expect(m).toContain('precisa');
    expect(m.endsWith(TAIL)).toBe(true);
  });
});

describe('getPosition', () => {
  it('approx only -> approx, no fetch', async () => {
    const { geo, calls } = mockGeo({ location: 'denied', coarseLocation: 'granted' });
    expect(await getPosition({ isNative: true, geo })).toEqual({ ok: false, reason: 'approx' });
    expect(calls.get).toBe(0);
  });
  it('approx after request -> approx', async () => {
    const { geo, calls } = mockGeo({ location: 'prompt', coarseLocation: 'prompt' }, { location: 'denied', coarseLocation: 'granted' });
    expect((await getPosition({ isNative: true, geo }) as any).reason).toBe('approx');
    expect(calls.req).toBe(1);
  });
  it('both denied -> denied', async () => {
    const { geo } = mockGeo({ location: 'denied', coarseLocation: 'denied' });
    expect((await getPosition({ isNative: true, geo }) as any).reason).toBe('denied');
  });
  it('granted -> ok', async () => {
    const { geo } = mockGeo({ location: 'granted', coarseLocation: 'granted' });
    expect(await getPosition({ isNative: true, geo })).toEqual({ ok: true, lat: 1, lng: 2, acc: 5 });
  });
  it('maps thrown errors', async () => {
    const { geo } = mockGeo({ location: 'granted', coarseLocation: 'granted' });
    geo.getCurrentPosition = async () => { throw new Error('Location services are not enabled'); };
    expect((await getPosition({ isNative: true, geo }) as any).reason).toBe('off');
    geo.getCurrentPosition = async () => { throw new Error('Timeout expired'); };
    expect((await getPosition({ isNative: true, geo }) as any).reason).toBe('timeout');
    geo.getCurrentPosition = async () => { throw new Error('boom'); };
    expect((await getPosition({ isNative: true, geo }) as any).reason).toBe('unavailable');
  });
});

describe('shareFailureReason', () => {
  it('classifies cancel case-insensitively, else error', () => {
    expect(shareFailureReason(new Error('Share canceled'))).toBe('cancel');
    expect(shareFailureReason(new Error('User CANCELLED'))).toBe('cancel');
    expect(shareFailureReason(new Error('disk full'))).toBe('error');
    expect(shareFailureReason(undefined)).toBe('error');
  });
});
