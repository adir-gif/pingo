import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import he from './he.json';

/**
 * Hebrew-first i18n. Hebrew is the only shipped language for the MVP; the
 * structure leaves room to add more later without touching call sites.
 */
i18n.use(initReactI18next).init({
  resources: {
    he: { translation: he },
  },
  lng: 'he',
  fallbackLng: 'he',
  interpolation: {
    escapeValue: false, // RN has no XSS risk and we want raw Hebrew
  },
});

export default i18n;
