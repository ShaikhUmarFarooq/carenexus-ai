import { ClipboardPlus, Pill, ShieldCheck, Stethoscope } from "lucide-react";

const nodes = [
  { x: 136, y: 130, r: 31, Icon: Stethoscope },
  { x: 496, y: 71, r: 26, Icon: Pill },
  { x: 533, y: 273, r: 34, Icon: ShieldCheck },
  { x: 188, y: 342, r: 27, Icon: ClipboardPlus },
];

const heart = "M330 323 C314 318 227 261 209 205 C186 132 272 87 326 140 Q330 144 334 140 C390 86 473 132 451 205 C435 259 347 318 330 323Z";

// Inline, resolution-independent illustration. No links or clinical data.
export function CareNetwork() {
  return (
    <div className="art" aria-hidden="true">
      <svg viewBox="0 0 660 430" fill="none" focusable="false">
        <defs>
          <pattern id="dots" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="1.05" fill="#0b8b80" opacity=".27" />
          </pattern>
          <radialGradient id="haze">
            <stop stopColor="#9fead8" stopOpacity=".66" />
            <stop offset="1" stopColor="#b3f2e2" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="fade"><stop offset=".45" stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/></radialGradient>
          <mask id="dust"><ellipse cx="330" cy="215" rx="326" ry="215" fill="url(#fade)"/></mask>
          <linearGradient id="glass" x1="230" y1="110" x2="388" y2="319" gradientUnits="userSpaceOnUse">
            <stop stopColor="#c4fae7" /><stop offset=".25" stopColor="#67e5cd" />
            <stop offset=".59" stopColor="#1bb8a8" /><stop offset="1" stopColor="#037469" />
          </linearGradient>
          <linearGradient id="rim" x1="260" y1="115" x2="387" y2="298" gradientUnits="userSpaceOnUse">
            <stop stopColor="white"/><stop offset=".55" stopColor="#eafff8" stopOpacity=".32"/><stop offset="1" stopColor="#68ead5"/>
          </linearGradient>
          <linearGradient id="facet" x1="286" y1="158" x2="370" y2="273" gradientUnits="userSpaceOnUse">
            <stop stopColor="#edfff1" stopOpacity=".7"/><stop offset="1" stopColor="#6af8d7" stopOpacity="0"/>
          </linearGradient>
          <filter id="shadow" x="-75%" y="-75%" width="250%" height="275%">
            <feDropShadow dx="0" dy="7" stdDeviation="8" floodColor="#186f60" floodOpacity=".15"/>
          </filter>
          <filter id="depth" x="-50%" y="-50%" width="200%" height="220%">
            <feDropShadow dx="0" dy="19" stdDeviation="16" floodColor="#007865" floodOpacity=".23"/>
          </filter>
          <clipPath id="clip"><path d={heart}/></clipPath>
        </defs>
        <ellipse cx="330" cy="217" rx="326" ry="215" fill="url(#haze)"/>
        <rect width="660" height="430" mask="url(#dust)" fill="url(#dots)"/>
        <g stroke="#65bcb0" strokeWidth="1.05">
          <ellipse cx="331" cy="218" rx="283" ry="122" transform="rotate(-13 331 218)" opacity=".64"/>
          <ellipse cx="330" cy="210" rx="248" ry="151" transform="rotate(21 330 210)" strokeDasharray="3 6" opacity=".8"/>
          <ellipse cx="330" cy="214" rx="196" ry="171" transform="rotate(-28 330 214)" opacity=".34"/>
          <path d="M61 266Q164 182 295 209T608 174M136 130Q214 116 312 199T533 273M188 342Q233 255 330 216T496 71" opacity=".73"/>
          <circle cx="330" cy="214" r="146" strokeDasharray="1 6" strokeWidth="1.8" opacity=".61"/>
        </g>
        {[[61,266,6],[115,296,3],[226,84,5],[302,55,3],[391,68,3],[505,141,5],[603,167,6],[570,209,3],[441,344,5],[286,371,4],[154,217,4],[88,175,3]].map(([x,y,r],i) => (
          <g transform={`translate(${x} ${y})`} key={i}>
            {i % 2 === 0 && <circle r="10" fill="#fff" fillOpacity=".6" stroke="#68c8b6" strokeOpacity=".42" />}
            <circle r={r} fill={i % 3 ? "#53c7b4" : "#10a694"} />
          </g>
        ))}
        <g filter="url(#depth)">
          <path d={heart} transform="translate(2 6)" fill="#087e75"/>
          <path d={heart} fill="url(#glass)" />
          <g clipPath="url(#clip)">
            <path d="M204 107C320 114 329 266 447 209L475 107Z" fill="url(#facet)" />
            <path d="M225 269C311 254 328 176 411 159Q469 148 469 191L452 320H220Z" fill="#008a81" opacity=".23" />
            {Array.from({ length: 26 }, (_,i) => (
              <path key={i} d={`M191 ${147+i*6}C290 ${302+i*3} 358 ${96+i*6} 475 ${191+i*4}`} stroke="white" opacity=".23" strokeWidth=".72"/>
            ))}
          </g>
          <path d={heart} stroke="url(#rim)" strokeWidth="2.4"/>
          <path d="M215 181C213 134 273 100 320 145M346 141C377 115 422 121 439 157" stroke="white" opacity=".66" strokeWidth="3" strokeLinecap="round"/>
          <path d="M244 215H279L296 186L316 251L338 162L357 226L370 205L378 215H414" stroke="#026d65" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" opacity=".14" transform="translate(0 3)"/>
          <path d="M244 215H279L296 186L316 251L338 162L357 226L370 205L378 215H414" stroke="white" strokeWidth="6.5" strokeLinejoin="round" strokeLinecap="round"/>
        </g>
        {nodes.map(({ x,y,r,Icon }) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <circle r={r+6} fill="white" opacity=".42" stroke="white"/>
            <circle r={r} fill="white" stroke="#c6ece3" filter="url(#shadow)" />
            <Icon x={-r*.47} y={-r*.47} width={r*.94} height={r*.94} stroke="#0f766e" strokeWidth={1.7} />
          </g>
        ))}
      </svg>
    </div>
  );
}
