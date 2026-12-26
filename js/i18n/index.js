import { EN } from './en.js';
import { HI } from './hi.js';

export function getTranslations(lang) {
  return lang === 'hi' ? HI : EN;
}

export { EN, HI };
