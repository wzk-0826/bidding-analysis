import { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from 'sonner';

interface FileUploadProps {
  onUpload: (files: { fileName: string; bidderName: string; fileBase64: string }[]) => Promise<void>;
  isUploading: boolean;
}

interface PendingFile {
  file: File;
  bidderName: string;
}

export function FileUpload({ onUpload, isUploading }: FileUploadProps) {
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = Array.from(e.dataTransfer.files).filter(
      file => file.name.endsWith('.xlsx') || file.name.endsWith('.xls')
    );
    
    if (files.length === 0) {
      toast.error('请上传Excel文件（.xlsx或.xls格式）');
      return;
    }
    
    const newPendingFiles = files.map(file => ({
      file,
      bidderName: file.name.replace(/\.(xlsx|xls)$/i, ''),
    }));
    
    setPendingFiles(prev => [...prev, ...newPendingFiles]);
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter(
      file => file.name.endsWith('.xlsx') || file.name.endsWith('.xls')
    );
    
    if (files.length === 0) {
      toast.error('请上传Excel文件（.xlsx或.xls格式）');
      return;
    }
    
    const newPendingFiles = files.map(file => ({
      file,
      bidderName: file.name.replace(/\.(xlsx|xls)$/i, ''),
    }));
    
    setPendingFiles(prev => [...prev, ...newPendingFiles]);
    e.target.value = '';
  }, []);

  const updateBidderName = useCallback((index: number, name: string) => {
    setPendingFiles(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], bidderName: name };
      return updated;
    });
  }, []);

  const removeFile = useCallback((index: number) => {
    setPendingFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleUpload = useCallback(async () => {
    if (pendingFiles.length === 0) {
      toast.error('请先选择文件');
      return;
    }
    
    const uploadData = await Promise.all(
      pendingFiles.map(async ({ file, bidderName }) => {
        const buffer = await file.arrayBuffer();
        const base64 = btoa(
          new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
        );
        return {
          fileName: file.name,
          bidderName,
          fileBase64: base64,
        };
      })
    );
    
    await onUpload(uploadData);
    setPendingFiles([]);
  }, [pendingFiles, onUpload]);

  return (
    <div className="space-y-6">
      {/* 拖拽上传区域 */}
      <div
        className={`relative border-2 border-dashed rounded-xl p-8 transition-all duration-200 ${
          isDragging
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/50 hover:bg-muted/30'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          type="file"
          accept=".xlsx,.xls"
          multiple
          onChange={handleFileSelect}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <div className="flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Upload className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-2">拖拽文件到此处上传</h3>
          <p className="text-muted-foreground text-sm mb-4">
            支持同时上传多个投标单位的Excel文件（.xlsx或.xls格式）
          </p>
          <Button variant="outline" size="sm">
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            选择文件
          </Button>
        </div>
      </div>

      {/* 待上传文件列表 */}
      {pendingFiles.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-semibold">待上传文件 ({pendingFiles.length})</h4>
              <Button
                onClick={handleUpload}
                disabled={isUploading}
                size="sm"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    上传中...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-2" />
                    开始上传
                  </>
                )}
              </Button>
            </div>
            <div className="space-y-3">
              {pendingFiles.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-4 p-3 bg-muted/30 rounded-lg"
                >
                  <FileSpreadsheet className="w-8 h-8 text-green-600 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-muted-foreground truncate mb-1">
                      {item.file.name}
                    </p>
                    <div className="flex items-center gap-2">
                      <Label className="text-xs whitespace-nowrap">投标单位名称:</Label>
                      <Input
                        value={item.bidderName}
                        onChange={(e) => updateBidderName(index, e.target.value)}
                        className="h-7 text-sm"
                        placeholder="请输入投标单位名称"
                      />
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="flex-shrink-0"
                    onClick={() => removeFile(index)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
