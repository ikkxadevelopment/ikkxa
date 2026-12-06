import React from "react";

// The Saudi riyal sign, drawn inline (like components/Dirham).
//
// It used to be the single glyph of an icon font (public/fonts/icomoon) with
// `font-display: block`, so every price lost its currency sign until that font
// had downloaded. The path below is that same glyph; the transform turns the
// font's y-up coordinates (ascent 960 of a 1024 em) into SVG's, and the size
// and baseline offset match the glyph's box, so prices look exactly as before.
const Riyal = ({ color = "currentColor", label = "SAR", ...props }) => {
  return (
    <svg
      viewBox="0 0 916 1024"
      width="0.8945em"
      height="1em"
      fill={color}
      role="img"
      aria-label={label}
      style={{ display: "inline-block", verticalAlign: "-0.0625em" }}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path
        transform="translate(0 960) scale(1 -1)"
        d="M570.214 52.851v0c-16.35-36.253-27.157-75.594-31.297-116.851l345.99 73.549c16.35 36.245 27.149 75.594 31.297 116.851l-345.99-73.549zM884.906 229.893c16.35 36.245 27.157 75.594 31.297 116.851l-269.515-57.321v110.193l238.21 50.622c16.35 36.245 27.157 75.594 31.297 116.851l-269.515-57.272v396.286c-41.298-23.188-77.974-54.053-107.788-90.461v-328.744l-107.788-22.911v496.013c-41.298-23.18-77.974-54.053-107.788-90.461v-428.455l-241.177-51.249c-16.35-36.245-27.165-75.594-31.314-116.851l272.49 57.908v-138.768l-292.027-62.057c-16.35-36.245-27.157-75.594-31.297-116.851l305.67 64.958c24.883 5.175 46.269 19.887 60.174 40.132l56.058 83.125c5.819 8.599 9.21 18.966 9.21 30.132v122.239l107.788 22.911v-220.385l346.006 73.581z"
      />
    </svg>
  );
};

export default Riyal;
