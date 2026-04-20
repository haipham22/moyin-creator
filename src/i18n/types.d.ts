import 'i18next';
import { SupportedLanguage } from './config';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: {
      common: typeof import('../../locales/en/common.json');
      script: typeof import('../../locales/en/script.json');
      characters: typeof import('../../locales/en/characters.json');
      scenes: typeof import('../../locales/en/scenes.json');
      director: typeof import('../../locales/en/director.json');
      sclass: typeof import('../../locales/en/sclass.json');
      freedom: typeof import('../../locales/en/freedom.json');
      settings: typeof import('../../locales/en/settings.json');
      errors: typeof import('../../locales/en/errors.json');
    };
  }
}
