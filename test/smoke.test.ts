import { describe, expect, it } from 'vitest';
import * as types from '../src/domain/types';

describe('smoke', () => {
  it('soma', () => {
    expect(1 + 1).toBe(2);
  });
  it('importa o módulo de tipos', () => {
    expect(types).toBeDefined();
  });
});
