import type { AgeBand } from '@/types';

/**
 * The pet's voice. Curated, shipped content — NEVER generated at runtime and
 * never fed by child free-text. Each trigger has age-banded variations for
 * freshness. Slots: {name} (child), {taskName}, {petName}.
 *
 * Tone: celebratory/neutral only. The pet never guilts, never punishes.
 */

export type PetTrigger =
  | 'appOpen'
  | 'taskComplete'
  | 'setClose'
  | 'returnAfterAbsence'
  | 'dreamDeposit'
  | 'petTapped'
  | 'warmup';

type Bank = Record<PetTrigger, Record<AgeBand, string[]>>;

const bank: Bank = {
  appOpen: {
    young: ['היי {name}! {petName} שמח לראות אותך 💙', 'בוקר טוב {name}! בוא נשחק ונעזור בבית'],
    big: ['היי {name}, {petName} מחכה לך 💙', 'מוכן ליום של {name}? קדימה'],
  },
  taskComplete: {
    young: [
      'וואו! עזרת לבית 💙',
      'כל הכבוד {name}! {petName} גאה בך',
      'יששש! עוד עזרה אחת 🎉',
    ],
    big: [
      'יפה מאוד, {name}. עזרת לבית 💙',
      'אחלה! {petName} ממש מרוצה',
      'עבודה טובה על "{taskName}" 🎉',
    ],
  },
  setClose: {
    young: ['סיימת הכל! {petName} רוקד משמחה 🌟', 'איזה יום מדהים, {name}! 🎉'],
    big: ['סגרת את כל המשימות של היום 🌟', 'יום מלא, {name}. {petName} גאה בך!'],
  },
  returnAfterAbsence: {
    young: ['{petName} התגעגע אליך, {name}! 💙', 'חזרת! איזה כיף 🎉'],
    big: ['טוב שחזרת, {name}. {petName} חיכה לך 💙', 'נתחיל מחדש ביחד, {name}'],
  },
  dreamDeposit: {
    young: ['חסכת! {petName} מתרגש מהחלום שלך ✨', 'עוד צעד לחלום! 💫'],
    big: ['התקדמת לחלום שלך, {name} ✨', 'חיסכון חכם! {petName} איתך'],
  },
  petTapped: {
    young: ['חחח זה מדגדג! 💙', '{petName} אוהב אותך {name}!'],
    big: ['היי {name} 💙', '{petName} כאן בשבילך'],
  },
  warmup: {
    young: ['נעים מאוד! אני {petName} 🐧', 'בוא נתחיל ביחד, {name}!'],
    big: ['שמי {petName}, נעים להכיר {name} 🐧', 'מוכנים להתחיל, {name}?'],
  },
};

function fill(template: string, slots: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => slots[key] ?? '');
}

/** Pick a fresh variation for an event and substitute the slots. */
export function getPetResponse(
  trigger: PetTrigger,
  ageBand: AgeBand,
  slots: { name?: string; taskName?: string; petName?: string } = {}
): string {
  const variations = bank[trigger][ageBand];
  const pick = variations[Math.floor(Math.random() * variations.length)];
  return fill(pick, {
    name: slots.name ?? '',
    taskName: slots.taskName ?? '',
    petName: slots.petName ?? '',
  });
}
