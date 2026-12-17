import type { AccessoryId } from "@/lib/game/unlocks";
import type { Character } from "@/lib/schema";

type Props = {
  character: Character;
  accessory?: AccessoryId;
  className?: string;
};

const SKIN = "#fde3cf";
const INK = "#5b4636";

/** A character with cat ears and a tail, assembled from parameters. */
export default function CharacterAvatar({ character: c, accessory = "none", className }: Props) {
  const { coatColor: coat, secondaryColor: second, eyeColor: eye, outfitColor: outfit } = c;

  return (
    <svg
      viewBox="0 0 200 240"
      className={className}
      role="img"
      aria-label={`Character: ${c.name}`}
    >
      {/* Tail */}
      <g className="animate-sway">
        <path
          d="M128 196c34-6 52-30 44-62-3-12 8-14 12-4 12 40-10 78-56 82z"
          fill={coat}
        />
        <path d="M176 142c4 6 6 12 6 18-5 2-10-1-12-6z" fill={second} />
      </g>

      {/* Back hair */}
      {c.hairStyle === "long" && (
        <path d="M44 100c-6 50 0 92 18 100h76c18-8 24-50 18-100z" fill={coat} />
      )}
      {c.hairStyle === "twintail" && (
        <>
          <path d="M44 96c-24 18-26 60-14 84 14-8 22-40 24-84z" fill={coat} />
          <path d="M156 96c24 18 26 60 14 84-14-8-22-40-24-84z" fill={coat} />
        </>
      )}

      {/* Body (outfit) */}
      <path d="M58 232c0-40 18-66 42-66s42 26 42 66z" fill={outfit} />
      <path d="M86 168c4 10 10 14 14 14s10-4 14-14c-8-3-20-3-28 0z" fill={SKIN} />
      <circle cx="100" cy="196" r="4" fill="#fff" opacity="0.85" />

      {/* Cat ears */}
      <path d="M52 70 60 22 98 54z" fill={coat} />
      <path d="M148 70 140 22 102 54z" fill={coat} />
      <path d="M62 60 66 36 86 54z" fill="#f7c6b8" />
      <path d="M138 60 134 36 114 54z" fill="#f7c6b8" />

      {/* Face */}
      <ellipse cx="100" cy="104" rx="52" ry="50" fill={SKIN} />

      {/* Coat pattern */}
      {c.pattern === "bicolor" && (
        <path d="M100 54c20 0 38 14 46 30-18-4-34-14-46-30z" fill={second} />
      )}
      {c.pattern === "calico" && (
        <>
          <circle cx="70" cy="76" r="12" fill="#e2a15e" opacity="0.9" />
          <circle cx="132" cy="80" r="10" fill="#4b3a33" opacity="0.85" />
        </>
      )}
      {c.pattern === "pointed" && (
        <ellipse cx="100" cy="116" rx="18" ry="14" fill={coat} opacity="0.25" />
      )}

      {/* Bangs (hairstyle) */}
      <path
        d={
          c.hairStyle === "short"
            ? "M48 100C46 56 74 40 100 40s54 16 52 60c-10-18-28-30-52-30S58 82 48 100z"
            : "M44 112C40 54 70 36 100 36s60 18 56 76c-4-20-12-30-20-38-14 10-34 14-54 8-12 8-20 20-24 30z"
        }
        fill={coat}
      />
      {(c.hairStyle === "bob" || c.hairStyle === "twintail") && (
        <>
          <path d="M44 100c-2 22 0 38 8 48 4-14 4-32 2-48z" fill={coat} />
          <path d="M156 100c2 22 0 38-8 48-4-14-4-32-2-48z" fill={coat} />
        </>
      )}
      {c.hairStyle === "twintail" && (
        <>
          <circle cx="50" cy="84" r="6" fill={outfit} />
          <circle cx="150" cy="84" r="6" fill={outfit} />
        </>
      )}

      {/* Tabby stripes (drawn over the bangs) */}
      {c.pattern === "tabby" && (
        <g stroke={second} strokeWidth="4" strokeLinecap="round" opacity="0.85">
          <path d="M92 46v10M100 44v12M108 46v10" />
        </g>
      )}

      {/* Accessories (unlocked by bond level) */}
      {accessory === "ribbon" && (
        <g transform="translate(138 52)">
          <path d="M0 0-16-10v20z" fill="#e8806a" />
          <path d="M0 0 16-10v20z" fill="#e8806a" />
          <circle r="5" fill="#f4a28c" />
        </g>
      )}
      {accessory === "bell" && (
        <g>
          <path d="M80 164Q100 178 120 164" fill="none" stroke="#e8806a" strokeWidth="6" strokeLinecap="round" />
          <circle cx="100" cy="176" r="6" fill="#f7d98b" stroke="#d9b45a" strokeWidth="1.5" />
          <path d="M97 177h6" stroke="#d9b45a" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      )}
      {accessory === "flower" && (
        <g>
          {[
            [66, 58, "#f4a28c"],
            [82, 46, "#f7d98b"],
            [100, 41, "#ffffff"],
            [118, 46, "#f7d98b"],
            [134, 58, "#f4a28c"],
          ].map(([x, y, color], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              {[0, 72, 144, 216, 288].map((a) => (
                <circle key={a} cx="0" cy="-4.5" r="3.4" fill={color as string} transform={`rotate(${a})`} />
              ))}
              <circle r="2.2" fill="#e8a838" />
            </g>
          ))}
        </g>
      )}

      {/* Eyes */}
      <g>
        <ellipse cx="78" cy="108" rx="9" ry="11" fill={eye} />
        <ellipse cx="122" cy="108" rx="9" ry="11" fill={eye} />
        <ellipse cx="78" cy="108" rx="4" ry="9" fill={INK} />
        <ellipse cx="122" cy="108" rx="4" ry="9" fill={INK} />
        <circle cx="81" cy="104" r="2.6" fill="#fff" />
        <circle cx="125" cy="104" r="2.6" fill="#fff" />
      </g>

      {/* Cheeks, nose, mouth */}
      <ellipse cx="64" cy="124" rx="8" ry="5" fill="#f7a9a0" opacity="0.5" />
      <ellipse cx="136" cy="124" rx="8" ry="5" fill="#f7a9a0" opacity="0.5" />
      <path d="M96 122h8l-4 5z" fill="#e8806a" />
      <path
        d="M100 127c-1 6-8 8-12 4M100 127c1 6 8 8 12 4"
        fill="none"
        stroke={INK}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
