import React from 'react';
import WooTechLogo from './WooTechLogo';

const FullScreenSpinner: React.FC = () => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] px-4">
    <WooTechLogo variant="light" subtitle="crm" size="md" />
    <div className="mt-6 flex items-center gap-2.5 text-sm font-medium text-[#64748B]">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#E2E8F0] border-t-[#FF6A00]" />
      <span>Carregando ambiente...</span>
    </div>
  </div>
);

export default FullScreenSpinner;
