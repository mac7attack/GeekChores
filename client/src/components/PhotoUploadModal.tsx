import { useRef, useState } from 'react';
import { Camera, CheckCircle2, ImagePlus, Upload, X } from 'lucide-react';
import type { ChoreDTO } from '../../../shared/types';
import { compressImageFile } from '../api';

interface PhotoUploadModalProps {
  chore: ChoreDTO;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (file: File | null, note: string) => Promise<void>;
}

export function PhotoUploadModal({
  chore,
  submitting,
  onClose,
  onSubmit,
}: PhotoUploadModalProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [compressing, setCompressing] = useState(false);

  const handleFilePick = async (picked?: File) => {
    if (!picked) return;
    setCompressing(true);
    try {
      const optimized = await compressImageFile(picked);
      setFile(optimized);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(optimized));
    } finally {
      setCompressing(false);
    }
  };

  const photoRequired = chore.approvalMode === 'photo';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="hud-card relative w-full max-w-md p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 className="text-lg font-bold text-white">{chore.title}</h3>
        {chore.subtitle && <p className="text-sm text-sky-300">{chore.subtitle}</p>}

        <p className="mt-2 text-sm text-slate-300">
          {photoRequired
            ? 'Snap a photo with your tablet camera (or choose one) to verify mission completion!'
            : 'Ready to submit this mission to Command for approval?'}
        </p>

        {/* Hidden Camera & Gallery inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => void handleFilePick(e.target.files?.[0])}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void handleFilePick(e.target.files?.[0])}
        />

        <div className="mt-4">
          {previewUrl ? (
            <div className="relative overflow-hidden rounded-xl border border-sky-400/40 bg-space-950">
              <img
                src={previewUrl}
                alt="Chore proof preview"
                className="max-h-60 w-full object-contain"
              />
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setPreviewUrl(null);
                }}
                className="absolute right-2 top-2 rounded-lg bg-slate-950/80 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-600"
              >
                Retake
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sky-400/50 bg-sky-500/10 p-5 text-sky-200 transition hover:bg-sky-500/20 active:scale-[0.98]"
              >
                <Camera className="h-8 w-8 text-sky-400" />
                <span className="text-sm font-bold">Take Photo</span>
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-800/50 p-5 text-slate-200 transition hover:border-sky-400/40 hover:bg-slate-800 active:scale-[0.98]"
              >
                <ImagePlus className="h-8 w-8 text-indigo-400" />
                <span className="text-sm font-bold">Upload Image</span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-4">
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Mission Note (Optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="All clean and shiny!"
            className="hud-input"
            maxLength={250}
          />
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="hud-btn-ghost">
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting || compressing || (photoRequired && !file)}
            onClick={() => void onSubmit(file, note)}
            className="hud-btn-primary"
          >
            {submitting || compressing ? (
              <>
                <Upload className="h-4 w-4 animate-bounce" />
                Sending...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Submit Mission
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
