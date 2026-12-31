import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/readex-pro/400.css';
import '@fontsource/readex-pro/500.css';
import '@fontsource/readex-pro/600.css';
import App from './App';
import {
  applyLanguageToDocument,
  useLanguageStore,
} from './core/i18n/langStore';
import { applyThemeToDocument, useThemeStore } from './features/settings/themeStore';
import './index.css';

applyThemeToDocument(useThemeStore.getState().theme);
applyLanguageToDocument(useLanguageStore.getState().language);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
