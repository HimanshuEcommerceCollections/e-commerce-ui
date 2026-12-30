import { BRAND_NAME } from "./dayloraData";

/** Header and footer lockup: the cart mark with the store name on two lines (homepage redesign). */
export function StoreLogo() {
  const [first, ...rest] = BRAND_NAME.split(" ");
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- 10 KB static asset, already optimised */}
      <img src="/home/logo.webp" alt="" width={260} height={147} decoding="async" />
      <span>
        {first}
        <br />
        {rest.join(" ")}
      </span>
    </>
  );
}
