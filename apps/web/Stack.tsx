export function Stack() {
  const plate =
    "M-201 -10 L-19 -105 Q0 -115 19 -105 L201 -10 Q220 0 201 10 L19 105 Q0 115 -19 105 L-201 10 Q-220 0 -201 -10Z";
  return (
    <svg
      className="stack"
      viewBox="0 0 680 500"
      role="img"
      aria-label="Exploded view of the event queue, replay engine and ERP adapter"
    >
      <defs>
        {[
          ["metal", "#41474b", "#14191d", "#343a3e", "#111417"],
          ["edge", "#191e22", "#393f42", "#101416", "#272b30"],
          ["lime", "#ecffa7", "#bff65b", "#a9e33f", "#d4fb76"],
          ["glass", "#8cad43", "#ddff8c", "#70922d", "#b9ed55"],
        ].map(([id, ...colors]) => (
          <linearGradient
            key={id}
            id={id}
            x2="1"
            y2={id === "edge" || id === "glass" ? "0" : "0.65"}
          >
            {colors.map((c, i) => (
              <stop key={c} offset={[0, 0.48, 0.52, 1][i]} stopColor={c} />
            ))}
          </linearGradient>
        ))}
        <radialGradient id="light">
          <stop stopColor="#c6ff60" stopOpacity=".4" />
          <stop offset="1" stopColor="#aaff20" stopOpacity="0" />
        </radialGradient>
        <pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".65" fill="#fff" opacity=".34" />
        </pattern>
      </defs>
      <g stroke="#667074" strokeWidth=".7" opacity=".35">
        {Array.from({ length: 17 }, (_, i) => (
          <path
            key={i}
            d={`M-180 ${i * 44 - 330}l1040 544 M-180 ${i * 44 + 210}l1040 -544`}
          />
        ))}
      </g>
      <g transform="translate(337 0)">
        {[-1, 1].map((s) => (
          <g key={s} transform={`scale(${s} 1)`} fill="none" stroke="#a9cd65">
            <path
              opacity=".6"
              strokeDasharray="4 5"
              d="M197 138V350 M102 193V402"
            />
            <path
              d="M150 360l91 48h42l82 43 M180 313l86 45h56l60 31"
              opacity=".65"
            />
            <circle cx="240" cy="408" r="3" fill="#d4fa76" />
          </g>
        ))}
        {[346, 247, 143].map((y, i) => (
          <g key={y} className={"layer l" + i} transform={`translate(0 ${y})`}>
            <ellipse
              cy="28"
              rx="238"
              ry="125"
              fill="url(#light)"
              opacity={i === 2 ? 1 : 0.27}
            />
            {Array.from({ length: 24 }, (_, j) => (
              <path
                key={j}
                d={plate}
                transform={`translate(0 ${24 - j})`}
                fill={i === 2 ? "url(#glass)" : "url(#edge)"}
                stroke={
                  j === 0 || j === 20
                    ? i === 2
                      ? "#eaffaa"
                      : "#72787b"
                    : "none"
                }
                strokeWidth=".8"
              />
            ))}
            <path
              d={plate}
              fill={i === 2 ? "url(#lime)" : "url(#metal)"}
              stroke={i === 2 ? "#f4ffd2" : "#81888c"}
            />
            <path d={plate} fill="url(#dots)" opacity=".55" />
            <path
              d={plate}
              transform="scale(.915)"
              stroke={i === 2 ? "#f3ffb6" : "#687174"}
              fill="none"
              strokeWidth=".8"
            />
            {i < 2 ? (
              <>
                {Array.from({ length: 27 }, (_, j) => (
                  <path
                    key={j}
                    d={`M${-179 + j * 4} ${31 + j * 2.08}v10`}
                    stroke="#07090a"
                    strokeWidth="2.4"
                  />
                ))}
                {[44, 54, 64].map((x) => (
                  <circle
                    key={x}
                    cx={x}
                    cy={128 - x * 0.52}
                    r="2.5"
                    fill="#d4fa76"
                  />
                ))}
                <path d="M86 82l90 -47" stroke="#07090a" strokeWidth="5" />
                <path d="M87 82l60 -31" stroke="#c6fb66" strokeWidth="2" />
              </>
            ) : (
              <g transform="matrix(1 .52 -1 .52 0 0)" fill="#172008">
                {[-1, 0, 1].map((j) => (
                  <path
                    key={j}
                    transform={`translate(${j * 32} 0)`}
                    d="M-23 42L-2 -42H22L1 42Z"
                  />
                ))}
              </g>
            )}
          </g>
        ))}
      </g>
      <g fontSize="11" fontFamily="IBM Plex Mono" fill="#dbe0de">
        {[
          [409, 90, 521, 38, "01 / QUEUE"],
          [207, 256, 108, 207, "02 / REPLAY"],
          [478, 355, 554, 311, "03 / ERP"],
        ].map(([x, y, a, b, t]) => (
          <g key={t}>
            <path
              d={`M${x} ${y} L${a} ${b}h${Number(a) < 200 ? -88 : 86}`}
              fill="none"
              stroke="#88918c"
            />
            <circle cx={x} cy={y} r="4" fill="#121619" stroke="#d4fa76" />
            <text x={Number(a) < 200 ? 20 : a} y={Number(b) - 9}>
              {t}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}
