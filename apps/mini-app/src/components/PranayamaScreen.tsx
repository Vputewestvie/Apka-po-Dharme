import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  AudioLines,
  BatteryCharging,
  ChevronLeft,
  CircleDot,
  CloudDrizzle,
  CloudMoon,
  Feather,
  Flame,
  Flower2,
  HeartPulse,
  Moon,
  MoonStar,
  MountainSnow,
  Music4,
  Pause,
  Play,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Square,
  Sun,
  TriangleAlert,
  Waves,
  Wind,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PracticeDto, ScheduledPracticeDto } from "../types";
import {
  PRACTICES,
  PURPOSE_TABS,
  buildSessionPlan,
  practiceById,
  practiceDurationLabel,
  timeOfDayRecommendation,
  withAlpha,
} from "../pranayamaData";
import type { Practice, Purpose, Step } from "../pranayamaData";

/**
 * Пранаяма — раздел с каталогом дыхательных практик и иммерсивной сессией.
 *
 * Каталог собран по лучшим breathwork-приложениям: цели-табы как в Breathwrk
 * (энергия / спокойствие / фокус / сон / классика), секвенции с раундами и
 * счётом дыханий как в One Deep Breath (Капалабхати 3×20, Вим Хоф 3×30),
 * подсказка «что дышать сейчас» по времени суток.
 *
 * Сессия («свет в тёмной воде»): тёмная сцена в градиенте выбранной практики,
 * светящийся орб растёт на вдохе и сжимается на выдохе, смена фаз озвучена
 * тоном (WebAudio) и вибрацией Telegram HapticFeedback — можно практиковать
 * с закрытыми глазами. Музыка — глобальный плеер поющих чаш: кнопка «Музыка»
 * открывает его панель через CustomEvent.
 */

const ICONS: Record<string, LucideIcon> = {
  square: Square,
  cloudMoon: CloudMoon,
  feather: Feather,
  heartPulse: HeartPulse,
  cloudDrizzle: CloudDrizzle,
  arrowLeftRight: ArrowLeftRight,
  moon: Moon,
  sun: Sun,
  flame: Flame,
  wind: Wind,
  mountainSnow: MountainSnow,
  waves: Waves,
  snowflake: Snowflake,
  audio: AudioLines,
  flower: Flower2,
  sliders: SlidersHorizontal,
  sparkles: Sparkles,
  battery: BatteryCharging,
  circle: CircleDot,
  moonStar: MoonStar,
};

const TAB_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  battery: BatteryCharging,
  feather: Feather,
  circle: CircleDot,
  moonStar: MoonStar,
  flower: Flower2,
};

type PhaseKind = Step["kind"];

const PHASE_LABELS: Record<PhaseKind, string> = {
  inhale: "Вдох",
  hold: "Задержка",
  exhale: "Выдох",
  rest: "Пауза",
};

/** Орб: масштабы для каждой фазы и тон, которым фаза озвучивается. */
const SCALE: Record<PhaseKind, number> = { inhale: 1, hold: 1, exhale: 0.58, rest: 0.58 };
const TONE: Record<PhaseKind, number> = { inhale: 523.25, hold: 659.25, exhale: 392, rest: 329.63 };
// «soft» — самый лёгкий тактильный стиль Telegram: дыхание не должно «стучать».
const HAPTIC: Record<PhaseKind, "soft" | "light" | "medium"> = {
  inhale: "soft",
  hold: "soft",
  exhale: "soft",
  rest: "soft",
};

const CUSTOM_KEY = "pranayama-custom-v1";
const SOUND_KEY = "pranayama-sound-v1";
const VIBRO_KEY = "pranayama-vibro-v1";

type CustomPhases = [number, number, number, number];

function loadCustom(): CustomPhases {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [4, 4, 4, 4];
    const parsed = JSON.parse(raw) as CustomPhases;
    return [0, 1, 2, 3].map((i) => Math.min(20, Math.max(0, Number(parsed[i]) || 0))) as CustomPhases;
  } catch {
    return [4, 4, 4, 4];
  }
}

/** Короткий тон на смене фазы: синус с мягкой огибающей, без щелчков. */
class BreathTone {
  private ctx: AudioContext | null = null;

  ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.ctx = new Ctor();
    return this.ctx;
  }

  private prepare(): AudioContext | null {
    const ctx = this.ensure();
    if (!ctx) return null;
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  }

  ping(freq: number) {
    const ctx = this.prepare();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.7);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  /** Тянущийся тон для гудящих практик (Бхрамари). */
  hum(freq: number, seconds: number) {
    const ctx = this.prepare();
    if (!ctx) return;

    const duration = Math.min(8, Math.max(1.5, seconds));
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.25);
    gain.gain.setValueAtTime(0.06, now + duration - 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  close() {
    void this.ctx?.close();
    this.ctx = null;
  }
}

function triggerHaptic(kind: PhaseKind, enabled: boolean) {
  if (!enabled) return;
  try {
    const tg = (window as unknown as Record<string, unknown>).Telegram as
      | (Record<string, unknown> & { WebApp?: Record<string, unknown> })
      | undefined;
    const haptic = tg?.WebApp?.HapticFeedback as
      | { impactOccurred?: (style: string) => void }
      | undefined;
    haptic?.impactOccurred?.(HAPTIC[kind]);
    if (!haptic && typeof navigator.vibrate === "function") navigator.vibrate(20);
  } catch {
    // Вибрация недоступна — это не ошибка сессии.
  }
}

/** Дыхательные практики из плана дня — к ним можно привязать сессию. */
export function isBreathingPractice(practice: PracticeDto): boolean {
  const lower = practice.category.toLowerCase();
  return lower.includes("дых") || lower.includes("prana");
}

type PranayamaScreenProps = {
  scheduledItems: ScheduledPracticeDto[];
  practiceMap: Map<string, PracticeDto>;
  onCompletePractice: (item: ScheduledPracticeDto) => Promise<void>;
  onCreateDiary: (input: {
    scheduledPracticeId: string;
    practiceId: string;
    text: string;
  }) => Promise<void>;
};

export function PranayamaScreen(props: PranayamaScreenProps) {
  const breathingItems = useMemo(
    () =>
      props.scheduledItems
        .filter((item) => item.status !== "completed" && item.status !== "skipped")
        .filter((item) => {
          const practice = props.practiceMap.get(item.practiceId);
          return practice ? isBreathingPractice(practice) : false;
        }),
    [props.scheduledItems, props.practiceMap],
  );

  const [purpose, setPurpose] = useState<Purpose | "all">("all");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [linkedId, setLinkedId] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<number>(5);
  const [custom, setCustom] = useState<CustomPhases>(loadCustom);
  const [customMinutes, setCustomMinutes] = useState<number>(5);
  const [soundOn, setSoundOn] = useState<boolean>(() => localStorage.getItem(SOUND_KEY) !== "off");
  const [vibroOn, setVibroOn] = useState<boolean>(() => localStorage.getItem(VIBRO_KEY) !== "off");
  const [session, setSession] = useState<{ practice: Practice; minutes: number } | null>(null);

  const recommend = useMemo(() => timeOfDayRecommendation(new Date().getHours()), []);

  function updateSound(next: boolean) {
    setSoundOn(next);
    localStorage.setItem(SOUND_KEY, next ? "on" : "off");
  }

  function updateVibro(next: boolean) {
    setVibroOn(next);
    localStorage.setItem(VIBRO_KEY, next ? "on" : "off");
  }

  function openDetail(id: string) {
    const practice = id === "custom" ? null : practiceById(id);
    if (practice) {
      // Средний вариант длительности — разумный дефолт из списка практики.
      setMinutes(practice.minutes[Math.floor(practice.minutes.length / 2)] ?? practice.minutes[0]);
    }
    setDetailId(id);
  }

  function updateCustom(index: number, value: number) {
    setCustom((prev) => {
      const next = [...prev] as CustomPhases;
      next[index] = Math.min(20, Math.max(0, value));
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
      return next;
    });
  }

  // Свой ритм доступен, только если вдох и выдох больше нуля.
  const customValid = custom[0] > 0 && custom[2] > 0;

  const customPractice: Practice = useMemo(
    () => ({
      id: "custom",
      title: "Свой ритм",
      sanskrit: "Конструктор",
      purposes: ["focus"],
      level: 1,
      formula: `${custom[0]} · ${custom[1]} · ${custom[2]} · ${custom[3]}`,
      minutes: [3, 5, 10],
      gradient: ["#8b84d9", "#4e4694"],
      icon: "sliders",
      benefit: "Собственный ритм: вдох · задержка · выдох · пауза — собери любую пропорцию.",
      how: ["Настрой фазы степперами и нажми «Начать»."],
      pattern: (
        [
          { kind: "inhale", seconds: custom[0], cue: "Вдох" },
          { kind: "hold", seconds: custom[1], cue: "Задержка" },
          { kind: "exhale", seconds: custom[2], cue: "Выдох" },
          { kind: "rest", seconds: custom[3], cue: "Пауза" },
        ] as Step[]
      ).filter((step) => step.seconds > 0),
    }),
    [custom],
  );

  const detail = detailId === "custom" ? customPractice : detailId ? practiceById(detailId) : null;

  if (session) {
    return (
      <BreathingSession
        practice={session.practice}
        minutes={session.minutes}
        linkedItem={
          linkedId ? props.scheduledItems.find((item) => item.id === linkedId) ?? null : null
        }
        linkedPractice={
          linkedId
            ? props.practiceMap.get(
                props.scheduledItems.find((item) => item.id === linkedId)?.practiceId ?? "",
              ) ?? null
            : null
        }
        soundOn={soundOn}
        vibroOn={vibroOn}
        onToggleSound={() => updateSound(!soundOn)}
        onToggleVibro={() => updateVibro(!vibroOn)}
        onExit={() => setSession(null)}
        onCompletePractice={props.onCompletePractice}
        onCreateDiary={props.onCreateDiary}
      />
    );
  }

  if (detail) {
    const Icon = ICONS[detail.icon] ?? Wind;
    const isCustom = detail.id === "custom";
    const isSequence = Boolean(detail.sequence?.length);
    const chosenMinutes = isCustom ? customMinutes : minutes;

    return (
      <section className="stack">
        <button type="button" className="ghost-button prana-back" onClick={() => setDetailId(null)}>
          <ChevronLeft size={16} />
          Все практики
        </button>

        <article className="prana-hero" style={{ background: gradientOf(detail) }}>
          <span className="prana-hero-icon">
            <Icon size={24} />
          </span>
          <span className="prana-sanskrit">{detail.sanskrit}</span>
          <h2>{detail.title}</h2>
          <span className="prana-formula-chip">{detail.formula}</span>
          <span className="prana-hero-meta">
            <LevelDots level={detail.level} />
            <i>·</i>
            {practiceDurationLabel(detail)}
          </span>
        </article>

        <article className="panel">
          <p className="prana-benefit">{detail.benefit}</p>
          {detail.safety ? (
            <p className="prana-safety">
              <TriangleAlert size={15} />
              {detail.safety}
            </p>
          ) : null}
        </article>

        <article className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Инструкция</span>
              <h2>Как практиковать</h2>
            </div>
          </div>
          <ol className="prana-how">
            {detail.how.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </article>

        <article className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Сессия</span>
              <h2>Длительность</h2>
            </div>
          </div>
          <div className="prana-duration">
            {isSequence ? (
              <span className="chip chip-active">{practiceDurationLabel(detail)}</span>
            ) : (
              detail.minutes.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={chosenMinutes === option ? "chip chip-active" : "chip"}
                  aria-pressed={chosenMinutes === option}
                  onClick={() => (isCustom ? setCustomMinutes(option) : setMinutes(option))}
                >
                  {option} мин
                </button>
              ))
            )}
          </div>

          {!isCustom && breathingItems.length > 0 ? (
            <div className="breath-link">
              <span className="soundbath-label">Привязать к плану дня</span>
              <div className="breath-chips">
                <button
                  type="button"
                  className={linkedId === null ? "chip chip-active" : "chip"}
                  aria-pressed={linkedId === null}
                  onClick={() => setLinkedId(null)}
                >
                  Без записи
                </button>
                {breathingItems.map((item) => {
                  const practice = props.practiceMap.get(item.practiceId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={linkedId === item.id ? "chip chip-active" : "chip"}
                      aria-pressed={linkedId === item.id}
                      onClick={() => setLinkedId(item.id)}
                    >
                      {practice?.title ?? "Практика"}
                    </button>
                  );
                })}
              </div>
              <p className="pattern-note">
                Привязанная практика после сессии отмечается выполненной — попадёт в статистику
                и автоотчёт дня.
              </p>
            </div>
          ) : null}

          <button
            type="button"
            className="primary-button breath-start"
            disabled={!detail.pattern?.length && !isSequence}
            onClick={() => setSession({ practice: detail, minutes: chosenMinutes })}
          >
            <Wind size={16} />
            Начать практику
          </button>
        </article>
      </section>
    );
  }

  const visible =
    purpose === "all" ? PRACTICES : PRACTICES.filter((p) => p.purposes.includes(purpose));
  const RecIcon = ICONS[recommend.practice.icon] ?? Wind;

  return (
    <section className="stack">
      <article className="panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">Пранаяма</span>
            <h2>Дыхание</h2>
          </div>
        </div>
        <p className="plan-empty">
          15 практик от классической пранаямы до современного breathwork: орб ведёт фазы, звук и
          вибрация помогают дышать с закрытыми глазами.
        </p>

        <button
          type="button"
          className="prana-recommend"
          onClick={() => openDetail(recommend.practice.id)}
        >
          <span className="prana-recommend-icon">
            <RecIcon size={16} />
          </span>
          <span className="prana-recommend-body">
            <strong>{recommend.practice.title}</strong>
            <em>{recommend.label}</em>
          </span>
          <ChevronLeft size={14} className="prana-recommend-arrow" />
        </button>
      </article>

      <div className="prana-tabs" role="tablist" aria-label="Цель практики">
        {PURPOSE_TABS.map((tab) => {
          const TabIcon = TAB_ICONS[tab.icon] ?? Sparkles;
          const active = purpose === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={active ? "prana-tab is-active" : "prana-tab"}
              onClick={() => setPurpose(tab.id)}
            >
              <TabIcon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="prana-grid">
        {visible.map((practice) => {
          const Icon = ICONS[practice.icon] ?? Wind;
          return (
            <button
              key={practice.id}
              type="button"
              className="prana-card"
              style={{ background: gradientOf(practice) }}
              onClick={() => openDetail(practice.id)}
            >
              <span className="prana-card-icon">
                <Icon size={18} />
              </span>
              <strong>{practice.title}</strong>
              <span className="prana-sanskrit">{practice.sanskrit}</span>
              <span className="prana-card-meta">
                {practiceDurationLabel(practice)}
                <LevelDots level={practice.level} />
              </span>
            </button>
          );
        })}
      </div>

      <article className="panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">Конструктор</span>
            <h2>Свой ритм</h2>
          </div>
          <button
            type="button"
            className="ghost-button"
            aria-label="Открыть конструктор ритма"
            title="Открыть конструктор"
            onClick={() => openDetail("custom")}
          >
            <SlidersHorizontal size={16} />
          </button>
        </div>
        <div className="breath-steppers">
          {(["Вдох", "Задержка", "Выдох", "Пауза"] as const).map((label, index) => (
            <div key={label} className="breath-stepper">
              <span>{label}</span>
              <div className="breath-stepper-controls">
                <button
                  type="button"
                  className="chip"
                  aria-label={`${label} меньше`}
                  disabled={custom[index] === 0}
                  onClick={() => updateCustom(index, custom[index] - 1)}
                >
                  −
                </button>
                <strong>{custom[index]}</strong>
                <button
                  type="button"
                  className="chip"
                  aria-label={`${label} больше`}
                  disabled={custom[index] === 20}
                  onClick={() => updateCustom(index, custom[index] + 1)}
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>
        {!customValid ? (
          <p className="pattern-note">Вдох и выдох должны быть больше нуля.</p>
        ) : null}
        <div className="prana-duration">
          {customPractice.minutes.map((option) => (
            <button
              key={option}
              type="button"
              className={customMinutes === option ? "chip chip-active" : "chip"}
              aria-pressed={customMinutes === option}
              onClick={() => setCustomMinutes(option)}
            >
              {option} мин
            </button>
          ))}
        </div>
        <button
          type="button"
          className="primary-button breath-start"
          disabled={!customValid}
          onClick={() => setSession({ practice: customPractice, minutes: customMinutes })}
        >
          <Wind size={16} />
          Начать практику
        </button>
      </article>
    </section>
  );
}

function gradientOf(practice: Practice): string {
  return `linear-gradient(135deg, ${practice.gradient[0]}, ${practice.gradient[1]})`;
}

function LevelDots(props: { level: 1 | 2 | 3 }) {
  return (
    <span className="prana-level" aria-label={`Сложность ${props.level} из 3`}>
      {[1, 2, 3].map((dot) => (
        <i key={dot} className={dot <= props.level ? "on" : undefined} />
      ))}
    </span>
  );
}

function BreathingSession(props: {
  practice: Practice;
  minutes: number;
  linkedItem: ScheduledPracticeDto | null;
  linkedPractice: PracticeDto | null;
  soundOn: boolean;
  vibroOn: boolean;
  onToggleSound: () => void;
  onToggleVibro: () => void;
  onExit: () => void;
  onCompletePractice: (item: ScheduledPracticeDto) => Promise<void>;
  onCreateDiary: (input: {
    scheduledPracticeId: string;
    practiceId: string;
    text: string;
  }) => Promise<void>;
}) {
  const { practice } = props;
  const plan = useMemo(() => buildSessionPlan(practice, props.minutes), [practice, props.minutes]);

  const [running, setRunning] = useState(true);
  const [finished, setFinished] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(1, Math.ceil(plan.steps[0]?.seconds ?? 1)),
  );
  // Счётчик завершённых циклов (loop-режим).
  const [cycles, setCycles] = useState(0);
  const [elapsedLabel, setElapsedLabel] = useState("0:00");
  const [diaryText, setDiaryText] = useState("");
  const [diarySaved, setDiarySaved] = useState(false);
  const [completing, setCompleting] = useState(false);

  const toneRef = useRef<BreathTone | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseStartRef = useRef(performance.now());
  const phaseRemainRef = useRef<number | null>(null); // остаток фазы при паузе, мс
  const runMsRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);
  const ringRef = useRef<SVGCircleElement | null>(null);
  // Индекс фазы живёт в ref: движок читает актуальное значение, не пересоздавая
  // rAF-цикл на каждую смену фазы. ВАЖНО: ref синхронизируется на каждом
  // переходе — раньше он оставался нулём, и движок вечно возвращался ко второй
  // фазе паттерна («постоянная задержка» при ритме 5-5-5-2).
  const stepIdxRef = useRef(0);
  const stateRef = useRef({ running: true, soundOn: props.soundOn, vibroOn: props.vibroOn });
  stateRef.current = { running, soundOn: props.soundOn, vibroOn: props.vibroOn };

  const step = plan.steps[Math.min(stepIdx, plan.steps.length - 1)];

  const startCues = useCallback((next: Step) => {
    if (stateRef.current.soundOn) {
      if (next.hum) {
        toneRef.current?.hum(196, next.seconds);
      } else if (next.seconds > 1.5) {
        // На быстрых дыханиях (капалабхати, бхастрика) тон на каждом вдохе
        // превращается в метроном — оставляем только вибрацию.
        toneRef.current?.ping(TONE[next.kind]);
      }
    }
    triggerHaptic(next.kind, stateRef.current.vibroOn);
  }, []);

  useEffect(() => {
    toneRef.current = new BreathTone();
    return () => {
      toneRef.current?.close();
      toneRef.current = null;
    };
  }, []);

  function finish() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setRunning(false);
    setFinished(true);
  }

  // Движок фаз: requestAnimationFrame, точное время через performance.now().
  // Дочерние фазы двигают setState только при смене целых секунд — перерисовка
  // раз в секунду, не 60 раз.
  useEffect(() => {
    if (finished) return;

    const updateElapsed = () => {
      const totalSec = Math.floor(runMsRef.current / 1000);
      const label = `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
      setElapsedLabel((prev) => (prev === label ? prev : label));
    };

    const tick = (now: number) => {
      const raf = rafRef.current;
      if (raf === null) return;

      const delta = lastTickRef.current === null ? 0 : now - lastTickRef.current;
      lastTickRef.current = now;

      if (!stateRef.current.running) {
        // На паузе прогресс и отсчёт заморожены.
        updateElapsed();
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      runMsRef.current += delta;
      const steps = plan.steps;
      let idx = stepIdxRef.current;
      let phaseElapsed = now - phaseStartRef.current;

      let guard = 0;
      while (phaseElapsed >= steps[idx].seconds * 1000 && guard++ < 200) {
        phaseElapsed -= steps[idx].seconds * 1000;
        idx += 1;

        if (idx >= steps.length) {
          if (!plan.loop) {
            // Секвенция пройдена целиком — сессия завершена сама.
            finish();
            return;
          }
          idx = 0;
          setCycles((value) => value + 1);
        }

        // Синхронизация ref с состоянием — ключ к корректному ритму.
        stepIdxRef.current = idx;
        setStepIdx(idx);
        setSecondsLeft(Math.max(1, Math.ceil(steps[idx].seconds)));
        startCues(steps[idx]);
        phaseStartRef.current = now - phaseElapsed;
      }

      if (plan.loop && runMsRef.current >= plan.totalMs) {
        finish();
        return;
      }

      const remaining = Math.max(0, steps[idx].seconds * 1000 - phaseElapsed);
      const leftSec = Math.max(1, Math.ceil(remaining / 1000));
      setSecondsLeft((prev) => (prev === leftSec ? prev : leftSec));

      const circle = ringRef.current;
      if (circle) {
        const dur = steps[idx].seconds * 1000;
        const progress = dur > 0 ? phaseElapsed / dur : 1;
        circle.style.strokeDashoffset = String(100 - Math.min(1, progress) * 100);
      }

      updateElapsed();
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTickRef.current = null;
    };
  }, [finished, plan, startCues]);

  function togglePause() {
    if (running) {
      phaseRemainRef.current = Math.max(
        0,
        plan.steps[stepIdxRef.current].seconds * 1000 - (performance.now() - phaseStartRef.current),
      );
      setRunning(false);
    } else {
      phaseStartRef.current = performance.now() - (phaseRemainRef.current ?? 0);
      phaseRemainRef.current = null;
      setRunning(true);
    }
  }

  async function completeLinked() {
    if (!props.linkedItem || completing) return;
    setCompleting(true);
    try {
      await props.onCompletePractice(props.linkedItem);
      props.onExit();
    } finally {
      setCompleting(false);
    }
  }

  async function saveDiary() {
    if (!props.linkedItem || !diaryText.trim() || diarySaved) return;
    await props.onCreateDiary({
      scheduledPracticeId: props.linkedItem.id,
      practiceId: props.linkedItem.practiceId,
      text: diaryText.trim(),
    });
    setDiarySaved(true);
  }

  // finished — экран итога.
  if (finished) {
    const totalSec = Math.round(runMsRef.current / 1000);
    const duration = totalSec < 60 ? `${totalSec} сек` : `${Math.round(totalSec / 60)} мин`;
    return (
      <div className="breath-overlay" role="dialog" aria-modal="true" aria-label="Итог практики">
        <div className="breath-session breath-session--done">
          <span className="eyebrow">{practice.title}</span>
          <h2>Практика завершена</h2>
          <div className="breath-done-metrics">
            <div className="breath-done-metric">
              <strong>{plan.loop ? cycles : "✓"}</strong>
              <span>{plan.loop ? pluralRuCycles(cycles) : "секвенция пройдена"}</span>
            </div>
            <div className="breath-done-metric">
              <strong>{duration}</strong>
              <span>длительность</span>
            </div>
          </div>

          {props.linkedItem ? (
            <>
              <button
                type="button"
                className="primary-button"
                disabled={completing}
                onClick={() => void completeLinked()}
              >
                {completing
                  ? "Сохраняю..."
                  : `Отметить «${props.linkedPractice?.title ?? "практику"}» выполненной`}
              </button>
              <div className="breath-diary">
                {diarySaved ? (
                  <p className="pattern-note">Записано в дневник ✓</p>
                ) : (
                  <>
                    <textarea
                      className="text-area"
                      value={diaryText}
                      onChange={(event) => setDiaryText(event.target.value)}
                      placeholder="Что ты заметил после дыхания? Заметка уйдёт в дневник практики."
                      rows={2}
                      aria-label="Заметка в дневник"
                    />
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={!diaryText.trim()}
                      onClick={() => void saveDiary()}
                    >
                      Записать в дневник
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <p className="pattern-note">
              Сессия не привязана к плану — запись в дневнике можно сделать вручную.
            </p>
          )}
          <button type="button" className="secondary-button" onClick={props.onExit}>
            Готово
          </button>
        </div>
      </div>
    );
  }

  const cycleStart = stepIdx === 0;
  const orbStyle: React.CSSProperties = {
    transform: `scale(${SCALE[step.kind]})`,
    transition: `transform ${Math.max(600, step.seconds * 1000)}ms cubic-bezier(0.45, 0, 0.55, 1)`,
  };
  // Кольца разбегаются ровно столько, сколько длится вдох.
  const inhaleSeconds = plan.steps.find((s) => s.kind === "inhale")?.seconds ?? 4;
  const ringStyle = { "--breath-ring-dur": `${inhaleSeconds}s` } as React.CSSProperties;

  const sceneVars = {
    "--scene-a": withAlpha(practice.gradient[0], 0.26),
    "--scene-b": withAlpha(practice.gradient[1], 0.18),
    "--orb-a": withAlpha(practice.gradient[0], 0.9),
    "--orb-b": withAlpha(practice.gradient[1], 0.6),
    "--orb-glow": withAlpha(practice.gradient[0], 0.38),
  } as React.CSSProperties;

  const totalLabel = fmtDuration(plan.totalMs);
  const bigNumber = step.count ?? secondsLeft;

  return (
    <div
      className="breath-overlay"
      style={sceneVars}
      role="dialog"
      aria-modal="true"
      aria-label={`Пранаяма: ${practice.title}`}
    >
      <div className="breath-session">
        <header className="breath-top">
          <div>
            <span className="eyebrow">{practice.title}</span>
            <span className="breath-formula">{practice.formula}</span>
          </div>
          <div className="breath-toggles">
            <button
              type="button"
              className={props.soundOn ? "chip chip-active" : "chip"}
              aria-pressed={props.soundOn}
              aria-label={props.soundOn ? "Выключить звук фаз" : "Включить звук фаз"}
              onClick={props.onToggleSound}
            >
              Звук
            </button>
            <button
              type="button"
              className={props.vibroOn ? "chip chip-active" : "chip"}
              aria-pressed={props.vibroOn}
              aria-label={props.vibroOn ? "Выключить вибрацию" : "Включить вибрацию"}
              onClick={props.onToggleVibro}
            >
              Вибро
            </button>
          </div>
        </header>

        <div className="breath-progressbar" aria-hidden="true">
          <i style={{ width: `${Math.min(100, (runMsRef.current / plan.totalMs) * 100)}%` }} />
        </div>

        <div className={`breath-stage breath-stage--${step.kind}`}>
          {cycleStart && running ? (
            <span key={cycles} className="breath-ring breath-ring--1" style={ringStyle} />
          ) : null}
          {cycleStart && running ? (
            <span key={`${cycles}-2`} className="breath-ring breath-ring--2" style={ringStyle} />
          ) : null}
          <div className="breath-halo" />
          <div className="breath-orb" style={orbStyle}>
            <svg viewBox="0 0 100 100" className="breath-progress" aria-hidden="true">
              <circle ref={ringRef} cx="50" cy="50" r="47" pathLength={100} />
            </svg>
          </div>
          <div className="breath-readout">
            <span className="breath-phase">{PHASE_LABELS[step.kind]}</span>
            <span className="breath-count">{bigNumber}</span>
            {step.count ? (
              <span className="breath-phase breath-phase--sub">из {step.countTotal}</span>
            ) : null}
            {step.cue ? <span className="breath-cue">{step.cue}</span> : null}
          </div>
        </div>

        <div className="breath-meta">
          <span>
            {plan.loop
              ? `цикл ${cycles + 1}`
              : step.groupLabel
                ? step.groupLabel.toLowerCase()
                : practice.title.toLowerCase()}
          </span>
          <span>
            {elapsedLabel} / {totalLabel}
          </span>
        </div>

        <div className="breath-actions">
          <button type="button" className="secondary-button" onClick={togglePause}>
            {running ? <Pause size={16} /> : <Play size={16} />}
            {running ? "Пауза" : "Продолжить"}
          </button>
          <button
            type="button"
            className="secondary-button breath-music"
            aria-label="Открыть выбор музыки"
            onClick={() => window.dispatchEvent(new CustomEvent("soundbath:toggle"))}
          >
            <Music4 size={16} />
            Музыка
          </button>
          <button type="button" className="primary-button" onClick={finish}>
            <Square size={16} />
            Завершить
          </button>
        </div>
      </div>
    </div>
  );
}

function fmtDuration(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
}

function pluralRuCycles(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "цикл";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return "цикла";
  return "циклов";
}
