import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getApiUrl } from '../src/lib/api';
import { logger } from '../utils/logger';

interface Branding {
  organization_id: string;
  platform_name: string;
  primary_color: string;
  secondary_color: string;
  logo_url?: string;
  favicon_url?: string;
}

interface BrandingContextType {
  branding: Branding | null;
  loading: boolean;
}

const BrandingContext = createContext<BrandingContextType>({
  branding: null,
  loading: true,
});

function isSafeHexColor(value?: string | null): value is string {
  return Boolean(value && /^#[0-9a-fA-F]{6}$/.test(value.trim()));
}

export const BrandingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [branding, setBranding] = useState<Branding | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBranding = async () => {
      try {
        const domain = window.location.hostname;
        const response = await fetch(getApiUrl(`/api/public/branding?domain=${encodeURIComponent(domain)}`));
        const data = await response.json();

        if (data.success && data.branding) {
          setBranding(data.branding);
          const isPlatformRoute =
            window.location.pathname.startsWith('/platform') ||
            window.location.pathname.startsWith('/megaadmin');

          // Mega Admin ALWAYS preserves institutional WooMobzy branding
          if (!isPlatformRoute) {
            const root = document.documentElement;
            if (isSafeHexColor(data.branding.primary_color)) {
              root.style.setProperty('--brand-primary', data.branding.primary_color);
              root.style.setProperty('--color-primary', data.branding.primary_color);
            }
            if (data.branding.favicon_url) {
              let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
              if (!link) {
                link = document.createElement('link');
                link.rel = 'icon';
                document.getElementsByTagName('head')[0].appendChild(link);
              }
              link.href = data.branding.favicon_url;
            }
            if (data.branding.platform_name) {
              document.title = data.branding.platform_name;
            }
          }
        }
      } catch (err) {
        logger.error('Error fetching branding:', err);
      } finally {
        setLoading(false);
      }
    };

    void fetchBranding();
  }, []);

  return (
    <BrandingContext.Provider value={{ branding, loading }}>
      {children}
    </BrandingContext.Provider>
  );
};

export const useBranding = () => useContext(BrandingContext);
