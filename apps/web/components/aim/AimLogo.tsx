import classNames from "classnames";

/**
 * Annuity Gator logo (assets copied from the Annuity Evaluation 4.0 funnel, used as-is per the
 * brand commitment in apps/web/PRODUCT.md).
 *
 * - `auto` (default): dark-ink logo on the light theme, cream-ink logo on the dark theme. Both
 *   images are rendered and Tailwind's `dark:` variant shows one, so the right one paints on the
 *   first frame with no JS theme detection. Before this, the login always drew the dark-ink logo,
 *   which disappeared on the dark theme's near-black card.
 * - `light`: cream-ink logo only, for surfaces that are dark in BOTH themes (the olive sidebar).
 * - `dark`: dark-ink logo only, for surfaces that are light in both themes.
 * `mark` is the arrow "A" alone, for the collapsed sidebar.
 */
export function AimLogo({
  variant = "auto",
  mark = false,
  className,
}: {
  variant?: "auto" | "dark" | "light";
  mark?: boolean;
  className?: string;
}) {
  const base = mark ? "/aim/annuitygator-mark" : "/aim/annuitygator-logo";
  const size = mark ? { width: 80, height: 80 } : { width: 499, height: 86 };
  const sizeClass = mark ? "h-7 w-7" : "h-6 w-auto";

  if (variant !== "auto") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`${base}${variant === "light" ? "-light" : ""}.png`}
        alt="Annuity Gator"
        {...size}
        className={classNames(sizeClass, className)}
      />
    );
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${base}.png`}
        alt="Annuity Gator"
        {...size}
        className={classNames(sizeClass, className, "dark:hidden")}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${base}-light.png`}
        alt=""
        aria-hidden="true"
        {...size}
        className={classNames(sizeClass, className, "hidden dark:block")}
      />
    </>
  );
}
