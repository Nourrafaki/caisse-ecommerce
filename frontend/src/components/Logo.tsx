import Image from "next/image";

import logoMark from "../../public/images/logo-mark.png";
import logoNav from "../../public/images/logo-nav.png";

type Props = {
  size?: number;
  /** Sur fond sombre, un liseré clair détache le carré noir du logo. */
  onDark?: boolean;
  /** Version détourée (fond transparent) utilisée dans la barre de navigation. */
  transparent?: boolean;
  className?: string;
};

/**
 * Logo officiel affiché tel quel, sans déformation.
 * - logo-mark.png : recadrage carré de public/images/logo.jpeg (fond noir).
 * - logo-nav.png : recadrage carré de logo-nav-source.png (fond transparent).
 */
export function Logo({ size = 40, onDark = false, transparent = false, className = "" }: Props) {
  if (transparent) {
    return <Image src={logoNav} alt="" width={size} height={size} className={`shrink-0 ${className}`} />;
  }
  return (
    <Image
      src={logoMark}
      alt=""
      width={size}
      height={size}
      className={`shrink-0 rounded-lg ${onDark ? "ring-1 ring-white/20" : ""} ${className}`}
    />
  );
}
