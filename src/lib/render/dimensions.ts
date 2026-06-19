import type { RenderSpec } from "./profiles";

export interface ImageDimensions {
  width: number;
  height: number;
}

export function computeResizeDimensions(
  srcWidth: number,
  srcHeight: number,
  spec: RenderSpec
): ImageDimensions {
  if (spec.fit === "cover" && spec.width && spec.height) {
    return { width: spec.width, height: spec.height };
  }

  const targetWidth = spec.width ?? srcWidth;
  if (srcWidth <= targetWidth) {
    return { width: srcWidth, height: srcHeight };
  }

  return {
    width: targetWidth,
    height: Math.round((srcHeight * targetWidth) / srcWidth),
  };
}
