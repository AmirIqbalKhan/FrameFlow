/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Upload, 
  Download, 
  Trash2, 
  RefreshCcw, 
  Settings2, 
  Image as ImageIcon,
  Check,
  ChevronRight,
  Layers,
  Layout,
  Maximize2,
  Type,
  Copyright,
  Crosshair
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type AspectRatio = '1:1' | '4:5' | '9:16' | '16:9';
type BackgroundType = 'blur' | 'solid' | 'gradient';
type WatermarkType = 'none' | 'text' | 'logo';
type WatermarkPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';

interface ImageItem {
  id: string;
  originalUrl: string;
  processedUrl: string | null;
  file: File;
  name: string;
  width: number;
  height: number;
}

const ASPECT_RATIO_VALUES: Record<AspectRatio, number> = {
  '1:1': 1,
  '4:5': 0.8,
  '9:16': 0.5625,
  '16:9': 1.777,
};

export default function App() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [backgroundType, setBackgroundType] = useState<BackgroundType>('blur');
  const [backgroundColor, setBackgroundColor] = useState('#1a1a1a');
  const [gradientColors, setGradientColors] = useState(['#4f46e5', '#9333ea']);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('4:5');
  const [padding, setPadding] = useState(60);
  const [blurAmount, setBlurAmount] = useState(40);
  const [processing, setProcessing] = useState(false);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);

  // Watermark state
  const [watermarkType, setWatermarkType] = useState<WatermarkType>('none');
  const [watermarkText, setWatermarkText] = useState('FRAMEFLOW');
  const [watermarkLogoUrl, setWatermarkLogoUrl] = useState<string | null>(null);
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.5);
  const [watermarkPosition, setWatermarkPosition] = useState<WatermarkPosition>('bottom-right');
  const [watermarkSize, setWatermarkSize] = useState(15); // Percentage of canvas width

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const processImage = useCallback(async (imageItem: ImageItem): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(imageItem.originalUrl);

        // Calculate target dimensions
        const targetLongSide = 2000;
        let canvasWidth, canvasHeight;
        const ratio = ASPECT_RATIO_VALUES[aspectRatio];

        if (ratio > 1) { // Landscape
          canvasWidth = targetLongSide;
          canvasHeight = targetLongSide / ratio;
        } else { // Portrait or Square
          canvasHeight = targetLongSide;
          canvasWidth = targetLongSide * ratio;
        }

        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        // 1. Draw Background
        if (backgroundType === 'blur') {
          const imgRatio = img.width / img.height;
          const canvasRatio = canvas.width / canvas.height;
          let drawWidth, drawHeight, offsetX = 0, offsetY = 0;

          if (imgRatio > canvasRatio) {
            drawHeight = canvas.height;
            drawWidth = canvas.height * imgRatio;
            offsetX = (canvas.width - drawWidth) / 2;
          } else {
            drawWidth = canvas.width;
            drawHeight = canvas.width / imgRatio;
            offsetY = (canvas.height - drawHeight) / 2;
          }

          ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
          ctx.filter = `blur(${blurAmount}px) brightness(0.8)`;
          ctx.drawImage(canvas, 0, 0);
          ctx.filter = 'none';

          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (backgroundType === 'solid') {
          ctx.fillStyle = backgroundColor;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (backgroundType === 'gradient') {
          const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
          gradient.addColorStop(0, gradientColors[0]);
          gradient.addColorStop(1, gradientColors[1]);
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // 2. Draw Main Image (contain with padding)
        const availableWidth = canvas.width - (padding * 2);
        const availableHeight = canvas.height - (padding * 2);
        const imgRatio = img.width / img.height;
        const regionRatio = availableWidth / availableHeight;

        let finalWidth, finalHeight;
        if (imgRatio > regionRatio) {
          finalWidth = availableWidth;
          finalHeight = availableWidth / imgRatio;
        } else {
          finalHeight = availableHeight;
          finalWidth = availableHeight * imgRatio;
        }

        const x = (canvas.width - finalWidth) / 2;
        const y = (canvas.height - finalHeight) / 2;

        ctx.shadowColor = 'rgba(0,0,0,0.3)';
        ctx.shadowBlur = 40;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 10;

        ctx.drawImage(img, x, y, finalWidth, finalHeight);
        
        // Reset shadow for watermark
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;

        // 3. Draw Watermark
        if (watermarkType !== 'none') {
          ctx.globalAlpha = watermarkOpacity;
          
          let wmX = 0, wmY = 0;
          const margin = canvas.width * 0.05;

          if (watermarkType === 'text' && watermarkText) {
            const fontSize = (canvas.width * watermarkSize) / 100;
            ctx.font = `bold ${fontSize}px Inter, sans-serif`;
            ctx.textBaseline = 'middle';
            const metrics = ctx.measureText(watermarkText);
            const wmWidth = metrics.width;
            const wmHeight = fontSize;

            if (watermarkPosition === 'top-left') { wmX = margin; wmY = margin + wmHeight/2; }
            else if (watermarkPosition === 'top-right') { wmX = canvas.width - wmWidth - margin; wmY = margin + wmHeight/2; }
            else if (watermarkPosition === 'bottom-left') { wmX = margin; wmY = canvas.height - margin - wmHeight/2; }
            else if (watermarkPosition === 'bottom-right') { wmX = canvas.width - wmWidth - margin; wmY = canvas.height - margin - wmHeight/2; }
            else if (watermarkPosition === 'center') { wmX = (canvas.width - wmWidth) / 2; wmY = canvas.height / 2; }

            ctx.fillStyle = 'white';
            ctx.fillText(watermarkText, wmX, wmY);
          } else if (watermarkType === 'logo' && watermarkLogoUrl) {
            const logoImg = await new Promise<HTMLImageElement>((resLogo) => {
              const l = new Image();
              l.crossOrigin = "anonymous";
              l.onload = () => resLogo(l);
              l.src = watermarkLogoUrl;
            });

            const logoTargetWidth = (canvas.width * watermarkSize) / 100;
            const logoRatio = logoImg.width / logoImg.height;
            const logoWidth = logoTargetWidth;
            const logoHeight = logoTargetWidth / logoRatio;

            if (watermarkPosition === 'top-left') { wmX = margin; wmY = margin; }
            else if (watermarkPosition === 'top-right') { wmX = canvas.width - logoWidth - margin; wmY = margin; }
            else if (watermarkPosition === 'bottom-left') { wmX = margin; wmY = canvas.height - logoHeight - margin; }
            else if (watermarkPosition === 'bottom-right') { wmX = canvas.width - logoWidth - margin; wmY = canvas.height - logoHeight - margin; }
            else if (watermarkPosition === 'center') { wmX = (canvas.width - logoWidth) / 2; wmY = (canvas.height - logoHeight) / 2; }

            ctx.drawImage(logoImg, wmX, wmY, logoWidth, logoHeight);
          }
          
          ctx.globalAlpha = 1.0;
        }

        resolve(canvas.toDataURL('image/jpeg', 0.92));
      };
      img.onerror = () => {
        console.error("Failed to load image for processing");
        resolve(imageItem.originalUrl);
      };
      img.src = imageItem.originalUrl;
    });
  }, [aspectRatio, backgroundType, backgroundColor, gradientColors, padding, blurAmount, watermarkType, watermarkText, watermarkLogoUrl, watermarkOpacity, watermarkPosition, watermarkSize]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList) as File[];
    const newImages: ImageItem[] = files.slice(0, 10).map((file) => {
      const url = URL.createObjectURL(file);
      return {
        id: Math.random().toString(36).substr(2, 9),
        originalUrl: url,
        processedUrl: null,
        file: file,
        name: file.name,
        width: 0,
        height: 0
      };
    });

    setImages(prev => [...prev, ...newImages].slice(0, 10));
    if (!selectedImageId && newImages.length > 0) {
      setSelectedImageId(newImages[0].id);
    }
  };

  const removeImage = (id: string) => {
    setImages(prev => {
      const filtered = prev.filter(img => img.id !== id);
      if (selectedImageId === id) {
        setSelectedImageId(filtered.length > 0 ? filtered[0].id : null);
      }
      return filtered;
    });
  };

  const applyToAll = async () => {
    if (images.length === 0) return;
    setProcessing(true);
    try {
      const updatedImages = await Promise.all(
        images.map(async (img) => {
          const processedUrl = await processImage(img);
          return { ...img, processedUrl };
        })
      );
      setImages(updatedImages);
      
      // Automatic download after processing all
      updatedImages.forEach((img, index) => {
        if (img.processedUrl) {
          setTimeout(() => {
            downloadImage(img.processedUrl!, img.name);
          }, index * 250);
        }
      });
    } catch (error) {
      console.error("Batch processing failed:", error);
    } finally {
      setProcessing(false);
    }
  };

  const downloadImage = (url: string, name: string) => {
    const link = document.createElement('a');
    link.href = url;
    // Ensure filename has valid extension and clean it up
    const fileName = name.split('.').slice(0, -1).join('.') || name;
    link.download = `frameflow-${fileName}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Re-process preview when settings change
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  
  useEffect(() => {
    const selected = images.find(img => img.id === selectedImageId);
    if (selected) {
      processImage(selected).then(setPreviewUrl).catch(err => {
        console.error("Preview processing failed:", err);
        setPreviewUrl(selected.originalUrl);
      });
    } else {
      setPreviewUrl(null);
    }
  }, [selectedImageId, images, processImage]);

  return (
    <div className="min-h-screen bg-[#0E0E0E] text-zinc-100 font-sans selection:bg-zinc-500/30 overflow-hidden">
      {/* Top Rail - Minimalist document-like utility bar */}
      <header className="h-12 border-b border-white/5 bg-[#0E0E0E]/80 backdrop-blur-xl flex items-center justify-between px-6 sticky top-0 z-50">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" />
            <span className="font-serif italic text-lg tracking-tight text-white/90">FrameFlow</span>
          </div>
          <nav className="hidden md:flex gap-6 text-[10px] uppercase tracking-[0.2em] font-medium text-white/30">
            <button className="hover:text-white transition-colors cursor-pointer">Workspace</button>
            <button className="hover:text-white transition-colors cursor-pointer">Archive</button>
            <button className="hover:text-white transition-colors cursor-pointer">Settings</button>
          </nav>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={applyToAll}
            disabled={images.length === 0 || processing}
            className="group flex items-center gap-3 px-4 h-8 bg-zinc-100 hover:bg-white disabled:opacity-20 disabled:cursor-not-allowed text-[#0E0E0E] text-[10px] uppercase tracking-[0.15em] font-bold rounded-sm transition-all active:scale-95 shadow-lg"
          >
            {processing ? <RefreshCcw className="w-3 h-3 animate-spin" /> : <Layers className="w-3 h-3" />}
            <span>Export Batch</span>
          </button>
        </div>
      </header>

      <main className="flex h-[calc(100vh-48px)] overflow-hidden">
        
        {/* Settings Column - Ruled, low-noise list */}
        <aside className="w-[340px] border-r border-white/5 p-8 flex flex-col gap-10 bg-[#0E0E0E] overflow-y-auto scrollbar-hide">
          <section className="space-y-10">
            {/* Aspect Ratio Section */}
            <div className="space-y-4">
              <label className="text-[10px] uppercase tracking-[0.25em] text-white/20 font-bold block">01 / Frame Geometry</label>
              <div className="grid grid-cols-2 gap-px bg-white/5 border border-white/5">
                {(['1:1', '4:5', '9:16', '16:9'] as AspectRatio[]).map((ratio) => (
                  <button
                    key={ratio}
                    onClick={() => setAspectRatio(ratio)}
                    className={`p-4 flex flex-col items-center justify-center gap-3 transition-all ${
                      aspectRatio === ratio 
                      ? 'bg-white/5 text-white' 
                      : 'bg-[#0E0E0E] text-white/20 hover:text-white/40'
                    }`}
                  >
                    <div className={`border rounded-[1px] transition-colors ${
                      aspectRatio === ratio ? 'border-indigo-500' : 'border-current'
                    }`} style={{
                      width: ratio === '16:9' ? '28px' : ratio === '9:16' ? '14px' : '20px',
                      height: ratio === '16:9' ? '16px' : ratio === '9:16' ? '28px' : '20px',
                    }} />
                    <span className="text-[9px] uppercase tracking-widest font-mono">{ratio}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Background Style Section */}
            <div className="space-y-4">
              <label className="text-[10px] uppercase tracking-[0.25em] text-white/20 font-bold block">02 / Surface Tone</label>
              <div className="space-y-6">
                <div className="flex gap-px bg-white/5 border border-white/5">
                  {(['blur', 'solid', 'gradient'] as BackgroundType[]).map((type) => (
                    <button
                      key={type}
                      onClick={() => setBackgroundType(type)}
                      className={`flex-1 py-3 text-[9px] uppercase tracking-widest font-bold transition-all ${
                        backgroundType === type 
                        ? 'bg-white/5 text-white' 
                        : 'bg-[#0E0E0E] text-white/20 hover:text-white/40'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                <div className="space-y-4">
                  {backgroundType === 'blur' && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] tracking-widest text-white/30 font-mono">
                        <span>GAUSSIAN RADIUS</span>
                        <span>{blurAmount}PX</span>
                      </div>
                      <input 
                        type="range" min="0" max="100" value={blurAmount} 
                        onChange={(e) => setBlurAmount(Number(e.target.value))}
                        className="w-full h-px bg-white/10 appearance-none cursor-pointer accent-white"
                      />
                    </div>
                  )}

                  {backgroundType === 'solid' && (
                    <div className="flex items-center justify-between group">
                      <span className="text-[10px] tracking-widest text-white/30 font-mono">HEX CODE</span>
                      <div className="flex items-center gap-3">
                        <input 
                          type="text" value={backgroundColor} 
                          onChange={(e) => setBackgroundColor(e.target.value)}
                          className="w-20 bg-transparent border-0 text-[10px] font-mono text-zinc-300 text-right focus:ring-0 p-0"
                        />
                        <div className="w-4 h-4 rounded-full ring-1 ring-white/10" style={{ backgroundColor }} />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] tracking-widest text-white/30 font-mono">
                      <span>IMAGE MAGNIFICATION</span>
                      <span>{Math.round((1 - padding/1000) * 100)}%</span>
                    </div>
                    <input 
                      type="range" min="0" max="400" value={padding} 
                      onChange={(e) => setPadding(Number(e.target.value))}
                      className="w-full h-px bg-white/10 appearance-none cursor-pointer accent-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Watermark Section */}
            <div className="space-y-4 pt-4 border-t border-white/5">
              <label className="text-[10px] uppercase tracking-[0.25em] text-white/20 font-bold block">03 / Identity</label>
              <div className="space-y-6">
                <div className="flex gap-px bg-white/5 border border-white/5">
                  {(['none', 'text', 'logo'] as WatermarkType[]).map((type) => (
                    <button
                      key={type}
                      onClick={() => setWatermarkType(type)}
                      className={`flex-1 py-3 text-[9px] uppercase tracking-widest font-bold transition-all ${
                        watermarkType === type 
                        ? 'bg-white/5 text-white' 
                        : 'bg-[#0E0E0E] text-white/20 hover:text-white/40'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                {watermarkType === 'text' && (
                  <input 
                    type="text" 
                    value={watermarkText} 
                    onChange={(e) => setWatermarkText(e.target.value)}
                    placeholder="ENTER SIGNATURE"
                    className="w-full bg-transparent border-b border-white/10 text-[10px] uppercase tracking-[0.2em] font-bold text-zinc-300 focus:border-white transition-colors p-2 outline-none"
                  />
                )}

                {watermarkType !== 'none' && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] tracking-widest text-white/30 font-mono uppercase">Opacity</span>
                      <input 
                        type="range" min="0" max="1" step="0.05" value={watermarkOpacity} 
                        onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                        className="w-32 h-px bg-white/10 appearance-none cursor-pointer accent-white"
                      />
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] tracking-widest text-white/30 font-mono uppercase">Position</span>
                      <div className="flex gap-1">
                        {(['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'] as WatermarkPosition[]).map((pos) => (
                          <button
                            key={pos}
                            onClick={() => setWatermarkPosition(pos)}
                            className={`w-5 h-5 rounded-sm flex items-center justify-center transition-all ${
                              watermarkPosition === pos ? 'bg-white text-black' : 'text-white/20 hover:text-white/40 border border-white/5'
                            }`}
                          >
                            <Crosshair className="w-2.5 h-2.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="mt-auto pt-8">
            <div className="p-6 border border-white/5 bg-white/[0.02]">
              <p className="text-[9px] uppercase tracking-[0.3em] text-white/40 leading-relaxed italic font-serif">
                Batch processing active for {images.length || 0} items.
              </p>
            </div>
          </section>
        </aside>

        {/* Workspace - Centered Stage with framed media */}
        <section className="flex-1 relative flex items-center justify-center p-16 bg-[#0E0E0E] canvas-grid">
          <AnimatePresence mode="wait">
            {previewUrl ? (
              <motion.div 
                key={selectedImageId + aspectRatio + backgroundType + padding}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6 }}
                className="relative z-10"
              >
                <div className="relative group">
                  <img 
                    src={previewUrl} 
                    alt="Preview" 
                    className="max-h-[75vh] w-auto h-auto shadow-[0_40px_100px_-20px_rgba(0,0,0,0.8)] border border-white/5"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-x-0 -bottom-12 flex items-center justify-between px-2 opacity-0 group-hover:opacity-100 transition-all duration-500 translate-y-2 group-hover:translate-y-0">
                    <span className="text-[9px] tracking-widest text-white/40 font-mono">PLATE_REF_{selectedImageId?.toUpperCase()}</span>
                    <button 
                      onClick={() => {
                        const img = images.find(i => i.id === selectedImageId);
                        if (img) downloadImage(previewUrl, img.name);
                      }}
                      className="text-[9px] uppercase tracking-[0.2em] font-bold text-white/60 hover:text-white flex items-center gap-2 transition-colors"
                    >
                      <Download className="w-3 h-3" /> Save Individual
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="text-center space-y-8 z-10">
                <div className="space-y-4">
                  <h2 className="text-4xl font-serif italic text-white/90">Curate your canvas.</h2>
                  <p className="text-xs text-white/30 tracking-[0.1em] font-medium max-w-[280px] mx-auto leading-relaxed uppercase">
                    Upload screen captures or photography to begin batch calibration.
                  </p>
                </div>
                <label className="inline-flex items-center gap-3 px-8 h-10 border border-white/10 hover:border-white transition-all cursor-pointer text-[10px] uppercase tracking-[0.3em] font-bold text-white/60 hover:text-white">
                  Add Objects
                  <input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
            )}
          </AnimatePresence>

          {/* Film Strip - Clean numbering */}
          <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex items-center gap-px bg-white/5 p-1 border border-white/5">
            {images.map((img, idx) => (
              <button 
                key={img.id}
                onClick={() => setSelectedImageId(img.id)}
                className={`w-10 h-10 flex items-center justify-center text-[9px] font-mono transition-all ${
                  selectedImageId === img.id ? 'bg-white text-black' : 'bg-[#0E0E0E] text-white/20 hover:text-white/40'
                }`}
              >
                {String(idx + 1).padStart(2, '0')}
              </button>
            ))}
            {images.length < 10 && (
              <label className="w-10 h-10 bg-[#0E0E0E] flex items-center justify-center text-xs text-white/20 hover:text-white/60 cursor-pointer transition-colors border-l border-white/5">
                +
                <input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
            )}
          </div>
        </section>
      </main>

      {/* Grid Pattern */}
      <style>{`
        .canvas-grid {
          background-image: radial-gradient(circle at 1px 1px, rgba(255,255,255,0.02) 1px, transparent 0);
          background-size: 40px 40px;
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 2px;
          height: 12px;
          background: white;
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}
