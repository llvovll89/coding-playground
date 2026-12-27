import { useState } from 'react';
import { LightbulbIcon } from '@phosphor-icons/react/dist/icons/Lightbulb';

/** 여러 번 틀리면 '처음부터 다시' 자리에 나오는 전구. 그 단추를 누르려던 손이 닿을 수 있어서, 막 나왔을 때는 받지 않는다. */
export function ShowButton({ onShow }: { onShow: () => void }) {
  const [openedAt] = useState(() => performance.now());
  return <button type="button" className="round-button bulb glow" aria-label="푸는 법 보기" onClick={() => { if (performance.now() - openedAt >= 600) onShow(); }}><LightbulbIcon weight="fill" /></button>;
}
