-- Пулы («утренний пул», «вечерний пул») — НАБОРЫ практик, а не отдельные
-- практики. Набор сам никогда не завершается: в practice_completions пишутся
-- только конкретные техники внутри него.
CREATE TABLE practice_sets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE practice_set_items (
  id TEXT PRIMARY KEY,
  set_id TEXT NOT NULL REFERENCES practice_sets(id) ON DELETE CASCADE,
  practice_id TEXT NOT NULL REFERENCES practices(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL
);

-- Пункт плана помнит, из какого набора он добавлен: план группируется по пулу.
ALTER TABLE scheduled_practices ADD COLUMN practice_set_id TEXT REFERENCES practice_sets(id) ON DELETE SET NULL;
