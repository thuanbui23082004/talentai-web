"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Upload } from "lucide-react";
import { Button, Modal, ModalContent } from "@/components/ui";
import type { CvAsset } from "@/lib/cv-document/model";
import type { CvAvatarFrame } from "@/lib/cv-document/layout";

export function CvAvatarDialog({
  asset,
  initialFrame,
  uploading,
  onClose,
  onApply,
}: {
  asset?: CvAsset;
  initialFrame: CvAvatarFrame;
  uploading: boolean;
  onClose: () => void;
  onApply: (file: File | undefined, frame: CvAvatarFrame) => Promise<boolean>;
}) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState(asset?.url);
  const [frame, setFrame] = useState(initialFrame);
  const [message, setMessage] = useState("");
  const objectUrl = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );
  function chooseFile(candidate?: File) {
    if (!candidate) return;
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
        description="Chọn ảnh và điều chỉnh phần hiển thị trên CV."
        className="max-w-3xl"
      >
        <div className="cv-avatar-dialog-grid">
          <div>
            <h3>Ảnh gốc</h3>
            <label
              className="cv-avatar-dropzone"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                if (!uploading) chooseFile(event.dataTransfer.files[0]);
              }}
            >
              {preview ? (
                <Image
                  unoptimized
                  src={preview}
                  alt="Ảnh gốc đã chọn"
                  width={400}
                  height={320}
                  style={{ objectFit: "contain" }}
                />
              ) : (
                <ImagePlus size={44} />
              )}
              <span>
                <Upload size={16} /> Chọn hoặc kéo ảnh vào đây
              </span>
              <input
                className="sr-only"
                type="file"
                aria-label="Chọn ảnh đại diện trong hộp thoại"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploading}
                onChange={(event) => {
                  chooseFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
            <p className="mt-3 text-xs text-muted-foreground">
              JPEG, PNG hoặc WebP · tối đa 2 MB.
            </p>
          </div>
          <div>
            <h3>Ảnh hiển thị trên CV</h3>
            <div className="cv-avatar-dialog-preview">
              <div
                style={{
                  width: `${frame.widthPercent}%`,
                  aspectRatio: "4 / 5",
                  overflow: "hidden",
                }}
              >
                {preview ? (
                  <Image
                    unoptimized
                    src={preview}
                    alt="Ảnh xem trước trên CV"
                    width={200}
                    height={250}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      objectPosition: `${frame.positionX}% ${frame.positionY}%`,
                      transform: `scale(${frame.scale})`,
                      transformOrigin: `${frame.positionX}% ${frame.positionY}%`,
                    }}
                  />
                ) : (
                  <ImagePlus size={48} />
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="cv-avatar-adjustments">
          {(
            [
              {
                key: "widthPercent",
                label: "Độ rộng ảnh",
                min: 40,
                max: 100,
                step: 1,
              },
              {
                key: "scale",
                label: "Thu phóng ảnh",
                min: 1,
                max: 3,
                step: 0.1,
              },
              {
                key: "positionX",
                label: "Vị trí ngang",
                min: 0,
                max: 100,
                step: 1,
              },
              {
                key: "positionY",
                label: "Vị trí dọc",
                min: 0,
                max: 100,
                step: 1,
              },
            ] as const
          ).map((control) => (
            <label key={control.key}>
              {control.label}
              <input
                type="range"
                aria-label={control.label}
                min={control.min}
                max={control.max}
                step={control.step}
                value={frame[control.key]}
                disabled={uploading}
                onChange={(event) =>
                  setFrame({
                    ...frame,
                    [control.key]: Number(event.target.value),
                  })
                }
              />
            </label>
          ))}
        </div>
        {message && (
          <p role="alert" className="my-3 text-sm text-destructive">
            {message}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" disabled={uploading} onClick={onClose}>
            Đóng lại
          </Button>
          <Button
            loading={uploading}
            disabled={!preview}
            onClick={async () => {
              if (await onApply(file, frame)) onClose();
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
