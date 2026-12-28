import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/pretendard';
import './font/kkoma-gulja.css';
import './index.css';
import App from './App';
import { keepOffline, watchInstall } from './pwa';
import { unlockSpeechOnFirstTap } from './audio/speech';
import { OldDevice } from './screens/OldDevice';

/** 하나라도 없으면 화면이 무너져 놀 수 없는 기능: 층으로 나눈 스타일, 창, 따로 적는 이동과 회전. 모두 있는 것은 Safari 15.4, Chrome 104, Firefox 98부터다. */
const CAN_DRAW = 'CSSLayerBlockRule' in window && 'HTMLDialogElement' in window && CSS.supports('translate: 0');

unlockSpeechOnFirstTap();
keepOffline();
watchInstall();
createRoot(document.getElementById('root')!).render(<StrictMode>{CAN_DRAW ? <App /> : <OldDevice />}</StrictMode>);
