import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/poor-story/400.css';
import '@fontsource/bagel-fat-one/400.css';
import './index.css';
import App from './App';
import { keepOffline } from './pwa';
import { unlockSpeechOnFirstTap } from './audio/speech';

unlockSpeechOnFirstTap();
keepOffline();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
