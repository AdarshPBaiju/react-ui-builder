export class CursorStack {
  private history: Array<string | null> = [null];
  private index = 0;

  getCurrentCursor(): string | null {
    return this.history[this.index] ?? null;
  }

  canGoPrev(): boolean {
    return this.index > 0;
  }

  pushNext(nextCursor: string | null) {
    if (!nextCursor) return;
    this.history = [...this.history.slice(0, this.index + 1), nextCursor];
    this.index = this.history.length - 1;
  }

  goPrev(): string | null {
    if (this.index <= 0) return null;
    this.index--;
    return this.getCurrentCursor();
  }

  reset() {
    this.history = [null];
    this.index = 0;
  }
}
