import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { installGlobalErrorHandlers, log } from './lib/logger';
import { initSentry } from './lib/sentry';
import { startStudyFromUrl } from './study/studyLog';
import './styles.css';

initSentry();
installGlobalErrorHandlers();
log.info('app.start', {
  ua: navigator.userAgent,
  speech: 'speechSynthesis' in window,
  vibrate: 'vibrate' in navigator,
  camera: Boolean(navigator.mediaDevices?.getUserMedia),
  secure: window.isSecureContext,
  mockApi: import.meta.env.VITE_USE_MOCK_API === 'true',
});
// User study: ?study=P03&cond=short starts (or, after a reload, resumes) a session (Member 3).
startStudyFromUrl();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
