import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/rubik/hebrew-400.css';
import '@fontsource/rubik/hebrew-500.css';
import '@fontsource/rubik/hebrew-700.css';
import '@fontsource/rubik/latin-400.css';
import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/frank-ruhl-libre/hebrew-700.css';
import '@fontsource/frank-ruhl-libre/hebrew-900.css';
import '@fontsource/frank-ruhl-libre/latin-700.css';
import '@fontsource/frank-ruhl-libre/latin-900.css'; // סימני פיסוק ומספרים בכותרות
// כתב יד קריא: להערות של אמא ולמשפט היומי
import '@fontsource/playpen-sans-hebrew/hebrew-400.css';
import '@fontsource/playpen-sans-hebrew/hebrew-600.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/effects.css';
import './styles/print.css';
import './lib/install';
import { keepUpdated } from './lib/appUpdate';
import { watchAway } from './lib/away';
import { keepLogbook } from './lib/logbook';
import { applyTextSize } from './lib/prefs';
import { receiveShare } from './lib/shareTarget';
import App from './App';

keepLogbook();
watchAway();
applyTextSize();
receiveShare();

if ('serviceWorker' in navigator && import.meta.env.PROD) keepUpdated();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
