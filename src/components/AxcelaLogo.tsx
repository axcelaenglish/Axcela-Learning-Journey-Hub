import React from 'react';

interface AxcelaLogoProps {
  variant?: 'dark' | 'white' | 'light';
  height?: number;
  className?: string;
}

export const AxcelaLogo: React.FC<AxcelaLogoProps> = ({
  variant = 'dark',
  height = 36,
  className = '',
}) => {
  const isWhite = variant === 'white';
  const logoSrc = isWhite ? '/axcela-logo-white.svg' : '/axcela-logo.svg';

  const img = (
    <img
      src={logoSrc}
      alt="Axcela Vietnam - Confidence for Life"
      style={{ height: `${height}px`, width: 'auto' }}
      className={`block object-contain select-none ${isWhite ? 'drop-shadow-xs' : ''}`}
    />
  );

  if (variant === 'light') {
    return (
      <span className={`inline-flex items-center rounded-lg bg-white px-2.5 py-1 shadow-xs ${className}`}>
        <img
          src="/axcela-logo.svg"
          alt="Axcela Vietnam"
          style={{ height: `${height}px`, width: 'auto' }}
          className="block object-contain select-none"
        />
      </span>
    );
  }

  return <span className={`inline-flex items-center ${className}`}>{img}</span>;
};
