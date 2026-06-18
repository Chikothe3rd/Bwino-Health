import React from 'react';

interface LogoProps {
  size?: number;
}

export function Logo({ size = 32 }: LogoProps) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={size} 
      height={size} 
      viewBox="0 0 32 32" 
      fill="none"
      style={{ flexShrink: 0 }}
    >
      {/* Top Left (Blue) */}
      <rect x="2" y="2" width="13" height="13" rx="2" fill="#00a4ef"/>
      {/* Top Right (Green) */}
      <rect x="17" y="2" width="13" height="13" rx="2" fill="#7fba00"/>
      {/* Bottom Left (Teal/Dark Blue) */}
      <rect x="2" y="17" width="13" height="13" rx="2" fill="#005ba1"/>
      {/* Bottom Right (Lighter Green) */}
      <rect x="17" y="17" width="13" height="13" rx="2" fill="#16a34a"/>
      
      {/* Subtle Medical Cross Overlay */}
      <path d="M14 6h4v20h-4z" fill="#ffffff" opacity="0.1"/>
      <path d="M6 14h20v4H6z" fill="#ffffff" opacity="0.1"/>
    </svg>
  );
}

export default Logo;
