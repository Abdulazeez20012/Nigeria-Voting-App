import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// Import translations
import en from './locales/en.json';
import yo from './locales/yo.json';
import ha from './locales/ha.json';
import ig from './locales/ig.json';

// Resources for all supported languages
const resources = {
  en: {
    translation: en,
  },
  yo: {
    translation: yo,
  },
  ha: {
    translation: ha,
  },
  ig: {
    translation: ig,
  },
};

// Language detection options
const detectionOptions = {
  order: ['localStorage', 'navigator', 'htmlTag'],
  caches: ['localStorage'],
  lookupLocalStorage: 'i18nextLng',
};

// i18n configuration
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    debug: process.env.NODE_ENV === 'development',
    detection: detectionOptions,

    interpolation: {
      escapeValue: false, // React already protects from XSS
    },

    // Language-specific settings
    supportedLngs: ['en', 'yo', 'ha', 'ig'],
    
    // Right-to-left support for languages that need it
    lngDirection: {
      en: 'ltr',
      yo: 'ltr',
      ha: 'ltr',
      ig: 'ltr',
    },

    // Default namespace
    defaultNS: 'translation',

    // React i18next specific options
    react: {
      useSuspense: false,
      bindI18n: 'languageChanged',
      bindI18nStore: '',
      transEmptyNodeValue: '',
      transSupportBasicHtmlNodes: true,
      transKeepBasicHtmlNodesFor: ['br', 'strong', 'i', 'p'],
      nsMode: 'default',
    },
  });

// Language utility functions
export const languages = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    direction: 'ltr',
  },
  {
    code: 'yo',
    name: 'Yoruba',
    nativeName: 'Yorùbá',
    direction: 'ltr',
  },
  {
    code: 'ha',
    name: 'Hausa',
    nativeName: 'Hausa',
    direction: 'ltr',
  },
  {
    code: 'ig',
    name: 'Igbo',
    nativeName: 'Igbo',
    direction: 'ltr',
  },
];

// Function to change language
export const changeLanguage = (lng) => {
  i18n.changeLanguage(lng);
  document.documentElement.lang = lng;
  document.documentElement.dir = i18n.dir(lng);
};

// Function to get current language direction
export const getDirection = () => i18n.dir();

// Function to format numbers with locale
export const formatNumber = (number, options = {}) => {
  return new Intl.NumberFormat(i18n.language, options).format(number);
};

// Function to format currency
export const formatCurrency = (amount, currency = 'NGN') => {
  return new Intl.NumberFormat(i18n.language, {
    style: 'currency',
    currency: currency,
  }).format(amount);
};

// Function to format date
export const formatDate = (date, options = {}) => {
  const defaultOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  };
  return new Intl.DateTimeFormat(i18n.language, {
    ...defaultOptions,
    ...options,
  }).format(new Date(date));
};

// Function to format relative time
export const formatRelativeTime = (date) => {
  const now = new Date();
  const diffInMs = now - new Date(date);
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  if (diffInMinutes < 1) {
    return i18n.t('time.justNow');
  } else if (diffInMinutes < 60) {
    return i18n.t('time.minutesAgo', { count: diffInMinutes });
  } else if (diffInHours < 24) {
    return i18n.t('time.hoursAgo', { count: diffInHours });
  } else if (diffInDays < 7) {
    return i18n.t('time.daysAgo', { count: diffInDays });
  } else {
    return formatDate(date);
  }
};

// Export the i18n instance
export default i18n;
