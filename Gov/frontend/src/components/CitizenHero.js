import React from 'react';
import { useTranslation } from 'react-i18next';

const greetingKey = () => {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 12) return 'greeting_morning';
  return hour >= 12 && hour < 17 ? 'greeting_afternoon' : 'greeting_evening';
};

const CitizenHero = ({ name = '', children }) => {
  const { t } = useTranslation();

  return (
    <section className="cz-hero on-dark">
      <svg viewBox="0 0 620 240" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="cz-sun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffc548" />
            <stop offset="1" stopColor="#f4703f" />
          </linearGradient>
        </defs>
        <circle className="cz-sun" cx="418" cy="150" r="112" fill="url(#cz-sun)" />
        <path d="M150 240v-62h54v-38h60v26h40v-52h62v74h50V96h64v70h44v-44h58v50h38v68z" fill="#0f5763" />
        <path d="M80 240v-34h70v-30h58v40h60v-56h52v44h28v-10h10c2-26 20-38 38-40v-18h4v18c18 2 36 14 38 40h10v16h52v-48h56v32h64v46z" fill="#03191d" />
        <path
          d="M164 190h9v11h-9zm20 0h9v11h-9zM282 174h9v11h-9zm18 0h9v11h-9zm-18 20h9v11h-9zM372 206h10v18h-10zm22 0h10v18h-10zm22 0h10v18h-10zM514 176h9v11h-9zm18 0h9v11h-9zm-18 20h9v11h-9zM580 208h9v11h-9z"
          fill="#ffd378"
        />
      </svg>
      <div className="cz-hero-copy">
        <h2>{t(greetingKey(), { name: name.split(' ')[0] })}</h2>
        {children}
      </div>
    </section>
  );
};

export default CitizenHero;
