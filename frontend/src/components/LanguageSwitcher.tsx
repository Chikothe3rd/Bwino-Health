import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';

const LanguageSwitcher: React.FC = () => {
  const { i18n, t } = useTranslation();

  const languages = [
    { code: 'en', name: 'English' },
    { code: 'lo', name: 'Lozi' },
    { code: 'be', name: 'Bemba' },
    { code: 'to', name: 'Tonga' },
  ];

  const changeLanguage = (lng: string) => {
    i18n.changeLanguage(lng);
  };

  return (
    <div className="language-switcher">
      <Globe size={18} />
      <select 
        value={i18n.language} 
        onChange={(e) => changeLanguage(e.target.value)}
        aria-label={t('common.language')}
      >
        {languages.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.name}
          </option>
        ))}
      </select>
      <style>{`
        .language-switcher {
          display: flex;
          align-items: center;
          gap: var(--space-xs);
          padding: var(--space-xs) var(--space-sm);
          background: var(--input);
          border-radius: var(--radius-full);
          border: 1px solid var(--border);
        }
        .language-switcher select {
          background: none;
          border: none;
          color: var(--foreground);
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
          outline: none;
        }
      `}</style>
    </div>
  );
};

export default LanguageSwitcher;
