import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Music4, Pause, Play, Square } from "lucide-react";
import type { PracticeDto, ScheduledPracticeDto } from "../types";

/**
 * Пранаяма — иммерсивный дыхательный экран.
 *
 * Дизайн («свет в тёмной воде»): тёмная сцена, единственный герой — светящийся
 * орб. Вдох — орб растёт, кольца расходятся; задержка — гало пульсирует;
 * выдох — орб сжимается. Смена фаз сопровождается коротким тоном (WebAudio)
 * и вибрацией Telegram HapticFeedback, поэтому практиковать можно с закрытыми
 * глазами. Музыка — глобальный плеер поющих чаш, кнопка «Музыка» открывает его
 * панель через CustomEvent, а сам FAB поднят над оверлеем.
 */

type PhaseKind = "inhale" | "hold" | "exhale" | "rest";

type Phase = { kind: PhaseKind; seconds: number };

type BreathPattern = {
  id: string;
  title: string;
  formula: string;
  note: string;
  phases: Phase[];
};

type PranayamaScreenProps = {
  scheduledItems: ScheduledPracticeDto[];
  practiceMap: Map<string, PracticeDto>;
  onCompletePractice: (item: ScheduledPracticeDto) => Promise<void>;
  onExit: () => void;
};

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

/** Фазы с нулевой длительностью выбрасываются — так пресеты держат формулу. */
function compact(phases: Phase[]): Phase[] {
  return phases.filter((phase) => phase.seconds > 0);
}

const PRESETS: BreathPattern[] = [
  {
    id: "box",
    title: "Коробочное",
    formula: "4 · 4 · 4 · 4",
    note: "Ровность и внимание. Вдох, задержка, выдох, задержка равны.",
    phases: compact([
      { kind: "inhale", seconds: 4 },
      { kind: "hold", seconds: 4 },
      { kind: "exhale", seconds: 4 },
      { kind: "rest", seconds: 4 },
    ]),
  },
  {
    id: "478",
    title: "Расслабление",
    formula: "4 · 7 · 8",
    note: "Глубокое расслабление, помогает уснуть. Выдох через рот.",
    phases: compact([
      { kind: "inhale", seconds: 4 },
      { kind: "hold", seconds: 7 },
      { kind: "exhale", seconds: 8 },
    ]),
  },
  {
    id: "samavritti",
    title: "Ровное",
    formula: "5 · 5",
    note: "Баланс. Вдох и выдох одной длины, без задержек.",
    phases: compact([
      { kind: "inhale", seconds: 5 },
      { kind: "exhale", seconds: 5 },
    ]),
  },
  {
    id: "calming",
    title: "Успокоение",
    formula: "4 · 8",
    note: "Выдох вдвое длиннее вдоха — мягко тормозит нервную систему.",
    phases: compact([
      { kind: "inhale", seconds: 4 },
      { kind: "exhale", seconds: 8 },
    ]),
  },
  {
    id: "nadi",
    title: "Нади Шодхана",
    formula: "4 · 4 · 4",
    note: "Попеременное дыхание ноздрями в ровном ритме, без задержек.",
    phases: compact([
      { kind: "inhale", seconds: 4 },
      { kind: "hold", seconds: 0 },
      { kind: "exhale", seconds: 4 },
      { kind: "rest", seconds: 4 },
    ]),
  },
];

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

  ping(freq: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();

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

  close() {
    void this.ctx?.close();
    this.ctx = null;
  }
}

/**
 * Едва заметный тактильный пульс на смене фазы. В Telegram используется
 * HapticFeedback со стилем «soft» — это самый лёгкий отклик вибромотора на iOS;
 * вне Telegram (Android WebView) — короткий 10-мс тик navigator.vibrate.
 */
function triggerHaptic(kind: PhaseKind) {
  try {
    const tg = (window as unknown as Record<string, unknown>).Telegram as
      | (Record<string, unknown> & { WebApp?: Record<string, unknown> })
      | undefined;
    const haptic = tg?.WebApp?.HapticFeedback as
      | { impactOccurred?: (style: string) => void }
      | undefined;
    const impact = haptic?.impactOccurred;
    if (impact) {
      impact(HAPTIC[kind]);
    } else if (typeof navigator.vibrate === "function") {
      navigator.vibrate(10);
    }
  } catch {
    // Вибрация недоступна — это не ошибка сессии.
  }
}

/** Дыхательные практики из плана дня — к ним можно привязать сессию. */
function isBreathingPractice(practice: PracticeDto): boolean {
  const lower = practice.category.toLowerCase();
  return lower.includes("дых") || lower.includes("prana");
}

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
  const [linkedId, setLinkedId] = useState<string | null>(breathingItems[0]?.id ?? null);

  const [custom, setCustom] = useState<CustomPhases>(loadCustom);
  const [patternId, setPatternId] = useState<string>("box");
  const [soundOn, setSoundOn] = useState<boolean>(() => localStorage.getItem(SOUND_KEY) !== "off");
  const [vibroOn, setVibroOn] = useState<boolean>(() => localStorage.getItem(VIBRO_KEY) !== "off");
  const [session, setSession] = useState<{ pattern: BreathPattern } | null>(null);

  const customPattern: BreathPattern = useMemo(
    () => ({
      id: "custom",
      title: "Свой ритм",
      formula: `${custom[0]} · ${custom[1]} · ${custom[2]} · ${custom[3]}`,
      note: "Конструктор: вдох · задержка · выдох · пауза, от 0 до 20 секунд.",
      phases: compact([
        { kind: "inhale", seconds: custom[0] },
        { kind: "hold", seconds: custom[1] },
        { kind: "exhale", seconds: custom[2] },
        { kind: "rest", seconds: custom[3] },
      ]),
    }),
    [custom],
  );

  const patterns = [...PRESETS, customPattern];
  const selected = patterns.find((pattern) => pattern.id === patternId) ?? patterns[0];

  // Свой ритм доступен, только если вдох и выдох больше нуля.
  const customValid = custom[0] > 0 && custom[2] > 0;

  function updateCustom(index: number, value: number) {
    setCustom((prev) => {
      const next = [...prev] as CustomPhases;
      next[index] = Math.min(20, Math.max(0, value));
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
      return next;
    });
    setPatternId("custom");
  }

  function startSession() {
    if (!selected.phases.length) return;
    setSession({ pattern: selected });
  }

  function updateSound(next: boolean) {
    setSoundOn(next);
    localStorage.setItem(SOUND_KEY, next ? "on" : "off");
  }

  function updateVibro(next: boolean) {
    setVibroOn(next);
    localStorage.setItem(VIBRO_KEY, next ? "on" : "off");
  }

  if (session) {
    return (
      <BreathingSession
        pattern={session.pattern}
        linkedItem={props.scheduledItems.find((item) => item.id === linkedId) ?? null}
        linkedPractice={
          linkedId
            ? props.practiceMap.get(
                props.scheduledItems.find((item) => item.id === linkedId)?.practiceId ?? "",
              ) ?? null
            : null
        }
        soundOn={soundOn}
        onToggleSound={() => updateSound(!soundOn)}
        vibroOn={vibroOn}
        onToggleVibro={() => updateVibro(!vibroOn)}
        onExit={() => setSession(null)}
        onCompletePractice={props.onCompletePractice}
      />
    );
  }

  return (
    <section className="stack">
      <article className="panel breath-panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">Пранаяма</span>
            <h2>Дыхание</h2>
          </div>
        </div>
        <p className="plan-empty">
          Экран-проводник: орб растёт на вдохе и сжимается на выдохе, фазы сопровождаются
          звуком и вибрацией — можно практиковать с закрытыми глазами.
        </p>

        <div className="pattern-grid">
          {patterns.map((pattern) => {
            const disabled = pattern.id === "custom" && !customValid;
            const active = patternId === pattern.id;
            return (
              <button
                key={pattern.id}
                type="button"
                className={active ? "pattern-card is-active" : "pattern-card"}
                disabled={disabled}
                aria-pressed={active}
                onClick={() => setPatternId(pattern.id)}
              >
                <strong>{pattern.title}</strong>
                <span className="pattern-formula">{pattern.formula}</span>
                <span className="pattern-note">{pattern.note}</span>
              </button>
            );
          })}
        </div>

        {breathingItems.length > 0 ? (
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
          disabled={!selected.phases.length}
          onClick={startSession}
        >
          Начать практику
        </button>
      </article>

      <article className="panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">Конструктор</span>
            <h2>Свой ритм</h2>
          </div>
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
      </article>
    </section>
  );
}

function BreathingSession(props: {
  pattern: BreathPattern;
  linkedItem: ScheduledPracticeDto | null;
  linkedPractice: PracticeDto | null;
  soundOn: boolean;
  onToggleSound: () => void;
  vibroOn: boolean;
  onToggleVibro: () => void;
  onExit: () => void;
  onCompletePractice: (item: ScheduledPracticeDto) => Promise<void>;
}) {
  const { pattern } = props;

  const [running, setRunning] = useState(true);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(pattern.phases[0].seconds);
  const [cycles, setCycles] = useState(0);
  const [elapsedLabel, setElapsedLabel] = useState("0:00");
  const [finished, setFinished] = useState(false);
  const [completing, setCompleting] = useState(false);

  const toneRef = useRef<BreathTone | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseStartRef = useRef(performance.now());
  const phaseRemainRef = useRef<number | null>(null); // остаток фазы при паузе, мс
  const runMsRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);
  const ringRef = useRef<SVGCircleElement | null>(null);
  // Индекс фазы живёт в ref: движок читает актуальное значение, не пересоздавая
  // rAF-цикл на каждую смену фазы.
  const phaseIdxRef = useRef(0);
  const stateRef = useRef({ running: true, soundOn: props.soundOn, vibroOn: props.vibroOn });
  stateRef.current = { running, soundOn: props.soundOn, vibroOn: props.vibroOn };

  const phase = pattern.phases[Math.min(phaseIdx, pattern.phases.length - 1)];

  const onPhaseStart = useCallback(
    (next: Phase, announce: boolean) => {
      if (announce && stateRef.current.soundOn) {
        toneRef.current?.ping(TONE[next.kind]);
      }
      if (announce && stateRef.current.vibroOn) {
        triggerHaptic(next.kind);
      }
    },
    [],
  );

  useEffect(() => {
    onPhaseStart(pattern.phases[0], false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Движок фаз: requestAnimationFrame, точное время через performance.now().
  // Домов фазы двигают setState только при смене целых секунд — перерисовка
  // раз в секунду, не 60 раз.
  useEffect(() => {
    if (finished) return;

    const tick = (now: number) => {
      const raf = rafRef.current;
      if (raf === null) return;

      const delta = lastTickRef.current === null ? 0 : now - lastTickRef.current;
      lastTickRef.current = now;
      if (stateRef.current.running) runMsRef.current += delta;

      const phases = pattern.phases;
      const currentIdx = phaseIdxRef.current;
      const duration = phases[currentIdx].seconds * 1000;
      let phaseElapsed: number;

      if (stateRef.current.running) {
        phaseElapsed = now - phaseStartRef.current;
        let idx = currentIdx;
        // Все фазы после compact > 0 сек, поэтому цикл конечен.
        while (phaseElapsed >= phases[idx].seconds * 1000) {
          phaseElapsed -= phases[idx].seconds * 1000;
          idx = (idx + 1) % phases.length;
          if (idx === 0) setCycles((value) => value + 1);
          setPhaseIdx(idx);
          setSecondsLeft(phases[idx].seconds);
          onPhaseStart(phases[idx], true);
          phaseStartRef.current = now - phaseElapsed;
        }
        const remaining = Math.max(0, phases[idx].seconds * 1000 - phaseElapsed);
        const leftSec = Math.max(1, Math.ceil(remaining / 1000));
        setSecondsLeft((prev) => (prev === leftSec ? prev : leftSec));

        const circle = ringRef.current;
        if (circle) {
          const dur = phases[idx].seconds * 1000;
          const progress = dur > 0 ? phaseElapsed / dur : 1;
          circle.style.strokeDashoffset = String(100 - Math.min(1, progress) * 100);
        }
      } else {
        // На паузе прогресс и отсчёт заморожены.
        phaseElapsed = duration - (phaseRemainRef.current ?? 0);
      }

      const totalSec = Math.floor(runMsRef.current / 1000);
      const label = `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
      setElapsedLabel((prev) => (prev === label ? prev : label));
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
  }, [finished, pattern.phases, onPhaseStart]);

  useEffect(() => {
    toneRef.current = new BreathTone();
    return () => {
      toneRef.current?.close();
      toneRef.current = null;
    };
  }, []);

  function togglePause() {
    if (running) {
      phaseRemainRef.current = Math.max(
        0,
        pattern.phases[phaseIdxRef.current].seconds * 1000 - (performance.now() - phaseStartRef.current),
      );
      setRunning(false);
    } else {
      phaseStartRef.current = performance.now() - (phaseRemainRef.current ?? 0);
      phaseRemainRef.current = null;
      setRunning(true);
    }
  }

  function finish() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setRunning(false);
    setFinished(true);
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

  // finished — экран итога.
  if (finished) {
    const totalSec = Math.round(runMsRef.current / 1000);
    const duration = totalSec < 60 ? `${totalSec} сек` : `${Math.round(totalSec / 60)} мин`;
    return (
      <div className="breath-overlay" role="dialog" aria-modal="true" aria-label="Итог практики">
        <div className="breath-session breath-session--done">
          <span className="eyebrow">{pattern.title}</span>
          <h2>Практика завершена</h2>
          <div className="breath-done-metrics">
            <div className="breath-done-metric">
              <strong>{cycles}</strong>
              <span>{pluralRuCycles(cycles)}</span>
            </div>
            <div className="breath-done-metric">
              <strong>{duration}</strong>
              <span>длительность</span>
            </div>
          </div>
          {props.linkedItem ? (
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

  const cycleStart = phaseIdx === 0;
  const orbStyle: React.CSSProperties = {
    transform: `scale(${SCALE[phase.kind]})`,
    transition: `transform ${Math.max(600, phase.seconds * 1000)}ms cubic-bezier(0.45, 0, 0.55, 1)`,
  };
  // Кольца разбегаются ровно столько, сколько длится вдох.
  const inhaleSeconds = pattern.phases.find((p) => p.kind === "inhale")?.seconds ?? 4;
  const ringStyle = { "--breath-ring-dur": `${inhaleSeconds}s` } as React.CSSProperties;

  return (
    <div className="breath-overlay" role="dialog" aria-modal="true" aria-label={`Пранаяма: ${pattern.title}`}>
      <div className="breath-session">
        <header className="breath-top">
          <div>
            <span className="eyebrow">{pattern.title}</span>
            <span className="breath-formula">{pattern.formula}</span>
          </div>
          <div className="breath-toggles">
            <button
              type="button"
              className={props.soundOn ? "chip chip-active" : "chip"}
              aria-pressed={props.soundOn}
              aria-label={props.soundOn ? "Выключить звук фаз" : "Включить звук фаз"}
              onClick={props.onToggleSound}
            >
              {props.soundOn ? "Звук вкл" : "Звук выкл"}
            </button>
            <button
              type="button"
              className={props.vibroOn ? "chip chip-active" : "chip"}
              aria-pressed={props.vibroOn}
              aria-label={props.vibroOn ? "Выключить вибрацию фаз" : "Включить вибрацию фаз"}
              onClick={props.onToggleVibro}
            >
              {props.vibroOn ? "Вибра вкл" : "Вибра выкл"}
            </button>
          </div>
        </header>

        <div className="breath-meta">
          <span>
            {cycles} {pluralRuCycles(cycles)}
          </span>
          <span>{elapsedLabel}</span>
        </div>

        <div className={`breath-stage breath-stage--${phase.kind}`}>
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
            <span className="breath-phase">{PHASE_LABELS[phase.kind]}</span>
            <span className="breath-count">{secondsLeft}</span>
          </div>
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

function pluralRuCycles(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "цикл";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return "цикла";
  return "циклов";
}
