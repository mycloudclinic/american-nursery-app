'use client';

import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Upload, Image as ImageIcon, Video, File as FileIcon, 
  X, Loader2, Eye, Download, Trash2 
} from 'lucide-react';

interface Attachment {
  url: string;
  publicId: string;
  type: 'image' | 'video' | 'file';
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: string;
  uploadedAt: string;
  attachmentType: 'assignment' | 'completion';
}

interface TaskAttachmentsProps {
  taskId?: string;
  attachments?: Attachment[];
  attachmentType: 'assignment' | 'completion';
  onUploadComplete?: (attachments: Attachment[]) => void;
  readOnly?: boolean;
}

/**
 * Task Attachments Component
 * 
 * Upload and display photos, videos, and files for tasks
 * Features: Drag & drop, preview, delete, download
 */

export function TaskAttachments({ 
  taskId, 
  attachments = [], 
  attachmentType,
  onUploadComplete,
  readOnly = false 
}: TaskAttachmentsProps) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);

  const handleFileSelect = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);
    
    // Create preview URLs for images/videos
    const urls = fileArray.map(file => {
      if (file.type.startsWith('image/') || file.type.startsWith('video/')) {
        return URL.createObjectURL(file);
      }
      return '';
    });

    setSelectedFiles(prev => [...prev, ...fileArray]);
    setPreviewUrls(prev => [...prev, ...urls]);
  };

  const removeSelectedFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    setPreviewUrls(prev => {
      const newUrls = prev.filter((_, i) => i !== index);
      // Revoke the URL to free memory
      if (prev[index]) URL.revokeObjectURL(prev[index]);
      return newUrls;
    });
  };

  const handleUpload = async () => {
    if (!taskId || selectedFiles.length === 0) return;

    setUploading(true);

    try {
      const formData = new FormData();
      selectedFiles.forEach(file => {
        formData.append('files', file);
      });
      formData.append('type', attachmentType);

      const response = await fetch(`/api/staff/tasks/${taskId}/attachments`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Failed to upload files');
      }

      const data = await response.json();
      
      // Clear selected files
      setSelectedFiles([]);
      previewUrls.forEach(url => url && URL.revokeObjectURL(url));
      setPreviewUrls([]);

      if (onUploadComplete) {
        onUploadComplete(data.attachments);
      }
    } catch (error) {
      console.error('Error uploading files:', error);
      alert('Failed to upload files');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFileSelect(e.dataTransfer.files);
  };

  const getFileIcon = (type: string, mimeType: string) => {
    if (type === 'image') return <ImageIcon className="h-4 w-4" />;
    if (type === 'video') return <Video className="h-4 w-4" />;
    return <FileIcon className="h-4 w-4" />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="space-y-4">
      {/* Upload Area */}
      {!readOnly && (
        <Card>
          <CardContent className="p-4">
            <div
              className={`
                border-2 border-dashed rounded-lg p-8 text-center transition-colors
                ${dragOver ? 'border-primary bg-primary/5' : 'border-gray-300 hover:border-gray-400'}
              `}
              onDrop={handleDrop}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
            >
              <Upload className="h-8 w-8 text-gray-400 mx-auto mb-3" />
              <p className="text-sm font-medium mb-2">
                Drag and drop files here
              </p>
              <p className="text-xs text-muted-foreground mb-4">
                Photos, videos, PDFs, and documents
              </p>
              
              <div className="flex items-center justify-center gap-2">
                <Input
                  type="file"
                  multiple
                  accept="image/*,video/*,.pdf,.doc,.docx,.txt,.csv,.xlsx"
                  onChange={(e) => handleFileSelect(e.target.files)}
                  className="hidden"
                  id={`file-upload-${attachmentType}`}
                  disabled={uploading}
                />
                <Label htmlFor={`file-upload-${attachmentType}`}>
                  <Button variant="outline" size="sm" disabled={uploading} asChild>
                    <span>Choose Files</span>
                  </Button>
                </Label>
              </div>
            </div>

            {/* Selected Files Preview */}
            {selectedFiles.length > 0 && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">
                    {selectedFiles.length} file{selectedFiles.length !== 1 ? 's' : ''} selected
                  </p>
                  <Button
                    onClick={handleUpload}
                    disabled={uploading}
                    size="sm"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4 mr-2" />
                        Upload {selectedFiles.length}
                      </>
                    )}
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {selectedFiles.map((file, idx) => (
                    <div key={idx} className="border rounded-lg p-2 flex items-center gap-2">
                      {/* Preview for images/videos */}
                      {file.type.startsWith('image/') && previewUrls[idx] && (
                        <img
                          src={previewUrls[idx]}
                          alt={file.name}
                          className="h-12 w-12 object-cover rounded"
                        />
                      )}
                      {file.type.startsWith('video/') && previewUrls[idx] && (
                        <video
                          src={previewUrls[idx]}
                          className="h-12 w-12 object-cover rounded"
                        />
                      )}
                      {!file.type.startsWith('image/') && !file.type.startsWith('video/') && (
                        <div className="h-12 w-12 bg-gray-100 rounded flex items-center justify-center">
                          <FileIcon className="h-6 w-6 text-gray-400" />
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatFileSize(file.size)}
                        </p>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => removeSelectedFile(idx)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Existing Attachments Gallery */}
      {attachments.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold mb-3">
            Attachments ({attachments.length})
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {attachments.map((attachment, idx) => (
              <Card key={idx} className="overflow-hidden">
                <CardContent className="p-0">
                  {/* Media Preview */}
                  {attachment.type === 'image' && (
                    <div className="aspect-square bg-gray-100 relative group">
                      <img
                        src={attachment.url}
                        alt={attachment.fileName}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <a
                          href={attachment.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button variant="secondary" size="icon" className="h-8 w-8">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </a>
                        <a href={attachment.url} download>
                          <Button variant="secondary" size="icon" className="h-8 w-8">
                            <Download className="h-4 w-4" />
                          </Button>
                        </a>
                      </div>
                    </div>
                  )}

                  {attachment.type === 'video' && (
                    <div className="aspect-square bg-gray-100">
                      <video
                        src={attachment.url}
                        controls
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  {attachment.type === 'file' && (
                    <div className="aspect-square bg-gray-50 flex flex-col items-center justify-center p-4">
                      <FileIcon className="h-12 w-12 text-gray-400 mb-2" />
                      <p className="text-xs font-medium text-center truncate w-full">
                        {attachment.fileName}
                      </p>
                      <a href={attachment.url} download className="mt-2">
                        <Button variant="outline" size="sm">
                          <Download className="h-3 w-3 mr-1" />
                          Download
                        </Button>
                      </a>
                    </div>
                  )}

                  {/* File Info */}
                  <div className="p-2 border-t">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        {getFileIcon(attachment.type, attachment.mimeType)}
                        <span className="text-xs text-muted-foreground">
                          {formatFileSize(attachment.fileSize)}
                        </span>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {attachment.attachmentType === 'assignment' ? 'Initial' : 'Completion'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(attachment.uploadedAt).toLocaleDateString()}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {attachments.length === 0 && readOnly && (
        <div className="text-center py-8 text-muted-foreground">
          <FileIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No attachments</p>
        </div>
      )}
    </div>
  );
}

