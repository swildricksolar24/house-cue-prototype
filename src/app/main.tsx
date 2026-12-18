import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '../styles/tokens.css';
import { App } from './App';
import { openProfileFromUrl } from './prototype/profiles';

// Review change: a test profile's link (?profile=…, prototype/profiles.ts) sets that profile up and reloads at its start
// page, so the app only renders once it's in place
if (!openProfileFromUrl())
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <App />
      </BrowserRouter>
    </StrictMode>,
  );
