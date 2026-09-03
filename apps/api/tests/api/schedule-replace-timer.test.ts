import { describe, expect, it } from "vitest";
import { createApp } from "../../src/main";

/**
 * Регрессия: замена состава плана (PUT /schedule/practices) раньше удаляла все
 * пункты и вставляла их заново с новыми id. У работающего таймера «отрывалась»
 * сессия (сервер не находил её по scheduledPracticeId — кнопки паузы/завершения
 * не работали), а каскад стирал practice_completions и статусы пунктов.
 */
describe("API schedule replace keeps timer sessions and completions", () => {
  const ctx = { requestId: "req-1", userId: "user-1" };

  async function createPractice(app: Awaited<ReturnType<typeof createApp>>, title: string) {
    const created = await app.handleRequest({
      method: "POST",
      pathname: "/practices",
      body: {
        userId: "user-1",
        title,
        category: "Тело",
        defaultDurationMinutes: 10,
        color: "#688b76",
        icon: "leaf",
        image: { kind: "builtin", ref: "/images/qigong.jpg" },
        notes: "",
      },
      context: ctx,
    });
    expect(created.ok).toBe(true);
    return (created as { ok: true; data: { id: string } }).data.id;
  }

  it("timer survives plan replacement: item id stays, complete succeeds", async () => {
    const app = await createApp(":memory:");
    const practiceId = await createPractice(app, "Медитация");
    const date = "2026-09-03";

    const created = await app.handleRequest({
      method: "POST",
      pathname: "/schedule",
      body: {
        userId: "user-1",
        date,
        title: "День",
        practices: [{ practiceId, plannedStartTime: null, plannedDurationMinutes: 10, order: 0 }],
      },
      context: ctx,
    });
    expect(created.ok).toBe(true);

    const schedule = (created as { ok: true; data: { items: { id: string }[] } }).data;
    const itemId = schedule.items[0].id;

    const started = await app.handleRequest({
      method: "POST",
      pathname: "/timer/start",
      body: { userId: "user-1", scheduledPracticeId: itemId, practiceId, plannedDurationMinutes: 10 },
      context: ctx,
    });
    expect(started.ok).toBe(true);

    // Пользователь добавляет вторую практику — та же операция, что тумблер
    // «В план» на экране «Практики».
    const secondPracticeId = await createPractice(app, "Пранаяма");
    const replaced = await app.handleRequest({
      method: "PUT",
      pathname: "/schedule/practices",
      body: {
        userId: "user-1",
        date,
        title: "День",
        practices: [
          { practiceId, plannedStartTime: null, plannedDurationMinutes: 10, order: 0 },
          { practiceId: secondPracticeId, plannedStartTime: null, plannedDurationMinutes: 5, order: 1 },
        ],
      },
      context: ctx,
    });
    expect(replaced.ok).toBe(true);

    const replacedSchedule = (replaced as { ok: true; data: { items: { id: string; practiceId: string }[] } }).data;
    expect(replacedSchedule.items.find((item) => item.practiceId === practiceId)?.id).toBe(itemId);

    const completed = await app.handleRequest({
      method: "POST",
      pathname: "/timer/complete",
      body: { scheduledPracticeId: itemId, timestamp: "2026-09-03T10:00:00.000Z" },
      context: ctx,
    });
    expect(completed.ok).toBe(true);
  });

  it("completion and status survive plan replacement for the kept practice", async () => {
    const app = await createApp(":memory:");
    const practiceId = await createPractice(app, "Чтение");
    const date = "2026-09-04";

    await app.handleRequest({
      method: "POST",
      pathname: "/schedule",
      body: {
        userId: "user-1",
        date,
        title: "День",
        practices: [{ practiceId, plannedStartTime: "07:00", plannedDurationMinutes: 10, order: 0 }],
      },
      context: ctx,
    });

    const before = await app.handleRequest({
      method: "GET",
      pathname: "/schedule",
      query: { date },
      context: ctx,
    });
    const itemId = (before as { ok: true; data: { items: { id: string }[] } }).data.items[0].id;

    // Фронт перед завершением всегда делает ensureStarted.
    await app.handleRequest({
      method: "POST",
      pathname: "/timer/start",
      body: { userId: "user-1", scheduledPracticeId: itemId, practiceId, plannedDurationMinutes: 10 },
      context: ctx,
    });

    const completed = await app.handleRequest({
      method: "POST",
      pathname: "/timer/complete",
      body: { scheduledPracticeId: itemId, timestamp: "2026-09-04T08:00:00.000Z" },
      context: ctx,
    });
    expect(completed.ok).toBe(true);

    // Замена плана той же практикой (так фронт сохраняет название дня).
    await app.handleRequest({
      method: "PUT",
      pathname: "/schedule/practices",
      body: {
        userId: "user-1",
        date,
        title: "Новый день",
        practices: [{ practiceId, plannedStartTime: null, plannedDurationMinutes: 10, order: 0 }],
      },
      context: ctx,
    });

    const after = await app.handleRequest({
      method: "GET",
      pathname: "/schedule",
      query: { date },
      context: ctx,
    });
    expect(after.ok).toBe(true);
    const item = (after as { ok: true; data: { items: { id: string; status: string; plannedStartTime: string | null; completion: { result: string } | null }[] } }).data.items[0];
    expect(item.id).toBe(itemId);
    expect(item.status).toBe("completed");
    expect(item.completion?.result).toBe("completed");
    // Время, заданное через change-time, тоже не сбрасывается при замене.
    expect(item.plannedStartTime).toBe("07:00");
  });
});
