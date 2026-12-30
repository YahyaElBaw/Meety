import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/readex-pro/400.css';
import '@fontsource/readex-pro/500.css';
import '@fontsource/readex-pro/600.css';
import '@fontsource/readex-pro/700.css';
import App from './App';
import { applyThemeToDocument, useThemeStore } from './features/settings/themeStore';
import './index.css';

applyThemeToDocument(useThemeStore.getState().theme);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
