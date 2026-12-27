import { parseKids } from './kids';
import { parseProgress, type Progress } from './progress';

const APP = 'kids-coding';

/** 파일에서 읽은 기록. kids는 차례가 아니던 아이들이고, 혼자 쓰던 기기의 파일이면 비어 있다. */
export interface BackupFile { progress: Progress; kids: Progress[] }

/** 다른 기기로 옮길 파일의 내용. 함께 쓰는 아이들의 사진과 이름까지 모두 들어 있다. 옛 판은 progress만 읽는다. */
export const writeBackup = (progress: Progress, kids: readonly Progress[] = []) => JSON.stringify({ app: APP, version: 2, progress, kids });

/** 이 앱에서 만든 파일이 아니면 null. 값이 일부 깨졌으면 그 항목만 버린다. */
export function readBackup(text: string): BackupFile | null {
  try {
    const file = JSON.parse(text) as { app?: unknown; progress?: unknown; kids?: unknown } | null;
    if (file?.app !== APP || !file.progress || typeof file.progress !== 'object') return null;
    const progress = parseProgress(JSON.stringify(file.progress));
    return { progress, kids: parseKids(JSON.stringify(file.kids ?? null), progress) };
  } catch { return null; }
}
