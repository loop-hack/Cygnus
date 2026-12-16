import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import { AppRouter } from './app/router';
import { seedStarterData } from './db/seed';

seedStarterData().catch((err) => {
  console.error('Failed to seed starter data:', err);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppRouter />
  </StrictMode>
);