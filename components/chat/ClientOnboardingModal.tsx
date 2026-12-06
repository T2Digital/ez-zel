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
  { amount: 5000, label: 'باقة النمو الذهبي (5,000 ج)' },
  { amount: 10000, label: 'باقة البرو (10,000 ج)' },
  { amount: 25000, label: 'باقة المؤسسات VIP (25,000 ج)' },
  { amount: 50000, label: 'الباقة السيادية (50,000 ج)' },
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
