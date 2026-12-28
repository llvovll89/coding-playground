/** 화면을 그릴 수 없는 옛 브라우저에 깨진 화면 대신 보여 준다. index.css가 통하지 않으므로 모양을 여기에 적는다. */
export function OldDevice() {
  return (
    <main style={{ maxWidth: 520, margin: '0 auto', padding: '64px 24px', color: '#fff', fontSize: 19, lineHeight: 1.7 }}>
      <h1 style={{ margin: '0 0 16px', fontSize: 28, fontWeight: 800 }}>업데이트가 필요해요</h1>
      <p style={{ margin: '0 0 12px' }}>이 기기의 브라우저가 오래되어 꼬마 코딩을 열 수 없습니다.</p>
      <p style={{ margin: '0 0 12px' }}>아이패드와 아이폰은 설정의 일반에서 소프트웨어 업데이트를 눌러 15.4 이상으로 올려 주세요.</p>
      <p style={{ margin: 0 }}>안드로이드는 Play 스토어에서 Chrome을 업데이트해 주세요. 저장된 기록은 그대로 남아 있습니다.</p>
    </main>
  );
}
