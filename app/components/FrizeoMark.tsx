type FrizeoMarkProps = {
  className?: string;
  textClassName?: string;
};

/**
 * Official Frizeo mark plus the word. The image is decorative so a screen
 * reader announces "Frizeo" once, from the text.
 */
export default function FrizeoMark({
  className = "",
  textClassName = "",
}: FrizeoMarkProps) {
  return (
    <span className={`inline-flex items-center gap-2 min-w-0 ${className}`}>
      {/* Plain img keeps the mark off the image optimizer. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/frizeo-logo-120.png"
        alt=""
        width={28}
        height={28}
        aria-hidden="true"
        className="h-7 w-7 shrink-0"
      />
      <span className={textClassName}>Frizeo</span>
    </span>
  );
}
