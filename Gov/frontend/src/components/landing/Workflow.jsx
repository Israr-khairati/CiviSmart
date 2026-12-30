import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, CheckCheck, Route } from 'lucide-react';

const ROAD = 'M-20 150C120 150 130 60 260 60S430 190 600 190 760 60 930 60 1080 130 1220 130';
const STOPS = [0.17, 0.5, 0.82];

/** A crew drives the road as the section scrolls past; each step lights up when it is reached. */
const Workflow = () => {
  const { t } = useTranslation();
  const sectionRef = useRef(null);
  const roadRef = useRef(null);
  const truckRef = useRef(null);
  const [reached, setReached] = useState(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const section = sectionRef.current;
      const road = roadRef.current;
      if (!section || !road || typeof road.getPointAtLength !== 'function') return;

      const rect = section.getBoundingClientRect();
      const travel = window.innerHeight * 0.85 - rect.top;
      const progress = Math.min(1, Math.max(0, travel / (rect.height + window.innerHeight * 0.12)));
      const length = road.getTotalLength();
      const here = road.getPointAtLength(length * progress);
      const ahead = road.getPointAtLength(Math.min(length, length * progress + 4));
      const angle = (Math.atan2(ahead.y - here.y, ahead.x - here.x || 1) * 180) / Math.PI;

      section.style.setProperty('--progress', progress.toFixed(4));
      truckRef.current.setAttribute('transform', `translate(${here.x} ${here.y}) rotate(${angle})`);
      setReached(STOPS.filter((stop) => progress >= stop).length);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  const steps = [
    { icon: Camera, title: t('step_1_title'), desc: t('step_1_desc') },
    { icon: Route, title: t('step_2_title'), desc: t('step_2_desc') },
    { icon: CheckCheck, title: t('step_3_title'), desc: t('step_3_desc') },
  ];

  return (
    <div ref={sectionRef} className="lp-workflow on-dark">
      <div className="lp-container">
        <h2 className="lp-title">{t('how_it_works_title')}</h2>
      </div>
      <svg className="lp-road" viewBox="0 0 1200 250" aria-hidden="true">
        <path d={ROAD} className="lp-road-edge" />
        <path ref={roadRef} d={ROAD} className="lp-road-surface" />
        <path d={ROAD} className="lp-road-dashes" />
        <path d={ROAD} className="lp-road-paint" pathLength="1" />
        <g ref={truckRef} transform="translate(-20 150)">
          <rect x="-40" y="-17" width="56" height="34" rx="6" fill="#edf8f6" />
          <rect x="-34" y="-11" width="44" height="22" rx="3" fill="#cfe3e0" />
          <rect x="17" y="-15" width="24" height="30" rx="8" fill="var(--hibiscus)" />
          <rect x="26" y="-11" width="8" height="22" rx="3" fill="#03191d" />
          <circle cx="40" cy="-9" r="3" fill="#fff1c2" />
          <circle cx="40" cy="9" r="3" fill="#fff1c2" />
        </g>
      </svg>
      <ol className="lp-container lp-steps">
        {steps.map((step, i) => {
          const Icon = step.icon;
          return (
            <li key={step.title} className={i < reached ? 'is-reached' : ''}>
              <span className="lp-step-icon"><Icon size={24} strokeWidth={1.8} /></span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default Workflow;
