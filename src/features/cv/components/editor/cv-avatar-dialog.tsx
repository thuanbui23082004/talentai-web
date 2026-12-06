"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Cropper, { type Point, type Size } from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import { ImagePlus, RefreshCw } from "lucide-react";
import { Button, Modal, ModalContent } from "@/components/ui";
import type { CvAsset } from "@/lib/cv-document/model";
import type { CvAvatarFrame } from "@/lib/cv-document/layout";
import { avatarCropPosition, avatarFrameFromCrop } from "../../editor/avatar-crop";

export function CvAvatarDialog({
  asset,
  initialFrame,
  templateId,
  uploading,
  onClose,
  onApply,
}: {
  asset?: CvAsset;
  initialFrame: CvAvatarFrame;
  templateId: string;
  uploading: boolean;
  onClose: () => void;
  onApply: (file: File | undefined, frame: CvAvatarFrame) => Promise<boolean>;
}) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState(asset?.url);
  const [frame, setFrame] = useState(initialFrame);
  // Pixel offsets belong to the modal. Convert to saved percentages only on Apply.
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [imageSize, setImageSize] = useState<Size>();
  const [viewport, setViewport] = useState<Size>({ width: 0, height: 0 });
  const [message, setMessage] = useState("");
  const [imageError, setImageError] = useState(false);
  const objectUrl = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resizeObserver = useRef<ResizeObserver | null>(null);
  // Restore only when both image dimensions and the modal viewport are known.
  const imageSizeRef = useRef<Size | undefined>(undefined);
  const viewportSizeRef = useRef<Size>({ width: 0, height: 0 });
  const restoreFrame = useRef(initialFrame);
  const restoring = useRef(true);
  const round = ["modern-2", "modern-5"].includes(templateId);
  const aspect = templateId === "modern-1" || round ? 1 : 4 / 5;
  const ready = !!imageSize && viewport.width > 0;

  const viewportRef = useCallback((element: HTMLDivElement | null) => {
    resizeObserver.current?.disconnect();
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = {
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      };
      viewportSizeRef.current = next;
      setViewport(next);
      if (restoring.current && imageSizeRef.current && next.width) {
        setCrop(
          avatarCropPosition(restoreFrame.current, imageSizeRef.current, next),
        );
        restoring.current = false;
      }
      // Cropper preserves its crop area on subsequent viewport resizes.
    });
    resizeObserver.current = observer;
    observer.observe(element);
  }, []);

  useEffect(() => {
    return () => {
      resizeObserver.current?.disconnect();
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    };
  }, []);

  function chooseFile(candidate?: File) {
    if (!candidate || uploading) return;
    if (
      !candidate.size ||
      candidate.size > 2 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "image/webp"].includes(candidate.type)
    ) {
      setMessage("Chọn ảnh JPEG, PNG hoặc WebP không quá 2 MB.");
      return;
    }
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    const url = URL.createObjectURL(candidate);
    objectUrl.current = url;
    setFile(candidate);
    setPreview(url);
    setImageSize(undefined);
    imageSizeRef.current = undefined;
    setImageError(false);
    const centered = { ...frame, scale: 1, positionX: 50, positionY: 50 };
    restoreFrame.current = centered;
    restoring.current = true;
    setFrame(centered);
    setCrop({ x: 0, y: 0 });
    setMessage("");
  }

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open && !uploading) onClose();
      }}
    >
      <ModalContent
        title="Cập nhật ảnh đại diện"
        description="Kéo ảnh trong khung để căn vị trí. Lăn chuột hoặc chụm hai ngón tay để thu phóng."
        className="cv-avatar-dialog max-w-xl"
      >
        <h3 className="mb-4 text-center text-sm font-semibold">
          Ảnh hiển thị trên CV
        </h3>
        <div
          className="cv-avatar-upload-area"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files[0]);
          }}
        >
          <div
            ref={viewportRef}
            className="cv-avatar-crop-viewport"
            data-round={round}
            data-ready={ready}
            style={{ width: preview ? `${frame.widthPercent}%` : "100%", aspectRatio: aspect }}
          >
            {preview && !imageError ? (
              <Cropper
                image={preview}
                aspect={aspect}
                cropShape={round ? "round" : "rect"}
                objectFit="cover"
                cropSize={viewport.width ? viewport : undefined}
                crop={crop}
                zoom={frame.scale}
                minZoom={1}
                maxZoom={3}
                disableAutomaticStylesInjection
                onCropChange={(crop) => {
                  if (!uploading) setCrop(crop);
                }}
                onZoomChange={(scale) => {
                  if (!uploading)
                    setFrame((previous) => ({ ...previous, scale }));
                }}
                onMediaLoaded={(media) => {
                  const natural = {
                    width: media.naturalWidth,
                    height: media.naturalHeight,
                  };
                  imageSizeRef.current = natural;
                  setImageSize(natural);
                  if (restoring.current && viewportSizeRef.current.width) {
                    setCrop(
                      avatarCropPosition(
                        restoreFrame.current,
                        natural,
                        viewportSizeRef.current,
                      ),
                    );
                    restoring.current = false;
                  }
                }}
                onTouchRequest={() => !uploading}
                onWheelRequest={() => !uploading}
                mediaProps={{
                  alt: "Ảnh xem trước trên CV",
                  onError: () => {
                    setImageError(true);
                    setImageSize(undefined);
                    setMessage("Không đọc được ảnh. Vui lòng chọn ảnh khác.");
                  },
                }}
                cropperProps={{
                  "aria-label": "Kéo để căn ảnh đại diện",
                  "aria-describedby": "cv-avatar-crop-hint",
                }}
                style={{
                  cropAreaStyle: {
                    border: "1px solid var(--primary)",
                    boxShadow: "none",
                  },
                }}
              />
            ) : (
              <button
                type="button"
                className="cv-avatar-empty-upload"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
              >
                <ImagePlus size={40} />
                <span>
                  {imageError ? "Chọn ảnh khác" : "Chọn hoặc kéo ảnh vào đây"}
                </span>
              </button>
            )}
            {preview && !ready && !imageError && (
              <span role="status" className="cv-avatar-loading">Đang đọc ảnh…</span>
            )}
          </div>
          {preview && !imageError && (
            <Button
              variant="outline"
              size="sm"
              className="min-h-11"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              <RefreshCw size={14} /> Đổi ảnh
            </Button>
          )}
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            tabIndex={-1}
            aria-label="Chọn ảnh đại diện trong hộp thoại"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploading}
            onChange={(event) => {
              chooseFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
        <p
          id="cv-avatar-crop-hint"
          className="mt-3 text-center text-xs leading-5 text-muted-foreground"
        >
          JPEG, PNG hoặc WebP · tối đa 2 MB. Dùng phím mũi tên để căn ảnh khi
          khung được chọn.
        </p>
        <div className="cv-avatar-adjustments">
          {([
            { key: "widthPercent", label: "Độ rộng ảnh", min: 40, max: 100, step: 1 },
            { key: "scale", label: "Thu phóng ảnh", min: 1, max: 3, step: 0.1 },
          ] as const).map((control) => (
            <label key={control.key}>
              <span>
                {control.label}
                <output>
                  {control.key === "scale"
                    ? `${frame.scale.toFixed(1)}×`
                    : `${frame.widthPercent}%`}
                </output>
              </span>
              <input
                type="range"
                aria-label={control.label}
                min={control.min}
                max={control.max}
                step={control.step}
                value={frame[control.key]}
                disabled={uploading || !ready}
                onChange={(event) =>
                  setFrame((previous) => ({
                    ...previous,
                    [control.key]: Number(event.target.value),
                  }))
                }
              />
            </label>
          ))}
        </div>
        {message && (
          <p role="alert" className="mt-4 text-sm text-destructive">{message}</p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" disabled={uploading} onClick={onClose}>
            Đóng lại
          </Button>
          <Button
            loading={uploading}
            disabled={!ready || uploading}
            onClick={async () => {
              if (!imageSize) return;
              const appliedFrame = avatarFrameFromCrop(frame, crop, imageSize, viewport);
              if (await onApply(file, appliedFrame)) onClose();
              else setMessage("Không cập nhật được ảnh. Vui lòng thử lại.");
            }}
          >
            Hoàn tất
          </Button>
        </div>
      </ModalContent>
    </Modal>
  );
}
