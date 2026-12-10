import type { ReactNode } from 'react';

/** A rounded card with a small uppercase title and a big number. */
export function StatCard({ title, value, sub, children }: { title: string; value?: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <section className="app-card">
      <h2>{title}</h2>
      {value != null && <div className="app-big">{value}</div>}
      {sub != null && <div className="app-sub">{sub}</div>}
      {children}
    </section>
  );
}
