/** 만든 파일을 이 기기에 내려받는다. */
export function download(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // 바로 지우면 내려받기를 시작하지 못하는 브라우저가 있다.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
