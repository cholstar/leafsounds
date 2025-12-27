import { Point } from '../types';

/**
 * Find the first unvisited edge pixel (starting from top-left)
 */
function findFirstEdgePixel(
  edgeMap: Uint8ClampedArray,
  visited: boolean[],
  width: number,
  height: number
): Point | null {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (edgeMap[idx] === 255 && !visited[idx]) {
        return { x, y };
      }
    }
  }
  return null;
}

/**
 * Get neighboring pixels in 8-connected neighborhood
 */
function getNeighbors(x: number, y: number, width: number, height: number): Point[] {
  const neighbors: Point[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        neighbors.push({ x: nx, y: ny });
      }
    }
  }
  return neighbors;
}

/**
 * Check if a point is an edge pixel
 */
function isEdgePixel(
  point: Point,
  edgeMap: Uint8ClampedArray,
  width: number
): boolean {
  return edgeMap[point.y * width + point.x] === 255;
}

/**
 * Mark a pixel as visited
 */
function markVisited(
  point: Point,
  visited: boolean[],
  width: number
): void {
  visited[point.y * width + point.x] = true;
}

/**
 * Check if a pixel has been visited
 */
function isVisited(
  point: Point,
  visited: boolean[],
  width: number
): boolean {
  return visited[point.y * width + point.x];
}

/**
 * Trace a single contour starting from a given point
 */
function traceContour(
  startPoint: Point,
  edgeMap: Uint8ClampedArray,
  visited: boolean[],
  width: number,
  height: number
): Point[] {
  const contour: Point[] = [];
  let currentPoint = startPoint;
  let previousPoint: Point | null = null;
  
  // Use Moore neighborhood tracing (8-connected)
  while (currentPoint) {
    contour.push({ ...currentPoint });
    markVisited(currentPoint, visited, width);
    
    // Find next edge pixel in neighborhood
    const neighbors = getNeighbors(currentPoint.x, currentPoint.y, width, height);
    let nextPoint: Point | null = null;
    
    // Start searching from the direction after the previous point
    let startIdx = 0;
    if (previousPoint) {
      const dx = currentPoint.x - previousPoint.x;
      const dy = currentPoint.y - previousPoint.y;
      // Find index of previous point in neighbors
      for (let i = 0; i < neighbors.length; i++) {
        if (neighbors[i].x === previousPoint.x && neighbors[i].y === previousPoint.y) {
          startIdx = (i + 1) % neighbors.length;
          break;
        }
      }
    }
    
    // Search for next unvisited edge pixel
    for (let i = 0; i < neighbors.length; i++) {
      const idx = (startIdx + i) % neighbors.length;
      const neighbor = neighbors[idx];
      
      if (
        isEdgePixel(neighbor, edgeMap, width) &&
        !isVisited(neighbor, visited, width)
      ) {
        nextPoint = neighbor;
        break;
      }
    }
    
    // If no unvisited neighbor found, check if we can return to start
    if (!nextPoint && contour.length > 2) {
      const startNeighbors = getNeighbors(startPoint.x, startPoint.y, width, height);
      for (const neighbor of startNeighbors) {
        if (
          neighbor.x === currentPoint.x &&
          neighbor.y === currentPoint.y &&
          isEdgePixel(neighbor, edgeMap, width)
        ) {
          // Closed contour
          return contour;
        }
      }
    }
    
    if (!nextPoint) {
      break; // End of contour
    }
    
    previousPoint = currentPoint;
    currentPoint = nextPoint;
    
    // Prevent infinite loops
    if (contour.length > width * height) {
      break;
    }
  }
  
  return contour;
}

/**
 * Extract all contours from edge map
 */
export function extractContours(
  edgeMap: Uint8ClampedArray,
  width: number,
  height: number
): Point[][] {
  const contours: Point[][] = [];
  const visited = new Array(width * height).fill(false);
  
  // Find and trace all contours
  while (true) {
    const startPoint = findFirstEdgePixel(edgeMap, visited, width, height);
    if (!startPoint) {
      break;
    }
    
    const contour = traceContour(startPoint, edgeMap, visited, width, height);
    if (contour.length > 10) {
      // Only keep substantial contours
      contours.push(contour);
    }
  }
  
  return contours;
}

/**
 * Get the largest contour (typically the main leaf edge)
 */
export function getLargestContour(contours: Point[][]): Point[] {
  if (contours.length === 0) {
    return [];
  }
  
  let largest = contours[0];
  let maxLength = contours[0].length;
  
  for (const contour of contours) {
    if (contour.length > maxLength) {
      maxLength = contour.length;
      largest = contour;
    }
  }
  
  return largest;
}

