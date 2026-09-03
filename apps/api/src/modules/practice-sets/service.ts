import { createId } from "../../id";
import { ForbiddenError, NotFoundError } from "../../validation";
import { PracticeSet, PracticeSetItem } from "../../../../../packages/domain/src";
import type { PracticeRepository, PracticeSetRepository } from "../../../../../packages/database/src";
import type {
  AddPracticeSetItemInput,
  CreatePracticeSetInput,
  DeletePracticeSetInput,
  RemovePracticeSetItemInput,
} from "./dto";

/**
 * Пулы-наборы: «утренний пул», «вечерний пул» и т.п. Набор — это НАБОР
 * практик, а не отдельная практика: он никогда не завершается и не попадает
 * в practice_completions, завершаются только конкретные техники внутри.
 */
export class PracticeSetService {
  constructor(
    private readonly practiceSetRepository: PracticeSetRepository,
    private readonly practiceRepository: PracticeRepository,
  ) {}

  list(userId: string) {
    return this.practiceSetRepository.listByUserId(userId);
  }

  async create(input: CreatePracticeSetInput) {
    const set = new PracticeSet(createId(), input.userId, input.title);
    await this.practiceSetRepository.upsert(set);
    return set;
  }

  async addItem(input: AddPracticeSetItemInput) {
    const set = await this.requireOwnedSet(input.setId, input.userId);
    const practice = await this.practiceRepository.getById(input.practiceId);
    if (!practice || practice.userId !== input.userId) {
      throw new NotFoundError("Practice not found");
    }

    const item = new PracticeSetItem(createId(), set.id, practice.id, set.items.length);
    set.addItem(item);
    await this.practiceSetRepository.upsert(set);
    return set;
  }

  async removeItem(input: RemovePracticeSetItemInput) {
    const set = await this.requireOwnedSet(input.setId, input.userId);
    set.removeItem(input.itemId);
    await this.practiceSetRepository.upsert(set);
    return set;
  }

  async deleteSet(input: DeletePracticeSetInput) {
    await this.requireOwnedSet(input.setId, input.userId);
    await this.practiceSetRepository.delete(input.setId);
    return { deleted: true };
  }

  private async requireOwnedSet(setId: string, userId: string) {
    const set = await this.practiceSetRepository.getById(setId);
    if (!set) throw new NotFoundError("Practice set not found");
    if (set.userId !== userId) throw new ForbiddenError("Practice set belongs to another user");
    return set;
  }
}
