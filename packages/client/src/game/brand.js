// Hyperscale brand marks as inline SVG (text uses the page's Chakra Petch font).
(function () {
  'use strict';
  // Emblem: hex shield, three server blades, an uplink bolt breaking out of the top.
  function emblem(size, uid) {
    const u = uid || 'e';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" width="${size}" height="${size * 1.1}" role="img" aria-label="Hyperscale emblem">
<defs>
 <linearGradient id="${u}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dffaff"/><stop offset=".45" stop-color="#2ee6ff"/><stop offset="1" stop-color="#0a5fa8"/></linearGradient>
 <linearGradient id="${u}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#18263b"/><stop offset="1" stop-color="#070b12"/></linearGradient>
 <linearGradient id="${u}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#ff7fd0"/><stop offset="1" stop-color="#ff2fa6"/></linearGradient>
 <filter id="${u}g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<path d="M100 14 178 58v92l-78 46-78-46V58z" fill="url(#${u}d)" stroke="url(#${u}m)" stroke-width="9" stroke-linejoin="round"/>
<path d="M100 30 164 66v76l-64 38-64-38V66z" fill="none" stroke="#2ee6ff33" stroke-width="2"/>
${[0, 1, 2].map(i => { const y = 78 + i * 30; return `<rect x="50" y="${y}" width="100" height="21" rx="4" fill="#0e1a2b" stroke="#2ee6ff" stroke-width="3"/>
<rect x="58" y="${y + 8}" width="40" height="5" rx="2.5" fill="#2ee6ff88"/>
<circle cx="126" cy="${y + 10.5}" r="3.6" fill="${['#2fe08a', '#ffc928', '#2fe08a'][i]}"/><circle cx="138" cy="${y + 10.5}" r="3.6" fill="#2ee6ff"/>`; }).join('')}
<path d="M112 4 80 72h22l-14 56 44-76h-24l18-48z" fill="url(#${u}b)" stroke="#070b12" stroke-width="5" stroke-linejoin="round" filter="url(#${u}g)"/>
</svg>`;
  }
  // Horizontal lockup: emblem + wordmark + tagline.
  function lockup(w, uid, tagline) {
    const u = uid || 'l';
    const h = w * 0.3;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 300" width="${w}" height="${h}" role="img" aria-label="Hyperscale">
<defs>
 <linearGradient id="${u}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#bff6ff"/><stop offset="1" stop-color="#2ee6ff"/></linearGradient>
 <linearGradient id="${u}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2ee6ff"/><stop offset="1" stop-color="#ff3fb4"/></linearGradient>
</defs>
<g transform="translate(0,14) scale(1.2)">${emblem(200, u + 'x').replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g>
<text x="262" y="178" font-family="Chakra Petch, Inter, sans-serif" font-weight="700" font-size="138" fill="url(#${u}w)" stroke="#070b12" stroke-width="3" paint-order="stroke" letter-spacing="2" font-style="italic" textLength="712" lengthAdjust="spacingAndGlyphs">HYPERSCALE</text>
<rect x="266" y="200" width="716" height="6" rx="3" fill="url(#${u}s)"/>
${tagline === false ? '' : `<text x="268" y="252" font-family="Chakra Petch, Inter, sans-serif" font-weight="600" font-size="38" fill="#9fdcff" letter-spacing="9" textLength="712" lengthAdjust="spacingAndGlyphs">BUILD IT · CABLE IT · KEEP IT UP</text>`}
</svg>`;
  }
  function toURL(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  window.HSBrand = { emblem, lockup, toURL };
})();
