import type { ReactNode } from 'react';

/** Empty-state card: a bold line and a short explanation. */
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="app-card app-empty">
      <b>{title}</b>
      {children != null && <p>{children}</p>}
    </section>
  );
}
