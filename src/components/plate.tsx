import { useId } from "react";

/**
 * Illustrated "plates" that stand in for photography.
 *
 * Until Kumissa's real product photographs are uploaded in the admin, each
 * product shows a tailored flat drawing of the garment in its own colour, on
 * a studio backdrop with the same 4:5 proportions the photography will use.
 * The moment an image is uploaded for a product, the plate disappears — no
 * code or design changes needed.
 */

type Silhouette = {
  /** Closed outline of the garment. */
  body: string;
  /** Second closed shape (e.g. trousers in a set). */
  body2?: string;
  /** Seams, plackets, folds — drawn as fine lines. */
  seams: string[];
  /** Thicker lines in the garment colour (straps, ties). */
  straps?: string[];
  buttons?: [number, number][];
  /** Where a "detail shot" crops in: x y w h. */
  detail: string;
};

const S: Record<string, Silhouette> = {
  "dress-maxi": {
    body: "M262 118 Q300 138 338 118 L362 128 Q360 200 352 250 Q350 300 356 330 Q420 520 470 696 Q300 728 130 696 Q180 520 244 330 Q250 300 248 250 Q240 200 238 128 Z",
    seams: [
      "M300 132 L300 712",
      "M246 196 Q272 168 300 196 Q328 168 354 196",
      "M270 190 Q262 300 268 330 Q230 520 205 706",
      "M330 190 Q338 300 332 330 Q370 520 395 706",
      "M250 340 Q200 540 165 702",
      "M350 340 Q400 540 435 702",
    ],
    buttons: [[215, 560], [255, 612], [330, 580], [380, 540], [412, 640], [238, 668], [346, 662], [286, 622], [182, 640]],
    detail: "190 100 220 275",
  },
  "skirt-bubble": {
    body: "M236 250 L364 250 L372 330 Q470 380 462 500 Q452 580 380 566 Q300 590 220 566 Q148 580 138 500 Q130 380 228 330 Z",
    seams: [
      "M228 330 Q300 348 372 330",
      "M250 340 Q230 440 236 560",
      "M280 345 Q270 450 276 572",
      "M320 345 Q330 450 324 572",
      "M350 340 Q370 440 364 560",
      "M190 400 Q170 480 190 556",
      "M410 400 Q430 480 410 556",
    ],
    detail: "170 230 260 325",
  },
  "top-batwing": {
    body: "M270 170 L330 170 L346 182 Q470 230 520 380 Q500 450 440 470 Q400 440 372 400 L372 440 L228 440 L228 400 Q200 440 160 470 Q100 450 80 380 Q130 230 254 182 Z",
    seams: [
      "M300 172 L300 440",
      "M228 418 L372 418",
      "M270 170 Q300 186 330 170",
      "M254 182 Q200 300 160 470",
      "M346 182 Q400 300 440 470",
      "M130 330 Q180 380 228 400",
      "M470 330 Q420 380 372 400",
    ],
    detail: "180 150 240 300",
  },
  "set-palazzo": {
    body: "M268 120 L236 132 L240 270 L300 300 L360 270 L364 132 L332 120 L300 190 Z",
    body2: "M240 300 L360 300 L366 330 Q440 540 500 708 L318 708 L300 400 L282 708 L100 708 Q160 540 234 330 Z",
    seams: ["M300 190 L300 298", "M234 330 L366 330", "M262 350 Q200 540 150 708", "M338 350 Q400 540 450 708", "M252 150 Q250 220 258 268", "M348 150 Q350 220 342 268"],
    buttons: [[300, 215], [300, 240], [300, 265]],
    detail: "190 100 220 275",
  },
  "dress-drape": {
    body: "M262 150 L338 150 L420 200 L440 330 L392 345 L372 300 Q372 340 380 380 Q430 520 380 700 Q300 716 232 690 Q170 520 220 380 Q228 340 228 300 L208 345 L160 330 L180 200 Z",
    seams: [
      "M262 150 L300 190 L282 206 L256 164",
      "M338 150 L300 190 L318 206 L344 164",
      "M300 190 L300 330",
      "M236 330 L364 330 L300 404 Z",
      "M232 396 Q300 476 374 408",
      "M222 440 Q300 530 384 452",
      "M224 500 Q290 580 380 520",
      "M246 692 Q276 610 262 540",
      "M166 310 L212 324",
      "M434 310 L388 324",
    ],
    buttons: [[300, 222], [300, 256], [300, 290]],
    detail: "190 130 220 275",
  },
  "dress-wrap": {
    body: "M262 128 L205 150 L152 332 L192 346 L232 238 Q236 290 240 332 Q198 500 168 688 Q300 716 432 688 Q402 500 360 332 Q364 290 368 238 L408 346 L448 332 L395 150 L338 128 L300 238 Z",
    seams: [
      "M240 332 Q300 346 360 332",
      "M300 238 Q328 296 356 336",
      "M356 336 Q384 520 398 696",
      "M262 128 Q268 190 300 238",
      "M159 310 L199 324",
      "M441 310 L401 324",
      "M252 350 Q236 520 222 700",
      "M318 352 Q326 520 330 708",
    ],
    straps: ["M360 334 Q384 372 374 420", "M360 334 Q398 356 404 398"],
    detail: "190 110 220 275",
  },
  "dress-slip": {
    body: "M252 206 Q300 246 348 206 L374 218 Q380 300 370 384 Q396 550 402 698 Q300 716 198 698 Q204 550 230 384 Q220 300 226 218 Z",
    seams: ["M300 242 L300 708", "M246 300 Q262 330 256 370", "M354 300 Q338 330 344 370", "M262 400 Q250 560 240 704", "M338 400 Q350 560 360 704"],
    straps: ["M252 208 Q256 160 264 118", "M348 208 Q344 160 336 118"],
    detail: "190 100 220 275",
  },
  "dress-shirt": {
    body: "M266 124 L206 148 L158 382 L198 394 L234 244 Q236 300 238 344 Q222 520 212 692 L388 692 Q378 520 362 344 Q364 300 366 244 L402 394 L442 382 L394 148 L334 124 Q300 144 266 124 Z",
    seams: [
      "M266 124 L300 166 L280 184 L258 140",
      "M334 124 L300 166 L320 184 L342 140",
      "M300 166 L300 692",
      "M238 344 L362 344",
      "M238 360 L362 360",
      "M165 358 L205 370",
      "M435 358 L395 370",
      "M262 376 Q250 540 244 692",
      "M338 376 Q350 540 356 692",
    ],
    buttons: [[300, 205], [300, 250], [300, 295], [300, 410], [300, 470], [300, 530], [300, 590], [300, 650]],
    detail: "190 104 220 275",
  },
  "top-shirt": {
    body: "M264 196 L192 222 L138 420 L184 434 L224 322 L222 610 L378 610 L376 322 L416 434 L462 420 L408 222 L336 196 Q300 218 264 196 Z",
    seams: [
      "M264 196 L300 242 L278 262 L254 214",
      "M336 196 L300 242 L322 262 L346 214",
      "M300 242 L300 610",
      "M146 394 L192 408",
      "M454 394 L408 408",
      "M324 330 L362 330 L362 378 L343 392 L324 378 Z",
      "M222 590 L378 590",
    ],
    buttons: [[300, 290], [300, 350], [300, 410], [300, 470], [300, 530]],
    detail: "185 176 230 288",
  },
  "top-cami": {
    body: "M236 268 Q268 250 286 280 Q300 294 314 280 Q332 250 364 268 L374 350 Q366 440 382 540 Q300 562 218 540 Q234 440 226 350 Z",
    seams: ["M262 262 Q258 400 250 548", "M338 262 Q342 400 350 548", "M300 290 L300 556", "M226 350 Q300 366 374 350"],
    straps: ["M250 262 Q252 210 258 164", "M350 262 Q348 210 342 164"],
    detail: "190 150 220 275",
  },
  "top-blouse": {
    body: "M258 190 L186 232 L128 440 L176 458 L226 340 Q220 470 214 590 Q300 610 386 590 Q380 470 374 340 L424 458 L472 440 L414 232 L342 190 Q300 262 258 190 Z",
    seams: [
      "M258 190 Q300 262 342 190",
      "M300 236 Q296 420 300 600",
      "M246 250 Q262 330 240 400",
      "M354 250 Q338 330 360 400",
      "M136 414 L184 432",
      "M464 414 L416 432",
    ],
    straps: ["M300 238 Q282 276 270 312", "M300 238 Q318 276 326 318"],
    detail: "185 170 230 288",
  },
  "trouser-wide": {
    body: "M214 132 L386 132 L392 168 Q424 450 456 700 L326 700 L300 292 L274 700 L144 700 Q176 450 208 168 Z",
    seams: [
      "M208 168 L392 168",
      "M300 168 Q304 230 300 292",
      "M222 172 Q236 214 214 250",
      "M378 172 Q364 214 386 250",
      "M258 190 Q230 450 208 700",
      "M342 190 Q370 450 392 700",
      "M286 168 L286 228 Q290 244 300 248",
    ],
    buttons: [[300, 150]],
    detail: "180 112 240 300",
  },
  "trouser-tailored": {
    body: "M222 132 L378 132 L386 168 Q404 450 396 700 L328 700 L300 306 L272 700 L204 700 Q196 450 214 168 Z",
    seams: [
      "M214 168 L386 168",
      "M300 168 Q304 240 300 306",
      "M228 172 Q240 212 220 244",
      "M372 172 Q360 212 380 244",
      "M256 190 Q244 450 238 700",
      "M344 190 Q356 450 362 700",
      "M252 168 L256 198",
      "M348 168 L344 198",
    ],
    buttons: [[300, 150]],
    detail: "180 112 240 300",
  },
  "skirt-aline": {
    body: "M232 160 L368 160 L374 192 Q432 450 460 676 Q300 714 140 676 Q168 450 226 192 Z",
    seams: ["M226 192 L374 192", "M262 196 Q232 450 214 694", "M338 196 Q368 450 386 694", "M300 196 L300 704", "M368 196 Q376 240 372 268"],
    detail: "180 140 240 300",
  },
  "skirt-pleated": {
    body: "M234 160 L366 160 L372 192 Q424 450 448 680 Q300 712 152 680 Q176 450 228 192 Z",
    seams: [
      "M228 192 L372 192",
      "M246 194 Q214 450 190 688",
      "M264 194 Q244 450 230 696",
      "M282 194 Q274 450 268 702",
      "M300 194 L300 704",
      "M318 194 Q326 450 332 702",
      "M336 194 Q356 450 370 696",
      "M354 194 Q386 450 410 688",
    ],
    detail: "180 140 240 300",
  },
  "skirt-column": {
    body: "M234 160 L366 160 L372 192 Q394 450 390 700 L210 700 Q206 450 228 192 Z",
    seams: ["M228 192 L372 192", "M344 700 L344 500", "M258 196 Q252 250 256 290", "M342 196 Q348 250 344 290", "M300 160 L300 192"],
    detail: "180 140 240 300",
  },
  set: {
    body: "M268 112 L214 132 L180 246 L216 258 L238 200 L236 296 L364 296 L362 200 L384 258 L420 246 L386 132 L332 112 Q300 134 268 112 Z",
    body2: "M232 330 L368 330 L374 360 Q400 540 420 706 L322 706 L300 452 L278 706 L180 706 Q200 540 226 360 Z",
    seams: [
      "M268 112 L300 150 L282 166 L260 128",
      "M332 112 L300 150 L318 166 L340 128",
      "M300 150 L300 296",
      "M226 360 L374 360",
      "M300 360 Q303 410 300 452",
      "M262 380 Q238 550 222 706",
      "M338 380 Q362 550 378 706",
    ],
    buttons: [[300, 190], [300, 228], [300, 266]],
    detail: "190 96 220 275",
  },
  blazer: {
    body: "M262 138 L194 170 L148 476 L196 486 L226 300 L220 574 L380 574 L374 300 L404 486 L452 476 L406 170 L338 138 L300 318 Z",
    seams: [
      "M262 138 L244 226 L272 246 L300 318",
      "M338 138 L356 226 L328 246 L300 318",
      "M244 226 L258 214",
      "M356 226 L342 214",
      "M300 318 L300 574",
      "M234 452 L282 452",
      "M318 452 L366 452",
      "M318 330 L352 326",
      "M155 452 L201 462",
      "M445 452 L399 462",
    ],
    buttons: [[300, 356], [300, 410]],
    detail: "185 120 230 288",
  },
  coat: {
    body: "M262 118 L196 148 L150 470 L198 480 L228 288 L210 706 L390 706 L372 288 L402 480 L450 470 L404 148 L338 118 L300 290 Z",
    seams: [
      "M262 118 L242 206 L272 228 L300 290",
      "M338 118 L358 206 L328 228 L300 290",
      "M300 290 L300 706",
      "M226 372 L374 372",
      "M226 392 L374 392",
      "M240 470 L240 540",
      "M360 470 L360 540",
      "M157 446 L205 456",
      "M443 446 L395 456",
    ],
    straps: ["M318 382 Q330 430 322 474", "M318 382 Q346 420 350 462"],
    detail: "185 100 230 288",
  },
  kimono: {
    body: "M266 150 L116 204 L116 356 L226 344 L220 612 L380 612 L374 344 L484 356 L484 204 L334 150 L300 270 Z",
    seams: [
      "M266 150 L282 150 L308 270 L308 612",
      "M334 150 L318 150 L292 270 L292 612",
      "M116 334 L226 322",
      "M484 334 L374 322",
      "M226 344 L232 226",
      "M374 344 L368 226",
    ],
    detail: "185 130 230 288",
  },
};

export const PLACEHOLDER_STYLES = Object.keys(S);

/** Sensible plate for a product that has no explicit style set. */
export function defaultStyleForCategory(categorySlug: string): string {
  return (
    {
      dresses: "dress-wrap",
      tops: "top-shirt",
      trousers: "trouser-wide",
      skirts: "skirt-aline",
      sets: "set",
      outerwear: "blazer",
    }[categorySlug] ?? "dress-slip"
  );
}

const BACKDROPS = {
  studio: { from: "#efe8dc", to: "#e2d8c8", floor: "#d9cdba", ink: "#1a1a20" },
  clay: { from: "#c26a44", to: "#a94d27", floor: "#98421f", ink: "#fcf9f4" },
  indigo: { from: "#2b468f", to: "#1a2d5e", floor: "#15254e", ink: "#fcf9f4" },
  sand: { from: "#e6d6bf", to: "#d9c5a8", floor: "#ccb696", ink: "#1a1a20" },
  mist: { from: "#d5dcea", to: "#c1cbdf", floor: "#b3bfd6", ink: "#1a1a20" },
} as const;
export type Backdrop = keyof typeof BACKDROPS;

function luminance(hex: string) {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

export function Plate({
  style,
  colour = "#b9562f",
  backdrop = "studio",
  view = "front",
  label,
  className,
  title,
}: {
  style: string;
  colour?: string;
  backdrop?: Backdrop;
  /** front: whole garment · detail: cropped close-up · swatch: the cloth itself */
  view?: "front" | "detail" | "swatch";
  /** Small caption in the corner, e.g. "Photography to follow". */
  label?: string;
  className?: string;
  title?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const s = S[style] ?? S["dress-slip"];
  const bg = BACKDROPS[backdrop];
  const light = luminance(colour) > 0.62;
  const seam = light ? "rgba(40,30,20,0.34)" : "rgba(0,0,0,0.36)";
  const edge = light ? "rgba(40,30,20,0.28)" : "rgba(0,0,0,0.22)";

  return (
    <svg
      viewBox="0 0 600 750"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role="img"
      aria-label={title ?? "Illustrated placeholder; photography to follow"}
    >
      <defs>
        <radialGradient id={`bg${uid}`} cx="50%" cy="38%" r="80%">
          <stop offset="0" stopColor={bg.from} />
          <stop offset="1" stopColor={bg.to} />
        </radialGradient>
        <linearGradient id={`sh${uid}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </linearGradient>
        <radialGradient id={`fl${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#000" stopOpacity="0.2" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <pattern id={`wv${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 0H6M0 3H6" stroke="#000" strokeOpacity="0.07" strokeWidth="0.7" />
          <path d="M0 0V6M3 0V6" stroke="#fff" strokeOpacity="0.08" strokeWidth="0.7" />
        </pattern>
      </defs>

      {view === "swatch" ? (
        <>
          <rect width="600" height="750" fill={colour} />
          <rect width="600" height="750" fill={`url(#wv${uid})`} />
          <rect width="600" height="750" fill={`url(#sh${uid})`} />
          {/* a soft diagonal fold, as if the cloth were draped */}
          <path d="M-20 520 Q220 380 640 470 L640 800 L-20 800 Z" fill="#000" fillOpacity="0.07" />
          <path d="M-20 520 Q220 380 640 470" fill="none" stroke="#fff" strokeOpacity="0.14" strokeWidth="2" />
          <path d="M-20 250 Q300 170 640 240" fill="none" stroke="#000" strokeOpacity="0.08" strokeWidth="1.5" />
        </>
      ) : (
        <>
          <rect width="600" height="750" fill={`url(#bg${uid})`} />
          {view === "front" && (
            <>
              {/* studio floor sweep */}
              <path d="M0 640 Q300 610 600 640 L600 750 L0 750 Z" fill={bg.floor} fillOpacity="0.55" />
              <ellipse cx="300" cy="712" rx="170" ry="14" fill={`url(#fl${uid})`} />
            </>
          )}
          <g transform={view === "detail" ? detailTransform(s.detail) : "translate(0 -22)"}>
            {s.straps?.map((d) => (
              <path key={d} d={d} fill="none" stroke={colour} strokeWidth="6" strokeLinecap="round" />
            ))}
            {[s.body, s.body2].filter(Boolean).map((d) => (
              <g key={d}>
                <path d={d!} fill={colour} stroke={edge} strokeWidth="1.2" strokeLinejoin="round" />
                <path d={d!} fill={`url(#wv${uid})`} />
                <path d={d!} fill={`url(#sh${uid})`} />
              </g>
            ))}
            {s.straps?.map((d) => (
              <path key={d + "s"} d={d} fill="none" stroke={seam} strokeWidth="0.8" strokeLinecap="round" />
            ))}
            {s.seams.map((d) => (
              <path key={d} d={d} fill="none" stroke={seam} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {s.buttons?.map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="3.4" fill={light ? "rgba(40,30,20,0.45)" : "rgba(255,255,255,0.55)"} />
            ))}
          </g>
        </>
      )}

      {label && (
        <text
          x="24"
          y="728"
          fontSize="11"
          letterSpacing="2"
          fill={view === "swatch" ? (light ? "#1a1a20" : "#fcf9f4") : bg.ink}
          fillOpacity="0.55"
          style={{ textTransform: "uppercase", fontFamily: "var(--font-sans)" }}
        >
          {label}
        </text>
      )}
    </svg>
  );
}

function detailTransform(box: string) {
  const [x, y, w] = box.split(" ").map(Number);
  const scale = 600 / w;
  return `scale(${scale}) translate(${-x} ${-y})`;
}
