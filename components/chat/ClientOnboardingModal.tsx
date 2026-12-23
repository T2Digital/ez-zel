import React from 'react';
import { VisitorIntelligenceOnboarding } from './VisitorIntelligenceOnboarding';

interface ClientOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialBusinessName?: string;
  initialCategory?: string;
  isMasterAdmin?: boolean;
  onSuccess?: (tenant: any) => void;
  onBrandProvisioned?: (tenant: any) => void;
}

export const UNIFIED_PLAN_TIERS = [
  { amount: 6000, label: 'باقة النمو — 3 منصات (6,000 ج)' },
  { amount: 20000, label: 'باقة التوسع — 5 منصات + .com (20,000 ج)' },
  { amount: 50000, label: 'باقة السيادة — 8 منصات + .com (50,000 ج)' },
];

export function createOnboardingAbortController() {
  return new AbortController();
}

export const ClientOnboardingModal: React.FC<ClientOnboardingModalProps> = ({
  isOpen,
  onClose,
  initialBusinessName = '',
  initialCategory = 'products_erp',
  isMasterAdmin = false,
  onSuccess,
  onBrandProvisioned,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md font-['Cairo']"
      dir="rtl"
    >
      <div className="w-full max-w-2xl relative">
        <VisitorIntelligenceOnboarding
          variant="modal"
          isMasterAdmin={isMasterAdmin}
          initialBusinessName={initialBusinessName}
          initialTemplateId={initialCategory}
          onClose={onClose}
          onBrandProvisioned={onBrandProvisioned}
          onComplete={(createdBrand) => {
            onSuccess?.(createdBrand);
            onClose();
          }}
        />
        <div className="mt-2 text-center text-[10px] text-white/50">
          {UNIFIED_PLAN_TIERS[0].label} • تجربة مجانية 7 أيام (0 ج.م اليوم) بدون رسوم خفية
        </div>
      </div>
    </div>
  );
};
