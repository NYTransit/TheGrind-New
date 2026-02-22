/**
 * SAT-Style Coordinate Geometry Renderer
 * Detects coordinate geometry questions and generates appropriate diagrams and formatting
 */

export interface GeometryQuestion {
  type: 'linear-area' | 'function-graph' | 'inequality' | 'none';
  function?: string;
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
  shadeRegion?: {
    xStart: number;
    xEnd: number;
    boundedBy: string[];
  };
}

export class GeometryRenderer {
  /**
   * Detect if a question is a coordinate geometry question
   */
  detectGeometryQuestion(questionStem: string): GeometryQuestion {
    const stem = questionStem.toLowerCase();
    
    // Area under curve questions
    const areaMatch = stem.match(/area under.*y\s*=\s*([^,\s]+).*from.*x\s*=\s*(-?\d+).*to.*x\s*=\s*(-?\d+)/);
    if (areaMatch) {
      const [, func, xStart, xEnd] = areaMatch;
      return {
        type: 'linear-area',
        function: func.trim(),
        xMin: Math.min(parseInt(xStart) - 1, -1),
        xMax: Math.max(parseInt(xEnd) + 1, 3),
        yMin: -1,
        yMax: Math.max(parseInt(xEnd) + 1, 3),
        shadeRegion: {
          xStart: parseInt(xStart),
          xEnd: parseInt(xEnd),
          boundedBy: ['line', 'x-axis', `x=${xEnd}`]
        }
      };
    }
    
    // Function graph questions
    const functionMatch = stem.match(/graph.*y\s*=\s*([^,\s]+)/) || stem.match(/function.*y\s*=\s*([^,\s]+)/);
    if (functionMatch) {
      return {
        type: 'function-graph',
        function: functionMatch[1].trim(),
        xMin: -2,
        xMax: 4,
        yMin: -1,
        yMax: 4
      };
    }
    
    // Inequality questions
    if (stem.includes('inequality') || stem.includes('≤') || stem.includes('≥') || stem.includes('<=') || stem.includes('>=')) {
      return {
        type: 'inequality',
        xMin: -2,
        xMax: 4,
        yMin: -1,
        yMax: 4
      };
    }
    
    return { type: 'none' };
  }

  /**
   * Convert raw math wording to SAT-style text
   */
  formatToSATStyle(questionStem: string, geometryData: GeometryQuestion): string {
    if (geometryData.type === 'none') return questionStem;
    
    let formatted = questionStem;
    
    // Convert area under curve questions
    if (geometryData.type === 'linear-area') {
      const areaMatch = questionStem.match(/What is the area under y\s*=\s*([^,\s]+) from x\s*=\s*(-?\d+) to x\s*=\s*(-?\d+)\?/i);
      if (areaMatch) {
        const [, func, xStart, xEnd] = areaMatch;
        formatted = `The graph of y = ${func} is shown above. What is the area of the shaded region bounded by the line, the x-axis, and the vertical line x = ${xEnd}?`;
      }
    }
    
    // Add visual reference if not present
    if (!formatted.toLowerCase().includes('shown above') && !formatted.toLowerCase().includes('figure above')) {
      formatted = formatted.replace(/^/, 'The figure above shows a coordinate plane. ');
    }
    
    return formatted;
  }

  /**
   * Generate SVG diagram for coordinate geometry
   */
  generateSVGDiagram(geometryData: GeometryQuestion): string {
    if (geometryData.type === 'none') return '';
    
    const width = 300;
    const height = 300;
    const padding = 40;
    const gridSize = (width - 2 * padding) / (geometryData.xMax! - geometryData.xMin!);
    
    // Calculate coordinate transformations
    const toScreenX = (x: number) => padding + (x - geometryData.xMin!) * gridSize;
    const toScreenY = (y: number) => height - padding - (y - geometryData.yMin!) * gridSize;
    
    let svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">`;
    
    // Background
    svg += `<rect width="${width}" height="${height}" fill="white" stroke="none"/>`;
    
    // Grid lines
    svg += `<g stroke="#e5e7eb" stroke-width="0.5" opacity="0.5">`;
    for (let x = geometryData.xMin!; x <= geometryData.xMax!; x++) {
      const screenX = toScreenX(x);
      svg += `<line x1="${screenX}" y1="${padding}" x2="${screenX}" y2="${height - padding}"/>`;
    }
    for (let y = geometryData.yMin!; y <= geometryData.yMax!; y++) {
      const screenY = toScreenY(y);
      svg += `<line x1="${padding}" y1="${screenY}" x2="${width - padding}" y2="${screenY}"/>`;
    }
    svg += `</g>`;
    
    // Axes
    svg += `<g stroke="#374151" stroke-width="2">`;
    const axisX = toScreenX(0);
    const axisY = toScreenY(0);
    svg += `<line x1="${padding}" y1="${axisY}" x2="${width - padding}" y2="${axisY}"/>`;
    svg += `<line x1="${axisX}" y1="${padding}" x2="${axisX}" y2="${height - padding}"/>`;
    svg += `</g>`;
    
    // Function line (y = x)
    if (geometryData.function === 'x') {
      svg += `<g stroke="#2563eb" stroke-width="2" fill="none">`;
      const x1 = Math.max(geometryData.xMin!, geometryData.yMin!);
      const x2 = Math.min(geometryData.xMax!, geometryData.yMax!);
      svg += `<line x1="${toScreenX(x1)}" y1="${toScreenY(x1)}" x2="${toScreenX(x2)}" y2="${toScreenY(x2)}"/>`;
      svg += `</g>`;
    }
    
    // Shaded region for area questions
    if (geometryData.type === 'linear-area' && geometryData.shadeRegion) {
      const { xStart, xEnd } = geometryData.shadeRegion;
      svg += `<g fill="#3b82f6" fill-opacity="0.2" stroke="#2563eb" stroke-width="1">`;
      
      if (geometryData.function === 'x') {
        // Triangle for y = x from x = 0 to x = 2
        const points = [
          [toScreenX(xStart), toScreenY(0)],
          [toScreenX(xEnd), toScreenY(0)],
          [toScreenX(xEnd), toScreenY(xEnd)]
        ];
        svg += `<polygon points="${points.map(p => p.join(',')).join(' ')}"/>`;
      }
      svg += `</g>`;
    }
    
    // Axis labels
    svg += `<g fill="#374151" font-family="Arial, sans-serif" font-size="12" text-anchor="middle">`;
    svg += `<text x="${width - 20}" y="${axisY - 5}">x</text>`;
    svg += `<text x="${axisX + 5}" y="20">y</text>`;
    
    // Number labels
    for (let x = geometryData.xMin!; x <= geometryData.xMax!; x++) {
      if (x !== 0) {
        svg += `<text x="${toScreenX(x)}" y="${axisY + 15}">${x}</text>`;
      }
    }
    for (let y = geometryData.yMin!; y <= geometryData.yMax!; y++) {
      if (y !== 0) {
        svg += `<text x="${axisX - 15}" y="${toScreenY(y) + 4}">${y}</text>`;
      }
    }
    svg += `</g>`;
    
    svg += `</svg>`;
    return svg;
  }

  /**
   * Generate complete SAT-style question with diagram
   */
  renderSATQuestion(questionStem: string, questionNumber?: number): {
    hasGeometry: boolean;
    formattedStem: string;
    diagramSVG?: string;
    diagramLabel?: string;
  } {
    const geometryData = this.detectGeometryQuestion(questionStem);
    
    if (geometryData.type === 'none') {
      return {
        hasGeometry: false,
        formattedStem: questionStem
      };
    }
    
    const formattedStem = this.formatToSATStyle(questionStem, geometryData);
    const diagramSVG = this.generateSVGDiagram(geometryData);
    const diagramLabel = questionNumber ? `Figure for Question ${questionNumber}` : 'Figure';
    
    return {
      hasGeometry: true,
      formattedStem,
      diagramSVG,
      diagramLabel
    };
  }
}

export const geometryRenderer = new GeometryRenderer();