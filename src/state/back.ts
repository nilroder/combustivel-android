export type BackAction = 'closeModal' | 'cancelEdit' | 'toReg' | 'exit';

/** Android back: close an open window, then cancel an edit, then go to Registrar, and only there exit. */
export function backAction(s: { modalOpen: boolean; editing: boolean; tab: string }): BackAction {
  if (s.modalOpen) return 'closeModal';
  if (s.editing) return 'cancelEdit';
  if (s.tab !== 'registrar') return 'toReg';
  return 'exit';
}
