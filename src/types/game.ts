export type CEFRLevel = 'A2' | 'B1' | 'B2' | 'C1';

export type GameState = 'TITLE' | 'PLAYING' | 'PAUSED' | 'DEBRIEF' | 'PRACTICE';

export type CustomerArchetype = 'critic' | 'commuter' | 'genz' | 'tourist' | 'athlete';

export type RecipeId =
  | 'cheeseburger'
  | 'chicken_deluxe'
  | 'grilled_cheese'
  | 'garden_salad'
  | 'crispy_fries';

export type DrinkId = 'lemon_tea' | 'berry_fizz' | 'espresso';

export type CookableId = 'raw_beef' | 'raw_chicken' | 'raw_bun' | 'raw_sourdough';

export type CookedId = 'cooked_beef' | 'cooked_chicken' | 'toasted_bun' | 'toasted_sourdough';

export type ColdIngredientId = 'bowl' | 'lettuce' | 'tomato' | 'cheese' | 'aioli' | 'fries';

export type PlateIngredient = CookedId | ColdIngredientId;

export type CookingStatus = 'EMPTY' | 'COOKING' | 'READY' | 'BURNING' | 'BURNT';

export interface GrillSlot {
  id: number;
  item: CookableId | null;
  elapsed: number;
  cookTime: number;
  burnTime: number;
  status: CookingStatus;
  popAnim: number;
}

export interface PressSlot {
  id: number;
  item: 'raw_bun' | 'raw_sourdough' | null;
  elapsed: number;
  cookTime: number;
  burnTime: number;
  status: CookingStatus;
  popAnim: number;
}

export interface PlateSlot {
  id: number;
  ingredients: PlateIngredient[];
  bounceAnim: number;
  lastAddedAt: number;
}

export interface DrinkSlot {
  id: DrinkId;
  status: 'EMPTY' | 'POURING' | 'READY';
  progress: number;
  pourTime: number;
  bounceAnim: number;
}

export interface ClueWord {
  phrase: string;
  meaning: string;
  synonym: string;
}

export interface CustomerScenario {
  id: string;
  cefr: CEFRLevel;
  archetype: CustomerArchetype;
  customerName: string;
  dish: RecipeId | null;
  drink: DrinkId | null;
  dialogue: string;
  clues: ClueWord[];
  clarifyQuestion: string;
  clarifyReply: string;
  deductionExplanation: string;
  wrongDishQuips: {
    tooHeavy: string;
    wrongMeat: string;
    notToasted: string;
    general: string;
  };
  partialMatchQuip: string;
}

export type CustomerMood = 'HAPPY' | 'THINKING' | 'IMPATIENT' | 'ECSTATIC' | 'DISAPPOINTED';

export interface ActiveCustomer {
  slotIndex: 0 | 1 | 2;
  uid: string;
  scenario: CustomerScenario;
  arrivalX: number; // 0 to 1 normalized slide-in progress
  patience: number;
  maxPatience: number;
  mood: CustomerMood;
  dishServed: boolean;
  drinkServed: boolean;
  clarified: boolean;
  reactionMessage: string | null;
  reactionTimer: number;
  leaving: boolean;
  leaveProgress: number;
  bobPhase: number;
  blinkTimer: number;
  serveOutcome?: 'EXACT' | 'PARTIAL' | 'MISSED';
}

export interface ShiftOrderLog {
  uid: string;
  scenario: CustomerScenario;
  outcome: 'EXACT' | 'PARTIAL' | 'MISSED';
  earned: number;
  tip: number;
  usedHint: boolean;
  playerNote?: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'smoke' | 'spark' | 'star' | 'bubble' | 'steam' | 'crumb';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface DragPayload {
  sourceType: 'GRILL' | 'PRESS' | 'COLD' | 'PLATE' | 'DRINK' | 'RAW_BIN';
  sourceIndex: number; // slot index or 0
  ingredient?: PlateIngredient | CookableId;
  plateIngredients?: PlateIngredient[];
  drinkId?: DrinkId;
  isBurnt?: boolean;
  isCooking?: boolean;
  x: number;
  y: number;
  startX: number;
  startY: number;
  hasMoved: boolean;
}

export interface ThiefPuzzleItem {
  id: string;
  cefr: CEFRLevel;
  beforeBlank: string;
  afterBlank: string;
  answer: string;
  distractors: string[];
  vocabWord: string;
  meaning: string;
  synonym: string;
}

export interface ThiefEncounter {
  id: string;
  roleTitle: string;
  taunt: string;
  questions: ThiefPuzzleItem[];
}

export interface VocabSummaryEntry {
  phrase: string;
  meaning: string;
  synonym: string;
  source: 'Order' | 'Bandit';
}

