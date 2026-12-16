/** 裝飾用的暮色山景。山稜隨視窗展寬，星點、月亮和觀測站保持原本的比例。 */
function Observatory() {
  return (
    <svg viewBox="0 0 186 117" className="dusk-dome" fill="none">
      <defs>
        <linearGradient id="dome-metal">
          <stop stopColor="#fbbe8a" />
          <stop offset=".12" stopColor="#b68e84" />
          <stop offset=".45" stopColor="#475570" />
          <stop offset=".8" stopColor="#263249" />
          <stop offset="1" stopColor="#152030" />
        </linearGradient>
        <linearGradient id="dome-room">
          <stop stopColor="#ab7c69" />
          <stop offset=".25" stopColor="#3c4256" />
          <stop offset="1" stopColor="#121d2c" />
        </linearGradient>
        <radialGradient id="dome-light">
          <stop stopColor="#ffb054" stopOpacity=".6" />
          <stop offset="1" stopColor="#ff9d4c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M5 109 36 100 61 90 127 94 179 112H5Z" fill="#111b28" />
      <path d="M42 100V74h41v26" fill="#2c3040" />
      <path d="M37 75 53 65h34v12H37Z" fill="#101c2f" />
      <path d="M37 75 53 65h20" stroke="#e2a07e" />
      <path d="M67 71h72v32H67Z" fill="url(#dome-room)" />
      <path d="M64 70a39 39 0 0 1 78 0Z" fill="url(#dome-metal)" />
      <path d="M65 66q5-41 46-34" stroke="#ffcf96" strokeWidth="1.6" />
      <path d="M100 31q-22 7-22 39H64q2-32 27-37" fill="#101828" />
      <path d="M104 31q-18 5-20 39m26-37q15 10 14 37" stroke="#142338" strokeWidth="1.6" />
      <path d="M88 32q-20 9-23 34" stroke="#e6b185" strokeWidth="2" />
      <path d="M112 34q24 9 26 32" stroke="#7283a1" opacity=".6" />
      <path d="M62 69h82v5H62Zm1 9h79v2H63Z" fill="#0d1727" />
      <path d="M63 69h28" stroke="#ffcc90" />
      <g fill="#ffd297">
        <path d="M46 82h6v8h-6zm10 0h6v8h-6zm18 2h4v8h-4zm6 0h5v8h-5zm7 0h6v8h-6zm8 0h6v8h-6zm8 0h5v8h-5z" />
        <path d="M127 84h3v8h-3zm5 0h2v8h-2z" opacity=".65" />
      </g>
      <g className="dusk-lamps" fill="url(#dome-light)">
        <ellipse cx="54" cy="86" rx="19" ry="12" />
        <ellipse cx="91" cy="88" rx="33" ry="16" />
      </g>
      <path d="M146 102V68m-2 7h4m-2-2-5 26m5-26 6 26" stroke="#111a29" strokeWidth="1.5" />
      <circle cx="146" cy="68" r="1.6" fill="#ffaf75" />
      <path d="m6 110 22-7 9 1 11-7 19 3 17-5 18 3 10-3 14 5 13-3 39 10 8 10H0Z" fill="#0b1420" />
    </svg>
  )
}

function Foothills() {
  return (
    <svg className="dusk-land" viewBox="0 0 1440 280" preserveAspectRatio="none" fill="none">
      <defs>
        <linearGradient id="dusk-far">
          <stop stopColor="#253050" />
          <stop offset=".32" stopColor="#8b6975" />
          <stop offset=".49" stopColor="#d59879" />
          <stop offset=".7" stopColor="#7a6075" />
          <stop offset="1" stopColor="#28334d" />
        </linearGradient>
        <linearGradient id="dusk-mid">
          <stop stopColor="#142539" />
          <stop offset=".5" stopColor="#62556b" />
          <stop offset="1" stopColor="#222941" />
        </linearGradient>
        <linearGradient id="dusk-water" x2="0" y2="1">
          <stop stopColor="#7a7689" />
          <stop offset=".34" stopColor="#394562" />
          <stop offset="1" stopColor="#0b1522" />
        </linearGradient>
        <radialGradient
          id="dusk-glow"
          cy="0"
          r=".5"
          gradientTransform="translate(.2 0) scale(.6 2)"
        >
          <stop stopColor="#ffcb8c" stopOpacity=".8" />
          <stop offset=".36" stopColor="#fda278" stopOpacity=".28" />
          <stop offset="1" stopColor="#ffc478" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        fill="url(#dusk-far)"
        d="M0 114 111 82l54 18 57-9 46 18 60-22 35 10 23-6 90 37 16-1 36 15 27-3 42 14 37-2 30 10 42-5 18 6 22-6 34 2 26-9 26-3 34-17 38-2 47-23 13 2 44-13 87 15 55-25 67 26 122-37 101 53v96H0Z"
      />
      <path
        fill="url(#dusk-mid)"
        d="M0 56 61 62 78 59 122 72 158 96 201 104 237 103 281 120 328 126 376 113 402 121 420 120 491 148 539 153 580 164 610 168 661 179 700 182 749 170 768 171 800 163 838 167 917 137 951 139 1002 114 1043 125 1111 101 1176 125 1237 85 1286 83 1360 55 1440 52V200H0Z"
      />
      <path
        fill="#243249"
        d="M0 100 77 90 132 127 203 105 240 111 298 138 362 149 422 169 485 168 526 180 561 185 640 194H0Zm1440 19-114 9-70 24-74 8-54-9-113 16-65 11-43 1-108 15h641Z"
      />
      <path fill="url(#dusk-water)" d="M0 190h1440v90H0z" />
      <path fill="url(#dusk-glow)" d="M0 190h1440v90H0z" />
      <g stroke="#ffddae" strokeLinecap="round">
        <path
          d="M524 190h327m-218 3h115m-93 3h36m9 0h64m-89 3h55m7 0h13m-93 4h45m7 0h35m-53 4h42m-59 5h58m8 0h15m-50 5h31m-49 5h40m8 2h21"
          opacity=".63"
        />
        <path
          d="M508 198h99m160 5h82m-260 6h46m2 15h20m88 5h24m-98 5h51m-32 11h22m14-6h16m-47 18h44m36-40h55m-313-3h47m209 38h21"
          opacity=".28"
        />
      </g>
      <g stroke="#92b7cf" strokeLinecap="round" opacity=".37">
        <path d="M420 205h76m12 0h36m-15 15h54m19-9h44m106-12h35m-40 9h39m49-4h58m-103 20h44m-102 16h25m-100-3h-44m-75 9h37m164 19h50" />
        <path
          d="M462 211h89m-23 3h41m24 17h31m137 0h33m23-12h73m-91 36h-33m-109 3h-34"
          opacity=".5"
        />
      </g>
      <path
        fill="#152235"
        d="M0 115 134 141 206 139 288 160 311 159 383 181 440 185 493 195 540 198 362 203 0 211Zm1440-21-182 33-57 28-44-3-94 32-54 1-57 10-82 4 570 22Z"
      />
      <path
        fill="#0f1c2b"
        d="m0 54 67 20 99 55 43 27 35 6 63 25 61 7 68 21 117 6L0 254Zm1440 55-105 12-93 33-182 6-41 9-71 28-55 8-97 8 644 23Z"
      />
      <path
        fill="#0b1420"
        d="M0 136 83 161 133 167 181 190 268 210 388 229 441 237 576 253 0 270Zm1440-42-77 28-89 27-42 10-45-7-93-5-35 10-55 19-40 22-19 6-33 14-63 9 191 22 400 4Z"
      />
      <path
        fill="#080f19"
        d="M0 147Q140 210 276 228l99 23 33 2 29 8 58 7 59 12H0Zm1440 11-78 14-104 39-20-3-84 18-45 13-39-1-68 12-128 30h566Z"
      />
    </svg>
  )
}

function Pines({ side }: { side: 'left' | 'right' }) {
  const skyline =
    side === 'left'
      ? [
          [0, 116],
          [16, 77],
          [33, 93],
          [48, 64],
          [67, 71],
          [85, 89],
          [99, 43],
          [112, 58],
          [123, 37],
          [144, 47],
          [165, 28],
          [183, 34],
          [202, 22],
        ]
      : [
          [2, 97],
          [18, 118],
          [36, 85],
          [57, 76],
          [78, 49],
          [94, 56],
          [112, 29],
          [135, 26],
          [154, 19],
        ]
  return (
    <svg className={`dusk-pines dusk-${side}`} viewBox="0 0 240 156" preserveAspectRatio="none">
      <defs>
        <path
          id={`fir-${side}`}
          d="M0 0-5 19l3-2-7 17 4-1-8 15 5-1-7 14 7-2-10 18 10-3-12 17 18-4v13h4V87l16 5-10-17 9 2-10-18 8 2-9-15 6 2-8-16 5 2-7-17 3 2Z"
        />
      </defs>
      {skyline.map(([x, height]) => (
        <use
          key={x}
          href={`#fir-${side}`}
          transform={`translate(${x} ${137 + x * 0.09 - height}) scale(${height / 100})`}
        />
      ))}
      <path d="M0 109q49 22 120 25l120 22H0Z" />
    </svg>
  )
}

export function Nightfall() {
  return (
    <div className="dusk" aria-hidden="true">
      <svg className="dusk-sky" width="100%" height="100%">
        <defs>
          <pattern
            id="dusk-stars"
            width="419"
            height="173"
            patternUnits="userSpaceOnUse"
            strokeLinecap="round"
          >
            <path
              d="M21 44h.2M51 102h.2M125 158h.2M186 31h.2M325 15h.2M380 135h.2M251 106h.2"
              stroke="#c4d5ed"
              strokeWidth="1.8"
              opacity=".7"
            />
            <path
              d="M8 140h.2M48 12h.2M84 62h.2M98 21h.2M165 83h.2M204 126h.2M284 26h.2M327 88h.2M357 61h.2M347 125h.2M300 171h.2M392 27h.2"
              stroke="#e1edff"
              strokeWidth="1.2"
              opacity=".5"
            />
            <path
              d="M124 66h.2M231 49h.2M61 132h.2M315 110h.2"
              stroke="#ffdb9a"
              strokeWidth="2"
              opacity=".8"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dusk-stars)" />
      </svg>
      <div className="dusk-shore">
        <Foothills />
        <Observatory />
        <Pines side="left" />
        <Pines side="right" />
      </div>
      <svg className="dusk-moon" viewBox="0 0 56 56" fill="#ffe3b1">
        <path d="M35 6A22 22 0 1 0 50 33 19.5 19.5 0 0 1 35 6Z" />
        <path d="m46 6 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" />
      </svg>
      <span className="dusk-meteor" />
    </div>
  )
}
