// Public-domain national flag from FlagCDN. Falls back to a neutral chip when a
// team has no ISO code (e.g. a placeholder). England/Scotland use gb-eng/gb-sct.

import { flagUrl } from "@/data/teams";

export function Flag({
  iso2,
  name,
  size = 24,
}: {
  iso2: string | null;
  name: string;
  size?: number;
}) {
  if (!iso2) {
    return (
      <span
        className="inline-flex items-center justify-center rounded bg-elevated text-[9px] font-bold text-muted"
        style={{ width: size, height: Math.round(size * 0.7) }}
        title={name}
      >
        {name.slice(0, 3).toUpperCase()}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={flagUrl(iso2, "w40")}
      alt={`${name} flag`}
      width={size}
      height={Math.round(size * 0.7)}
      className="rounded-sm object-cover shadow-sm ring-1 ring-black/30"
      style={{ width: size, height: Math.round(size * 0.7) }}
      loading="lazy"
    />
  );
}
