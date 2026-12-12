import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ActiveCustomer,
  CEFRLevel,
  ColdIngredientId,
  CookableId,
  CustomerScenario,
  DragPayload,
  DrinkId,
  DrinkSlot,
  FloatingText,
  GameState,
  GrillSlot,
  Particle,
  PlateIngredient,
  PlateSlot,
  PressSlot,
  ShiftOrderLog,
  ThiefEncounter,
  VocabSummaryEntry,
} from '../types/game';
import { computeKitchenLayout, KitchenLayout, pointInRect, rectCenter } from './layout';
import { renderKitchen } from './renderer';
import { DRINKS, evaluatePlateForOrder, RECIPES } from '../data/recipes';
import { pickScenarioForLevel } from '../data/customers';
import { buildThiefEncounter } from '../data/thiefPuzzles';
import { soundEngine } from '../audio/soundEngine';
import { stopSpeech } from '../audio/speech';
import { assetManager } from './assets';
import { findSmartPlateFor } from './smartPlate';
import { CustomerBubblesOverlay } from '../components/CustomerBubblesOverlay';
import { GameHud } from '../components/GameHud';
import { QuickMenuStrip } from '../components/QuickMenuStrip';
import { TitleScreen } from '../components/TitleScreen';
import { RecipeBookModal } from '../components/RecipeBookModal';
import { DebriefLedger } from '../components/DebriefLedger';
import { PauseModal } from '../components/PauseModal';
import { PracticeModal } from '../components/PracticeModal';
import { ThiefEncounterModal } from '../components/ThiefEncounterModal';

const SHIFT_DURATION = 180; // 3 minutes per day

function createInitialGrill(): GrillSlot[] {
  return [0, 1, 2].map((id) => ({
    id,
    item: null,
    elapsed: 0,
    cookTime: 4.5,
    burnTime: 9.8,
    status: 'EMPTY',
    popAnim: 0,
  }));
}

function createInitialPress(): PressSlot[] {
  return [0, 1].map((id) => ({
    id,
    item: null,
    elapsed: 0,
    cookTime: 3.0,
    burnTime: 8.6,
    status: 'EMPTY',
    popAnim: 0,
  }));
}

function createInitialPlates(): PlateSlot[] {
  return [0, 1, 2].map((id) => ({
    id,
    ingredients: [],
    bounceAnim: 0,
    lastAddedAt: 0,
  }));
}

function createInitialDrinks(): DrinkSlot[] {
  const ids: DrinkId[] = ['lemon_tea', 'berry_fizz', 'espresso'];
  return ids.map((id) => ({
    id,
    status: 'EMPTY',
    progress: 0,
    pourTime: id === 'espresso' ? 1.8 : 2.2,
    bounceAnim: 0,
  }));
}

export const KitchenGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dprRef = useRef<number>(1);

  // React UI state (synced at controlled cadence or on events)
  const [gameState, setGameState] = useState<GameState>('TITLE');
  const [cefr, setCefr] = useState<CEFRLevel>(() => {
    try {
      const saved = localStorage.getItem('ek_cefr') as CEFRLevel | null;
      return saved && ['A2', 'B1', 'B2', 'C1'].includes(saved) ? saved : 'A2';
    } catch {
      return 'A2';
    }
  });
  const [dayNumber, setDayNumber] = useState<number>(() => {
    try {
      return Math.max(1, Number(localStorage.getItem('ek_day_number') || '1'));
    } catch {
      return 1;
    }
  });
  const [totalCoins, setTotalCoins] = useState<number>(() => {
    try {
      return Math.max(0, Number(localStorage.getItem('ek_total_coins') || '0'));
    } catch {
      return 0;
    }
  });
  const [muted, setMuted] = useState<boolean>(false);
  const [showRecipes, setShowRecipes] = useState<boolean>(false);
  const [showQuickMenu, setShowQuickMenu] = useState<boolean>(true);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(true);
  const [revenue, setRevenue] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(SHIFT_DURATION);
  const [streak, setStreak] = useState<number>(0);
  const [maxStreak, setMaxStreak] = useState<number>(0);
  const [shiftLogs, setShiftLogs] = useState<ShiftOrderLog[]>([]);
  const [thievesRepelled, setThievesRepelled] = useState<number>(0);
  const [thiefVocab, setThiefVocab] = useState<VocabSummaryEntry[]>([]);
  const [activeThief, setActiveThief] = useState<ThiefEncounter | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [layoutState, setLayoutState] = useState<KitchenLayout>(() =>
    computeKitchenLayout(
      typeof window !== 'undefined' ? window.innerWidth : 1280,
      typeof window !== 'undefined' ? window.innerHeight : 800
    )
  );
  const [uiCustomers, setUiCustomers] = useState<(ActiveCustomer | null)[]>([null, null, null]);

  const [bestRevenue, setBestRevenue] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('ek_best_revenue') || '0');
    } catch {
      return 0;
    }
  });

  const [missedScenarios, setMissedScenarios] = useState<CustomerScenario[]>(() => {
    try {
      const raw = localStorage.getItem('ek_missed_scenarios');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Mutable 60FPS simulation refs
  const stateRef = useRef<{
    gameState: GameState;
    cefr: CEFRLevel;
    time: number;
    timeLeft: number;
    revenue: number;
    streak: number;
    maxStreak: number;
    showRecipes: boolean;
    thiefActive: boolean;
    thiefTriggers: number[];
    thievesTriggeredCount: number;
    usedThiefPuzzleIds: string[];
    shiftSettled: boolean;
    layout: KitchenLayout;
    customers: (ActiveCustomer | null)[];
    customerDishQuality: Record<string, 'EXACT' | 'PARTIAL'>;
    recentScenarioIds: string[];
    globalSpawnTimer: number;
    slotCooldowns: number[];
    grill: GrillSlot[];
    press: PressSlot[];
    plates: PlateSlot[];
    drinks: DrinkSlot[];
    particles: Particle[];
    floatingTexts: FloatingText[];
    drag: DragPayload | null;
    shakeAmount: number;
    trashLidAngle: number;
    logs: ShiftOrderLog[];
  }>({
    gameState: 'TITLE',
    cefr: cefr,
    time: 0,
    timeLeft: SHIFT_DURATION,
    revenue: 0,
    streak: 0,
    maxStreak: 0,
    showRecipes: false,
    thiefActive: false,
    thiefTriggers: [122, 54],
    thievesTriggeredCount: 0,
    usedThiefPuzzleIds: [],
    shiftSettled: false,
    layout: layoutState,
    customers: [null, null, null],
    customerDishQuality: {},
    recentScenarioIds: [],
    globalSpawnTimer: 0.6,
    slotCooldowns: [0, 0, 0],
    grill: createInitialGrill(),
    press: createInitialPress(),
    plates: createInitialPlates(),
    drinks: createInitialDrinks(),
    particles: [],
    floatingTexts: [],
    drag: null,
    shakeAmount: 0,
    trashLidAngle: 0,
    logs: [],
  });

  useEffect(() => {
    stateRef.current.gameState = gameState;
  }, [gameState]);

  useEffect(() => {
    stateRef.current.cefr = cefr;
  }, [cefr]);

  useEffect(() => {
    stateRef.current.showRecipes = showRecipes;
  }, [showRecipes]);

  const recordMissedScenario = useCallback((scenario: CustomerScenario) => {
    setMissedScenarios((prev) => {
      if (prev.some((s) => s.id === scenario.id)) return prev;
      const next = [scenario, ...prev].slice(0, 20);
      try {
        localStorage.setItem('ek_missed_scenarios', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const spawnParticles = (
    x: number,
    y: number,
    count: number,
    kind: Particle['kind'],
    color: string
  ) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = kind === 'star' ? 60 + Math.random() * 110 : 20 + Math.random() * 45;
      s.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: kind === 'smoke' || kind === 'steam' ? -30 - Math.random() * 35 : Math.sin(angle) * speed - 40,
        size: kind === 'star' ? 5 + Math.random() * 4 : 3 + Math.random() * 4,
        alpha: 0.95,
        life: 0,
        maxLife: kind === 'star' ? 0.85 : 0.65 + Math.random() * 0.4,
        color,
        kind,
      });
    }
  };

  const addFloatingText = (x: number, y: number, text: string, color: string, subtext?: string) => {
    stateRef.current.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      subtext,
      color,
      life: 0,
      maxLife: 1.35,
      scale: 1,
    });
  };

  const updateSelectedCefr = useCallback((nextLevel: CEFRLevel) => {
    setCefr(nextLevel);
    stateRef.current.cefr = nextLevel;
    try {
      localStorage.setItem('ek_cefr', nextLevel);
    } catch {
      // ignore
    }
  }, []);

  const resetShift = useCallback((levelOverride?: CEFRLevel) => {
    const s = stateRef.current;
    const activeLvl = levelOverride || s.cefr;
    s.cefr = activeLvl;
    s.timeLeft = SHIFT_DURATION;
    s.revenue = 0;
    s.streak = 0;
    s.maxStreak = 0;
    s.thiefActive = false;
    s.thiefTriggers = [122 + Math.round(Math.random() * 10 - 5), 54 + Math.round(Math.random() * 10 - 5)];
    s.thievesTriggeredCount = 0;
    s.usedThiefPuzzleIds = [];
    s.shiftSettled = false;
    s.customers = [null, null, null];
    s.customerDishQuality = {};
    s.recentScenarioIds = [];
    s.globalSpawnTimer = 0.6;
    s.slotCooldowns = [0, 0, 0];
    s.grill = createInitialGrill();
    s.press = createInitialPress();
    s.plates = createInitialPlates();
    s.drinks = createInitialDrinks();
    s.particles = [];
    s.floatingTexts = [];
    s.drag = null;
    s.shakeAmount = 0;
    s.logs = [];

    setRevenue(0);
    setTimeLeft(SHIFT_DURATION);
    setStreak(0);
    setMaxStreak(0);
    setShiftLogs([]);
    setThievesRepelled(0);
    setThiefVocab([]);
    setActiveThief(null);
    setUiCustomers([null, null, null]);
    setIsDragging(false);
    setShowRecipes(false);
    setGameState('PLAYING');

    soundEngine.unlock();
    soundEngine.startMusic();
  }, []);

  const handleThiefRepelled = useCallback((encounter: ThiefEncounter) => {
    const s = stateRef.current;
    s.thiefActive = false;
    s.revenue += 15;
    setActiveThief(null);
    setRevenue(s.revenue);
    setThievesRepelled((prev) => prev + 1);
    setThiefVocab((prev) => [
      ...prev,
      ...encounter.questions.map((q) => ({
        phrase: q.vocabWord,
        meaning: q.meaning,
        synonym: q.synonym,
        source: 'Bandit' as const,
      })),
    ]);
    soundEngine.playThiefRepelled();
    const cx = s.layout.width * 0.5;
    const cy = s.layout.tier1End * 0.6;
    spawnParticles(cx, cy, 18, 'star', '#FACC15');
    addFloatingText(cx, cy, '+$15 BANDIT REPELLED!', '#4ADE80', 'Coins protected!');
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next && gameState === 'PLAYING') {
      soundEngine.startMusic();
    }
  };

  const handleAskHint = useCallback((slotIndex: 0 | 1 | 2) => {
    const s = stateRef.current;
    const cust = s.customers[slotIndex];
    if (!cust || cust.clarified || cust.leaving) return;
    cust.clarified = true;
    cust.patience = Math.max(5, cust.patience - 6.5);
    soundEngine.playVoiceBlip(cust.scenario.archetype);
    const slotRect = s.layout.customerSlots[slotIndex];
    const c = rectCenter(slotRect);
    addFloatingText(c.x, c.y + 40, 'Hint Revealed!', '#FDE047', '-6.5s patience');
    setUiCustomers([...s.customers]);
  }, []);

  // Preload 3D assets & Handle Canvas Resize (including iframe / container resizes)
  useEffect(() => {
    assetManager.preload();
    const updateSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const parent = canvas.parentElement;
      const w = Math.max(320, parent?.clientWidth || window.innerWidth);
      const h = Math.max(420, parent?.clientHeight || window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      dprRef.current = dpr;

      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const nextLayout = computeKitchenLayout(w, h);
      stateRef.current.layout = nextLayout;
      setLayoutState(nextLayout);
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    const parent = canvasRef.current?.parentElement;
    const ro = parent && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    if (ro && parent) ro.observe(parent);

    return () => {
      window.removeEventListener('resize', updateSize);
      ro?.disconnect();
    };
  }, []);

  // Main 60 FPS Game Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let uiSyncAccum = 0;

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const s = stateRef.current;
      s.time += dt;

      const activePlay = s.gameState === 'PLAYING' && !s.showRecipes && !s.thiefActive;

      if (activePlay) {
        // Shift countdown
        s.timeLeft = Math.max(0, s.timeLeft - dt);

        // Trigger ~2 untimed Thief/Robber encounters mid-day
        if (s.thiefTriggers.length > 0 && s.timeLeft <= s.thiefTriggers[0]) {
          s.thiefTriggers.shift();
          s.thievesTriggeredCount += 1;
          s.thiefActive = true;
          s.drag = null;
          setIsDragging(false);
          soundEngine.stopSizzle();
          stopSpeech();
          soundEngine.playThiefAlarm();
          const encounter = buildThiefEncounter(
            s.cefr,
            s.thievesTriggeredCount,
            s.usedThiefPuzzleIds
          );
          s.usedThiefPuzzleIds.push(...encounter.questions.map((q) => q.id));
          setActiveThief(encounter);
        }

        if (s.timeLeft <= 0) {
          soundEngine.stopSizzle();
          soundEngine.stopMusic();
          stopSpeech();
          s.gameState = 'DEBRIEF';
          setShiftLogs([...s.logs]);
          setTimeLeft(0);
          setRevenue(s.revenue);
          setMaxStreak(s.maxStreak);

          if (!s.shiftSettled) {
            s.shiftSettled = true;
            setTotalCoins((prev) => {
              const nextTotal = prev + s.revenue;
              try {
                localStorage.setItem('ek_total_coins', String(nextTotal));
              } catch {
                // ignore
              }
              return nextTotal;
            });
            setBestRevenue((prev) => {
              const best = Math.max(prev, s.revenue);
              try {
                localStorage.setItem('ek_best_revenue', String(best));
              } catch {
                // ignore
              }
              return best;
            });
          }
          setGameState('DEBRIEF');
        }

        // Grill cooking loop
        let anySizzling = false;
        s.grill.forEach((slot, idx) => {
          if (slot.popAnim > 0) slot.popAnim = Math.max(0, slot.popAnim - dt * 3);
          if (!slot.item || slot.status === 'BURNT') return;
          anySizzling = true;
          slot.elapsed += dt;

          const r = s.layout.grillSlots[idx];
          const c = rectCenter(r);

          if (slot.status === 'COOKING' && slot.elapsed >= slot.cookTime) {
            slot.status = 'READY';
            slot.popAnim = 1;
            soundEngine.playGrillDing();
            spawnParticles(c.x, c.y - 10, 6, 'steam', 'rgba(255,255,255,0.85)');
          } else if (slot.status === 'READY' && slot.elapsed >= slot.burnTime - 2.6) {
            slot.status = 'BURNING';
            soundEngine.playBurnAlarm();
          } else if (slot.status === 'BURNING' && slot.elapsed >= slot.burnTime) {
            slot.status = 'BURNT';
            s.shakeAmount = 6;
            soundEngine.playBurnAlarm();
            addFloatingText(c.x, c.y - 20, 'BURNT!', '#EF4444', 'Drag to Trash');
          }

          // Periodic sizzle & smoke particles
          if (Math.random() < dt * (slot.status === 'BURNING' ? 9 : 4)) {
            spawnParticles(
              c.x,
              c.y - 4,
              1,
              slot.status === 'BURNING' ? 'smoke' : 'spark',
              slot.status === 'BURNING' ? '#374151' : '#FACC15'
            );
          }
        });
        soundEngine.updateSizzle(anySizzling);

        // Press toasting loop
        s.press.forEach((slot, idx) => {
          if (slot.popAnim > 0) slot.popAnim = Math.max(0, slot.popAnim - dt * 3);
          if (!slot.item || slot.status === 'BURNT') return;
          slot.elapsed += dt;
          const r = s.layout.pressSlots[idx];
          const c = rectCenter(r);

          if (slot.status === 'COOKING' && slot.elapsed >= slot.cookTime) {
            slot.status = 'READY';
            slot.popAnim = 1;
            soundEngine.playToasterPop();
            spawnParticles(c.x, c.y - 12, 8, 'steam', 'rgba(255,255,255,0.9)');
          } else if (slot.status === 'READY' && slot.elapsed >= slot.burnTime - 2.4) {
            slot.status = 'BURNING';
            soundEngine.playBurnAlarm();
          } else if (slot.status === 'BURNING' && slot.elapsed >= slot.burnTime) {
            slot.status = 'BURNT';
            s.shakeAmount = 5;
            addFloatingText(c.x, c.y - 20, 'BURNT!', '#EF4444', 'Drag to Trash');
          }

          if (slot.status === 'COOKING' && Math.random() < dt * 3) {
            spawnParticles(c.x, c.y - 8, 1, 'steam', 'rgba(255,255,255,0.65)');
          }
        });

        // Drinks pouring
        s.drinks.forEach((drink, idx) => {
          if (drink.status === 'POURING') {
            drink.progress += dt;
            if (drink.progress >= drink.pourTime) {
              drink.progress = drink.pourTime;
              drink.status = 'READY';
              drink.bounceAnim = 1;
              const c = rectCenter(s.layout.drinkSlots[idx].rect);
              spawnParticles(c.x, c.y, 5, 'bubble', DRINKS[drink.id].highlight);
            }
          }
          if (drink.bounceAnim > 0) drink.bounceAnim = Math.max(0, drink.bounceAnim - dt * 3);
        });

        // Plates bounce decay
        s.plates.forEach((p) => {
          if (p.bounceAnim > 0) p.bounceAnim = Math.max(0, p.bounceAnim - dt * 3.5);
        });

        // Customers spawn & patience: strictly MAX 2 customers at once, never arriving together!
        for (let idx = 0; idx < 3; idx++) {
          if (s.slotCooldowns[idx] > 0) {
            s.slotCooldowns[idx] = Math.max(0, s.slotCooldowns[idx] - dt);
          }
        }

        const activeCount = s.customers.filter((c) => c !== null).length;
        const MAX_SIMULTANEOUS = 2;

        // Flexible pacing: if counter is completely empty, next guest arrives smoothly in ~2s;
        // if 1 guest is already ordering/eating, enforce an 11.5s-16s stagger so they never crowd you.
        if (activeCount === 0 && s.globalSpawnTimer > 2.2) {
          s.globalSpawnTimer = 2.2;
        }
        if (activeCount < MAX_SIMULTANEOUS && s.timeLeft > 10) {
          s.globalSpawnTimer -= dt;
          if (s.globalSpawnTimer <= 0) {
            const freeSlots = [0, 1, 2].filter(
              (idx) => s.customers[idx] === null && s.slotCooldowns[idx] <= 0
            );
            const fallbackSlots = [0, 1, 2].filter((idx) => s.customers[idx] === null);
            const candidates = freeSlots.length > 0 ? freeSlots : fallbackSlots;

            if (candidates.length > 0) {
              // First customer enters center-left (slot 0) or random spot smoothly
              const chosenSlot =
                activeCount === 0 && s.logs.length === 0
                  ? 0
                  : candidates[Math.floor(Math.random() * candidates.length)];

              const scenario = pickScenarioForLevel(s.cefr, s.streak, s.recentScenarioIds);
              s.recentScenarioIds = [scenario.id, ...s.recentScenarioIds].slice(0, 10);
              const maxP =
                scenario.cefr === 'A2'
                  ? 54
                  : scenario.cefr === 'B1'
                  ? 50
                  : scenario.cefr === 'B2'
                  ? 48
                  : 46;
              s.customers[chosenSlot] = {
                slotIndex: chosenSlot as 0 | 1 | 2,
                uid: `${scenario.id}_${Date.now()}_${chosenSlot}`,
                scenario,
                arrivalX: 0,
                patience: maxP,
                maxPatience: maxP,
                mood: 'THINKING',
                dishServed: false,
                drinkServed: false,
                clarified: false,
                reactionMessage: null,
                reactionTimer: 0,
                leaving: false,
                leaveProgress: 0,
                bobPhase: Math.random() * Math.PI * 2,
                blinkTimer: 0,
              };
              // Enforce 11.5s - 16s gap before next customer can arrive
              s.globalSpawnTimer = 11.5 + Math.random() * 4.5;
              soundEngine.playVoiceBlip(scenario.archetype);
            }
          }
        }

        for (let i = 0; i < 3; i++) {
          const cust = s.customers[i];
          if (!cust) continue;

          // Slide-in
          if (!cust.leaving && cust.arrivalX < 1) {
            cust.arrivalX = Math.min(1, cust.arrivalX + dt * 3.5);
          }

          // Blinking
          if (cust.blinkTimer > 0) {
            cust.blinkTimer -= dt;
          } else if (Math.random() < dt * 0.35) {
            cust.blinkTimer = 0.14;
          }

          if (cust.reactionTimer > 0) {
            cust.reactionTimer -= dt;
            if (cust.reactionTimer <= 0) {
              cust.reactionMessage = null;
            }
          }

          if (cust.leaving) {
            cust.leaveProgress += dt * 2.6;
            if (cust.leaveProgress >= 1) {
              s.customers[i] = null;
              s.slotCooldowns[i] = 4.0;
            }
          } else if (cust.arrivalX >= 0.95) {
              cust.patience -= dt;
              const ratio = cust.patience / cust.maxPatience;
              if (cust.reactionTimer <= 0) {
                cust.mood = ratio > 0.6 ? 'HAPPY' : ratio > 0.28 ? 'THINKING' : 'IMPATIENT';
              }

              if (cust.patience <= 0) {
                cust.mood = 'DISAPPOINTED';
                cust.leaving = true;
                s.streak = 0;
                soundEngine.playWrong();
                const c = rectCenter(s.layout.customerSlots[i]);
                addFloatingText(c.x, c.y + 40, 'Order Missed!', '#EF4444');
                s.logs.push({
                  uid: cust.uid,
                  scenario: cust.scenario,
                  outcome: 'MISSED',
                  earned: 0,
                  tip: 0,
                  usedHint: cust.clarified,
                });
                recordMissedScenario(cust.scenario);
              }
            }
        }
      } else {
        soundEngine.updateSizzle(false);
      }

      // Particles & Floating text update (always animate smoothly)
      s.particles = s.particles.filter((p) => {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'star' || p.kind === 'spark') p.vy += 140 * dt;
        p.alpha = 1 - p.life / p.maxLife;
        return p.life < p.maxLife;
      });

      s.floatingTexts = s.floatingTexts.filter((ft) => {
        ft.life += dt;
        ft.y += ft.vy * dt;
        ft.vy *= 0.96;
        return ft.life < ft.maxLife;
      });

      if (s.shakeAmount > 0) {
        s.shakeAmount = Math.max(0, s.shakeAmount - dt * 24);
      }

      // Compute hover targets while dragging
      let hoverPlateIdx: number | null = null;
      let hoverCustomerIdx: number | null = null;
      let hoverTrash = false;

      if (s.drag && s.drag.hasMoved) {
        const { x, y } = s.drag;
        if (pointInRect(x, y, s.layout.trashRect, 20)) {
          hoverTrash = true;
        }
        if (
          !s.drag.isBurnt &&
          !s.drag.isCooking &&
          (s.drag.sourceType === 'COLD' ||
            s.drag.sourceType === 'GRILL' ||
            s.drag.sourceType === 'PRESS')
        ) {
          s.layout.plateSlots.forEach((r, idx) => {
            if (pointInRect(x, y, r, 14)) hoverPlateIdx = idx;
          });
        }
        if (s.drag.sourceType === 'PLATE' || s.drag.sourceType === 'DRINK') {
          s.layout.customerSlots.forEach((r, idx) => {
            if (s.customers[idx] && !s.customers[idx]!.leaving && pointInRect(x, y, r, 14)) {
              hoverCustomerIdx = idx;
            }
          });
        }
      }

      const targetLid = hoverTrash ? 1 : 0;
      s.trashLidAngle += (targetLid - s.trashLidAngle) * Math.min(1, dt * 14);

      // Render Canvas with proper DPR transform every frame
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const dpr = dprRef.current;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, s.layout.width, s.layout.height);
        renderKitchen(ctx, {
          time: s.time,
          streak: s.streak,
          layout: s.layout,
          customers: s.customers,
          plates: s.plates,
          grill: s.grill,
          press: s.press,
          drinks: s.drinks,
          particles: s.particles,
          floatingTexts: s.floatingTexts,
          drag: s.drag,
          shakeAmount: s.shakeAmount,
          hoverPlateIdx,
          hoverCustomerIdx,
          hoverTrash,
          trashLidAngle: s.trashLidAngle,
        });
      }

      // Sync lightweight React HUD + Customer speech bubble overlay ~12fps
      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.08) {
        uiSyncAccum = 0;
        if (activePlay) {
          setTimeLeft(s.timeLeft);
          setRevenue(s.revenue);
          setStreak(s.streak);
          setUiCustomers(s.customers.map((c) => (c ? { ...c } : null)));
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      soundEngine.stopSizzle();
      soundEngine.stopMusic();
    };
  }, [recordMissedScenario]);

  // Helper: place ingredient on plate with bounce & sound (supports free stacking up to 10 items)
  const addIngredientToPlate = (plateIdx: number, ingredient: PlateIngredient) => {
    const s = stateRef.current;
    const plate = s.plates[plateIdx];
    if (!plate || plate.ingredients.length >= 10) return false;
    plate.ingredients.push(ingredient);
    plate.bounceAnim = 1;
    plate.lastAddedAt = s.time;
    soundEngine.playPlateClink();
    const c = rectCenter(s.layout.plateSlots[plateIdx]);
    spawnParticles(c.x, c.y, 4, 'crumb', '#FEF3C7');
    return true;
  };

  // Helper: find best plate for quick-tap assembly using smartPlate module
  const findSmartPlate = (ingredient: PlateIngredient): number => {
    return findSmartPlateFor(stateRef.current.plates, ingredient);
  };

  // Helper: Serve Plate or Drink to Customer
  const serveToCustomer = (slotIndex: number, payload: DragPayload) => {
    const s = stateRef.current;
    const cust = s.customers[slotIndex];
    if (!cust || cust.leaving) return false;

    const slotRect = s.layout.customerSlots[slotIndex];
    const center = rectCenter(slotRect);

    if (payload.sourceType === 'PLATE' && payload.plateIngredients) {
      if (!cust.scenario.dish) {
        cust.reactionMessage = cust.scenario.wrongDishQuips.general;
        cust.reactionTimer = 2.2;
        cust.mood = 'DISAPPOINTED';
        s.streak = 0;
        s.shakeAmount = 6;
        soundEngine.playWrong();
        return false;
      }
      if (cust.dishServed) {
        cust.reactionMessage = 'I already have my dish—just waiting on my drink!';
        cust.reactionTimer = 1.8;
        return false;
      }

      const evalRes = evaluatePlateForOrder(payload.plateIngredients, cust.scenario.dish);
      if (evalRes.matchQuality === 'WRONG') {
        const key = (evalRes.reason || 'general') as keyof typeof cust.scenario.wrongDishQuips;
        cust.reactionMessage =
          cust.scenario.wrongDishQuips[key] || cust.scenario.wrongDishQuips.general;
        cust.reactionTimer = 2.4;
        cust.mood = 'DISAPPOINTED';
        cust.patience = Math.max(3, cust.patience - 4.5);
        s.streak = 0;
        s.shakeAmount = 7;
        soundEngine.playWrong();
        recordMissedScenario(cust.scenario);
        return false;
      }

      // Accepted (EXACT or PARTIAL)!
      s.plates[payload.sourceIndex].ingredients = [];
      cust.dishServed = true;
      s.customerDishQuality[cust.uid] = evalRes.matchQuality;

      if (evalRes.matchQuality === 'PARTIAL') {
        cust.reactionMessage = evalRes.reason || cust.scenario.partialMatchQuip;
        cust.reactionTimer = 2.0;
      }

      if (cust.scenario.drink && !cust.drinkServed) {
        cust.patience = Math.min(cust.maxPatience, cust.patience + 6);
        cust.mood = 'HAPPY';
        soundEngine.playPlateClink();
        addFloatingText(center.x, center.y + 50, 'Dish Served!', '#4ADE80', 'Now add drink');
        setUiCustomers([...s.customers]);
        return true;
      }

      // Order fully completed!
      completeCustomerOrder(slotIndex);
      return true;
    }

    if (payload.sourceType === 'DRINK' && payload.drinkId) {
      if (!cust.scenario.drink) {
        cust.reactionMessage = 'No drink for me, thanks!';
        cust.reactionTimer = 1.8;
        soundEngine.playWrong();
        return false;
      }
      if (cust.drinkServed) {
        cust.reactionMessage = 'I already have my drink!';
        cust.reactionTimer = 1.6;
        return false;
      }
      if (payload.drinkId !== cust.scenario.drink) {
        const hint =
          cust.scenario.drink === 'lemon_tea'
            ? 'I wanted something tangy with lemon!'
            : cust.scenario.drink === 'berry_fizz'
            ? 'I asked for something sweet & bubbly!'
            : 'I need a dark, bitter espresso!';
        cust.reactionMessage = hint;
        cust.reactionTimer = 2.2;
        cust.mood = 'DISAPPOINTED';
        cust.patience = Math.max(3, cust.patience - 3.5);
        s.streak = 0;
        s.shakeAmount = 5;
        soundEngine.playWrong();
        recordMissedScenario(cust.scenario);
        return false;
      }

      // Drink matched!
      s.drinks[payload.sourceIndex].status = 'EMPTY';
      s.drinks[payload.sourceIndex].progress = 0;
      cust.drinkServed = true;

      if (cust.scenario.dish && !cust.dishServed) {
        cust.patience = Math.min(cust.maxPatience, cust.patience + 5);
        cust.mood = 'HAPPY';
        soundEngine.playPlateClink();
        addFloatingText(center.x, center.y + 50, 'Drink Served!', '#38BDF8', 'Now serve food');
        setUiCustomers([...s.customers]);
        return true;
      }

      completeCustomerOrder(slotIndex);
      return true;
    }

    return false;
  };

  const completeCustomerOrder = (slotIndex: number) => {
    const s = stateRef.current;
    const cust = s.customers[slotIndex];
    if (!cust) return;

    const dishQ = cust.scenario.dish ? s.customerDishQuality[cust.uid] || 'EXACT' : 'EXACT';
    const basePrice =
      (cust.scenario.dish ? RECIPES[cust.scenario.dish].price : 0) +
      (cust.scenario.drink ? DRINKS[cust.scenario.drink].price : 0);

    const isExact = dishQ === 'EXACT';
    if (isExact) {
      s.streak += 1;
      s.maxStreak = Math.max(s.maxStreak, s.streak);
    } else {
      s.streak = 0;
      recordMissedScenario(cust.scenario);
    }

    const speedRatio = cust.patience / cust.maxPatience;
    const isFever = s.streak >= 3;
    const baseTip = isExact
      ? Math.round((speedRatio > 0.65 ? 6 : speedRatio > 0.4 ? 3 : 2) + Math.min(6, s.streak))
      : 1;
    const tip = isFever && isExact ? Math.round(baseTip * 1.5) : baseTip;
    const earned = (isExact ? basePrice : Math.round(basePrice * 0.7)) + tip;

    s.revenue += earned;
    cust.mood = isExact ? 'ECSTATIC' : 'HAPPY';
    cust.leaving = true;
    cust.serveOutcome = isExact ? 'EXACT' : 'PARTIAL';

    soundEngine.playChaChing();
    const center = rectCenter(s.layout.customerSlots[slotIndex]);
    spawnParticles(center.x, center.y + 30, isExact ? 16 : 8, 'star', '#FACC15');
    addFloatingText(
      center.x,
      center.y + 35,
      `+$${earned}`,
      '#4ADE80',
      isFever && isExact
        ? `🔥 FEVER ${s.streak}×!`
        : s.streak >= 2
        ? `COMBO ${s.streak}×!`
        : isExact && speedRatio > 0.65
        ? '⚡ Fast Serve!'
        : isExact
        ? 'Perfect!'
        : 'Partial Match'
    );

    s.logs.push({
      uid: cust.uid,
      scenario: cust.scenario,
      outcome: isExact ? 'EXACT' : 'PARTIAL',
      earned,
      tip,
      usedHint: cust.clarified,
    });

    if (showOnboarding) setShowOnboarding(false);
    setRevenue(s.revenue);
    setStreak(s.streak);
    setMaxStreak(s.maxStreak);
    setShiftLogs([...s.logs]);
    setUiCustomers([...s.customers]);
  };

  // Unified Pointer Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.gameState !== 'PLAYING' || s.showRecipes) return;
    soundEngine.unlock();

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // 1. Check Raw Bins
    for (let i = 0; i < s.layout.rawBins.length; i++) {
      const bin = s.layout.rawBins[i];
      if (pointInRect(x, y, bin.rect, 4)) {
        s.drag = {
          sourceType: 'RAW_BIN',
          sourceIndex: i,
          ingredient: bin.id,
          x,
          y,
          startX: x,
          startY: y,
          hasMoved: false,
        };
        setIsDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    // 2. Check Grill Slots (also allow dragging COOKING items to Trash!)
    for (let i = 0; i < s.layout.grillSlots.length; i++) {
      const slot = s.grill[i];
      if (slot.item) {
        if (pointInRect(x, y, s.layout.grillSlots[i], 6)) {
          const cookedMap: Record<CookableId, PlateIngredient> = {
            raw_beef: 'cooked_beef',
            raw_chicken: 'cooked_chicken',
            raw_bun: 'toasted_bun',
            raw_sourdough: 'toasted_sourdough',
          };
          s.drag = {
            sourceType: 'GRILL',
            sourceIndex: i,
            ingredient: cookedMap[slot.item],
            isBurnt: slot.status === 'BURNT',
            isCooking: slot.status === 'COOKING',
            x,
            y,
            startX: x,
            startY: y,
            hasMoved: false,
          };
          setIsDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    // 3. Check Press Slots (also allow dragging COOKING items to Trash!)
    for (let i = 0; i < s.layout.pressSlots.length; i++) {
      const slot = s.press[i];
      if (slot.item) {
        if (pointInRect(x, y, s.layout.pressSlots[i], 6)) {
          const cookedId: PlateIngredient =
            slot.item === 'raw_bun' ? 'toasted_bun' : 'toasted_sourdough';
          s.drag = {
            sourceType: 'PRESS',
            sourceIndex: i,
            ingredient: cookedId,
            isBurnt: slot.status === 'BURNT',
            isCooking: slot.status === 'COOKING',
            x,
            y,
            startX: x,
            startY: y,
            hasMoved: false,
          };
          setIsDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    // 4. Check Cold Prep Station
    for (let i = 0; i < s.layout.coldBins.length; i++) {
      const bin = s.layout.coldBins[i];
      if (pointInRect(x, y, bin.rect, 4)) {
        s.drag = {
          sourceType: 'COLD',
          sourceIndex: i,
          ingredient: bin.id,
          x,
          y,
          startX: x,
          startY: y,
          hasMoved: false,
        };
        setIsDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    // 5. Check Serving Plates (and 1-tap × clear badge)
    for (let i = 0; i < s.layout.plateSlots.length; i++) {
      const r = s.layout.plateSlots[i];
      if (s.plates[i].ingredients.length > 0) {
        const clearX = r.x + r.w - 11;
        const clearY = r.y + 11;
        if (Math.hypot(x - clearX, y - clearY) <= 14) {
          s.plates[i].ingredients = [];
          soundEngine.playTrash();
          addFloatingText(clearX, clearY, 'Cleared', '#FCA5A5');
          return;
        }
        if (pointInRect(x, y, r, 6)) {
          s.drag = {
            sourceType: 'PLATE',
            sourceIndex: i,
            plateIngredients: [...s.plates[i].ingredients],
            x,
            y,
            startX: x,
            startY: y,
            hasMoved: false,
          };
          setIsDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    // 6. Check Beverage Dispenser
    for (let i = 0; i < s.layout.drinkSlots.length; i++) {
      if (pointInRect(x, y, s.layout.drinkSlots[i].rect, 4)) {
        const drink = s.drinks[i];
        if (drink.status === 'EMPTY') {
          drink.status = 'POURING';
          drink.progress = 0;
          soundEngine.playPour();
          return;
        }
        if (drink.status === 'READY') {
          s.drag = {
            sourceType: 'DRINK',
            sourceIndex: i,
            drinkId: drink.id,
            x,
            y,
            startX: x,
            startY: y,
            hasMoved: false,
          };
          setIsDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.drag) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    s.drag.x = x;
    s.drag.y = y;
    if (Math.hypot(x - s.drag.startX, y - s.drag.startY) > 8) {
      s.drag.hasMoved = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    const drag = s.drag;
    s.drag = null;
    setIsDragging(false);
    if (!drag) return;

    const { x, y, hasMoved } = drag;

    // Trash drop
    if (hasMoved && pointInRect(x, y, s.layout.trashRect, 24)) {
      if (drag.sourceType === 'GRILL') {
        s.grill[drag.sourceIndex].item = null;
        s.grill[drag.sourceIndex].status = 'EMPTY';
        s.grill[drag.sourceIndex].elapsed = 0;
        soundEngine.playTrash();
      } else if (drag.sourceType === 'PRESS') {
        s.press[drag.sourceIndex].item = null;
        s.press[drag.sourceIndex].status = 'EMPTY';
        s.press[drag.sourceIndex].elapsed = 0;
        soundEngine.playTrash();
      } else if (drag.sourceType === 'PLATE') {
        s.plates[drag.sourceIndex].ingredients = [];
        soundEngine.playTrash();
      }
      return;
    }

    // Raw Bin: tap or drag onto Grill / Press (Grill accepts BOTH meat & bread!)
    if (drag.sourceType === 'RAW_BIN' && drag.ingredient) {
      const bin = s.layout.rawBins[drag.sourceIndex];
      const droppedOnGrill = hasMoved && pointInRect(x, y, s.layout.grillArea, 28);
      const droppedOnPress = hasMoved && pointInRect(x, y, s.layout.pressArea, 28);

      const useGrill = (!hasMoved && bin.target === 'GRILL') || droppedOnGrill;
      const usePress = (!hasMoved && bin.target === 'PRESS') || droppedOnPress;

      if (useGrill) {
        const targetIdx = hasMoved
          ? s.layout.grillSlots.findIndex((r, idx) => !s.grill[idx].item && pointInRect(x, y, r, 14))
          : s.grill.findIndex((g) => g.item === null);
        const finalIdx = targetIdx !== -1 ? targetIdx : s.grill.findIndex((g) => g.item === null);
        if (finalIdx !== -1 && !s.grill[finalIdx].item) {
          s.grill[finalIdx].item = drag.ingredient as CookableId;
          s.grill[finalIdx].elapsed = 0;
          s.grill[finalIdx].cookTime =
            drag.ingredient === 'raw_bun' || drag.ingredient === 'raw_sourdough' ? 3.2 : 4.5;
          s.grill[finalIdx].status = 'COOKING';
          s.grill[finalIdx].popAnim = 1;
          soundEngine.playGrillPlace();
        } else {
          const c = rectCenter(s.layout.grillArea);
          addFloatingText(c.x, c.y, 'Grill Full!', '#FCA5A5');
        }
      } else if (usePress) {
        if (drag.ingredient === 'raw_beef' || drag.ingredient === 'raw_chicken') {
          const c = rectCenter(s.layout.pressArea);
          addFloatingText(c.x, c.y, 'Grill Meat on Grill!', '#FDE047');
          return;
        }
        const targetIdx = hasMoved
          ? s.layout.pressSlots.findIndex((r, idx) => !s.press[idx].item && pointInRect(x, y, r, 14))
          : s.press.findIndex((p) => p.item === null);
        const finalIdx = targetIdx !== -1 ? targetIdx : s.press.findIndex((p) => p.item === null);
        if (finalIdx !== -1 && !s.press[finalIdx].item) {
          s.press[finalIdx].item = drag.ingredient as 'raw_bun' | 'raw_sourdough';
          s.press[finalIdx].elapsed = 0;
          s.press[finalIdx].status = 'COOKING';
          s.press[finalIdx].popAnim = 1;
          soundEngine.playGrillPlace();
        } else {
          const c = rectCenter(s.layout.pressArea);
          addFloatingText(c.x, c.y, 'Press Full!', '#FCA5A5');
        }
      }
      return;
    }

    // Grill / Press item -> Plate (or quick-tap if ready)
    if ((drag.sourceType === 'GRILL' || drag.sourceType === 'PRESS') && drag.ingredient) {
      const slotStatus =
        drag.sourceType === 'GRILL'
          ? s.grill[drag.sourceIndex].status
          : s.press[drag.sourceIndex].status;

      if (slotStatus === 'COOKING') {
        const c = rectCenter(
          drag.sourceType === 'GRILL'
            ? s.layout.grillSlots[drag.sourceIndex]
            : s.layout.pressSlots[drag.sourceIndex]
        );
        addFloatingText(c.x, c.y - 16, 'Still Cooking...', '#FDE047');
        return;
      }

      if (slotStatus === 'BURNT') {
        const c = rectCenter(
          drag.sourceType === 'GRILL'
            ? s.layout.grillSlots[drag.sourceIndex]
            : s.layout.pressSlots[drag.sourceIndex]
        );
        addFloatingText(c.x, c.y - 16, 'Drag Burnt Food to Trash!', '#FCA5A5');
        return;
      }

      let targetPlate = -1;
      if (hasMoved) {
        targetPlate = s.layout.plateSlots.findIndex((r) => pointInRect(x, y, r, 16));
      } else {
        targetPlate = findSmartPlate(drag.ingredient as PlateIngredient);
      }

      if (targetPlate === -1) {
        const c = rectCenter(s.layout.plateSlots[1]);
        addFloatingText(c.x, c.y - 16, 'Plates Full!', '#FCA5A5');
        return;
      }

      if (addIngredientToPlate(targetPlate, drag.ingredient as PlateIngredient)) {
        if (drag.sourceType === 'GRILL') {
          s.grill[drag.sourceIndex].item = null;
          s.grill[drag.sourceIndex].status = 'EMPTY';
          s.grill[drag.sourceIndex].elapsed = 0;
        } else {
          s.press[drag.sourceIndex].item = null;
          s.press[drag.sourceIndex].status = 'EMPTY';
          s.press[drag.sourceIndex].elapsed = 0;
        }
      }
      return;
    }

    // Cold Prep -> Plate (drag or quick-tap)
    if (drag.sourceType === 'COLD' && drag.ingredient) {
      const targetPlate = hasMoved
        ? s.layout.plateSlots.findIndex((r) => pointInRect(x, y, r, 16))
        : findSmartPlate(drag.ingredient as PlateIngredient);
      if (targetPlate === -1) {
        const c = rectCenter(s.layout.plateSlots[1]);
        addFloatingText(c.x, c.y - 16, 'Plates Full!', '#FCA5A5');
        return;
      }
      addIngredientToPlate(targetPlate, drag.ingredient as PlateIngredient);
      return;
    }

    // Plate or Drink -> Customer
    if (hasMoved && (drag.sourceType === 'PLATE' || drag.sourceType === 'DRINK')) {
      const targetCust = s.layout.customerSlots.findIndex(
        (r, idx) => s.customers[idx] && !s.customers[idx]!.leaving && pointInRect(x, y, r, 16)
      );
      if (targetCust !== -1) {
        serveToCustomer(targetCust, drag);
      }
    }
  };

  const advanceDayAndStart = (levelToPlay: CEFRLevel) => {
    setDayNumber((prev) => {
      const nextDay = prev + 1;
      try {
        localStorage.setItem('ek_day_number', String(nextDay));
      } catch {
        // ignore
      }
      return nextDay;
    });
    resetShift(levelToPlay);
  };

  // Next day keeps the user's selected CEFR level locked until they change it manually!
  const handleNextShift = () => {
    advanceDayAndStart(cefr);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden select-none bg-[#2C1810]">
      {/* Full-Viewport 60 FPS Kitchen Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Top HUD during Active Play / Pause */}
      {gameState !== 'TITLE' && (
        <GameHud
          cefr={cefr}
          dayNumber={dayNumber}
          revenue={revenue}
          totalCoins={totalCoins}
          timeLeft={timeLeft}
          streak={streak}
          ordersCompleted={shiftLogs.length}
          muted={muted}
          showQuickMenu={showQuickMenu}
          onToggleQuickMenu={() => setShowQuickMenu((prev) => !prev)}
          onToggleMute={handleToggleMute}
          onOpenRecipes={() => setShowRecipes(true)}
          onOpenLedger={() => {
            soundEngine.stopSizzle();
            stopSpeech();
            setGameState('DEBRIEF');
          }}
          onPause={() => {
            soundEngine.stopSizzle();
            stopSpeech();
            setGameState('PAUSED');
          }}
        />
      )}

      {/* Non-Blocking Quick Recipe Strip */}
      {gameState === 'PLAYING' && !showRecipes && !activeThief && showQuickMenu && <QuickMenuStrip />}

      {/* Interactive Customer Speech Bubbles */}
      {gameState === 'PLAYING' && !showRecipes && !activeThief && (
        <CustomerBubblesOverlay
          customers={uiCustomers}
          layout={layoutState}
          isDragging={isDragging}
          showOnboarding={showOnboarding}
          showQuickMenu={showQuickMenu}
          onDismissOnboarding={() => setShowOnboarding(false)}
          onAskHint={handleAskHint}
        />
      )}

      {/* Thief / Robber Mid-Shift Fill-in-the-Blank Encounter (Untimed!) */}
      {gameState === 'PLAYING' && activeThief && (
        <ThiefEncounterModal
          encounter={activeThief}
          encounterNumber={stateRef.current.thievesTriggeredCount}
          onRepelled={handleThiefRepelled}
        />
      )}

      {/* Title Screen */}
      {gameState === 'TITLE' && (
        <TitleScreen
          selectedCefr={cefr}
          dayNumber={dayNumber}
          totalCoins={totalCoins}
          onSelectCefr={updateSelectedCefr}
          bestRevenue={bestRevenue}
          missedCount={missedScenarios.length}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartShift={() => resetShift(cefr)}
          onOpenRecipes={() => setShowRecipes(true)}
          onPracticeMissed={() => setGameState('PRACTICE')}
        />
      )}

      {/* Pause Modal */}
      {gameState === 'PAUSED' && (
        <PauseModal
          cefr={cefr}
          dayNumber={dayNumber}
          onChangeCefr={updateSelectedCefr}
          onResume={() => setGameState('PLAYING')}
          onRestart={() => resetShift(cefr)}
          onOpenRecipes={() => setShowRecipes(true)}
          onQuitToMenu={() => {
            soundEngine.stopMusic();
            setGameState('TITLE');
          }}
        />
      )}

      {/* End-of-Day Gold & Vocabulary Settlement */}
      {gameState === 'DEBRIEF' && (
        <DebriefLedger
          cefr={cefr}
          dayNumber={dayNumber}
          revenue={revenue}
          totalCoins={stateRef.current.shiftSettled ? totalCoins : totalCoins + revenue}
          thievesRepelled={thievesRepelled}
          maxStreak={maxStreak}
          logs={shiftLogs}
          thiefVocab={thiefVocab}
          canResume={timeLeft > 0}
          onResume={() => setGameState('PLAYING')}
          onNextShift={handleNextShift}
          onReplayShift={() => resetShift(cefr)}
          onPracticeWords={() => setGameState('PRACTICE')}
          onBackToTitle={() => {
            if (stateRef.current.shiftSettled) {
              setDayNumber((prev) => {
                const nextDay = prev + 1;
                try {
                  localStorage.setItem('ek_day_number', String(nextDay));
                } catch {
                  // ignore
                }
                return nextDay;
              });
            }
            setGameState('TITLE');
          }}
        />
      )}

      {/* Practice Missed Words Drill */}
      {gameState === 'PRACTICE' && (
        <PracticeModal
          scenarios={
            missedScenarios.length > 0
              ? missedScenarios
              : shiftLogs.map((l) => l.scenario)
          }
          onClose={() => setGameState(shiftLogs.length > 0 ? 'DEBRIEF' : 'TITLE')}
          onStartNewShift={() =>
            stateRef.current.shiftSettled ? advanceDayAndStart(cefr) : resetShift(cefr)
          }
        />
      )}

      {/* Recipe Guide Modal */}
      {showRecipes && <RecipeBookModal onClose={() => setShowRecipes(false)} />}
    </div>
  );
};
