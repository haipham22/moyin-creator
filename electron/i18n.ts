import i18next from 'i18next';
import Backend from 'i18next-fs-backend';
import * as path from 'path';

const SUPPORTED_LANGUAGES = ['en', 'zh-CN', 'vi'];

i18next
  .use(Backend)
  .init({
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LANGUAGES,
    lng: 'en',

    backend: {
      loadPath: path.join(__dirname, '../src/locales/{{lng}}/{{ns}}.json'),
    },
  });

export default i18next;
