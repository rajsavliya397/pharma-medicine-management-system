import { useState } from "react";

const palette = [
  ["#e7f2ef", "#397f74", "#b8d8d0"],
  ["#f8ebe5", "#c66d58", "#ecc5b7"],
  ["#e9edf8", "#6879ad", "#c1cbea"],
  ["#f5efdf", "#af853f", "#e7d5ad"],
  ["#f2eaf1", "#9d6892", "#dbbfd5"],
  ["#e7f0f5", "#4f819d", "#b8d3e1"]
];

const getPaletteIndex = (id) =>
  Array.from(id).reduce((total, character) => total + character.charCodeAt(0), 0) % palette.length;

const GuideShape = ({ type, accent, light, ids }) => {
  const shadow = `url(#${ids.shadow})`;
  const paper = `url(#${ids.paper})`;
  const side = `url(#${ids.side})`;
  const accentGradient = `url(#${ids.accent})`;
  const glass = `url(#${ids.glass})`;

  if (type === "inhaler") {
    return (
      <g filter={shadow}>
        <path d="M102 57h42v78a13 13 0 0 1-13 13h-16a13 13 0 0 1-13-13z" fill={paper} stroke="#b8c5c7" strokeWidth="2" />
        <path d="M113 57V42h22v15M122 42V31h24v13" fill={side} stroke="#a9b8ba" strokeWidth="2" strokeLinejoin="round" />
        <rect x="109" y="73" width="28" height="8" rx="4" fill={accentGradient} />
        <path d="M111 101h24M111 110h17" stroke={accent} strokeWidth="3" strokeLinecap="round" opacity=".58" />
        <path d="M109 63v65" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" />
        <path d="M112 139h22" stroke={accent} strokeWidth="2" opacity=".32" />
      </g>
    );
  }

  if (type === "vial") {
    return (
      <g filter={shadow}>
        <path d="M107 48h39v13h-39z" fill={`url(#${ids.metal})`} stroke="#aab4b4" strokeWidth="2" />
        <path d="M111 61h31v13l10 12v43a12 12 0 0 1-12 12h-27a12 12 0 0 1-12-12V86l10-12z" fill={glass} stroke="#aab9ba" strokeWidth="2" strokeLinejoin="round" />
        <path d="M102 100h50v29a12 12 0 0 1-12 12h-26a12 12 0 0 1-12-12z" fill={accentGradient} opacity=".35" />
        <path d="M110 91h34v20h-34z" fill={paper} opacity=".9" />
        <path d="M116 98h22M116 104h14" stroke={accent} strokeWidth="2.5" strokeLinecap="round" opacity=".65" />
        <path d="M107 84v42" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".75" />
      </g>
    );
  }

  if (type === "sachet") {
    return (
      <g filter={shadow}>
        <path d="m88 48 73 4 11 91-78-4z" fill={paper} stroke="#c5cdcb" strokeWidth="2" strokeLinejoin="round" />
        <path d="m89 57 74 4 2 12-74-4zM96 128l75 4-1 11-77-4z" fill={accentGradient} opacity=".78" />
        <path d="m97 78 63 4 1 43-60-3z" fill="#fff" opacity=".8" />
        <path d="m107 91 40 2M108 100l34 2" stroke={accent} strokeWidth="3" strokeLinecap="round" opacity=".62" />
        <path d="m97 63 3 62" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".76" />
      </g>
    );
  }

  if (type === "tube") {
    return (
      <g filter={shadow}>
        <path d="m102 46 48 4-8 84-34-2z" fill={paper} stroke="#c4ccca" strokeWidth="2" strokeLinejoin="round" />
        <path d="m102 46 48 4-2 21-48-4z" fill={accentGradient} opacity=".82" />
        <path d="m109 132 34 2-2 12a6 6 0 0 1-6 5l-20-1a6 6 0 0 1-6-6z" fill={side} stroke="#b5bfbe" strokeWidth="1.5" />
        <path d="m109 85 29 2M108 96l27 2M108 108l20 1" stroke={accent} strokeWidth="2.5" strokeLinecap="round" opacity=".62" />
        <path d="m108 53-7 74" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      </g>
    );
  }

  if (type === "compact") {
    return (
      <g filter={shadow}>
        <ellipse cx="124" cy="104" rx="48" ry="40" fill={side} />
        <ellipse cx="124" cy="94" rx="48" ry="41" fill={accentGradient} stroke="#b7c1c0" strokeWidth="2" />
        <ellipse cx="124" cy="91" rx="39" ry="33" fill={paper} stroke="#fff" strokeWidth="2" />
        <ellipse cx="124" cy="89" rx="31" ry="25" fill={light} opacity=".75" />
        <path d="M95 106q29 23 58 0" fill="none" stroke={accent} strokeWidth="2" opacity=".5" />
        <path d="M92 73q32-26 64 0" fill="none" stroke="#fff" strokeWidth="3" opacity=".7" />
      </g>
    );
  }

  if (type === "makeup-stick") {
    return (
      <g filter={shadow}>
        <path d="M91 87h30v57H91z" fill={paper} stroke="#c2cbca" strokeWidth="2" />
        <path d="M91 117h30v27H91z" fill={accentGradient} opacity=".8" />
        <path d="M96 87V63q0-14 10-14t10 14v24z" fill={accentGradient} stroke={accent} strokeWidth="1.5" />
        <path d="M101 56q5-6 10 0" fill="none" stroke="#fff" strokeWidth="2" opacity=".7" />
        <path d="M135 78h29v66h-29z" fill={paper} stroke="#c2cbca" strokeWidth="2" />
        <path d="M135 111h29v33h-29z" fill={accentGradient} opacity=".48" />
        <path d="M140 78V60h19v18" fill={side} stroke="#b4bebe" strokeWidth="1.5" />
        <path d="M140 86h18" stroke="#fff" strokeWidth="2" opacity=".85" />
      </g>
    );
  }

  if (type === "dropper") {
    return (
      <g filter={shadow}>
        <path d="M111 45h31v14h-31z" fill={accentGradient} stroke={accent} strokeWidth="1.5" />
        <path d="M117 59h19v14l13 16v43a12 12 0 0 1-12 12h-21a12 12 0 0 1-12-12V89l13-16z" fill={glass} stroke="#b5c3c4" strokeWidth="2" strokeLinejoin="round" />
        <path d="M104 108h45v24a12 12 0 0 1-12 12h-21a12 12 0 0 1-12-12z" fill={accentGradient} opacity=".38" />
        <path d="M111 91h31v17h-31z" fill="#fff" opacity=".76" />
        <path d="M116 97h21M116 102h15" stroke={accent} strokeWidth="2.5" strokeLinecap="round" opacity=".65" />
        <path d="M111 83v48" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      </g>
    );
  }

  if (type === "bottle") {
    return (
      <g filter={shadow}>
        <path d="M110 43h31v15h10v18l9 15v43a12 12 0 0 1-12 12h-48a12 12 0 0 1-12-12V91l9-15V58h13z" fill={glass} stroke="#b8c5c5" strokeWidth="2" strokeLinejoin="round" />
        <path d="M98 107h62v30a12 12 0 0 1-12 12h-38a12 12 0 0 1-12-12z" fill={accentGradient} opacity=".38" />
        <path d="M107 80h39v25h-39z" fill={paper} opacity=".82" />
        <path d="M114 88h25M114 96h18" stroke={accent} strokeWidth="2.5" strokeLinecap="round" opacity=".62" />
        <path d="M104 62v71" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      </g>
    );
  }

  return (
    <g filter={shadow}>
      <path d="M95 46h56l18 11v88H95z" fill={paper} stroke="#c3ccca" strokeWidth="2" strokeLinejoin="round" />
      <path d="m151 46 18 11v88l-18-10z" fill={side} stroke="#bdc6c5" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="m95 46 16-11 58 11-18 11z" fill="#fff" stroke="#d0d7d5" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M95 69h56v17H95z" fill={accentGradient} opacity=".88" />
      <path d="M105 99h37M105 107h31" stroke={accent} strokeWidth="2.5" strokeLinecap="round" opacity=".57" />
      <rect x="106" y="117" width="32" height="13" rx="6.5" fill={light} opacity=".9" />
      <path d="M102 56v78" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".82" />
    </g>
  );
};

const VisualGuideIllustration = ({ product, onOpenPhoto }) => {
  const [imageFailed, setImageFailed] = useState(false);
  const [background, accent, light] = palette[getPaletteIndex(product.id)];
  const ids = {
    paper: `guide-paper-${product.id}`,
    side: `guide-side-${product.id}`,
    accent: `guide-accent-${product.id}`,
    glass: `guide-glass-${product.id}`,
    metal: `guide-metal-${product.id}`,
    shadow: `guide-shadow-${product.id}`
  };

  if (product.imageUrl && !imageFailed) {
    return (
      <button
        type="button"
        className="visual-guide-art visual-guide-photo-wrap"
        onClick={() => onOpenPhoto?.(product)}
        aria-label={`Open full-size photo for ${product.name}`}
      >
        <img
          className="visual-guide-product-photo"
          src={product.imageUrl}
          alt={`${product.name} cosmetic reference`}
          loading="lazy"
          decoding="async"
          onError={() => setImageFailed(true)}
        />
        <span className="visual-guide-expand-label" aria-hidden="true">Tap to enlarge</span>
      </button>
    );
  }

  return (
    <div
      className="visual-guide-art"
      style={{ "--guide-background": background }}
      aria-hidden={!imageFailed}
    >
      <svg viewBox="0 0 250 180" focusable="false">
        <defs>
          <linearGradient id={ids.paper} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset=".68" stopColor="#f4f6f5" />
            <stop offset="1" stopColor="#dce3e1" />
          </linearGradient>
          <linearGradient id={ids.side} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#d7dfdd" />
            <stop offset="1" stopColor="#aebbb8" />
          </linearGradient>
          <linearGradient id={ids.accent} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor={light} />
            <stop offset=".52" stopColor={accent} />
            <stop offset="1" stopColor={accent} />
          </linearGradient>
          <linearGradient id={ids.glass} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#ffffff" stopOpacity=".96" />
            <stop offset=".28" stopColor={light} stopOpacity=".58" />
            <stop offset=".72" stopColor="#ffffff" stopOpacity=".42" />
            <stop offset="1" stopColor={accent} stopOpacity=".2" />
          </linearGradient>
          <linearGradient id={ids.metal} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#9da9a9" />
            <stop offset=".35" stopColor="#f3f5f4" />
            <stop offset=".68" stopColor="#c1cbca" />
            <stop offset="1" stopColor="#899695" />
          </linearGradient>
          <filter id={ids.shadow} x="-30%" y="-25%" width="160%" height="175%">
            <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#334b48" floodOpacity=".18" />
          </filter>
        </defs>
        <rect x="14" y="12" width="222" height="156" rx="24" fill={background} />
        <circle cx="54" cy="47" r="22" fill="#fff" opacity=".42" />
        <circle cx="199" cy="133" r="31" fill={light} opacity=".32" />
        <ellipse cx="125" cy="154" rx="57" ry="7" fill="#334b48" opacity=".12" />
        <GuideShape type={product.illustrationType} accent={accent} light={light} ids={ids} />
        <circle cx="192" cy="43" r="13" fill="#fff" opacity=".8" />
        <path d="M187 43h10M192 38v10" stroke={accent} strokeWidth="2" strokeLinecap="round" opacity=".65" />
      </svg>
      {imageFailed && (
        <span className="visual-guide-image-error" role="status">
          Photo unavailable · demo illustration shown
        </span>
      )}
    </div>
  );
};

export default VisualGuideIllustration;
