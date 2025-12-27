import React, { useEffect, useRef } from 'react';
import { Point } from '../types';

interface LeafCanvasProps {
  imageUrl: string | null;
  contour: Point[];
  width?: number;
  height?: number;
}

export const LeafCanvas: React.FC<LeafCanvasProps> = ({
  imageUrl,
  contour,
  width = 800,
  height = 600,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw image if available
    if (imageUrl) {
      const img = new Image();
      img.onload = () => {
        // Calculate scaling to fit canvas while maintaining aspect ratio
        const imgAspect = img.width / img.height;
        const canvasAspect = width / height;
        
        let drawWidth = width;
        let drawHeight = height;
        let offsetX = 0;
        let offsetY = 0;

        if (imgAspect > canvasAspect) {
          // Image is wider
          drawHeight = width / imgAspect;
          offsetY = (height - drawHeight) / 2;
        } else {
          // Image is taller
          drawWidth = height * imgAspect;
          offsetX = (width - drawWidth) / 2;
        }

        ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

        // Draw contour overlay
        if (contour.length > 0) {
          ctx.strokeStyle = '#00ff00';
          ctx.lineWidth = 2;
          ctx.beginPath();
          
          const scaleX = drawWidth / img.width;
          const scaleY = drawHeight / img.height;
          
          ctx.moveTo(
            offsetX + contour[0].x * scaleX,
            offsetY + contour[0].y * scaleY
          );
          
          for (let i = 1; i < contour.length; i++) {
            ctx.lineTo(
              offsetX + contour[i].x * scaleX,
              offsetY + contour[i].y * scaleY
            );
          }
          
          ctx.stroke();
        }
      };
      img.src = imageUrl;
    } else if (contour.length > 0) {
      // Draw only contour if no image
      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(contour[0].x, contour[0].y);
      for (let i = 1; i < contour.length; i++) {
        ctx.lineTo(contour[i].x, contour[i].y);
      }
      ctx.stroke();
    }
  }, [imageUrl, contour, width, height]);

  return (
    <div style={{ textAlign: 'center', margin: '20px 0' }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{
          border: '1px solid #ddd',
          borderRadius: '8px',
          maxWidth: '100%',
          height: 'auto',
        }}
      />
    </div>
  );
};

