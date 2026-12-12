import { describe, expect, it } from 'vitest';
import { normalizeServiceKey } from '../src/lib/env.js';

describe('normalizeServiceKey', () => {
  it('인코딩된 키는 디코딩', () => {
    expect(normalizeServiceKey('abc%2Bdef%2Fg%3D%3D')).toBe('abc+def/g==');
  });
  it('디코딩된 키·16진수 키는 그대로', () => {
    expect(normalizeServiceKey('abc+def/g==')).toBe('abc+def/g==');
    expect(normalizeServiceKey(' 0123abcdef ')).toBe('0123abcdef');
  });
});
