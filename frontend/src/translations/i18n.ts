import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import lo from './lo.json';
import be from './be.json';
import to from './to.json';

const resources = {
  en: { translation: en },
  lo: { translation: lo },
  be: { translation: be },
  to: { translation: to },
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // react already safes from xss
    },
  });

export default i18n;
