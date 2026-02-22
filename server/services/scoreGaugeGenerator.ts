export interface ScoreGaugeOptions {
  score: number;
  width?: number;
  height?: number;
  backgroundColor?: string;
}

export class ScoreGaugeGenerator {
  private readonly SVG_WIDTH = 600; // Email display width
  private readonly SVG_HEIGHT = 200;
  private readonly BAR_WIDTH = 560;
  private readonly BAR_HEIGHT = 36;
  private readonly BAR_RADIUS = 18;

  async generateScoreGauge(options: ScoreGaugeOptions): Promise<string> {
    const { score } = options;
    
    // Calculate position percentage
    const percentage = (score - 400) / (1600 - 400);
    const markerX = 20 + (percentage * this.BAR_WIDTH);
    
    // Generate SVG
    const svg = this.generateSVG(score, markerX, percentage);
    
    return svg;
  }

  private generateSVG(score: number, markerX: number, percentage: number): string {
    const barX = 20;
    const barY = 80;
    const labelsY = barY + this.BAR_HEIGHT + 20;
    const labels = ['400', '800', '1200', '1600'];
    const positions = [0, 0.3333, 0.6667, 1];
    
    return `
<svg width="${this.SVG_WIDTH}" height="${this.SVG_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#EF4444;stop-opacity:1" />
      <stop offset="50%" style="stop-color:#F59E0B;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#10B981;stop-opacity:1" />
    </linearGradient>
  </defs>
  
  <!-- Background -->
  <rect width="100%" height="100%" fill="#F6F8FA"/>
  
  <!-- Header -->
  <text x="${this.SVG_WIDTH / 2}" y="30" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="24" font-weight="bold" fill="#1C2731">Your SAT Journey Starts Now</text>
  
  <!-- Score -->
  <text x="${this.SVG_WIDTH / 2}" y="70" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="44" font-weight="800" fill="#1C2731">${score}</text>
  
  <!-- Scale Bar -->
  <rect x="${barX}" y="${barY}" width="${this.BAR_WIDTH}" height="${this.BAR_HEIGHT}" rx="${this.BAR_RADIUS}" ry="${this.BAR_RADIUS}" fill="url(#scoreGradient)"/>
  
  <!-- Tick Labels -->
  ${labels.map((label, index) => {
    const x = barX + (positions[index] * this.BAR_WIDTH);
    return `
    <line x1="${x}" y1="${barY + this.BAR_HEIGHT}" x2="${x}" y2="${barY + this.BAR_HEIGHT + 8}" stroke="#5B6770" stroke-width="1"/>
    <text x="${x}" y="${labelsY}" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" fill="#5B6770">${label}</text>`;
  }).join('')}
  
  <!-- Position Marker -->
  <line x1="${markerX}" y1="${barY - 12}" x2="${markerX}" y2="${barY}" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
  <line x1="${markerX}" y1="${barY - 12}" x2="${markerX}" y2="${barY}" stroke="#1C2731" stroke-width="2" stroke-linecap="round"/>
  
  <!-- Score Pill -->
  <rect x="${markerX - 25}" y="${barY - 30}" width="50" height="20" rx="10" ry="10" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="1"/>
  <text x="${markerX}" y="${barY - 18}" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="11" font-weight="600" fill="#1C2731">${score}</text>
  
  <!-- Subtitle -->
  <text x="${this.SVG_WIDTH / 2}" y="${this.SVG_HEIGHT - 20}" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="14" fill="#5B6770">Baseline score</text>
</svg>`.trim();
  }
}

export const scoreGaugeGenerator = new ScoreGaugeGenerator();