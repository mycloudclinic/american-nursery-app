'use client';

import React, { useCallback, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Camera, Upload, X, FileImage, Loader2 } from 'lucide-react';

interface InvoiceUploaderProps {
  onImagesReady: (base64Images: string[]) => void;
  isAnalyzing: boolean;
}

/**
 * Drag-and-drop / camera / file picker for invoice images.
 * Sends raw base64 to the server — server handles format conversion.
 */
export function InvoiceUploader({ onImagesReady, isAnalyzing }: InvoiceUploaderProps) {
  const [previews, setPreviews] = useState<{ dataUrl: string; name: string }[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const justDroppedRef = useRef(false);

  // Read file as base64 data URL — no conversion, just raw bytes
  const fileToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter(
      (f) => f.type.startsWith('image/') || /\.(heic|heif|jpg|jpeg|png|gif|webp|bmp|tiff?)$/i.test(f.name),
    );
    if (!imageFiles.length) return;

    const newPreviews: { dataUrl: string; name: string }[] = [];
    for (const file of imageFiles) {
      const dataUrl = await fileToDataUrl(file);
      newPreviews.push({ dataUrl, name: file.name });
    }
    setPreviews((prev) => [...prev, ...newPreviews]);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOver(false);
      justDroppedRef.current = true;
      setTimeout(() => { justDroppedRef.current = false; }, 300);
      if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
    },
    [handleFiles],
  );

  const handleDropZoneClick = () => {
    if (justDroppedRef.current) return;
    fileInputRef.current?.click();
  };

  const removeImage = (index: number) => {
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAnalyze = () => {
    if (previews.length) onImagesReady(previews.map((p) => p.dataUrl));
  };

  // HEIC files won't render in Chrome, so we show a placeholder for those
  const isPreviewable = (name: string) => !/\.(heic|heif|tiff?)$/i.test(name);

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <Card
        className={`border-2 border-dashed transition-colors cursor-pointer ${
          dragOver ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={handleDropZoneClick}
      >
        <CardContent className="flex flex-col items-center justify-center py-12 gap-3">
          <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
            <FileImage className="h-7 w-7 text-primary" />
          </div>
          <div className="text-center">
            <p className="font-medium">Drop invoice images here</p>
            <p className="text-sm text-muted-foreground">
              JPEG, PNG, WEBP, or HEIC — any format works
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Hidden file inputs — accept all image types, server converts */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        className="hidden"
        onChange={(e) => { if (e.target.files) handleFiles(e.target.files); e.target.value = ''; }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => { if (e.target.files) handleFiles(e.target.files); e.target.value = ''; }}
      />

      {/* Action buttons */}
      <div className="flex gap-3">
        <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isAnalyzing}>
          <Upload className="h-4 w-4 mr-2" />
          Browse Files
        </Button>
        <Button variant="outline" size="sm" onClick={() => cameraInputRef.current?.click()} disabled={isAnalyzing}>
          <Camera className="h-4 w-4 mr-2" />
          Take Photo
        </Button>
      </div>

      {/* Image previews */}
      {previews.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">{previews.length} image{previews.length > 1 ? 's' : ''} selected</p>
            <Button variant="ghost" size="sm" onClick={() => setPreviews([])} disabled={isAnalyzing}>
              Clear all
            </Button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {previews.map((p, i) => (
              <div key={i} className="relative group aspect-[3/4] rounded-lg overflow-hidden border bg-muted">
                {isPreviewable(p.name) ? (
                  <img src={p.dataUrl} alt={`Invoice ${i + 1}`} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-3">
                    <FileImage className="h-10 w-10 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground text-center truncate w-full">{p.name}</p>
                  </div>
                )}
                {!isAnalyzing && (
                  <button
                    onClick={(e) => { e.stopPropagation(); removeImage(i); }}
                    className="absolute top-1.5 right-1.5 w-6 h-6 bg-black/60 hover:bg-black/80 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <Button onClick={handleAnalyze} disabled={isAnalyzing} className="w-full">
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Analyzing Invoice{previews.length > 1 ? 's' : ''}...
              </>
            ) : (
              <>
                <FileImage className="h-4 w-4 mr-2" />
                Extract Data ({previews.length} image{previews.length > 1 ? 's' : ''})
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
