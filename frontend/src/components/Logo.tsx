import Image from "next/image";

import logoMark from "../../public/images/logo-mark.png";

type Props = {
  size?: number;
  /** Sur fond sombre, un liseré clair détache le carré noir du logo. */
  onDark?: boolean;
  className?: string;
};

/**
 * Logo officiel affiché tel quel (fond noir d'origine). logo-mark.png est un
 * simple recadrage carré de public/images/logo.jpeg, sans déformation.
 */
export function Logo({ size = 40, onDark = false, className = "" }: Props) {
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
