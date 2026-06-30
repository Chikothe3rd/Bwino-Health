import React from 'react';

interface LogoProps {
  size?: number;
  className?: string;
}

export function Logo({ size = 32, className = '' }: LogoProps) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={size} 
      height={size} 
      viewBox="0 0 32 32" 
      fill="none"
      className={`logo-svg-component ${className}`}
      style={{ flexShrink: 0, transition: 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}
    >
      <defs>
        <linearGradient id="blueGrad" x1="2" y1="2" x2="15" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00bbf9" />
          <stop offset="100%" stopColor="#007f5f" />
        </linearGradient>
        <linearGradient id="greenGrad" x1="17" y1="2" x2="30" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#70e000" />
          <stop offset="100%" stopColor="#38b000" />
        </linearGradient>
        <linearGradient id="darkBlueGrad" x1="2" y1="17" x2="15" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0072ff" />
          <stop offset="100%" stopColor="#00c6ff" />
        </linearGradient>
        <linearGradient id="accentGreenGrad" x1="17" y1="17" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16a34a" />
          <stop offset="100%" stopColor="#15803d" />
        </linearGradient>
      </defs>

      {/* Top Left */}
      <rect x="2" y="2" width="13" height="13" rx="3.5" fill="url(#blueGrad)" />
      {/* Top Right */}
      <rect x="17" y="2" width="13" height="13" rx="3.5" fill="url(#greenGrad)" />
      {/* Bottom Left */}
      <rect x="2" y="17" width="13" height="13" rx="3.5" fill="url(#darkBlueGrad)" />
      {/* Bottom Right */}
      <rect x="17" y="17" width="13" height="13" rx="3.5" fill="url(#accentGreenGrad)" />
      
      {/* Premium Medical Cross Overlay */}
      <path d="M14 5.5h4v21h-4z" fill="#ffffff" opacity="0.25" />
      <path d="M5.5 14h21v4h-21z" fill="#ffffff" opacity="0.25" />
    </svg>
  );
}

export default Logo;
