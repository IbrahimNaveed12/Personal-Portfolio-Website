export interface GlyphCell {
  col: number;
  row: number;
  char: string;
  tone: 'ink' | 'accent' | 'highlight' | 'muted';
}

// 5x7 crisp bitmap font for dot-matrix name rendering
const FONT_5X7: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};

const INK_CHARS = ['#', '@', '%', '&', 'M', 'W'];
const EDGE_CHARS = ['/', '\\', '*', '+', '='];
const MUTED_CHARS = ['.', ':', '-', '·'];

function pickChar(pool: string[], row: number, col: number): string {
  const hash = Math.abs(Math.imul(row + 11, 31) ^ Math.imul(col + 7, 17));
  return pool[hash % pool.length];
}

/**
 * Generates a full grid of glyph cells printing Ibrahim's name row by row.
 */
export function buildNameGrid(
  cols: number,
  rows: number,
  lines: string[] = ['IBRAHIM', 'NAVEED'],
  minTopRow = 2
): GlyphCell[] {
  const cells: GlyphCell[] = [];
  const occupied = new Set<string>();

  const glyphW = 5;
  const glyphH = 7;
  const letterGap = cols >= 56 ? 2 : 1;
  const lineGap = rows >= 24 ? 3 : 2;

  const totalHeight = lines.length * glyphH + (lines.length - 1) * lineGap;
  const centeredRow = Math.floor((rows - totalHeight) / 2);
  const startRow = Math.max(minTopRow, Math.min(centeredRow, rows - totalHeight));

  const stepX = 4;
  const stepY = 3;

  for (let l = 0; l < lines.length; l++) {
    const word = lines[l].toUpperCase();
    const wordWidth = word.length * glyphW + (word.length - 1) * letterGap;
    const startCol = Math.max(0, Math.floor((cols - wordWidth) / 2));
    const baseRow = startRow + l * (glyphH + lineGap);

    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const bitmap = FONT_5X7[ch] || FONT_5X7[' '];
      const glyphCol = startCol + i * (glyphW + letterGap);

      for (let r = 0; r < glyphH; r++) {
        const rowStr = bitmap[r];
        for (let c = 0; c < glyphW; c++) {
          if (rowStr[c] === '#') {
            const gridCol = glyphCol + c;
            const gridRow = baseRow + r;
            if (gridCol >= 0 && gridCol < cols && gridRow >= 0 && gridRow < rows) {
              const key = `${gridCol},${gridRow}`;
              occupied.add(key);

              const isLeftEdge = c === 0 || rowStr[c - 1] !== '#';
              const isTopEdge = r === 0 || bitmap[r - 1][c] !== '#';
              const isAccentPixel =
                l === 1 && i === 0 && r === 0 && c === 0
                  ? true
                  : (gridRow + gridCol) % 19 === 0;
              const isHighlightPixel =
                l === 0 && isTopEdge && isLeftEdge && i % 3 === 1;

              let tone: GlyphCell['tone'] = 'ink';
              let char = pickChar(INK_CHARS, gridRow, gridCol);

              if (l === 1 && i === 0 && ch === 'N') {
                if ((r === 0 && c === 0) || (r === glyphH - 1 && c === glyphW - 1)) {
                  tone = 'accent';
                  char = '+';
                } else if (r === 3) {
                  tone = 'ink';
                  char = '=';
                } else {
                  tone = 'ink';
                  char = '#';
                }
              } else if (isHighlightPixel) {
                tone = 'highlight';
                char = '*';
              } else if (isAccentPixel || (l === 1 && r === glyphH - 1 && (i + c) % 5 === 0)) {
                tone = 'accent';
                char = pickChar(EDGE_CHARS, gridRow, gridCol);
              } else if (l === 1 && r === 3) {
                char = pickChar(['%', '#', '=', '+'], gridRow, gridCol);
              }

              cells.push({ col: gridCol, row: gridRow, char, tone });
            }
          }
        }
      }
    }
  }

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (occupied.has(`${c},${r}`)) continue;

      const isBorderTick =
        (r === 1 || r === rows - 2) && (c % 6 === 1 || c === cols - 2);
      const isFieldDot = r % stepY === 1 && c % stepX === 1;

      if (isBorderTick) {
        cells.push({
          col: c,
          row: r,
          char: r === 1 && c === 1 ? '+' : r === rows - 2 && c === cols - 2 ? '+' : '-',
          tone: 'muted',
        });
      } else if (isFieldDot) {
        cells.push({
          col: c,
          row: r,
          char: pickChar(MUTED_CHARS, r, c),
          tone: 'muted',
        });
      }
    }
  }

  cells.sort((a, b) => a.row - b.row || a.col - b.col);
  return cells;
}
