import { TREE_PART_LABELS, TREE_PART_TO_CATEGORY } from "../../domain/categories";
import { getSpeciesInfo } from "../../domain/species";
import { getGrowthStage } from "../../domain/stage";
import type { Category, Species, TreePart } from "../../domain/types";
import { color } from "../../theme/tokens";

const ALL_PARTS: readonly TreePart[] = [
  "roots",
  "trunk",
  "bark",
  "branches",
  "leaves",
  "flowers",
  "fruit",
  "crown",
];

/**
 * PRD v2.0 §4.2 & §4.10 — Interactive 12-species SVG TreeCanvas.
 * - Stage 1 (0 stories): pulsing Seed orb
 * - Stage >= 3 (6+ stories): child trees stand either side (tapping -> Family)
 * - Dry state (missed >= 2 days): tints newest leaves #B3A25E + falling leaves
 * - All 8 tree parts map 1-to-1 to categories when interactive=true
 */
export function TreeCanvas({
  species,
  storyCount,
  isDry = false,
  interactive = false,
  compact = false,
  onSelectCategory,
}: {
  species: Species;
  storyCount: number;
  isDry?: boolean;
  interactive?: boolean;
  compact?: boolean;
  onSelectCategory?: (category: Category) => void;
}) {
  const info = getSpeciesInfo(species);
  const stage = getGrowthStage(storyCount);
  const canopyFill = isDry ? color.dryLeaf : info.canopyColor;
  const secondaryFill = isDry ? "#9A8B4B" : info.canopyColor;
  const canopyScale = stage.stage === 1 ? 0.5 : Math.min(1.16, 0.68 + stage.stage * 0.085);
  const showChildTrees = stage.stage >= 3;
  const showFlowers = stage.stage >= 3;
  const showFruit = stage.stage >= 4;
  const size = compact ? 196 : 312;

  const hit = (part: TreePart) => {
    if (!interactive || !onSelectCategory) return;
    onSelectCategory(TREE_PART_TO_CATEGORY[part]);
  };

  return (
    <div
      className="flex flex-col items-center gap-3 w-full"
      data-testid="tree-canvas"
      data-species={species}
      data-stage={stage.label}
      data-dry={isDry ? "true" : "false"}
    >
      <div
        className="relative overflow-hidden rounded-[24px] border border-[#3DBFB0]/20 bg-[#152B39] shadow-inner shadow-black/40"
        style={{ width: size, height: size }}
      >
        {stage.stage === 1 ? (
          <svg
            viewBox="0 0 320 320"
            className="h-full w-full"
            role="img"
            aria-label={`${info.name} Seed waiting for first story`}
          >
            <rect width="320" height="320" fill="#152B39" />
            <ellipse cx="160" cy="252" rx="94" ry="22" fill="#0F202C" />
            <g className="animate-orb-pulse" style={{ transformOrigin: "160px 180px" }}>
              <circle cx="160" cy="180" r="56" fill={info.canopyColor} opacity="0.16" />
              <circle cx="160" cy="180" r="34" fill={info.canopyColor} opacity="0.34" />
              <circle cx="160" cy="180" r="18" fill="#E9C46A" />
            </g>
          </svg>
        ) : (
          <svg
            viewBox="0 0 320 320"
            className="h-full w-full animate-tree-breathe"
            role="img"
            aria-label={`${info.name} tree at ${stage.label} stage with ${storyCount} complete stories`}
          >
            <defs>
              <radialGradient id={`bg-${species}`} cx="50%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#23455B" />
                <stop offset="100%" stopColor="#132734" />
              </radialGradient>
            </defs>

            <rect width="320" height="320" fill={`url(#bg-${species})`} />

            {/* Subtle stars */}
            <circle cx="44" cy="40" r="1.5" fill="#E9C46A" opacity="0.55" />
            <circle cx="276" cy="52" r="1.8" fill="#FDF6E3" opacity="0.45" />
            <circle cx="242" cy="30" r="1.3" fill="#E9C46A" opacity="0.4" />

            {/* Ground */}
            <ellipse cx="160" cy="268" rx="124" ry="26" fill="#0F212D" />
            <ellipse cx="160" cy="265" rx="88" ry="16" fill="#173142" />

            {/* Child trees (stage >= 3, tapping = Family) */}
            {showChildTrees ? (
              <g
                onClick={() => hit("branches")}
                className={interactive ? "cursor-pointer" : undefined}
              >
                <rect x="64" y="218" width="10" height="44" rx="5" fill={info.trunkColor} />
                <circle cx="69" cy="208" r="22" fill={canopyFill} opacity="0.88" />
                <rect x="246" y="222" width="10" height="40" rx="5" fill={info.trunkColor} />
                <circle cx="251" cy="212" r="20" fill={canopyFill} opacity="0.88" />
              </g>
            ) : null}

            {/* Roots (Childhood) */}
            <g
              onClick={() => hit("roots")}
              className={interactive ? "cursor-pointer" : undefined}
            >
              <path
                d="M148 250 Q126 262 108 267 M172 250 Q194 262 212 267 M160 252 Q158 265 144 272"
                stroke={info.trunkColor}
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
              />
            </g>

            {/* Trunk (Career) & Bark (Faith) — species-specific silhouette */}
            <g
              onClick={() => hit("trunk")}
              className={interactive ? "cursor-pointer" : undefined}
            >
              {info.silhouette === "baobab" ? (
                <path
                  d="M134 256 C132 210 138 164 146 130 L174 130 C182 164 188 210 186 256 Z"
                  fill={info.trunkColor}
                />
              ) : info.silhouette === "coconut" ? (
                <path
                  d="M150 260 Q140 190 176 112 L190 116 Q160 190 168 260 Z"
                  fill={info.trunkColor}
                />
              ) : info.silhouette === "bamboo" ? (
                <>
                  <rect x="136" y="106" width="11" height="154" rx="5" fill={info.trunkColor} />
                  <rect x="155" y="92" width="12" height="168" rx="5" fill={info.trunkColor} />
                  <rect x="174" y="114" width="10" height="146" rx="5" fill={info.trunkColor} />
                </>
              ) : info.silhouette === "olive" ? (
                <path
                  d="M145 258 C142 220 156 196 148 162 C144 144 152 132 160 124 L174 128 C166 150 176 184 172 258 Z"
                  fill={info.trunkColor}
                />
              ) : (
                <rect x="146" y="128" width="28" height="132" rx="13" fill={info.trunkColor} />
              )}
            </g>

            {/* Bark accent lines (Faith) */}
            <g
              onClick={() => hit("bark")}
              className={interactive ? "cursor-pointer" : undefined}
            >
              <line x1="154" y1="168" x2="154" y2="232" stroke="#1A3040" strokeOpacity="0.32" strokeWidth="3" strokeLinecap="round" />
              <line x1="166" y1="184" x2="166" y2="240" stroke="#1A3040" strokeOpacity="0.3" strokeWidth="2.5" strokeLinecap="round" />
            </g>

            {/* Branches (Family) */}
            {info.silhouette !== "bamboo" && info.silhouette !== "coconut" ? (
              <g
                onClick={() => hit("branches")}
                className={interactive ? "cursor-pointer" : undefined}
              >
                <line x1="160" y1="156" x2="112" y2="116" stroke={info.trunkColor} strokeWidth="10" strokeLinecap="round" />
                <line x1="160" y1="150" x2="210" y2="112" stroke={info.trunkColor} strokeWidth="9" strokeLinecap="round" />
                {info.silhouette === "mugumo" ? (
                  <>
                    <line x1="108" y1="142" x2="108" y2="238" stroke={info.trunkColor} strokeWidth="3" opacity="0.7" />
                    <line x1="212" y1="142" x2="212" y2="236" stroke={info.trunkColor} strokeWidth="3" opacity="0.7" />
                  </>
                ) : null}
              </g>
            ) : null}

            {/* Canopy / Leaves (Hobbies) + Crown (Wisdom) */}
            <g
              transform={`translate(160, 112) scale(${canopyScale}) translate(-160, -112)`}
              onClick={() => hit("leaves")}
              className={interactive ? "cursor-pointer" : undefined}
            >
              {info.silhouette === "mugumo" ? (
                <>
                  <ellipse cx="160" cy="108" rx="94" ry="52" fill={canopyFill} />
                  <circle cx="110" cy="124" r="34" fill={secondaryFill} />
                  <circle cx="210" cy="124" r="34" fill={secondaryFill} />
                </>
              ) : info.silhouette === "baobab" ? (
                <>
                  <circle cx="112" cy="110" r="28" fill={canopyFill} />
                  <circle cx="152" cy="86" r="32" fill={canopyFill} />
                  <circle cx="198" cy="102" r="28" fill={secondaryFill} />
                  <circle cx="218" cy="124" r="22" fill={canopyFill} />
                </>
              ) : info.silhouette === "mvule" ? (
                <ellipse cx="160" cy="96" rx="56" ry="74" fill={canopyFill} />
              ) : info.silhouette === "umbrella" ? (
                <>
                  <ellipse cx="160" cy="102" rx="102" ry="30" fill={canopyFill} />
                  <ellipse cx="122" cy="116" rx="54" ry="20" fill={secondaryFill} opacity="0.92" />
                  <ellipse cx="200" cy="116" rx="52" ry="20" fill={secondaryFill} opacity="0.92" />
                </>
              ) : info.silhouette === "croton" ? (
                <>
                  <circle cx="160" cy="114" r="52" fill={canopyFill} />
                  <circle cx="112" cy="136" r="38" fill={secondaryFill} />
                  <circle cx="208" cy="136" r="38" fill={secondaryFill} />
                  <circle cx="160" cy="144" r="36" fill={canopyFill} />
                </>
              ) : info.silhouette === "olive" ? (
                <>
                  <circle cx="160" cy="98" r="46" fill={canopyFill} />
                  <circle cx="118" cy="114" r="32" fill="#9BB5A2" opacity="0.85" />
                  <circle cx="202" cy="112" r="32" fill={secondaryFill} />
                </>
              ) : info.silhouette === "bamboo" ? (
                <>
                  <ellipse cx="122" cy="96" rx="34" ry="16" transform="rotate(-18 122 96)" fill={canopyFill} />
                  <ellipse cx="196" cy="102" rx="36" ry="15" transform="rotate(18 196 102)" fill={canopyFill} />
                  <ellipse cx="160" cy="76" rx="38" ry="18" fill={secondaryFill} />
                </>
              ) : info.silhouette === "coconut" ? (
                <>
                  <path d="M180 112 Q122 74 86 116" stroke={canopyFill} strokeWidth="14" strokeLinecap="round" fill="none" />
                  <path d="M180 112 Q146 56 122 68" stroke={canopyFill} strokeWidth="13" strokeLinecap="round" fill="none" />
                  <path d="M180 112 Q226 68 256 112" stroke={canopyFill} strokeWidth="14" strokeLinecap="round" fill="none" />
                  <path d="M180 112 Q216 54 238 72" stroke={secondaryFill} strokeWidth="12" strokeLinecap="round" fill="none" />
                </>
              ) : info.silhouette === "moringa" ? (
                <>
                  <circle cx="160" cy="96" r="48" fill={canopyFill} />
                  <path d="M118 106 Q104 140 114 168" stroke={canopyFill} strokeWidth="16" strokeLinecap="round" fill="none" />
                  <path d="M202 106 Q216 140 206 168" stroke={canopyFill} strokeWidth="16" strokeLinecap="round" fill="none" />
                </>
              ) : (
                /* Nandi Flame */
                <>
                  <circle cx="160" cy="100" r="60" fill={canopyFill} />
                  <circle cx="116" cy="120" r="36" fill={secondaryFill} />
                  <circle cx="204" cy="120" r="36" fill={secondaryFill} />
                </>
              )}

              {/* Crown highlight (Wisdom) */}
              <circle
                cx="160"
                cy="72"
                r="24"
                fill="#FDF6E3"
                opacity="0.16"
                onClick={(e) => {
                  e.stopPropagation();
                  hit("crown");
                }}
              />
            </g>

            {/* Flowers (Community) */}
            {showFlowers || info.silhouette === "nandi" ? (
              <g
                onClick={() => hit("flowers")}
                className={interactive ? "cursor-pointer" : undefined}
              >
                <circle cx="130" cy="90" r="6" fill={info.silhouette === "nandi" ? "#FF5B3A" : "#FDF6E3"} />
                <circle cx="188" cy="84" r="5.5" fill={info.silhouette === "nandi" ? "#FF5B3A" : "#E9C46A"} />
                <circle cx="162" cy="116" r="5" fill={info.silhouette === "nandi" ? "#FF845F" : "#FDF6E3"} />
              </g>
            ) : null}

            {/* Fruit (Legacy) */}
            {showFruit ? (
              <g
                onClick={() => hit("fruit")}
                className={interactive ? "cursor-pointer" : undefined}
              >
                <circle cx="122" cy="134" r="6.5" fill="#F4A261" />
                <circle cx="176" cy="138" r="6.5" fill="#E9C46A" />
                <circle cx="204" cy="128" r="6" fill="#F4A261" />
              </g>
            ) : null}

            {/* Falling dry leaves when missed >= 2 days */}
            {isDry ? (
              <g aria-hidden="true">
                <ellipse cx="114" cy="162" rx="6" ry="3" fill={color.dryLeaf} className="animate-leaf-fall" />
                <ellipse
                  cx="204"
                  cy="154"
                  rx="5.5"
                  ry="3"
                  fill={color.dryLeaf}
                  className="animate-leaf-fall"
                  style={{ animationDelay: "1.2s" }}
                />
              </g>
            ) : null}
          </svg>
        )}
      </div>

      <div className="text-xs font-semibold text-[#7AAABB]">
        {info.name} · <span className="text-[#E9C46A]">{stage.label}</span>
        {isDry ? <span className="text-[#E76F51]"> · Thirsty (water to restore)</span> : null}
      </div>

      {interactive && onSelectCategory ? (
        <div className="w-full space-y-2 pt-1">
          <div className="text-center text-[11px] text-[#7AAABB]">
            Tap a part of the tree to open that chapter in Archive
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {ALL_PARTS.map((part) => (
              <button
                key={part}
                type="button"
                onClick={() => onSelectCategory(TREE_PART_TO_CATEGORY[part])}
                className="rounded-full bg-[#1A3040] border border-[#2D4F64] px-2.5 py-1 text-[11px] font-semibold text-[#C8D8E0] hover:border-[#3DBFB0] hover:text-[#FDF6E3] transition cursor-pointer"
              >
                {TREE_PART_LABELS[part]}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
