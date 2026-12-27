import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/pretendard';
import './index.css';
import App from './App';
import { keepOffline, watchInstall } from './pwa';
import { unlockSpeechOnFirstTap } from './audio/speech';

unlockSpeechOnFirstTap();
keepOffline();
watchInstall();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
