import { SiteSettings } from './types';
import { COMMERCIAL_PRODUCT_NAME } from './utils/branding';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  agencyName: COMMERCIAL_PRODUCT_NAME,
  templateId: 'modern',
  primaryColor: '#FF6A00',
  secondaryColor: '#0F172A',
  logoUrl: '',
  logoHeight: 80,
  contactPhone: '(11) 99999-9999',
  contactEmail: 'contato@imobiliaria.com',
  socialLinks: {
    instagram: '',
    facebook: '',
    whatsapp: '',
  },
  footerText: 'Sua imobiliária de confiança no mercado.',
  urbanSubtype: 'imobiliaria',
};
