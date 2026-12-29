// 五张必要封面允许常驻；其他牌面不进入该缓存，仍按抽牌结果生命周期释放。
const coverImages = new Map<string, HTMLImageElement>();

export function rememberCoverImage(url: string, image: HTMLImageElement): void {
  coverImages.set(url, image);
}

export function getPreloadedCover(url: string): HTMLImageElement | undefined {
  return coverImages.get(url);
}
