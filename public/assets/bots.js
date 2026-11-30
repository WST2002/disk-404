// The robots' SVG drawing, shared by the 404 page and the real pages.

// [highlight, body, shade, antenna light, eye glow]
export const BOTS = {
  bolt: { name: "Bolt", colors: ["#fff1e6", "#ffb98f", "#e07f58", "#fff3a6", "#8ff7e2"] },
  nib: { name: "Nib", colors: ["#eefff7", "#94e6c7", "#4dae8c", "#ffd1e8", "#a9f0ff"] },
  cog: { name: "Cog", colors: ["#f7efff", "#c9adff", "#8a68d4", "#fff09a", "#ffe9a8"] },
  pip: { name: "Pip", colors: ["#ffe2da", "#ff8c7b", "#d9503f", "#ffd65a", "#fff6c2"] },
};

// Shared filters and gradients every robot uses. Added once per page.
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
  <radialGradient id="screen" cx="50%" cy="30%" r="75%"><stop offset="0" stop-color="#4b3d68"/><stop offset="1" stop-color="#211a33"/></radialGradient>
  <radialGradient id="tyre" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#7d7391"/><stop offset="1" stop-color="#3b3350"/></radialGradient>
</defs></svg>`;

export function addDefs() {
  document.body.insertAdjacentHTML("beforeend", DEFS);
}

export function robotSvg(id, [light, body, shade, bulb, eye]) {
  const g = `grad-${id}`;
  return `<span class="fx" aria-hidden="true"></span><span class="dust" aria-hidden="true"></span><svg class="bot-art" viewBox="0 0 120 150" aria-hidden="true" focusable="false">
<defs><radialGradient id="${g}" cx="34%" cy="26%" r="82%"><stop offset="0" stop-color="${light}"/><stop offset=".5" stop-color="${body}"/><stop offset="1" stop-color="${shade}"/></radialGradient></defs>
<ellipse cx="60" cy="145" rx="36" ry="5" fill="#5a3b4a" opacity=".28" filter="url(#soft)"/>
<g class="rig">
<ellipse class="foot foot-l" cx="42" cy="137" rx="11" ry="8" fill="url(#tyre)"/><ellipse class="foot foot-r" cx="78" cy="137" rx="11" ry="8" fill="url(#tyre)"/>
<rect class="arm arm-l" x="13" y="92" width="16" height="30" rx="8" fill="url(#${g})"/>
<rect class="arm arm-r" x="91" y="92" width="16" height="30" rx="8" fill="url(#${g})"/>
<rect x="26" y="82" width="68" height="56" rx="25" fill="url(#${g})"/>
<circle cx="60" cy="111" r="8" fill="${bulb}" filter="url(#glow)"/>
<ellipse cx="44" cy="93" rx="12" ry="5" fill="#fff" opacity=".5"/>
<g class="antenna"><path d="M60 26 V10" stroke="${shade}" stroke-width="3.5" stroke-linecap="round"/>
<circle class="halo" cx="60" cy="8" r="11" fill="${bulb}" opacity=".45" filter="url(#soft)"/>
<circle cx="60" cy="8" r="6" fill="${bulb}"/><circle cx="58" cy="6" r="2" fill="#fff" opacity=".9"/></g>
<circle cx="13" cy="56" r="7" fill="${shade}"/><circle cx="107" cy="56" r="7" fill="${shade}"/>
<rect x="13" y="22" width="94" height="68" rx="32" fill="url(#${g})"/>
<rect x="25" y="35" width="70" height="43" rx="19" fill="url(#screen)"/>
<g class="eyes eyes-normal" fill="${eye}" filter="url(#glow)"><rect x="40" y="46" width="11" height="15" rx="5.5"/><rect x="69" y="46" width="11" height="15" rx="5.5"/></g>
<g class="eyes eyes-angry" fill="none" stroke="${eye}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"><path d="M39 47 L50 54 L39 61"/><path d="M81 47 L70 54 L81 61"/></g>
<g class="eyes eyes-happy" fill="none" stroke="${eye}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"><path d="M39 58 L45 49 L51 58"/><path d="M69 58 L75 49 L81 58"/></g>
<ellipse class="cheek" cx="35" cy="69" rx="5.5" ry="3" fill="#ff9fb5"/><ellipse class="cheek" cx="85" cy="69" rx="5.5" ry="3" fill="#ff9fb5"/>
<path d="M53 68 q7 6 14 0" fill="none" stroke="${eye}" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="40" cy="31" rx="17" ry="6" fill="#fff" opacity=".6" transform="rotate(-14 40 31)"/>
</g></svg>`;
}
