"use client";

import * as React from "react";

/*
 * Spinner: a turning arc for work that runs right now, in the colour of the text around it.
 * Self-contained; MIT, amami-ui.
 */

export type SpinnerProps = Omit<React.ComponentProps<"svg">, "children"> & {
  /** Width and height in px */
  size?: number;
  /** Announced as a status. Leave it out when the text beside it already says what happens */
  label?: string;
};

export function Spinner({ size = 14, label, className, ...props }: SpinnerProps) {
  return (
    <>
      <style href="ami-spin-1" precedence="ami">{css}</style>
      <svg
        role={label ? "status" : undefined} aria-label={label} aria-hidden={label ? undefined : true}
        {...props} className={className ? `ami-spin ${className}` : "ami-spin"} width={size} height={size} viewBox="0 0 16 16"
      >
        <circle cx="8" cy="8" r="6.5" opacity="0.2" />
        <path d="M8 1.5A6.5 6.5 0 0 1 14.5 8" />
      </svg>
    </>
  );
}

const css = `
.ami-spin { display: inline-block; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; vertical-align: -0.15em; }
.ami-spin > path { transform-origin: 8px 8px; animation: ami-spin var(--ami-spin-speed, 750ms) linear infinite; }
@keyframes ami-spin { to { transform: rotate(360deg); } }
/* The one thing that keeps moving, slowly: it is the only sign that something still runs */
@media (prefers-reduced-motion: reduce) { .ami-spin.ami-spin > path { animation: ami-spin 2.4s linear infinite !important; } }
`;
