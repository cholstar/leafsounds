import { EdgeDetectionResult } from '../types';

/**
 * Convert image to grayscale
 */
function grayscale(imageData: ImageData): Uint8ClampedArray {
  const data = imageData.data;
  const gray = new Uint8ClampedArray(imageData.width * imageData.height);
  
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // Use luminance formula
    gray[i / 4] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  
  return gray;
}

/**
 * Apply Gaussian blur to reduce noise
 */
function gaussianBlur(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number = 1
): Uint8ClampedArray {
  const kernel = [1, 2, 1, 2, 4, 2, 1, 2, 1];
  const kernelSum = 16;
  const result = new Uint8ClampedArray(data.length);
  
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let sum = 0;
      let idx = 0;
      
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const px = x + kx;
          const py = y + ky;
          sum += data[py * width + px] * kernel[idx++];
        }
      }
      
      result[y * width + x] = Math.round(sum / kernelSum);
    }
  }
  
  return result;
}

/**
 * Calculate gradient using Sobel operator
 */
function sobel(
  data: Uint8ClampedArray,
  width: number,
  height: number
): { magnitude: Uint8ClampedArray; direction: Float32Array } {
  const sobelX = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
  const sobelY = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
  
  const magnitude = new Uint8ClampedArray(data.length);
  const direction = new Float32Array(data.length);
  
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let gx = 0;
      let gy = 0;
      let idx = 0;
      
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const px = x + kx;
          const py = y + ky;
          const pixel = data[py * width + px];
          gx += pixel * sobelX[idx];
          gy += pixel * sobelY[idx];
          idx++;
        }
      }
      
      const mag = Math.sqrt(gx * gx + gy * gy);
      magnitude[y * width + x] = Math.min(255, mag);
      direction[y * width + x] = Math.atan2(gy, gx);
    }
  }
  
  return { magnitude, direction };
}

/**
 * Non-maximum suppression for edge thinning
 */
function nonMaxSuppression(
  magnitude: Uint8ClampedArray,
  direction: Float32Array,
  width: number,
  height: number
): Uint8ClampedArray {
  const result = new Uint8ClampedArray(magnitude.length);
  
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const angle = direction[idx];
      const mag = magnitude[idx];
      
      // Determine neighbors based on gradient direction
      let neighbor1: number;
      let neighbor2: number;
      
      // Normalize angle to 0-180 degrees
      const normalizedAngle = ((angle * 180) / Math.PI + 180) % 180;
      
      if (normalizedAngle < 22.5 || normalizedAngle >= 157.5) {
        // Horizontal
        neighbor1 = magnitude[y * width + (x - 1)];
        neighbor2 = magnitude[y * width + (x + 1)];
      } else if (normalizedAngle >= 22.5 && normalizedAngle < 67.5) {
        // Diagonal 1
        neighbor1 = magnitude[(y - 1) * width + (x + 1)];
        neighbor2 = magnitude[(y + 1) * width + (x - 1)];
      } else if (normalizedAngle >= 67.5 && normalizedAngle < 112.5) {
        // Vertical
        neighbor1 = magnitude[(y - 1) * width + x];
        neighbor2 = magnitude[(y + 1) * width + x];
      } else {
        // Diagonal 2
        neighbor1 = magnitude[(y - 1) * width + (x - 1)];
        neighbor2 = magnitude[(y + 1) * width + (x + 1)];
      }
      
      if (mag >= neighbor1 && mag >= neighbor2) {
        result[idx] = mag;
      } else {
        result[idx] = 0;
      }
    }
  }
  
  return result;
}

/**
 * Double threshold and edge tracking
 */
function doubleThreshold(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  lowThreshold: number = 50,
  highThreshold: number = 150
): Uint8ClampedArray {
  const result = new Uint8ClampedArray(data.length);
  
  // Mark strong and weak edges
  for (let i = 0; i < data.length; i++) {
    if (data[i] >= highThreshold) {
      result[i] = 255; // Strong edge
    } else if (data[i] >= lowThreshold) {
      result[i] = 128; // Weak edge
    } else {
      result[i] = 0; // No edge
    }
  }
  
  // Edge tracking: connect weak edges to strong edges
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (result[idx] === 128) {
        // Check if connected to strong edge
        let connected = false;
        for (let ky = -1; ky <= 1 && !connected; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            if (result[(y + ky) * width + (x + kx)] === 255) {
              connected = true;
              break;
            }
          }
        }
        result[idx] = connected ? 255 : 0;
      }
    }
  }
  
  return result;
}

/**
 * Detect edges in an image using Canny edge detection
 */
export function detectEdges(imageData: ImageData): EdgeDetectionResult {
  const width = imageData.width;
  const height = imageData.height;
  
  // Step 1: Convert to grayscale
  const gray = grayscale(imageData);
  
  // Step 2: Apply Gaussian blur
  const blurred = gaussianBlur(gray, width, height);
  
  // Step 3: Calculate gradients using Sobel
  const { magnitude, direction } = sobel(blurred, width, height);
  
  // Step 4: Non-maximum suppression
  const suppressed = nonMaxSuppression(magnitude, direction, width, height);
  
  // Step 5: Double threshold and edge tracking
  const edges = doubleThreshold(suppressed, width, height);
  
  return {
    edgeMap: edges,
    width,
    height,
  };
}

