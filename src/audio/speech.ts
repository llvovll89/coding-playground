import { useEffect, useSyncExternalStore } from 'react';
import { progressStore } from '../core/progress';

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
const koreanVoice = () => synth?.getVoices().find(voice => voice.lang.replace('_', '-').toLowerCase().startsWith('ko')) ?? null;

/** 목소리 목록이 비어 있는 기기도 말은 하는 경우가 있어, 목록이 있는데 한국어만 없을 때 숨긴다. */
const canSpeak = () => synth !== null && (synth.getVoices().length === 0 || koreanVoice() !== null);

export function useCanSpeak(): boolean {
  return useSyncExternalStore(listener => {
    synth?.addEventListener?.('voiceschanged', listener);
    return () => synth?.removeEventListener?.('voiceschanged', listener);
  }, canSpeak, () => false);
}

export function speak(text: string) {
  if (!synth || !canSpeak()) return;
  synth.cancel();
  const words = new SpeechSynthesisUtterance(text);
  words.lang = 'ko-KR';
  words.voice = koreanVoice();
  words.rate = 0.9;
  synth.speak(words);
}

/** 아이폰·아이패드는 누르는 순간에 한 번 말해야 그 뒤의 자동 읽기를 허락한다. 첫 누름에 소리 없는 말을 넣는다. */
export function unlockSpeechOnFirstTap() {
  window.addEventListener('click', () => {
    if (!synth) return;
    const silence = new SpeechSynthesisUtterance(' ');
    silence.volume = 0;
    synth.speak(silence);
  }, { once: true, capture: true });
}

/** 안내가 바뀔 때마다 읽고, 화면을 떠나면 멈춘다. */
export function useAutoSpeak(text: string) {
  useEffect(() => {
    if (!progressStore.get().noRead) speak(text);
  }, [text]);
  useEffect(() => () => synth?.cancel(), []);
}
