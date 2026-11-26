import { describe, expect, it } from 'vitest';
import { PortalUrl, normalizeWebUrl } from './ui.ts';

describe('endereço do portal (C4)', () => {
  it('completa o esquema: https na web, http no servidor local; recusa outros esquemas', () => {
    expect(normalizeWebUrl('exemplo.com/a')).toBe('https://exemplo.com/a');
    expect(normalizeWebUrl('exemplo.com:8080')).toBe('https://exemplo.com:8080');
    expect(normalizeWebUrl('localhost:3000/x')).toBe('http://localhost:3000/x');
    expect(normalizeWebUrl('127.0.0.1:5173')).toBe('http://127.0.0.1:5173');
    expect(normalizeWebUrl('http://a.dev')).toBe('http://a.dev');
    expect(normalizeWebUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeWebUrl('file:///C:/x')).toBeNull();
    expect(normalizeWebUrl('  ')).toBeNull();
  });

  it('o portal só guarda endereços da web', () => {
    expect(PortalUrl.safeParse('https://a.dev').success).toBe(true);
    expect(PortalUrl.safeParse('about:blank').success).toBe(true);
    expect(PortalUrl.safeParse('file:///C:/segredo.txt').success).toBe(false);
  });
});
