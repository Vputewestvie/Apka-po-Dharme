import type { ID } from "./types";

/**
 * Пул («утренний пул», «вечерний пул») — НАБОР практик, а не отдельная
 * практика. Набор сам никогда не завершается и не попадает в
 * practice_completions: завершаются только конкретные техники внутри него.
 */
export class PracticeSetItem {
  constructor(
    public readonly id: ID,
    public readonly setId: ID,
    public readonly practiceId: ID,
    public sortOrder: number,
  ) {}
}

export class PracticeSet {
  constructor(
    public readonly id: ID,
    public readonly userId: ID,
    public title: string,
    public readonly items: PracticeSetItem[] = [],
    public readonly createdAt: string = new Date().toISOString(),
    public updatedAt: string = new Date().toISOString(),
  ) {
    if (!title.trim()) throw new Error("Practice set title is required");
  }

  addItem(item: PracticeSetItem) {
    this.items.push(item);
    this.items.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  removeItem(itemId: ID) {
    const index = this.items.findIndex((item) => item.id === itemId);
    if (index >= 0) this.items.splice(index, 1);
  }
}
