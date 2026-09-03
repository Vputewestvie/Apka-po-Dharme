import { Schedule, ScheduledPractice } from "../../../../../packages/domain/src";
import type { PracticeRepository, ScheduleRepository } from "../../../../../packages/database/src";
import { createId } from "../../id";
import type { ChangeScheduledPracticeTimeInput, CreateScheduleInput, RemoveScheduledPracticeInput, RepeatYesterdayInput, SchedulePracticeInput } from "./dto";

/**
 * Создаёт пункт плана из входа API. Если `previous` задан (та же практика уже
 * была в плане), пункт наследует её id, статус, время и набор: замена состава
 * плана не должна менять идентификаторы — иначе у работающего таймера
 * «отрывается» сессия, а practice_completions теряют ссылку на пункт.
 */
function toScheduledPractice(date: string, input: SchedulePracticeInput, previous?: ScheduledPractice) {
  // practiceSetId не передан (AI-планы, «Повторить вчера») — сохраняем прежний.
  const practiceSetId = input.practiceSetId !== undefined
    ? input.practiceSetId ?? null
    : previous?.practiceSetId ?? null;
  return new ScheduledPractice(
    previous?.id ?? createId(),
    input.practiceId,
    date,
    input.plannedStartTime ?? previous?.plannedStartTime ?? null,
    input.plannedDurationMinutes,
    input.order,
    previous?.status ?? "planned",
    practiceSetId,
  );
}

export class ScheduleService {
  constructor(
    private readonly scheduleRepository: ScheduleRepository,
    private readonly practiceRepository: PracticeRepository,
  ) {}

  getByDate(userId: string, date: string) {
    return this.scheduleRepository.getByUserIdAndDate(userId, date);
  }

  async create(input: CreateScheduleInput) {
    const schedule = new Schedule(
      createId(),
      input.userId,
      input.date,
      input.source ?? "manual",
      input.title,
    );

    for (const item of input.practices.sort((a, b) => a.order - b.order)) {
      const practice = await this.practiceRepository.getById(item.practiceId);
      if (!practice) throw new Error("Practice not found");
      schedule.addPractice(toScheduledPractice(input.date, item));
    }

    await this.scheduleRepository.upsert(schedule);
    return schedule;
  }

  async repeatYesterday(input: RepeatYesterdayInput) {
    const previous = await this.scheduleRepository.getByUserIdAndDate(input.userId, input.previousDate);
    if (!previous) throw new Error("Previous schedule not found");

    const repeated = new Schedule(
      createId(),
      input.userId,
      input.date,
      "repeat_yesterday",
      input.title,
    );

    for (const item of previous.items) {
      repeated.addPractice(
        new ScheduledPractice(
          createId(),
          item.practiceId,
          input.date,
          item.plannedStartTime,
          item.plannedDurationMinutes,
          item.order,
          "planned",
          item.practiceSetId,
        ),
      );
    }

    await this.scheduleRepository.upsert(repeated);
    return repeated;
  }

  async replacePractices(userId: string, date: string, practices: SchedulePracticeInput[], title: string) {
    const schedule = await this.scheduleRepository.getByUserIdAndDate(userId, date);
    if (!schedule) throw new Error("Schedule not found");

    schedule.title = title;
    // Практики, остающиеся в плане, наследуют прежние пункты: id (сессии
    // таймера и завершения привязаны к нему), статус, время и набор.
    const previousByPracticeId = new Map<string, ScheduledPractice>();
    for (const item of schedule.items) {
      if (!previousByPracticeId.has(item.practiceId)) {
        previousByPracticeId.set(item.practiceId, item);
      }
    }

    schedule.items.length = 0;
    for (const item of practices.sort((a, b) => a.order - b.order)) {
      const practice = await this.practiceRepository.getById(item.practiceId);
      if (!practice) throw new Error("Practice not found");
      schedule.addPractice(toScheduledPractice(date, item, previousByPracticeId.get(item.practiceId)));
    }

    await this.scheduleRepository.upsert(schedule);
    return schedule;
  }

  async removePractice(input: RemoveScheduledPracticeInput) {
    const schedule = await this.scheduleRepository.getByUserIdAndDate(input.userId, input.date);
    if (!schedule) throw new Error("Schedule not found");
    schedule.removePractice(input.scheduledPracticeId);
    await this.scheduleRepository.upsert(schedule);
    return schedule;
  }

  async changeTime(input: ChangeScheduledPracticeTimeInput) {
    const schedule = await this.scheduleRepository.getByUserIdAndDate(input.userId, input.date);
    if (!schedule) throw new Error("Schedule not found");
    const item = schedule.items.find((candidate) => candidate.id === input.scheduledPracticeId);
    if (!item) throw new Error("Scheduled practice not found");
    item.plannedStartTime = input.plannedStartTime;
    item.plannedDurationMinutes = input.plannedDurationMinutes;
    await this.scheduleRepository.upsert(schedule);
    return schedule;
  }
}
