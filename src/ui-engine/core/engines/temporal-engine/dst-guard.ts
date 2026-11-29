/**
 * Pure-TS DST gap / ambiguous wall-clock time detector using standard Intl APIs.
 */

export interface DstCheckResult {
  status: 'valid' | 'nonexistent-gap' | 'ambiguous-fold';
  message?: string;
}

export function checkWallTimeDstStatus(
  dateIso: string,
  time24: string,
  timeZone: string
): DstCheckResult {
  const mDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  const mTime = /^(\d{2}):(\d{2})$/.exec(time24.trim());
  if (!mDate || !mTime || !timeZone) return { status: 'valid' };

  try {
    const year = Number(mDate[1]);
    const month = Number(mDate[2]);
    const day = Number(mDate[3]);
    const hour = Number(mTime[1]);
    const minute = Number(mTime[2]);

    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const getParts = (utcMs: number) => {
      const p: Record<string, number> = {};
      for (const item of fmt.formatToParts(new Date(utcMs))) {
        if (item.type !== 'literal') p[item.type] = Number(item.value);
      }
      const h = p.hour === 24 ? 0 : p.hour;
      return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')} ${String(h).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
    };

    const desiredWall = `${dateIso} ${time24}`;
    const guessUtc = Date.UTC(year, month - 1, day, hour, minute);

    // Search UTC offsets from -12h to +14h in 30m steps around guessUtc
    let matches = 0;
    for (let offsetMin = -840; offsetMin <= 720; offsetMin += 30) {
      const candidate = guessUtc + offsetMin * 60_000;
      if (getParts(candidate) === desiredWall) {
        matches += 1;
      }
    }

    if (matches === 0) {
      return {
        status: 'nonexistent-gap',
        message: `${time24} does not exist on ${dateIso} in ${timeZone} (DST spring-forward gap).`,
      };
    }
    if (matches >= 3) {
      return {
        status: 'ambiguous-fold',
        message: `${time24} occurs twice on ${dateIso} in ${timeZone} (DST fall-back transition).`,
      };
    }
    return { status: 'valid' };
  } catch {
    return { status: 'valid' };
  }
}
