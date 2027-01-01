/**
 * Каталог дыхательных практик.
 *
 * Собран по образцам лучших breathwork-приложений: Breathwrk (цели — сон,
 * спокойствие, фокус, энергия; длительности на выбор), Othership (категории
 * UP/DOWN), One Deep Breath (секвенции с раундами: «20 вдохов → задержка,
 * повторить 3 раза») и классических руководств по пранаяме (Хатха-йога
 * Прадипика, Б.К.С. Айенгар «Пранаяма. Искусство дыхания»).
 *
 * Два режима сессии:
 *  — loop:   pattern повторяется до конца выбранной длительности (таймер);
 *  — sequence: фиксированная структура из блоков с раундами, проходит один раз.
 */

export type PhaseKind = "inhale" | "hold" | "exhale" | "rest";
export type Nostril = "left" | "right" | "both";
export type Purpose = "energy" | "calm" | "focus" | "sleep" | "classic";

export type Step = {
  kind: PhaseKind;
  seconds: number;
  /** Подсказка под счётчиком: «Вдох левой ноздрёй», «Гуди "мм-м-м"». */
  cue?: string;
  nostril?: Nostril;
  /** Тянущийся низкий тон вместо короткого пинга (Бхрамари). */
  hum?: boolean;
  /** Номер дыхания в счётном блоке: показываем вместо секунд. */
  count?: number;
  countTotal?: number;
  /** Заголовок блока: «Раунд 2 из 3». */
  groupLabel?: string;
};

export type SequenceBlock = {
  label: string;
  repeats: number;
  steps: Step[];
};

export type Practice = {
  id: string;
  title: string;
  sanskrit: string;
  purposes: Purpose[];
  level: 1 | 2 | 3;
  /** Человекочитаемая формула для карточки и шапки сессии. */
  formula: string;
  /** Варианты длительности для loop-режима; для секвенций — натуральная. */
  minutes: number[];
  /** Градиент сцены и орба [начало, конец]. */
  gradient: [string, string];
  /** Ключ в ICONS экрана. */
  icon: string;
  benefit: string;
  how: string[];
  safety?: string;
  pattern?: Step[];
  sequence?: SequenceBlock[];
};

/** Счётные дыхания: n повторов фаз одного дыхания с номером «k из n». */
function breaths(n: number, phases: Step[], cueIn?: string, cueOut?: string): Step[] {
  const out: Step[] = [];
  for (let i = 0; i < n; i++) {
    for (const phase of phases) {
      out.push({
        ...phase,
        cue: phase.kind === "inhale" ? cueIn : phase.kind === "exhale" ? cueOut : phase.cue,
        count: i + 1,
        countTotal: n,
      });
    }
  }
  return out;
}

export function expandSequence(blocks: SequenceBlock[]): Step[] {
  const steps: Step[] = [];
  for (const block of blocks) {
    for (let r = 0; r < block.repeats; r++) {
      const groupLabel = block.repeats > 1 ? `${block.label} ${r + 1} из ${block.repeats}` : block.label;
      for (const step of block.steps) {
        steps.push({ ...step, groupLabel });
      }
    }
  }
  return steps;
}

export type SessionPlan = {
  steps: Step[];
  loop: boolean;
  totalMs: number;
};

export function buildSessionPlan(practice: Practice, minutes: number): SessionPlan {
  if (practice.sequence?.length) {
    const steps = expandSequence(practice.sequence);
    const totalMs = steps.reduce((sum, step) => sum + step.seconds * 1000, 0);
    return { steps, loop: false, totalMs };
  }
  const steps = practice.pattern ?? [];
  return { steps, loop: true, totalMs: Math.max(1, minutes) * 60_000 };
}

/** Натуральная длительность секвенций — «≈ N мин» в карточке. */
export function practiceDurationLabel(practice: Practice): string {
  if (practice.sequence?.length) {
    const total = expandSequence(practice.sequence).reduce((sum, s) => sum + s.seconds, 0);
    return `≈ ${Math.max(1, Math.round(total / 60))} мин`;
  }
  const [first, last] = [practice.minutes[0], practice.minutes[practice.minutes.length - 1]];
  return first === last ? `${first} мин` : `${first}–${last} мин`;
}

export const PRACTICES: Practice[] = [
  {
    id: "box",
    title: "Коробочное",
    sanskrit: "Сама-вритти",
    purposes: ["focus", "calm"],
    level: 1,
    formula: "4 · 4 · 4 · 4",
    minutes: [3, 5, 10],
    gradient: ["#6ea8fe", "#4356b8"],
    icon: "square",
    benefit:
      "Четыре равные фазы держат ритм, как рамка. Дыхание морпехов и спортсменов перед стартом: успокаивает и собирает внимание за минуту.",
    how: [
      "Сядь ровно, плечи расслаблены.",
      "4 секунды вдох, 4 — задержка, 4 — выдох, 4 — пауза.",
      "Считай про себя, не форсируй объём — ровность важнее глубины.",
    ],
    pattern: [
      { kind: "inhale", seconds: 4, cue: "Вдох носом" },
      { kind: "hold", seconds: 4, cue: "Мягкая задержка" },
      { kind: "exhale", seconds: 4, cue: "Выдох носом" },
      { kind: "rest", seconds: 4, cue: "Спокойная пауза" },
    ],
  },
  {
    id: "478",
    title: "Дыхание 4-7-8",
    sanskrit: "Метод Эндрю Вейла",
    purposes: ["sleep", "calm"],
    level: 1,
    formula: "4 · 7 · 8",
    minutes: [3, 5, 10],
    gradient: ["#6f7bd9", "#40357c"],
    icon: "cloudMoon",
    benefit:
      "Длинный выдох со звуком «х-у-у» тормозит нервную систему: классика для засыпания и снятия тревоги. Первые циклы могут кружиться мысли — это нормально.",
    how: [
      "Коснись кончиком языка нёба за передними зубами.",
      "4 секунды вдох носом, 7 — задержка, 8 — выдох через рот со звуком.",
      "Начни с 4 циклов, доведи до 8.",
    ],
    pattern: [
      { kind: "inhale", seconds: 4, cue: "Вдох носом" },
      { kind: "hold", seconds: 7, cue: "Задержка" },
      { kind: "exhale", seconds: 8, cue: "Выдох ртом со звуком «х-у-у»" },
    ],
  },
  {
    id: "long-exhale",
    title: "Торможение 1:2",
    sanskrit: "Вилома",
    purposes: ["calm", "sleep"],
    level: 1,
    formula: "4 · 8",
    minutes: [3, 5, 10],
    gradient: ["#8ec5a8", "#3f7a68"],
    icon: "feather",
    benefit:
      "Выдох вдвое длиннее вдоха — самый быстрый способ включить парасимпатику. Базовая практика перед медитацией и после тяжёлого дня.",
    how: [
      "Обычный вдох носом на 4 счёта.",
      "Медленный, непрерывный выдох на 8 счётов.",
      "Представь, что выдох тает сам собой, без усилия.",
    ],
    pattern: [
      { kind: "inhale", seconds: 4, cue: "Вдох носом" },
      { kind: "exhale", seconds: 8, cue: "Длинный выдох носом" },
    ],
  },
  {
    id: "coherent",
    title: "Резонансное",
    sanskrit: "Когерентное 5.5",
    purposes: ["calm", "focus"],
    level: 1,
    formula: "5.5 · 5.5",
    minutes: [5, 10],
    gradient: ["#64c7cc", "#2c6f8f"],
    icon: "heartPulse",
    benefit:
      "Частота ~5.5 дыханий в минуту — резонанс сердечного ритма: пульс и давление выравниваются, вариабельность растёт. Исследовательская классика когерентного дыхания.",
    how: [
      "Дыши носом, плавно и без задержек.",
      "5.5 секунд вдох, 5.5 секунд выдох.",
      "Не углубляй дыхание — дыши так, как дышится легко.",
    ],
    pattern: [
      { kind: "inhale", seconds: 5.5, cue: "Плавный вдох" },
      { kind: "exhale", seconds: 5.5, cue: "Плавный выдох" },
    ],
  },
  {
    id: "sigh",
    title: "Двойной вдох",
    sanskrit: "Циклическое вздыхание",
    purposes: ["calm", "focus"],
    level: 1,
    formula: "3 + 1.5 · 6",
    minutes: [3, 5],
    gradient: ["#8fd0c9", "#38788a"],
    icon: "cloudDrizzle",
    benefit:
      "«Физиологический вздох» из Стэнфордского исследования (Balban et al., 2023): двойной вдох расправляет альвеолы, длинный выдох сбрасывает CO₂ — тревога снижается за 5 минут в день быстрее, чем от созерцательной медитации.",
    how: [
      "Глубокий вдох носом на 3 счёта.",
      "Сразу короткий «добор» сверху на 1.5 счёта.",
      "Долгий медленный выдох через рот на 6 счётов.",
    ],
    pattern: [
      { kind: "inhale", seconds: 3, cue: "Вдох носом" },
      { kind: "inhale", seconds: 1.5, cue: "Короткий добор сверху" },
      { kind: "exhale", seconds: 6, cue: "Длинный выдох ртом" },
    ],
  },
  {
    id: "nadi",
    title: "Попеременное",
    sanskrit: "Нади Шодхана",
    purposes: ["focus", "calm"],
    level: 2,
    formula: "4 · 4 · 8",
    minutes: [3, 5, 10],
    gradient: ["#b48ce0", "#5c3f9e"],
    icon: "arrowLeftRight",
    benefit:
      "«Очищение каналов»: дыхание поочерёдно ноздрями выравнивает полушария. Лучший разогрев перед медитацией; задержка в середине делает дыхание медленным и ровным.",
    how: [
      "Большим пальцем закрывай правую ноздрю, безымянным — левую.",
      "Вдох слева, задержка, выдох справа.",
      "Потом вдох справа, задержка, выдох слева — это один цикл.",
    ],
    pattern: [
      { kind: "inhale", seconds: 4, nostril: "left", cue: "Вдох левой ноздрёй" },
      { kind: "hold", seconds: 4, nostril: "both", cue: "Задержка" },
      { kind: "exhale", seconds: 8, nostril: "right", cue: "Выдох правой ноздрёй" },
      { kind: "inhale", seconds: 4, nostril: "right", cue: "Вдох правой ноздрёй" },
      { kind: "hold", seconds: 4, nostril: "both", cue: "Задержка" },
      { kind: "exhale", seconds: 8, nostril: "left", cue: "Выдох левой ноздрёй" },
    ],
  },
  {
    id: "chandra",
    title: "Лунное",
    sanskrit: "Чандра Бхедана",
    purposes: ["calm", "sleep"],
    level: 2,
    formula: "4 · 2 · 8 · Л",
    minutes: [3, 5],
    gradient: ["#a5b4fc", "#48518f"],
    icon: "moon",
    benefit:
      "Дыхание через «лунную» левую ноздрю охлаждает и усыпляет: в йоге им гасят избыток жара и возбуждения. Хороший вариант, когда 4-7-8 кажется слишком длинным.",
    how: [
      "Закрой правую ноздрю большим пальцем.",
      "Вдох левой ноздрёй на 4 счёта, короткая задержка.",
      "Выдох правой ноздрёй на 8 счётов.",
    ],
    pattern: [
      { kind: "inhale", seconds: 4, nostril: "left", cue: "Вдох левой ноздрёй" },
      { kind: "hold", seconds: 2, nostril: "both", cue: "Задержка" },
      { kind: "exhale", seconds: 8, nostril: "right", cue: "Выдох правой ноздрёй" },
    ],
  },
  {
    id: "surya",
    title: "Солнечное",
    sanskrit: "Сурья Бхедана",
    purposes: ["energy", "focus"],
    level: 2,
    formula: "4 · 4 · 8 · П",
    minutes: [3, 5],
    gradient: ["#ffd166", "#e0642f"],
    icon: "sun",
    benefit:
      "Дыхание через «солнечную» правую ноздрю прогревает и бодрит: поднимает энергию и ясность, когда нет сил, а кофе не хочется. Зеркальная пара к лунному.",
    how: [
      "Закрой левую ноздрю безымянным пальцем.",
      "Вдох правой ноздрёй на 4 счёта, задержка.",
      "Выдох левой ноздрёй на 8 счётов.",
    ],
    pattern: [
      { kind: "inhale", seconds: 4, nostril: "right", cue: "Вдох правой ноздрёй" },
      { kind: "hold", seconds: 4, nostril: "both", cue: "Задержка" },
      { kind: "exhale", seconds: 8, nostril: "left", cue: "Выдох левой ноздрёй" },
    ],
  },
  {
    id: "kapalabhati",
    title: "Огненное дыхание",
    sanskrit: "Капалабхати",
    purposes: ["energy"],
    level: 2,
    formula: "3 × 20 вдохов",
    minutes: [3],
    gradient: ["#ff8a3d", "#c93b52"],
    icon: "flame",
    benefit:
      "Серия резких выдохов животом «выбивает» застоявшийся воздух и будит диафрагму: голова проясняется, тело теплеет. Классика шаткармы и утреннего разогрева.",
    how: [
      "Сядь ровно, живот свободен.",
      "Резкий выдох животом — вдох приходит сам, без усилия.",
      "20 вдохов подряд, потом пауза со свободным дыханием. Три раунда.",
    ],
    safety:
      "Не практиковать при беременности, гипертонии, эпилепсии и сразу после еды.",
    sequence: [
      {
        label: "Раунд",
        repeats: 3,
        steps: [
          ...breaths(
            20,
            [
              { kind: "exhale", seconds: 1 },
              { kind: "inhale", seconds: 1 },
            ],
            "Вдох приходит сам",
            "Резкий выдох животом",
          ),
          { kind: "rest", seconds: 15, cue: "Дыши свободно — наблюдай ощущения" },
        ],
      },
    ],
  },
  {
    id: "bhastrika",
    title: "Кузнечные мехи",
    sanskrit: "Бхастрика",
    purposes: ["energy"],
    level: 2,
    formula: "3 × 15 вдохов",
    minutes: [3],
    gradient: ["#ffb347", "#d94f63"],
    icon: "wind",
    benefit:
      "Сильные равные вдохи и выдохи раздувает внутренний огонь: усиливается кровоток, тело теплеет, энергия заметно поднимается. Мощнее капалабхати — стартуй осторожно.",
    how: [
      "Сильный вдох и сильный выдох носом, равные по силе.",
      "Живот работает как мехи, грудь почти не двигается.",
      "15 вдохов, пауза со свободным дыханием, три раунда.",
    ],
    safety:
      "Не практиковать при беременности, гипертонии, панических атаках и сразу после еды.",
    sequence: [
      {
        label: "Раунд",
        repeats: 3,
        steps: [
          ...breaths(
            15,
            [
              { kind: "inhale", seconds: 1.2 },
              { kind: "exhale", seconds: 1.2 },
            ],
            "Сильный вдох",
            "Сильный выдох",
          ),
          { kind: "rest", seconds: 20, cue: "Свободное дыхание — расслабь плечи" },
        ],
      },
    ],
  },
  {
    id: "wimhof",
    title: "Дыхание Вим Хофа",
    sanskrit: "Метод Вим Хофа",
    purposes: ["energy"],
    level: 3,
    formula: "3 раунда × 30",
    minutes: [9],
    gradient: ["#7ad0ff", "#3b5fc4"],
    icon: "mountainSnow",
    benefit:
      "Гипервентиляция с длинными задержками на выдохе: адреналин, тепло и лёгкая эйфория. Третий раунд обычно самый длинный по задержке — держи, сколько комфортно, без насилия над собой.",
    how: [
      "30 глубоких вдохов: полный вдох, расслабленный выдох.",
      "После 30-го — выдох наполовину и задержка, сколько комфортно.",
      "Полный вдох, задержка 15 секунд, выдох. Повторить 3 раунда.",
    ],
    safety: "Только лёжа или сидя, никогда за рулём и в воде. Не при беременности и эпилепсии.",
    sequence: [
      {
        label: "Раунд",
        repeats: 3,
        steps: [
          ...breaths(
            30,
            [
              { kind: "inhale", seconds: 2 },
              { kind: "exhale", seconds: 1.5 },
            ],
            "Полный вдох",
            "Расслабленный выдох",
          ),
          { kind: "rest", seconds: 60, cue: "Выдохни наполовину и задержи — сколько комфортно" },
          { kind: "hold", seconds: 15, cue: "Полный вдох — задержи на 15 секунд" },
        ],
      },
    ],
  },
  {
    id: "ujjayi",
    title: "Дыхание океана",
    sanskrit: "Уджайи",
    purposes: ["classic", "focus"],
    level: 2,
    formula: "4 · 2 · 6",
    minutes: [5, 10],
    gradient: ["#57b8a2", "#1f6e63"],
    icon: "waves",
    benefit:
      "Сужение голосовой щели даёт шум прибоя на вдохе и выдохе. «Победное дыхание» асан: держит внимание внутри и растягивает дыхание без напряжения.",
    how: [
      "Слегка сожми горло, как будто сглатываешь слог «х-а».",
      "Вдох носом со звуком океана, короткая задержка.",
      "Выдох носом с тем же звуком, чуть длиннее вдоха.",
    ],
    pattern: [
      { kind: "inhale", seconds: 4, cue: "Вдох со звуком океана" },
      { kind: "hold", seconds: 2, cue: "Задержка" },
      { kind: "exhale", seconds: 6, cue: "Выдох со звуком океана" },
    ],
  },
  {
    id: "sitali",
    title: "Охлаждающее",
    sanskrit: "Ситали",
    purposes: ["classic", "calm"],
    level: 1,
    formula: "4 · 2 · 6",
    minutes: [3, 5],
    gradient: ["#9be3e0", "#2f97a8"],
    icon: "snowflake",
    benefit:
      "Вдох через свёрнутый трубочкой язык буквально охлаждает: снимает жар, жажду и раздражение. Идеальна летом, после динамичной практики или вспышки гнева.",
    how: [
      "Сверни язык трубочкой и высуни его чуть вперёд.",
      "Вдох через «трубочку» — прохладный воздух по языку.",
      "Убери язык, задержка и выдох носом.",
      "Если язык не сворачивается — дыши через сжатые зубы (ситкари).",
    ],
    pattern: [
      { kind: "inhale", seconds: 4, cue: "Вдох через свёрнутый язык" },
      { kind: "hold", seconds: 2, cue: "Задержка" },
      { kind: "exhale", seconds: 6, nostril: "both", cue: "Выдох носом" },
    ],
  },
  {
    id: "bhramari",
    title: "Дыхание пчелы",
    sanskrit: "Бхрамари",
    purposes: ["classic", "sleep", "calm"],
    level: 1,
    formula: "4 · 8 гуд",
    minutes: [3, 5],
    gradient: ["#e2a4d8", "#7c4bab"],
    icon: "audio",
    benefit:
      "Низкое гудение «мм-м-м» на выдохе вибрирует в груди и блуждающем нерве: шум в голове и тревога стихают за несколько гудков. Самая быстрая дорога в тишину перед сном.",
    how: [
      "Закрой глаза, большими пальцами мягко заткни уши.",
      "Вдох носом, на выдохе гуди низкое «мм-м-м».",
      "Ощути вибрацию в губах, скулах и груди.",
    ],
    pattern: [
      { kind: "inhale", seconds: 4, cue: "Вдох носом" },
      { kind: "exhale", seconds: 8, hum: true, cue: "Гуди «мм-м-м» на выдохе" },
    ],
  },
  {
    id: "full-yogic",
    title: "Полное дыхание",
    sanskrit: "Диргха Свасам",
    purposes: ["classic", "calm"],
    level: 1,
    formula: "6 · 2 · 8",
    minutes: [3, 5],
    gradient: ["#a3d977", "#3f8a4e"],
    icon: "flower",
    benefit:
      "Трёхчастное дыхание: живот, грудь, ключицы наполняются волной и опустошаются в обратном порядке. Учит дышать всем объёмом лёгких — фундамент всех пранаям.",
    how: [
      "Положи ладонь на живот: вдох наполняет низ.",
      "Волна поднимается в грудь и ключицы — единым движением.",
      "Выдох в обратном порядке: ключицы, грудь, живот.",
    ],
    pattern: [
      { kind: "inhale", seconds: 6, cue: "Живот → грудь → ключицы" },
      { kind: "hold", seconds: 2, cue: "Задержка" },
      { kind: "exhale", seconds: 8, cue: "Ключицы → грудь → живот" },
    ],
  },
];

export function practiceById(id: string): Practice | undefined {
  return PRACTICES.find((practice) => practice.id === id);
}

export const PURPOSE_TABS: { id: Purpose | "all"; label: string; icon: string }[] = [
  { id: "all", label: "Все", icon: "sparkles" },
  { id: "energy", label: "Энергия", icon: "battery" },
  { id: "calm", label: "Спокойствие", icon: "feather" },
  { id: "focus", label: "Фокус", icon: "circle" },
  { id: "sleep", label: "Сон", icon: "moonStar" },
  { id: "classic", label: "Классика", icon: "flower" },
];

/** Подсказка по времени суток: какую практику открыть прямо сейчас. */
export function timeOfDayRecommendation(hour: number): { label: string; practice: Practice } {
  const pick = (id: string) => practiceById(id)!;
  if (hour < 5) return { label: "Глубокая ночь — убаюкает", practice: pick("chandra") };
  if (hour < 11) return { label: "Утро — разбудит тело", practice: pick("kapalabhati") };
  if (hour < 17) return { label: "День — соберёт фокус", practice: pick("box") };
  if (hour < 21) return { label: "Вечер — выровняет пульс", practice: pick("coherent") };
  return { label: "Поздний вечер — подготовит ко сну", practice: pick("478") };
}

/** hex → rgba() с прозрачностью: для свечений сцены из градиента практики. */
export function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
