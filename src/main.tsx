import { createRoot } from 'react-dom/client';
import App from './App';
import { prefsKV } from './platform/platform';

async function start() {
  // Dev-only demo data; the whole branch (and the seed module) is dropped from the production build.
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('seed') === 'demo') {
    const { seedDemo } = await import('./dev/seed');
    await seedDemo(prefsKV);
  }
  createRoot(document.getElementById('root')!).render(<App />);
}

void start();
