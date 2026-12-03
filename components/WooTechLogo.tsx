import React from 'react';

interface WooTechLogoProps {
  variant?: 'light' | 'dark';
  subtitle?: 'crm-erp' | 'crm' | 'none';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showText?: boolean;
  customName?: string;
  customLogoUrl?: string;
}

/**
 * Institutional WooMobzy Brand Mark.
 * Preserves the exported `WooTechLogo` symbol for backward compatibility across modules.
 */
export const WooTechLogo: React.FC<WooTechLogoProps> = ({
  variant = 'light',
  subtitle = 'crm',
  size = 'md',
  className = '',
  showText = true,
  customName,
  customLogoUrl,
}) => {
  const isDark = variant === 'dark';

  const iconSizes = {
    sm: 'w-8 h-8',
    md: 'w-9 h-9',
    lg: 'w-11 h-11',
  };

  const textSizes = {
    sm: 'text-[15px]',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  const subSizes = {
    sm: 'text-[9px] tracking-[0.12em]',
    md: 'text-[10px] tracking-[0.14em]',
    lg: 'text-[11px] tracking-[0.16em]',
  };

  const brandName = customName?.trim() || 'WooMobzy';

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      {customLogoUrl ? (
        <img
          src={customLogoUrl}
          alt={brandName}
          className={`${iconSizes[size]} rounded-lg object-contain shrink-0`}
        />
      ) : (
        <div
          className={`flex items-center justify-center rounded-lg border border-[#FED7AA] bg-[#FFF3E8] shrink-0 ${iconSizes[size]}`}
        >
          <span
            className={`font-extrabold leading-none text-[#FF6A00] ${
              size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg'
            }`}
          >
            W
          </span>
        </div>
      )}

      {showText && (
        <div className="flex flex-col justify-center leading-tight min-w-0">
          <span
            className={`font-bold tracking-tight truncate ${textSizes[size]} ${
              isDark ? 'text-white' : 'text-[#0F172A]'
            }`}
          >
            {brandName}
          </span>
          {subtitle !== 'none' && (
            <span
              className={`font-medium uppercase text-[#64748B] mt-0.5 truncate ${subSizes[size]}`}
            >
              GESTÃO IMOBILIÁRIA
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default WooTechLogo;
