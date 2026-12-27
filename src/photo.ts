const SIZE = 192;

/** 사진을 작은 정사각형으로 줄인다. 얼굴은 대개 위쪽에 있어서 세로 사진은 위를 남긴다. 못 여는 파일이면 예외. */
export async function shrinkPhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const g = canvas.getContext('2d');
    if (!g) throw new Error('canvas를 쓸 수 없습니다');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, SIZE, SIZE);
    g.drawImage(image, (image.width - side) / 2, (image.height - side) * 0.15, side, side, 0, 0, SIZE, SIZE);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    image.close();
  }
}
