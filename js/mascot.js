// Las mascotas entrenadoras. SVG con expresiones; las animaciones (respirar, parpadear, hablar) van por CSS.
// Todas comparten ojos, cejas, bocas y efectos; cada animal pone su cabeza, orejas, colores y hocico.

const INK = '#1d1714';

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

// Formas reutilizables
const HEAD_ROUND = 'M100 24 C140 24 162 54 162 94 C162 136 136 156 100 156 C64 156 38 136 38 94 C38 54 60 24 100 24 Z';
const mirror = d => `<g transform="translate(200 0) scale(-1 1)">${d}</g>`;
const both = d => d + mirror(d);
const SHOULDERS = 'M26 210 C26 168 58 150 100 150 C142 150 174 168 174 210 Z';
const shirt = (c, fur) => `<path d="${SHOULDERS}" fill="${fur}"/>
      <path d="M60 210 C60 182 72 166 100 166 C128 166 140 182 140 210 Z" fill="${c}"/>
      <path d="M84 153 Q100 188 116 153" stroke="#f2f3f5" stroke-width="2.5" fill="none"/>
      <rect x="92" y="181" width="16" height="9" rx="3" fill="#c9ced6"/><circle cx="106" cy="185.5" r="2" fill="#7d838d"/>`;
const ring = (cx, cy, r, fill, n, depth) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const rr = i % 2 ? r - depth : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<path d="M${pts.join(' L')} Z" fill="${fill}" stroke="${fill}" stroke-width="6" stroke-linejoin="round"/>`;
};

// Cada mascota: colores (fur, furD = cejas/sombra, lid = párpado = color alrededor de los ojos, band = cinta y camiseta),
// head (forma de la cabeza), back (detrás de la cabeza), face (encima de la cabeza, debajo de los ojos), nose (encima de todo).
export const LOOKS = {
  bruno: {
    fur: '#34373e', furD: '#25272c', lid: '#9c826d', band: '#ff7a1a', head: HEAD_ROUND,
    back: both('<circle cx="40" cy="96" r="15" fill="#34373e"/><circle cx="40" cy="96" r="8" fill="#7d6450"/>'),
    face: `<path d="M84 30 Q92 12 100 26 Q108 12 116 30 Z" fill="#34373e"/>
      <path d="M100 62 C118 56 140 62 142 86 C144 104 134 112 128 118 C132 140 118 150 100 150 C82 150 68 140 72 118 C66 112 56 104 58 86 C60 62 82 56 100 62 Z" fill="#9c826d"/>
      <ellipse cx="100" cy="124" rx="30" ry="22" fill="#b89a82"/>`,
    nose: '<path d="M89 107 Q100 98 111 107 Q111 115 100 115 Q89 115 89 107 Z" fill="#3a2f28"/><ellipse cx="95" cy="110" rx="2.6" ry="2" fill="#1d1714"/><ellipse cx="105" cy="110" rx="2.6" ry="2" fill="#1d1714"/>',
  },
  tito: { // chimpancé
    fur: '#3b2a20', furD: '#2a1c14', lid: '#e3b893', band: '#ff7a1a', head: HEAD_ROUND,
    back: both('<circle cx="34" cy="100" r="21" fill="#3b2a20"/><circle cx="34" cy="100" r="13" fill="#d69f7a"/>'),
    face: `<path d="M86 30 Q90 16 98 26 Q104 14 110 28 Q116 20 118 32 Z" fill="#3b2a20"/>
      <path d="M100 60 C116 50 148 58 148 88 C148 104 140 110 136 116 C142 144 122 156 100 156 C78 156 58 144 64 116 C60 110 52 104 52 88 C52 58 84 50 100 60 Z" fill="#e3b893"/>
      <ellipse cx="100" cy="127" rx="35" ry="26" fill="#efcfae"/>`,
    nose: '<ellipse cx="95" cy="111" rx="2.4" ry="1.8" fill="#5a3a2a"/><ellipse cx="105" cy="111" rx="2.4" ry="1.8" fill="#5a3a2a"/><path d="M88 103 Q100 99 112 103" stroke="#c99a76" stroke-width="2" fill="none"/>',
  },
  bravo: { // toro
    fur: '#5b2c1d', furD: '#3a1a10', lid: '#5b2c1d', band: '#ff7a1a',
    head: 'M100 34 C146 34 166 60 164 96 C162 130 140 158 100 158 C60 158 38 130 36 96 C34 60 54 34 100 34 Z',
    back: both(`<path d="M58 50 C40 44 24 30 20 8 C34 22 50 28 70 36 Z" fill="#efe3c8"/><path d="M20 8 C24 18 28 22 33 25 L28 14 Z" fill="#9b8f78"/>
      <ellipse cx="32" cy="84" rx="19" ry="9" transform="rotate(-18 32 84)" fill="#5b2c1d"/><ellipse cx="33" cy="84" rx="11" ry="5" transform="rotate(-18 33 84)" fill="#c98472"/>`),
    face: `<path d="M80 40 Q86 24 96 36 Q100 22 106 36 Q114 24 120 40 Q100 50 80 40 Z" fill="#3a1a10"/>
      <ellipse cx="100" cy="128" rx="38" ry="26" fill="#d6a596"/>`,
    nose: `<ellipse cx="88" cy="116" rx="5" ry="3.5" fill="#3a1d1a"/><ellipse cx="112" cy="116" rx="5" ry="3.5" fill="#3a1d1a"/>`,
  },
  grizz: { // oso grizzly
    fur: '#7a5132', furD: '#4e321d', lid: '#7a5132', band: '#ff7a1a',
    head: 'M100 34 C142 34 166 60 166 96 C166 134 138 158 100 158 C62 158 34 134 34 96 C34 60 58 34 100 34 Z',
    back: both('<circle cx="50" cy="46" r="21" fill="#7a5132"/><circle cx="50" cy="46" r="11" fill="#b98a62"/>'),
    face: '<path d="M100 40 C112 40 120 46 122 56 Q100 50 78 56 C80 46 88 40 100 40 Z" fill="#8c6040"/><ellipse cx="100" cy="125" rx="31" ry="24" fill="#cfa77f"/>',
    nose: '<path d="M88 107 Q100 100 112 107 Q110 117 100 119 Q90 117 88 107 Z" fill="#2a1c14"/><ellipse cx="96" cy="106" rx="3" ry="1.6" fill="#6b5a50"/><path d="M100 119 L100 125" stroke="#2a1c14" stroke-width="2.5"/>',
  },
  lupo: { // lobo
    fur: '#6d7480', furD: '#3f444d', lid: '#6d7480', band: '#ff7a1a',
    head: 'M100 30 C138 30 160 58 160 90 L172 110 L157 115 L166 132 L146 137 C134 150 118 156 100 156 C82 156 66 150 54 137 L34 132 L43 115 L28 110 L40 90 C40 58 62 30 100 30 Z',
    back: both('<path d="M48 70 L44 10 L90 42 Z" fill="#6d7480"/><path d="M55 60 L53 24 L80 44 Z" fill="#c9b3b3"/>'),
    face: `<path d="M84 34 L100 60 L116 34 Q100 28 84 34 Z" fill="#4f555f"/>
      <path d="M56 100 C68 112 86 104 100 108 C114 104 132 112 144 100 C148 132 128 156 100 156 C72 156 52 132 56 100 Z" fill="#e3e6ea"/>
      <ellipse cx="100" cy="122" rx="25" ry="20" fill="#f2f3f5"/>`,
    nose: '<path d="M90 106 Q100 100 110 106 Q109 114 100 116 Q91 114 90 106 Z" fill="#1d1714"/><ellipse cx="96" cy="105" rx="3" ry="1.5" fill="#5d6068"/>',
  },
  raya: { // tigresa
    fur: '#f08a24', furD: '#5a2f12', lid: '#f08a24', band: '#18b5a4', lashes: true,
    head: 'M100 30 C140 30 162 58 162 92 L170 108 L160 114 L164 128 L148 134 C136 150 118 156 100 156 C82 156 64 150 52 134 L36 128 L40 114 L30 108 L38 92 C38 58 60 30 100 30 Z',
    back: both('<circle cx="54" cy="44" r="19" fill="#f08a24"/><circle cx="54" cy="44" r="10" fill="#fff4e4"/><path d="M38 34 Q46 26 56 26" stroke="#2a1a12" stroke-width="4" fill="none" stroke-linecap="round"/>'),
    face: `<g stroke="#2a1a12" stroke-width="5" stroke-linecap="round" fill="none">
        <path d="M100 34 L100 52"/><path d="M88 36 L91 50"/><path d="M112 36 L109 50"/>
        ${both('<path d="M40 96 L56 100"/><path d="M42 112 L58 112"/><path d="M48 128 L62 124"/>')}
      </g>
      <path d="M58 104 C70 114 86 106 100 110 C114 106 130 114 142 104 C146 134 126 156 100 156 C74 156 54 134 58 104 Z" fill="#fff4e4"/>
      <ellipse cx="100" cy="123" rx="24" ry="19" fill="#fffaf2"/>`,
    nose: '<path d="M92 106 L108 106 L100 115 Z" fill="#e07a8a" stroke="#c05a6a" stroke-width="1.5" stroke-linejoin="round"/>',
  },
  kira: { // canguro
    fur: '#c98a55', furD: '#7a4a24', lid: '#c98a55', band: '#ff4d8d', lashes: true,
    head: 'M100 34 C136 34 154 62 154 96 C154 134 130 158 100 158 C70 158 46 134 46 96 C46 62 64 34 100 34 Z',
    back: both('<ellipse cx="66" cy="22" rx="14" ry="36" transform="rotate(-14 66 22)" fill="#c98a55"/><ellipse cx="67" cy="24" rx="7" ry="27" transform="rotate(-14 67 24)" fill="#eaa9a0"/>'),
    face: '<ellipse cx="100" cy="122" rx="36" ry="32" fill="#ecd0ab"/><ellipse cx="100" cy="124" rx="24" ry="19" fill="#f5e2c6"/>',
    nose: '<path d="M91 106 Q100 100 109 106 Q107 113 100 114 Q93 113 91 106 Z" fill="#3a2a22"/>',
  },
  leo: { // león
    fur: '#e0a34e', furD: '#7a3e12', lid: '#e0a34e', band: '#ff7a1a', mane: '#a8561a',
    head: 'M100 38 C138 38 156 64 156 96 C156 132 132 156 100 156 C68 156 44 132 44 96 C44 64 62 38 100 38 Z',
    back: ring(100, 98, 82, '#a8561a', 14, 14) + ring(100, 98, 70, '#c26a22', 14, 12) + both('<circle cx="58" cy="46" r="13" fill="#e0a34e"/><circle cx="58" cy="46" r="6.5" fill="#a8561a"/>'),
    face: '<ellipse cx="90" cy="124" rx="16" ry="14" fill="#f4ddb0"/><ellipse cx="110" cy="124" rx="16" ry="14" fill="#f4ddb0"/><ellipse cx="100" cy="140" rx="12" ry="9" fill="#f4ddb0"/>',
    nose: '<path d="M90 106 L110 106 Q108 116 100 118 Q92 116 90 106 Z" fill="#8a4b3a"/>',
  },
  octavio: { // pulpo
    fur: '#8b5cc7', furD: '#4f2c80', lid: '#8b5cc7', band: '#ff7a1a', octo: true,
    head: 'M100 6 C152 6 170 48 166 92 C163 132 140 156 100 156 C60 156 37 132 34 92 C30 48 48 6 100 6 Z',
    back: '',
    face: '<g fill="#a97fdc"><circle cx="70" cy="34" r="7"/><circle cx="128" cy="26" r="9"/><circle cx="146" cy="56" r="5"/><circle cx="52" cy="60" r="5"/><circle cx="100" cy="20" r="4"/></g>',
    nose: '',
  },
};
export const LOOK_IDS = Object.keys(LOOKS);

const tentacles = (c, d) => `
      <path d="M58 146 C40 160 30 176 22 196 C18 206 30 210 34 200 C40 184 52 170 70 160 Z" fill="${c}"/>
      <path d="M78 152 C70 170 66 188 70 206 L84 206 C80 190 84 172 92 158 Z" fill="${c}"/>
      <path d="M122 152 C130 170 134 188 130 206 L116 206 C120 190 116 172 108 158 Z" fill="${c}"/>
      <path d="M136 152 C172 154 196 136 198 102 C199 90 185 88 184 100 C182 126 166 140 130 138 Z" fill="${c}"/>
      <g fill="${d}" opacity=".55"><circle cx="30" cy="196" r="2.5"/><circle cx="38" cy="184" r="2.5"/><circle cx="76" cy="196" r="2.5"/><circle cx="76" cy="182" r="2.5"/><circle cx="124" cy="196" r="2.5"/><circle cx="124" cy="182" r="2.5"/><circle cx="191" cy="108" r="2.5"/><circle cx="182" cy="130" r="2.5"/></g>
      <g transform="translate(191 84) rotate(-12)"><rect x="-16" y="-3" width="32" height="6" rx="3" fill="#7d838d"/><rect x="-20" y="-9" width="7" height="18" rx="2" fill="#3a3f47"/><rect x="13" y="-9" width="7" height="18" rx="2" fill="#3a3f47"/></g>`;

export function mascot(mood = 'happy', { size = 96, cls = '', action = '', coach = 'bruno', name = 'Bruno' } = {}) {
  const m = BROWS[mood] ? mood : 'happy';
  const L = LOOKS[coach] || LOOKS.bruno;
  const id = LOOKS[coach] ? coach : 'bruno';
  const [bl, br] = BROWS[m];
  const lidFixed = m === 'sleepy' ? ' style="transform:scaleY(.55);animation:none"' : '';
  const lashes = L.lashes ? `<g stroke="${INK}" stroke-width="2.6" stroke-linecap="round"><path d="M70.5 88 L63 84"/><path d="M71 93 L63 92"/><path d="M129.5 88 L137 84"/><path d="M129 93 L137 92"/></g>` : '';
  return `<div class="mascot mood-${m} coach-${id} ${cls}" style="--ms:${size}px" ${action ? `data-a="${action}" role="button" aria-label="${name}, tu entrenador"` : 'aria-hidden="true"'}>
  <svg viewBox="0 0 200 210" width="${size}" height="${Math.round(size * 1.05)}">
    <defs><clipPath id="hc-${id}"><path d="${L.head}"/></clipPath></defs>
    <g class="m-body">${L.octo ? tentacles(L.fur, L.furD) : shirt(L.band, L.fur)}</g>
    <g class="m-head">
      ${L.back}
      <path d="${L.head}" fill="${L.fur}"/>
      ${L.face}
      <g clip-path="url(#hc-${id})"><path d="M20 70 Q100 40 180 70 L180 82 Q100 53 20 82 Z" fill="${L.band}"/><path d="M20 76 Q100 47 180 76" stroke="#fff" stroke-width="2.2" fill="none" opacity=".9"/></g>
      <g class="m-eyes">
        <ellipse cx="81" cy="93" rx="10.5" ry="11.5" fill="#fff"/><ellipse cx="119" cy="93" rx="10.5" ry="11.5" fill="#fff"/>
        <g class="m-pupils"><circle cx="82" cy="95" r="5.5" fill="${INK}"/><circle cx="118" cy="95" r="5.5" fill="${INK}"/>
        <circle cx="84" cy="92.5" r="1.8" fill="#fff"/><circle cx="120" cy="92.5" r="1.8" fill="#fff"/></g>
        <rect class="lid" x="69" y="81" width="24" height="25" fill="${L.lid}"${lidFixed}/><rect class="lid" x="107" y="81" width="24" height="25" fill="${L.lid}"${lidFixed}/>
      </g>
      ${lashes}
      <path d="${bl}" stroke="${L.furD}" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path d="${br}" stroke="${L.furD}" stroke-width="7" stroke-linecap="round" fill="none"/>
      ${L.nose}
      ${m === 'happy' || m === 'proud' ? '<ellipse cx="72" cy="122" rx="7" ry="4" fill="#e07a6a" opacity=".35"/><ellipse cx="128" cy="122" rx="7" ry="4" fill="#e07a6a" opacity=".35"/>' : ''}
      <g class="m-mouth">${MOUTHS[m]}</g>
      <g class="m-talk"><ellipse cx="100" cy="131" rx="9" ry="7" fill="#3a1d1a"/><path d="M93 136 Q100 140 107 136 Q100 133 93 136Z" fill="#d9636b"/></g>
    </g>
    ${EXTRAS[m] || ''}
  </svg>
</div>`;
}

// Estado de ánimo de la mascota según el mensaje del coach
export const moodFor = level => ({ good: 'happy', warn: 'serious', bad: 'angry', neutral: 'happy' }[level] || 'happy');
