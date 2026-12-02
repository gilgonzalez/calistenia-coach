// Bruno, el gorila entrenador. SVG con expresiones; las animaciones (respirar, parpadear, hablar) van por CSS.

const FUR = '#34373e', FUR_D = '#25272c', FACE = '#9c826d', MUZZLE = '#b89a82', INK = '#1d1714';

const BROWS = {
  happy: ['M69 79 Q80 72 92 77', 'M108 77 Q120 72 131 79'],
  proud: ['M69 76 Q80 68 92 74', 'M108 74 Q120 68 131 76'],
  angry: ['M69 73 L93 83', 'M107 83 L131 73'],
  serious: ['M69 78 L92 80', 'M108 80 L131 78'],
  thinking: ['M69 79 L92 80', 'M108 75 Q120 68 131 74'],
  worried: ['M69 79 L92 73', 'M108 73 L131 79'],
  sleepy: ['M69 81 Q80 79 92 81', 'M108 81 Q120 79 131 81'],
};

const MOUTHS = {
  happy: '<path d="M85 126 Q100 141 115 126" stroke="#3a2420" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  proud: '<path d="M83 123 Q100 147 117 123 Z" fill="#3a1d1a"/><path d="M86 124 L114 124 L112 129 L88 129 Z" fill="#fff"/><path d="M93 136 Q100 141 107 136 Q100 133 93 136Z" fill="#d9636b"/>',
  angry: '<path d="M86 136 Q100 124 114 136" stroke="#3a2420" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M90 133 L110 133" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".9"/>',
  serious: '<path d="M88 131 L112 131" stroke="#3a2420" stroke-width="3.5" stroke-linecap="round"/>',
  thinking: '<path d="M89 132 Q100 128 112 133" stroke="#3a2420" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  worried: '<path d="M88 134 Q100 127 112 134" stroke="#3a2420" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  sleepy: '<ellipse cx="100" cy="131" rx="5" ry="4" fill="#3a1d1a"/>',
};

const EXTRAS = {
  angry: '<g class="m-fx" stroke="#ff4d5e" stroke-width="3.5" stroke-linecap="round"><path d="M150 40 l8 -8 M156 46 l10 -2 M146 34 l2 -10"/></g>',
  proud: '<g class="m-fx" fill="#ffcf3d"><path d="M28 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/><path d="M168 30 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"/></g>',
  sleepy: '<g class="m-fx" fill="#9fb7d0" font-family="sans-serif" font-weight="700"><text x="150" y="44" font-size="18">z</text><text x="164" y="28" font-size="13">z</text></g>',
  thinking: '<g class="m-fx" fill="#c9ced6"><circle cx="160" cy="46" r="4"/><circle cx="170" cy="32" r="6"/></g>',
};

export const MOODS = Object.keys(BROWS);

export function mascot(mood = 'happy', { size = 96, cls = '', action = '' } = {}) {
  const m = BROWS[mood] ? mood : 'happy';
  const [bl, br] = BROWS[m];
  const lidFixed = m === 'sleepy' ? ' style="transform:scaleY(.55);animation:none"' : '';
  return `<div class="mascot mood-${m} ${cls}" style="--ms:${size}px" ${action ? `data-a="${action}" role="button" aria-label="Bruno, tu entrenador"` : 'aria-hidden="true"'}>
  <svg viewBox="0 0 200 210" width="${size}" height="${Math.round(size * 1.05)}">
    <g class="m-body">
      <path d="M26 210 C26 168 58 150 100 150 C142 150 174 168 174 210 Z" fill="${FUR}"/>
      <path d="M60 210 C60 182 72 166 100 166 C128 166 140 182 140 210 Z" fill="#ff7a1a"/>
      <path d="M72 168 L68 182 M128 168 L132 182" stroke="${FUR_D}" stroke-width="3" opacity=".5"/>
      <path d="M84 153 Q100 188 116 153" stroke="#f2f3f5" stroke-width="2.5" fill="none"/>
      <rect x="92" y="181" width="16" height="9" rx="3" fill="#c9ced6"/><circle cx="106" cy="185.5" r="2" fill="#7d838d"/>
    </g>
    <g class="m-head">
      <circle cx="40" cy="96" r="15" fill="${FUR}"/><circle cx="40" cy="96" r="8" fill="#7d6450"/>
      <circle cx="160" cy="96" r="15" fill="${FUR}"/><circle cx="160" cy="96" r="8" fill="#7d6450"/>
      <path d="M100 24 C140 24 162 54 162 94 C162 136 136 156 100 156 C64 156 38 136 38 94 C38 54 60 24 100 24 Z" fill="${FUR}"/>
      <path d="M84 30 Q92 12 100 26 Q108 12 116 30 Z" fill="${FUR}"/>
      <path d="M100 62 C118 56 140 62 142 86 C144 104 134 112 128 118 C132 140 118 150 100 150 C82 150 68 140 72 118 C66 112 56 104 58 86 C60 62 82 56 100 62 Z" fill="${FACE}"/>
      <ellipse cx="100" cy="124" rx="30" ry="22" fill="${MUZZLE}"/>
      <path d="M43 70 Q100 42 157 70 L157 81 Q100 54 43 81 Z" fill="#ff7a1a"/>
      <path d="M44 76 Q100 49 156 76" stroke="#fff" stroke-width="2.2" fill="none" opacity=".9"/>
      <g class="m-eyes">
        <ellipse cx="81" cy="93" rx="10.5" ry="11.5" fill="#fff"/><ellipse cx="119" cy="93" rx="10.5" ry="11.5" fill="#fff"/>
        <g class="m-pupils"><circle cx="82" cy="95" r="5.5" fill="${INK}"/><circle cx="118" cy="95" r="5.5" fill="${INK}"/>
        <circle cx="84" cy="92.5" r="1.8" fill="#fff"/><circle cx="120" cy="92.5" r="1.8" fill="#fff"/></g>
        <rect class="lid" x="69" y="81" width="24" height="25" fill="${FACE}"${lidFixed}/><rect class="lid" x="107" y="81" width="24" height="25" fill="${FACE}"${lidFixed}/>
      </g>
      <path d="${bl}" stroke="${FUR_D}" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path d="${br}" stroke="${FUR_D}" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path d="M89 107 Q100 98 111 107 Q111 115 100 115 Q89 115 89 107 Z" fill="#3a2f28"/>
      <ellipse cx="95" cy="110" rx="2.6" ry="2" fill="${INK}"/><ellipse cx="105" cy="110" rx="2.6" ry="2" fill="${INK}"/>
      ${m === 'happy' || m === 'proud' ? '<ellipse cx="72" cy="122" rx="7" ry="4" fill="#e07a6a" opacity=".35"/><ellipse cx="128" cy="122" rx="7" ry="4" fill="#e07a6a" opacity=".35"/>' : ''}
      <g class="m-mouth">${MOUTHS[m]}</g>
      <g class="m-talk"><ellipse cx="100" cy="131" rx="9" ry="7" fill="#3a1d1a"/><path d="M93 136 Q100 140 107 136 Q100 133 93 136Z" fill="#d9636b"/></g>
    </g>
    ${EXTRAS[m] || ''}
  </svg>
</div>`;
}

// Estado de ánimo de Bruno según el mensaje del coach
export const moodFor = level => ({ good: 'happy', warn: 'serious', bad: 'angry', neutral: 'happy' }[level] || 'happy');
