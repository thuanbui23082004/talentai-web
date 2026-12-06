import type { Point, Size } from "react-easy-crop";
import type { CvAvatarFrame } from "@/lib/cv-document/layout";

/** object-fit: cover, then scale. This is also how the CV/PDF renders the image. */
function imageOverflow(frame: CvAvatarFrame, image: Size, viewport: Size): Size {
  if (!image.width || !image.height) return { width: 0, height: 0 };
  const fit = Math.max(
    viewport.width / image.width,
    viewport.height / image.height,
  );
  return {
    width: Math.max(0, image.width * fit * frame.scale - viewport.width),
    height: Math.max(0, image.height * fit * frame.scale - viewport.height),
  };
}

export function avatarCropPosition(
  frame: CvAvatarFrame,
  image: Size,
  viewport: Size,
): Point {
  const overflow = imageOverflow(frame, image, viewport);
  return {
    x: (0.5 - frame.positionX / 100) * overflow.width,
    y: (0.5 - frame.positionY / 100) * overflow.height,
  };
}

/** Keep percentages in the existing document; pixel offsets are only UI state. */
export function avatarFrameFromCrop(
  frame: CvAvatarFrame,
  crop: Point,
  image: Size,
  viewport: Size,
): CvAvatarFrame {
  const overflow = imageOverflow(frame, image, viewport);
  const position = (offset: number, extent: number, previous: number) => {
    if (extent < 0.001) return previous;
    const percent = Math.min(100, Math.max(0, (0.5 - offset / extent) * 100));
    return Math.round(percent * 1e6) / 1e6;
  };
  return {
    ...frame,
    positionX: position(crop.x, overflow.width, frame.positionX),
    positionY: position(crop.y, overflow.height, frame.positionY),
  };
}
