import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import HttpBackend from 'i18next-http-backend';
import LanguageDetector from 'i18next-browser-languagedetector';

const SUPPORTED_LANGUAGES = {
  en: 'English',
  'zh-CN': '简体中文',
  vi: 'Tiếng Việt'
} as const;

type SupportedLanguage = keyof typeof SUPPORTED_LANGUAGES;

i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: 'en',
    supportedLngs: Object.keys(SUPPORTED_LANGUAGES),
    debug: process.env.NODE_ENV === 'development',

    ns: ['common', 'script', 'characters', 'scenes', 'director', 'sclass', 'freedom', 'settings', 'errors'],
    defaultNS: 'common',

    backend: {
      loadPath: '/src/locales/{{lng}}/{{ns}}.json',
    },

    react: {
      useSuspense: true,
    },

    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
export { SUPPORTED_LANGUAGES };
export type { SupportedLanguage };
