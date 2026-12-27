import { parseProgress, type Progress } from './progress';

const APP = 'kids-coding';

/** 다른 기기로 옮길 파일의 내용. 사진과 이름까지 모두 들어 있다. */
export const writeBackup = (progress: Progress) => JSON.stringify({ app: APP, version: 1, progress });

/** 이 앱에서 만든 파일이 아니면 null. 값이 일부 깨졌으면 그 항목만 버린다. */
export function readBackup(text: string): Progress | null {
  try {
    const file = JSON.parse(text) as { app?: unknown; progress?: unknown } | null;
    if (file?.app !== APP || !file.progress || typeof file.progress !== 'object') return null;
    return parseProgress(JSON.stringify(file.progress));
  } catch { return null; }
}
