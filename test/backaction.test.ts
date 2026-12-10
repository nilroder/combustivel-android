import { describe, expect, it } from 'vitest';
import { backAction } from '../src/state/back';

describe('backAction', () => {
  it('fecha a janela aberta antes de tudo', () => {
    expect(backAction({ modalOpen: true, editing: true, tab: 'painel' })).toBe('closeModal');
    expect(backAction({ modalOpen: true, editing: false, tab: 'registrar' })).toBe('closeModal');
  });
  it('cancela a edição quando não há janela', () => {
    expect(backAction({ modalOpen: false, editing: true, tab: 'registrar' })).toBe('cancelEdit');
    expect(backAction({ modalOpen: false, editing: true, tab: 'historico' })).toBe('cancelEdit');
  });
  it('volta para Registrar a partir de outra aba', () => {
    for (const tab of ['painel', 'relatorios', 'historico', 'ajustes']) {
      expect(backAction({ modalOpen: false, editing: false, tab })).toBe('toReg');
    }
  });
  it('fecha o app só em Registrar', () => {
    expect(backAction({ modalOpen: false, editing: false, tab: 'registrar' })).toBe('exit');
  });
});
