import { describe, expect, it } from "vitest";
import { DEFAULT_AVATAR_FRAME } from "@/lib/cv-document/layout";
import { avatarCropPosition, avatarFrameFromCrop } from "@/features/cv/editor/avatar-crop";

describe("avatar crop coordinates", () => {
  it.each([
    { image: { width: 400, height: 200 }, viewport: { width: 200, height: 250 }, scale: 1, positionX: 25, positionY: 70, expected: { x: 75, y: 0 } },
    { image: { width: 200, height: 400 }, viewport: { width: 200, height: 250 }, scale: 2, positionX: 25, positionY: 70, expected: { x: 50, y: -110 } },
    { image: { width: 300, height: 300 }, viewport: { width: 180, height: 180 }, scale: 1.5, positionX: 75, positionY: 25, expected: { x: -22.5, y: 22.5 } },
  ])("restores the saved anchor for $image.width × $image.height at zoom $scale", ({ image, viewport, scale, positionX, positionY, expected }) => {
    const frame = { ...DEFAULT_AVATAR_FRAME, scale, positionX, positionY };
    const crop = avatarCropPosition(frame, image, viewport);
    expect(crop.x).toBeCloseTo(expected.x);
    expect(crop.y).toBeCloseTo(expected.y);
    expect(avatarFrameFromCrop(frame, crop, image, viewport)).toEqual(frame);
  });

  it("keeps the same image area when the crop viewport is resized", () => {
    const image = { width: 600, height: 400 };
    const frame = { ...DEFAULT_AVATAR_FRAME, scale: 2, positionX: 30, positionY: 65 };
    const crop = avatarCropPosition(frame, image, { width: 200, height: 250 });
    const resized = avatarFrameFromCrop(frame, { x: crop.x * 0.6, y: crop.y * 0.6 }, image, { width: 120, height: 150 });
    expect(resized).toEqual(frame);
  });

  it("bounds dragging to the image and never stores pixel offsets", () => {
    const frame = { ...DEFAULT_AVATAR_FRAME, scale: 2 };
    const result = avatarFrameFromCrop(frame, { x: 10000, y: -10000 }, { width: 300, height: 300 }, { width: 200, height: 250 });
    expect(result).toEqual({ ...frame, positionX: 0, positionY: 100 });
  });

  it("preserves anchors before an image has loaded", () => {
    const frame = { ...DEFAULT_AVATAR_FRAME, positionX: 20, positionY: 80 };
    const crop = avatarCropPosition(frame, { width: 0, height: 0 }, { width: 200, height: 250 });
    expect(crop.x).toBeCloseTo(0);
    expect(crop.y).toBeCloseTo(0);
    expect(avatarFrameFromCrop(frame, { x: 0, y: 0 }, { width: 0, height: 0 }, { width: 200, height: 250 })).toEqual(frame);
  });
});
