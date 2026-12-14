import { useEffect, useId, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { cn } from '@/utils/cn';
import { imageUrl } from '@/utils/media';

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

interface ImagePickerProps {
  value: File | null;
  onChange: (file: File | null) => void;
  /** Ảnh hiện có (tên tệp trên BE). */
  current?: string | null;
  aspect?: 'poster' | 'square';
  error?: string;
  onError?: (message: string) => void;
}

/** Chọn ảnh tải lên, kiểm tra loại và dung lượng giống ImageRules ở BE. */
export function ImagePicker({
  value,
  onChange,
  current,
  aspect = 'poster',
  error,
  onError,
}: ImagePickerProps) {
  const id = useId();
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!value) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const src = preview ?? imageUrl(current);

  return (
    <div>
      <label
        htmlFor={id}
        className={cn(
          'group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed bg-surface-raised text-center transition hover:border-primary/60',
          aspect === 'poster' ? 'aspect-[2/3] w-full' : 'aspect-square w-full',
          error ? 'border-danger' : 'border-border-strong',
        )}
      >
        {src ? (
          <>
            <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-scrim/60 text-sm font-semibold text-contrast opacity-0 transition group-hover:opacity-100">
              Đổi ảnh
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-2 p-4 text-muted">
            <ImagePlus className="h-8 w-8" />
            <span className="text-sm font-medium text-ink-soft">Chọn ảnh</span>
            <span className="text-xs">JPG, PNG, WEBP hoặc GIF, tối đa 5MB</span>
          </span>
        )}
      </label>
      <input
        id={id}
        type="file"
        accept={TYPES.join(',')}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0] ?? null;
          e.target.value = '';
          if (!file) return;
          if (!TYPES.includes(file.type)) return onError?.('Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.');
          if (file.size > MAX_BYTES) return onError?.('Ảnh tối đa 5MB.');
          onChange(file);
        }}
      />
      {error && <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}
