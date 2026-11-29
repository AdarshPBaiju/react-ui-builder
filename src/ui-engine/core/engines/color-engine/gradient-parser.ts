export interface GradientStop {
  color: string;
  position: number; // 0..100
}

export interface GradientAst {
  kind: 'linear' | 'radial';
  angleDeg: number;
  stops: GradientStop[];
}

export function serializeGradient(ast: GradientAst): string {
  const ordered = [...ast.stops].sort((a, b) => a.position - b.position);
  const stopsStr = ordered.map((s) => `${s.color} ${Math.round(s.position)}%`).join(', ');
  if (ast.kind === 'radial') {
    return `radial-gradient(circle, ${stopsStr})`;
  }
  return `linear-gradient(${Math.round(ast.angleDeg)}deg, ${stopsStr})`;
}

export function parseGradient(css: string): GradientAst | null {
  const trimmed = css.trim();
  const isRadial = trimmed.startsWith('radial-gradient(');
  const isLinear = trimmed.startsWith('linear-gradient(');
  if (!isRadial && !isLinear) return null;

  const inner = trimmed.slice(trimmed.indexOf('(') + 1, trimmed.lastIndexOf(')'));
  const parts = inner.split(/,(?![^(]*\))/).map((p) => p.trim());
  if (parts.length < 2) return null;

  let angleDeg = 90;
  let stopStartIndex = 0;

  if (isLinear && parts[0].endsWith('deg')) {
    angleDeg = parseFloat(parts[0]);
    stopStartIndex = 1;
  } else if (isRadial && (parts[0] === 'circle' || parts[0] === 'ellipse')) {
    stopStartIndex = 1;
  }

  const stops: GradientStop[] = [];
  const rawStops = parts.slice(stopStartIndex);
  rawStops.forEach((raw, idx) => {
    const match = raw.match(/^(.*?)\s+([\d.]+)%$/);
    if (match) {
      stops.push({ color: match[1].trim(), position: parseFloat(match[2]) });
    } else {
      const pos = rawStops.length === 1 ? 0 : (idx / (rawStops.length - 1)) * 100;
      stops.push({ color: raw, position: pos });
    }
  });

  return {
    kind: isRadial ? 'radial' : 'linear',
    angleDeg: Number.isFinite(angleDeg) ? angleDeg : 90,
    stops,
  };
}
