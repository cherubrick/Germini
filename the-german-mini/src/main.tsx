import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Safety wrapper to prevent libraries from crashing when attempting to overwrite window.fetch
if (typeof window !== 'undefined' && window.fetch) {
  try {
    const originalFetch = window.fetch.bind(window);
    Object.defineProperty(window, 'fetch', {
      get: () => originalFetch,
      set: () => { 
        console.warn('The German Mini: Prevented an attempt to overwrite window.fetch. This is expected in some sandboxed environments.');
      },
      configurable: true
    });
  } catch (e) {
    // If we can't redefine it, it's likely already read-only or protected
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
