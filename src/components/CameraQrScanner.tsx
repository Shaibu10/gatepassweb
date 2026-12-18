import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  Flashlight,
  ImagePlus,
  Maximize2,
  Minimize2,
  Pause,
  Play,
} from 'lucide-react';
import { decodeQrFromImageFile } from '../utils/imageUtils';

interface CameraQrScannerProps {
  onQrDecoded: (rawText: string, fromLiveCamera: boolean) => void;
  onPhotoScanError: (message: string) => void;
}

export const CameraQrScanner: React.FC<CameraQrScannerProps> = ({
  onQrDecoded,
  onPhotoScanError,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [cameraPaused, setCameraPaused] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isDecodingPhoto, setIsDecodingPhoto] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setTorchSupported(false);
    setTorchEnabled(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is unavailable in this browser. Use "Scan Sticker Photo" or manual lookup.');
      setCameraEnabled(false);
      return;
    }

    try {
      stopStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraEnabled(true);
      setCameraPaused(false);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
        const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
        setTorchSupported(Boolean(caps.torch));
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      setCameraEnabled(false);
      setCameraError(
        'Camera permission denied or no camera detected. You can still scan a sticker photo or search manually.',
      );
    }
  }, [stopStream]);

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, [stopStream]);

  useEffect(() => {
    if (videoRef.current && streamRef.current && cameraEnabled) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => undefined);
    }
  }, [cameraEnabled]);

  // Continuous QR frame scanning loop
  useEffect(() => {
    if (!cameraEnabled || cameraPaused) return;
    let rafId = 0;
    let lastCheck = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (now - lastCheck < 160) return;
      lastCheck = now;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || video.videoWidth === 0) return;

      const targetW = Math.min(720, video.videoWidth);
      const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, targetW, targetH);
      const imageData = ctx.getImageData(0, 0, targetW, targetH);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });
      if (code && code.data.trim()) {
        onQrDecoded(code.data.trim(), true);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [cameraEnabled, cameraPaused, onQrDecoded]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const next = !torchEnabled;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchEnabled(next);
    } catch {
      // Ignore if device rejects torch constraint
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsDecodingPhoto(true);
    try {
      const decoded = await decodeQrFromImageFile(file);
      onQrDecoded(decoded, false);
    } catch (err) {
      onPhotoScanError(err instanceof Error ? err.message : 'No QR code detected in the selected photo.');
    } finally {
      setIsDecodingPhoto(false);
    }
  };

  return (
    <div className="rounded-2xl overflow-hidden border border-[#C2CCC4] dark:border-[#3A483F] bg-[#0B120E]">
      <div
        className={`relative w-full transition-[height] duration-200 ${
          isExpanded ? 'h-[360px]' : 'h-[236px]'
        } bg-[#0B120E] flex items-center justify-center overflow-hidden`}
      >
        {cameraEnabled && !cameraError ? (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Reticle overlay */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-xl border border-white/25 shadow-[0_0_0_9999px_rgba(0,0,0,0.36)]">
                <span className="absolute -top-0.5 -left-0.5 w-7 h-7 border-t-[3px] border-l-[3px] border-[#F5C344] rounded-tl-md" />
                <span className="absolute -top-0.5 -right-0.5 w-7 h-7 border-t-[3px] border-r-[3px] border-[#F5C344] rounded-tr-md" />
                <span className="absolute -bottom-0.5 -left-0.5 w-7 h-7 border-b-[3px] border-l-[3px] border-[#F5C344] rounded-bl-md" />
                <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 border-b-[3px] border-r-[3px] border-[#F5C344] rounded-br-md" />
                {!cameraPaused && (
                  <div className="absolute left-3 right-3 h-0.5 bg-[#8BE8AD] rounded-full animate-scan-beam" />
                )}
              </div>
            </div>

            {cameraPaused && (
              <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-white gap-2">
                <CameraOff className="w-8 h-8 text-white/80" />
                <span className="text-xs font-semibold">Scanner Paused</span>
              </div>
            )}

            {/* Top-right camera controls */}
            <div className="absolute top-3 right-3 flex items-center gap-2">
              {torchSupported && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  title={torchEnabled ? 'Turn off flash' : 'Turn on flash'}
                  className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Flashlight className={`w-4 h-4 ${torchEnabled ? 'text-[#F5C344]' : 'text-white'}`} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                title={isExpanded ? 'Shrink scanner view' : 'Expand scanner view'}
                className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </>
        ) : (
          <div className="px-6 py-5 text-center flex flex-col items-center justify-center gap-3 max-w-md">
            <div className="w-12 h-12 rounded-2xl bg-[#152019] border border-[#3A483F] flex items-center justify-center text-[#8BE8AD]">
              <Camera className="w-6 h-6" />
            </div>
            <p className="text-sm text-white/90 leading-relaxed">
              {cameraError || 'Enable your webcam or device camera to scan vehicle QR stickers in real time.'}
            </p>
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B4C2A] hover:bg-[#168A47] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              {cameraError ? 'Retry Camera' : 'Enable Camera Scanner'}
            </button>
          </div>
        )}
      </div>

      {/* Bottom Scanner Action Bar */}
      <div className="bg-[#E5EBE3] dark:bg-[#1E2B23] px-3.5 py-2.5 flex items-center justify-between gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={isDecodingPhoto}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#727F75]/40 bg-white/80 dark:bg-[#152019] hover:bg-white dark:hover:bg-[#1E2B23] text-xs font-semibold text-[#151D17] dark:text-[#E2EAE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <ImagePlus className="w-4 h-4 text-[#0B4C2A] dark:text-[#7ADBA0]" />
          {isDecodingPhoto ? 'Scanning Photo...' : 'Scan Sticker Photo'}
        </button>

        {cameraEnabled && !cameraError && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCameraPaused((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B4C2A] hover:bg-[#083B20] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {cameraPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {cameraPaused ? 'Resume Camera' : 'Pause Camera'}
            </button>
            <button
              type="button"
              onClick={() => {
                stopStream();
                setCameraEnabled(false);
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#727F75]/40 text-xs font-semibold text-[#424E45] dark:text-[#B8C4BB] hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Stop
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
