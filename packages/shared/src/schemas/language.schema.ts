import { z } from 'zod';

export const LANGUAGES = ['en', 'ru'] as const;
export const DEFAULT_LANGUAGE = 'ru' as const;

export const languageSchema = z.enum(LANGUAGES);
export type Language = z.infer<typeof languageSchema>;
