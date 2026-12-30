import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Construction, Droplets, Trash2, Waves, Zap } from 'lucide-react';
import { boxFaces, line, polygon, project, windowPaths } from './iso';
import { BROKEN, FAULTS, FIXED, WORKING } from './useCityFaults';

const PAINT = {
  teal: { left: '#167480', right: '#0c4a54', top: '#2a97a0' },
  deep: { left: '#0f5763', right: '#083841', top: '#1c7884' },
  cream: { left: '#fbe5c2', right: '#cf9f6d', top: '#fff4de' },
  coral: { left: '#ec6a58', right: '#a63d31', top: '#ff9483' },
  marigold: { left: '#ffb93a', right: '#c9770a', top: '#ffd378' },
};

const BUILDINGS = {
  back: [
    { x: 0.5, y: 0.5, w: 2, d: 2, h: 4.3, paint: 'teal', seed: 3, tank: true },
    { x: 2.9, y: 0.6, w: 1.7, d: 1.7, h: 3.1, paint: 'cream', seed: 11 },
    { x: 0.6, y: 2.9, w: 1.7, d: 1.7, h: 2.5, paint: 'coral', seed: 5, tank: true },
  ],
  right: [
    { x: 7.6, y: 0.5, w: 1.8, d: 1.8, h: 3.5, paint: 'coral', seed: 17, tank: true },
    { x: 9.9, y: 0.6, w: 1.6, d: 1.6, h: 2.3, paint: 'teal', seed: 23 },
    { x: 7.7, y: 2.8, w: 1.6, d: 1.6, h: 1.6, paint: 'deep', seed: 29, powered: true },
  ],
  left: [
    { x: 0.5, y: 7.6, w: 1.8, d: 1.8, h: 3, paint: 'cream', seed: 31, tank: true },
    { x: 0.6, y: 9.9, w: 1.6, d: 1.6, h: 1.9, paint: 'teal', seed: 37 },
    { x: 2.8, y: 7.7, w: 1.5, d: 1.5, h: 1.3, paint: 'marigold', seed: 41 },
  ],
};

const ICONS = { road: Construction, electricity: Zap, water: Droplets, garbage: Trash2, sewage: Waves };

const PIN_AT = {
  road: [3.8, 5.5, 1],
  electricity: [7.4, 4.7, 2.5],
  water: [9.4, 7.5, 1.7],
  garbage: [10.7, 4.5, 1.1],
  sewage: [6.5, 9.9, 1],
};

const Building = ({ paint, seed, tank, ...box }) => {
  const faces = boxFaces(box);
  const panes = windowPaths({ ...box, seed });
  const colours = PAINT[paint];
  const top = (box.z || 0) + box.h;
  const [tankX, tankY] = project(box.x + 0.55, box.y + 0.6, top);

  return (
    <g>
      <path d={faces.left} fill={colours.left} />
      <path d={faces.right} fill={colours.right} />
      <path d={faces.top} fill={colours.top} />
      <path
        d={polygon([
          [box.x + 0.14, box.y + 0.14, top],
          [box.x + box.w - 0.14, box.y + 0.14, top],
          [box.x + box.w - 0.14, box.y + box.d - 0.14, top],
          [box.x + 0.14, box.y + box.d - 0.14, top],
        ])}
        fill={colours.right}
        opacity="0.35"
      />
      <path d={panes.unlit} fill="#07323a" opacity="0.72" />
      <path d={panes.lit} fill="#ffe08a" className={box.powered ? 'city-powered' : undefined} />
      {tank && (
        <g>
          <path d={`M${tankX - 11} ${tankY - 17}v17a11 5.5 0 0 0 22 0v-17z`} fill="#05262c" />
          <ellipse cx={tankX} cy={tankY - 17} rx="11" ry="5.5" fill="#1a4650" />
        </g>
      )}
    </g>
  );
};

const Tree = ({ x, y, s = 1 }) => {
  const [cx, cy] = project(x, y, 0.12);
  return (
    <g transform={`translate(${cx} ${cy}) scale(${s})`}>
      <ellipse cx="7" cy="3" rx="19" ry="8" fill="#03191d" opacity="0.28" />
      <path d="M-2.5 0h5v-15h-5z" fill="#7a4a2b" />
      <g className="city-tree" style={{ animationDelay: `${-(x + y) * 0.7}s` }}>
        <circle cx="0" cy="-27" r="16" fill="#1f8a63" />
        <circle cx="-5" cy="-33" r="11" fill="#38b07c" />
        <circle cx="-8" cy="-37" r="5" fill="#74d6a2" opacity="0.7" />
      </g>
    </g>
  );
};

const Lamp = ({ x, y, className }) => {
  const [cx, cy] = project(x, y, 0.12);
  return (
    <g className={className}>
      <g className="city-glow">
        <ellipse cx={cx + 14} cy={cy + 6} rx="46" ry="23" fill="url(#city-pool)" />
        <path d={`M${cx + 15} ${cy - 56}L${cx + 40} ${cy + 8}Q${cx + 14} ${cy + 20} ${cx - 12} ${cy + 8}Z`} fill="url(#city-beam)" />
      </g>
      <path d={`M${cx} ${cy}v-54q0-6 6-6h8`} fill="none" stroke="#03191d" strokeWidth="3.4" strokeLinecap="round" />
      <path className="city-bulb" d={`M${cx + 9} ${cy - 61}h13v4h-13z`} />
    </g>
  );
};

const Rickshaw = () => (
  <g className="city-vehicle city-rickshaw">
    <ellipse cx="0" cy="5" rx="27" ry="10" fill="#03191d" opacity="0.35" />
    <path d="M-24-7 4 7v-13L-24-20z" fill="#1c8f5f" />
    <path d="M4 7 21-1.500v-11L4-6z" fill="#126b46" />
    <path d="M-24-20 4-6v-12L-22-32z" fill="#ffc23f" />
    <path d="M4-6 21-13 18-24 4-18z" fill="#05262c" />
    <path d="M-22-32 4-18 18-24-7-38z" fill="#ffd878" />
    <path d="M-17-19-3-12v-8l-13-7z" fill="#05262c" />
    <circle cx="-15" cy="-2" r="5" fill="#03191d" />
    <circle cx="5" cy="7" r="5" fill="#03191d" />
    <circle cx="15" cy="-3" r="2.4" fill="#fff1c2" />
  </g>
);

const Truck = () => (
  <g className="city-vehicle city-truck">
    <ellipse cx="0" cy="6" rx="34" ry="13" fill="#03191d" opacity="0.35" />
    <path d="M-28 2-10 11v-23l-18-9z" fill="#ffb21a" />
    <path d="M-10 11 27-8v-23L-10-12z" fill="#f6fbfa" />
    <path d="M-28-21-10-12 27-31 9-40z" fill="#dcecea" />
    <path d="M-25-14-13-8v8l-12-6z" fill="#05262c" />
    <path d="M-4 1.5 23-12v-5L-4-3.500z" fill="#ef5f4c" />
    <circle cx="-3" cy="9" r="5.5" fill="#03191d" />
    <circle cx="19" cy="-2.5" r="5.5" fill="#03191d" />
  </g>
);

const Pothole = () => {
  const [cx, cy] = project(3.8, 5.5);
  return (
    <g>
      <g className="fault-broken">
        <path d={`M${cx - 30} ${cy + 1}q4-12 22-13 26-4 36 5 8 8-7 14-20 10-38 5-14-4-13-11z`} fill="#03191d" />
        <path d={`M${cx - 21} ${cy + 3}q6-8 20-7 19-2 24 5-3 8-20 8-20 1-24-6z`} fill="#2f7f8b" />
        <path
          d={`M${cx - 30} ${cy + 1}l-13-4m64 11 13 5m-42 0-6 8m8-31 5-8`}
          stroke="#03191d"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <path className="fault-fixed" d={polygon([[3.1, 5.15, 0], [4.5, 5.15, 0], [4.5, 5.85, 0], [3.1, 5.85, 0]])} fill="#0c2f36" stroke="#4c7f86" strokeWidth="1.4" />
    </g>
  );
};

const GarbagePile = () => {
  const [cx, cy] = project(10.7, 4.5, 0.12);
  return (
    <g>
      <g className="fault-broken">
        <ellipse cx={cx} cy={cy + 3} rx="32" ry="13" fill="#03191d" opacity="0.4" />
        <path d={`M${cx - 26} ${cy + 4}q-4-17 9-20 10 3 9 20z`} fill="#05262c" />
        <path d={`M${cx - 10} ${cy + 8}q-6-27 12-31 16 6 12 31z`} fill="#38565b" />
        <path d={`M${cx + 9} ${cy + 5}q-2-17 9-18 12 3 8 18z`} fill="#8c3a30" />
        <path d={`M${cx - 1} ${cy - 24}l3-6 3 6zm-18 8 2-5 3 5zm33 4 2-5 3 5z`} fill="#87a8a8" />
      </g>
      <g className="fault-fixed">
        <path d={`M${cx - 10} ${cy - 20}v20a10 5 0 0 0 20 0v-20z`} fill="#1f8a63" />
        <ellipse cx={cx} cy={cy - 20} rx="12" ry="6" fill="#38b07c" />
      </g>
    </g>
  );
};

const Manhole = () => {
  const [cx, cy] = project(6.5, 9.9);
  return (
    <g>
      <g className="fault-broken">
        <path d={`M${cx - 44} ${cy + 2}q10-21 44-19 40-4 46 13 0 18-40 21-44 5-50-15z`} fill="#5c7a35" />
        <ellipse className="city-ripple" cx={cx} cy={cy} rx="26" ry="13" fill="none" stroke="#b5cf6b" strokeWidth="2" />
        <ellipse className="city-ripple is-late" cx={cx} cy={cy} rx="26" ry="13" fill="none" stroke="#b5cf6b" strokeWidth="2" />
      </g>
      <ellipse cx={cx} cy={cy} rx="16" ry="8" fill="#03191d" />
      <ellipse className="fault-fixed" cx={cx} cy={cy - 1} rx="15" ry="7.5" fill="#6d9198" stroke="#aecbca" strokeWidth="1.4" />
    </g>
  );
};

const BurstPipe = () => {
  const [cx, cy] = project(9.4, 7.5, 0.12);
  return (
    <g>
      <g className="fault-broken">
        <ellipse cx={cx} cy={cy + 6} rx="46" ry="19" fill="#5cc7ea" opacity="0.75" />
        <ellipse cx={cx - 6} cy={cy + 4} rx="24" ry="9" fill="#c9f0ff" opacity="0.8" />
        <g className="city-spray" fill="none" stroke="#c9f0ff" strokeWidth="3.6" strokeLinecap="round">
          <path d={`M${cx} ${cy}q-3-36-24-32`} />
          <path d={`M${cx} ${cy}q1-54 1-52`} />
          <path d={`M${cx} ${cy}q4-38 25-30`} />
        </g>
      </g>
      <path d={`M${cx - 7} ${cy + 2}v-13h14v13a7 3.5 0 0 1-14 0z`} fill="#ef5f4c" />
      <ellipse cx={cx} cy={cy - 11} rx="9" ry="4.5" fill="#ff9483" />
    </g>
  );
};

const Pin = ({ fault, stage, onSelect }) => {
  const { t } = useTranslation();
  const Icon = stage === FIXED ? Check : ICONS[fault.id];
  const [cx, cy] = project(...PIN_AT[fault.id]);
  const dept = t(fault.deptKey);

  return (
    <g transform={`translate(${cx} ${cy})`}>
      <g
        className={`city-pin stage-${stage}`}
        role="button"
        tabIndex={0}
        aria-label={`${dept}: ${t(fault.faultKey)}`}
        aria-pressed={stage !== BROKEN}
        onClick={onSelect}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
      >
        <circle className="city-pin-pulse" cx="0" cy="-22" r="25" />
        <path className="city-pin-tail" d="M0 14-9-3H9z" />
        <circle className="city-pin-body" cx="0" cy="-22" r="25" />
        {stage === WORKING && <circle className="city-pin-ring" cx="0" cy="-22" r="21" pathLength="1" />}
        <Icon x={-12} y={-34} width={24} height={24} strokeWidth={2.2} />
      </g>
    </g>
  );
};

/** The parts that never change, kept out of the repair-cycle re-renders. */
const Ground = React.memo(() => {
  const slab = boxFaces({ x: 0, y: 0, z: -1.5, w: 12, d: 12, h: 1.5 });
  const zebra = (from, along) =>
    [0, 1, 2, 3].map((i) => {
      const a = 5.18 + i * 0.46;
      const corners = [[from, a], [from + 0.62, a], [from + 0.62, a + 0.24], [from, a + 0.24]];
      return polygon(corners.map(([p, q]) => (along === 'x' ? [p, q, 0] : [q, p, 0])));
    }).join('');

  return (
    <g>
      <path d={slab.left} fill="#8a4b33" />
      <path d={slab.right} fill="#5e2f22" />
      <path d={polygon([[0, 12, -0.2], [12, 12, -0.2], [12, 12, 0], [0, 12, 0]])} fill="#9cc0bd" />
      <path d={polygon([[12, 12, -0.2], [12, 0, -0.2], [12, 0, 0], [12, 12, 0]])} fill="#6d9198" />
      <path d={polygon([[0, 12, -1.5], [12, 12, -1.5], [12, 12, -1.1], [0, 12, -1.1]])} fill="#5e2f22" />
      <path d={polygon([[12, 12, -1.5], [12, 0, -1.5], [12, 0, -1.1], [12, 12, -1.1]])} fill="#411e16" />
      <path d={line([[0, 12, -0.68], [12, 12, -0.68]])} stroke="#6d9b45" strokeWidth="11" />
      <path d={line([[0, 12, -0.63], [12, 12, -0.63]])} stroke="#a9cf72" strokeWidth="3" />
      <path d={line([[12, 12, -0.68], [12, 0, -0.68]])} stroke="#2a8fb8" strokeWidth="11" />
      <path d={line([[12, 12, -0.63], [12, 0, -0.63]])} stroke="#9fe0f7" strokeWidth="3" className="city-flow" />

      <path d={slab.top} fill="#133f47" />
      {[[0, 0], [7, 0], [0, 7]].map(([x, y]) => {
        const kerb = boxFaces({ x, y, w: 5, d: 5, h: 0.12 });
        return (
          <g key={`${x}-${y}`}>
            <path d={kerb.left} fill="#7ba6a5" />
            <path d={kerb.right} fill="#52797c" />
            <path d={kerb.top} fill="#a9ccc7" />
          </g>
        );
      })}
      <path d={line([[0, 6], [4.2, 6]])} className="city-lane" />
      <path d={line([[7.8, 6], [12, 6]])} className="city-lane" />
      <path d={line([[6, 0], [6, 4.2]])} className="city-lane" />
      <path d={line([[6, 7.8], [6, 12]])} className="city-lane" />
      <path d={zebra(4.3, 'x') + zebra(7.08, 'x') + zebra(4.3, 'y') + zebra(7.08, 'y')} fill="#edf8f6" />
    </g>
  );
});

const Block = React.memo(({ name }) => BUILDINGS[name].map((b) => <Building key={b.seed} {...b} />));

const TownHall = React.memo(() => {
  const [domeX, domeY] = project(3.7, 3.7, 1.5);
  const columns = [0, 1, 2, 3, 4].map((i) => {
    const a = 3 + i * 0.35;
    return line([[a, 4.6, 0.3], [a, 4.6, 1.15]]) + line([[4.6, a, 0.3], [4.6, a, 1.15]]);
  });
  return (
    <g>
      <Building x={2.6} y={2.6} w={2.2} d={2.2} h={0.26} paint="cream" seed={2} />
      <path d={boxFaces({ x: 2.8, y: 2.8, z: 0.26, w: 1.8, d: 1.8, h: 1.24 }).left} fill="#ffe9c8" />
      <path d={boxFaces({ x: 2.8, y: 2.8, z: 0.26, w: 1.8, d: 1.8, h: 1.24 }).right} fill="#d6a874" />
      <path d={boxFaces({ x: 2.8, y: 2.8, z: 0.26, w: 1.8, d: 1.8, h: 1.24 }).top} fill="#fff6e4" />
      <path d={columns.join('')} stroke="#8a5a34" strokeWidth="4" opacity="0.7" />
      <ellipse cx={domeX} cy={domeY} rx="30" ry="15" fill="#d6a874" />
      <path d={`M${domeX - 26} ${domeY - 2}c0-46 52-46 52 0a26 12 0 0 1-52 0z`} fill="#ffb21a" />
      <path d={`M${domeX - 18} ${domeY - 6}c1-24 10-28 16-29-8 9-8 18-7 32z`} fill="#ffe08a" />
      <path d={`M${domeX} ${domeY - 36}v-30`} stroke="#edf8f6" strokeWidth="2.5" />
      <path className="city-flag" d={`M${domeX + 1} ${domeY - 66}h24l-6 6 6 6h-24z`} fill="#ef5f4c" />
    </g>
  );
});

const Park = React.memo(() => {
  const lawn = boxFaces({ x: 7, y: 7, w: 5, d: 5, h: 0.12 });
  const [pondX, pondY] = project(10, 10, 0.12);
  return (
    <g>
      <path d={lawn.left} fill="#1d6b4c" />
      <path d={lawn.right} fill="#124a35" />
      <path d={lawn.top} fill="#2f9a6b" />
      <path d={polygon([[7, 8.3, 0.12], [12, 8.3, 0.12], [12, 8.8, 0.12], [7, 8.8, 0.12]])} fill="#f1dcb4" />
      <path d={polygon([[8.3, 7, 0.12], [8.8, 7, 0.12], [8.8, 12, 0.12], [8.3, 12, 0.12]])} fill="#f1dcb4" />
      <ellipse cx={pondX} cy={pondY + 8} rx="62" ry="29" fill="#cfe9e3" />
      <ellipse cx={pondX} cy={pondY + 8} rx="53" ry="23" fill="#46b3cf" />
      <path d={`M${pondX - 34} ${pondY + 5}h28m8 9h26`} stroke="#c9f0ff" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
});

const CityScene = ({ stages, onSelect, label }) => {
  const stateClass = useMemo(
    () => FAULTS.map((fault, i) => `${fault.id}-${stages[i] === FIXED ? 'fixed' : 'broken'}`).join(' '),
    [stages]
  );

  return (
    <svg className={`city ${stateClass}`} viewBox="-500 -250 1000 830" role="group" aria-label={label}>
      <defs>
        <linearGradient id="city-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffc548" />
          <stop offset="1" stopColor="#f4703f" />
        </linearGradient>
        <radialGradient id="city-pool">
          <stop offset="0" stopColor="#ffe08a" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="city-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1c2" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0.05" />
        </linearGradient>
      </defs>

      <circle className="city-sun" cx="30" cy="80" r="318" fill="url(#city-sun)" />

      <g className="city-ground">
        <Ground />
        <g className="fault-road"><Pothole /></g>
        <g className="fault-sewage"><Manhole /></g>

        <Block name="back" />
        <TownHall />
        <Lamp x={4.65} y={4.75} />
        <Block name="right" />
        <Tree x={10.2} y={3.1} s={0.9} />
        <Tree x={11.3} y={2.9} s={0.8} />
        <g className="fault-garbage"><GarbagePile /></g>
        <g className="fault-electricity"><Lamp x={7.4} y={4.7} className="city-lamp" /></g>
        <Rickshaw />
        <Block name="left" />
        <Tree x={3.4} y={10.5} />
        <Tree x={4.4} y={11.2} s={0.8} />
        <Lamp x={4.65} y={7.5} />
        <Truck />
        <Park />
        <Tree x={7.6} y={7.6} s={0.9} />
        <g className="fault-water"><BurstPipe /></g>
        <Tree x={11.4} y={7.7} s={0.95} />
        <Tree x={7.6} y={9.6} />
        <Tree x={7.7} y={11.3} s={1.1} />
        <Tree x={11.5} y={11.4} s={1.1} />
      </g>

      {FAULTS.map((fault, i) => (
        <Pin key={fault.id} fault={fault} stage={stages[i]} onSelect={() => onSelect(i)} />
      ))}
    </svg>
  );
};

export default CityScene;
