import { en, type TranslationKey } from "./locales/en";
import { th } from "./locales/th";

export type Language = "th" | "en";

export const DEFAULT_LANGUAGE: Language = "th";
export const LANGUAGE_COOKIE = "nodedr-pos-language";
export const LANGUAGE_STORAGE_KEY = "nodedr-pos-language";

export interface LanguageOption {
  code: Language;
  label: string;
  native: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: "th", label: "Thai", native: "ไทย" },
  { code: "en", label: "English", native: "English" },
];

export function isLanguage(value: unknown): value is Language {
  return value === "th" || value === "en";
}

const dictionaries: Record<Language, Record<TranslationKey, string>> = { th, en };

// Locale for dates: Thai screens show the Buddhist-era year.
export const localeOf = (language: Language) => (language === "th" ? "th-TH" : "en-GB");

export type TranslateParams = Record<string, string | number>;

export function translate(language: Language, key: TranslationKey, params?: TranslateParams): string {
  const value = dictionaries[language]?.[key] ?? dictionaries.en[key] ?? key;
  if (!params) return value;
  return value.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

export type { TranslationKey };
