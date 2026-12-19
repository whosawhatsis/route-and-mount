// Symbols show connector families, not dimensioned connector footprints.
// A transport (CAN/Ethernet) alone never establishes the physical connector.
const escapeXML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TYPES=[
 ['rj45',/\brj[ -]?45\b/i],
 ['usb-c',/\busb[ -]?(?:c|type[ -]?c)\b/i],
 ['usb-a',/\busb[ -]?(?:a|type[ -]?a)\b/i],
 ['micro-usb',/\bmicro[ -]?usb\b|\busb[ -]?micro\b/i],
 ['jst-ph',/\bjst[ -]?ph\b/i],
 ['molex-sl',/\bmolex[ -]?sl\b/i],
 ['wago',/\bwago\b|weidmüller|toolless angled lever|\blever[ -]?terminal(?:[ -]?pair|[ -]?block)?\b/i],
 ['anderson-powerpole',/\b(?:anderson[ -]?)?power[ -]?pole\b|\banderson\s+pp(?:15|30|45)\b/i],
 ['servo-header',/\bservo[ -]?(?:header|connector)\b/i],
 ['ring-terminal',/\bring[ -]?terminal\b|\bM6 screw terminal\b/i],
 ['can-socket',/\b4-pin CAN socket\b/i],
 ['pigtail',/\bpigtail\b|\bwire[ -]?tail\b/i]
];
export function connectorType(port={}){
 const explicit=String(port.connector||'');
 // Unspecified/schematic metadata must not become a claimed real connector.
 if(/schematic|unknown|unresolved|generic/i.test(explicit))return 'unknown';
 for(const [type,pattern]of TYPES)if(pattern.test(explicit))return type;
 // An unrecognized explicit name takes precedence over any incidental label text.
 if(explicit)return 'unknown';
 if(port.pigtail===true)return 'pigtail';
 for(const [type,pattern]of TYPES)if(pattern.test(String(port.label||'')))return type;
 return 'unknown';
}
const palette={power:'#ef665f',can:'#dfca50',ethernet:'#57bdde',signal:'#c092e5'};
const finite=(v,fallback=0)=>Number.isFinite(Number(v))?Number(v):fallback;
const silhouettes={
 'rj45':'<path d="M-4.5-4H4.5V2H2V4H-2V2H-4.5Z"/><path d="M-2.7-1.6h5.4M-2.7-.2h5.4" class="connector-detail"/>',
 'usb-c':'<rect x="-4.7" y="-2.5" width="9.4" height="5" rx="2.5"/><path d="M-2.5 0h5" class="connector-detail"/>',
 'usb-a':'<rect x="-4.7" y="-3.3" width="9.4" height="6.6" rx=".25"/><path d="M-3-1.7h6v2h-6z" class="connector-detail"/>',
 'micro-usb':'<path d="M-3.5-2.8h7l1.2 5.6h-9.4Z"/><path d="M-2 0h4" class="connector-detail"/>',
 'jst-ph':'<path d="M-4-3H-1.5V-4.5h3V-3H4v7H-4Z"/><path d="M-2-1v3M0-1v3M2-1v3" class="connector-detail"/>',
 'molex-sl':'<path d="M-3.8-3.7H1l2.8 2.4v5H-3.8Z"/><path d="M-1.7-1.2v2.7M1-1.2v2.7M-3.8-2h-1.1v3h1.1" class="connector-detail"/>',
 'wago':'<rect x="-4.5" y="-3.8" width="9" height="7.6" rx=".65"/><path d="M-3-3h2v2h-2zM1-3h2v2H1z" fill="#f1973c" stroke="#7d4819" stroke-width=".35"/><circle cx="-2" cy="1.6" r="1" fill="#17212b"/><circle cx="2" cy="1.6" r="1" fill="#17212b"/>',
 'anderson-powerpole':'<path d="M-4.6-3.7h4v1.2H.6v-1.2h4v7.4h-4V2.5H-.6v1.2h-4Z"/><path d="M0-2.5v5M-3-1.5h1v3h-1zM2-1.5h1v3H2z" class="connector-detail"/>',
 'servo-header':'<rect x="-4.5" y="-2" width="9" height="4" rx=".4"/><path d="M-3 0h1m1 0h1m1 0h1" class="connector-detail"/>',
 'ring-terminal':'<circle cx="0" cy="0" r="3.5"/><circle cx="0" cy="0" r="1.6" fill="#15202a"/>',
 'can-socket':'<rect x="-4.5" y="-2.5" width="9" height="5" rx=".4"/><path d="M-3 0h1m1 0h1m1 0h1m1 0h1" class="connector-detail"/>',
 'pigtail':'<circle cx="0" cy="1.3" r="2.3"/><path d="M-1-1v-3.5M1-1v-3.5" class="connector-detail"/>',
 'unknown':'<path d="M0-4.5L4.5 0 0 4.5-4.5 0Z" fill="none"/><circle cx="0" cy="0" r=".7" stroke="none"/>'
};
export function connectorGlyphSVG(port={},options={}){
 const type=connectorType(port),size=Math.max(.5,Math.min(64,finite(options.size,7)));
 const dx=finite(port.dx),dy=finite(port.dy,-1);
 const rotation=(dx||dy)?Math.atan2(dy,dx)*180/Math.PI+90:0;
 const color=palette[port.kind]||'#9ba8b8';
 const label=String(port.label||port.id||'Connector');
 const pinColor={positive:'#ef665f',negative:'#171d25',high:'#e4cc43',low:'#58b976'};
 const pinMarks=Array.isArray(port.pins)&&port.pins.length===2?port.pins.map((p,i)=>`<circle class="connector-pin-color" cx="${i?1.65:-1.65}" cy="1.4" r=".65" fill="${pinColor[p.polarity]||(/^#[0-9a-f]{6}$/i.test(p.color||'')?p.color:color)}" stroke="#e6edf5" stroke-width=".2"/>`).join(''):'';
 const shape=silhouettes[type].replaceAll('class="connector-detail"','class="connector-detail" fill="none" stroke="#17212b" stroke-width=".6"');
 return `<g class="connector-symbol" data-connector-type="${type}" data-symbol-scale="illustrative" transform="translate(${finite(port.x)} ${finite(port.y)}) rotate(${rotation}) scale(${size/10})" fill="${color}" stroke="${color}" stroke-width=".75" stroke-linejoin="round" role="img" aria-label="${escapeXML(label)}"><title>${escapeXML(label)} · ${type==='unknown'?'connector type unverified':escapeXML(type)}</title><g class="connector-silhouette">${shape}${pinMarks}</g></g>`;
}
export const connectorLegend=[
 ['rj45','RJ45'],['usb-c','USB-C'],['usb-a','USB-A'],['micro-usb','Micro USB'],['jst-ph','JST-PH'],['molex-sl','Molex SL'],['wago','WAGO / lever terminal'],['anderson-powerpole','Anderson Powerpole'],['servo-header','Servo header'],['ring-terminal','Ring terminal'],['can-socket','4-pin CAN socket'],['pigtail','Wire / pigtail'],['unknown','Unverified connector']
].map(([type,label])=>({type,label,svg:connectorGlyphSVG({connector:type==='unknown'?'unknown':label,label,x:0,y:0,kind:'signal'},{size:10})}));
