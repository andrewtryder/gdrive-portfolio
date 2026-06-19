import {
  PhotonImage,
  SamplingFilter,
  crop,
  resize,
} from "@cf-wasm/photon/workerd";
import type { ImageDimensions } from "./dimensions";
import type { RenderSpec } from "./profiles";

const FILTER = SamplingFilter.Lanczos3;

export type { ImageDimensions } from "./dimensions";
export { computeResizeDimensions } from "./dimensions";

export interface EncodedRender {
  bytes: Uint8Array;
  width: number;
  height: number;
}

export function getImageDimensions(sourceBytes: Uint8Array): ImageDimensions {
  const image = PhotonImage.new_from_byteslice(sourceBytes);
  try {
    return {
      width: image.get_width(),
      height: image.get_height(),
    };
  } finally {
    image.free();
  }
}

export function renderSpecFromJpeg(
  sourceBytes: Uint8Array,
  spec: RenderSpec
): EncodedRender {
  const inputImage = PhotonImage.new_from_byteslice(sourceBytes);
  try {
    const resized = applyResize(inputImage, spec);
    try {
      const bytes = encodeImage(resized.image, spec);
      return {
        bytes,
        width: resized.image.get_width(),
        height: resized.image.get_height(),
      };
    } finally {
      if (resized.owns) {
        resized.image.free();
      }
    }
  } finally {
    inputImage.free();
  }
}

interface ResizeResult {
  image: PhotonImage;
  owns: boolean;
}

function applyResize(image: PhotonImage, spec: RenderSpec): ResizeResult {
  const srcWidth = image.get_width();
  const srcHeight = image.get_height();

  if (spec.fit === "cover" && spec.width && spec.height) {
    return {
      image: resizeCover(image, spec.width, spec.height),
      owns: true,
    };
  }

  const targetWidth = spec.width;
  if (!targetWidth || srcWidth <= targetWidth) {
    return { image, owns: false };
  }

  const targetHeight = Math.round((srcHeight * targetWidth) / srcWidth);
  return {
    image: resize(image, targetWidth, targetHeight, FILTER),
    owns: true,
  };
}

function resizeCover(
  image: PhotonImage,
  targetWidth: number,
  targetHeight: number
): PhotonImage {
  const srcWidth = image.get_width();
  const srcHeight = image.get_height();
  const scale = Math.max(targetWidth / srcWidth, targetHeight / srcHeight);
  const scaledWidth = Math.ceil(srcWidth * scale);
  const scaledHeight = Math.ceil(srcHeight * scale);

  const scaled = resize(image, scaledWidth, scaledHeight, FILTER);
  try {
    const x1 = Math.floor((scaledWidth - targetWidth) / 2);
    const y1 = Math.floor((scaledHeight - targetHeight) / 2);
    return crop(
      scaled,
      x1,
      y1,
      x1 + targetWidth,
      y1 + targetHeight
    );
  } finally {
    scaled.free();
  }
}

function encodeImage(image: PhotonImage, spec: RenderSpec): Uint8Array {
  if (spec.format === "webp") {
    return image.get_bytes_webp();
  }
  if (spec.format === "png") {
    return image.get_bytes();
  }
  return image.get_bytes_jpeg(spec.quality);
}
