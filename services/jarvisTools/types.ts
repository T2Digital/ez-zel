import type { GoogleGenAI } from "@google/genai";

export interface JarvisToolExecutionContext {
  callName: string;
  args: Record<string, any>;
  persona: string;
  brandId: string;
  selectedBrandId: string;
  targetBrand: any;
  setTargetBrand: (nextBrand: any) => void;
  message: string;
  trimmedMsg: string;
  isBrandConfirmed: boolean;
  unifiedBrands: any[];
  ezzelClients: any[];
  ai: GoogleGenAI;
  modelCascade: string[];
  withModelTimeout: <T>(p: Promise<T>, ms?: number) => Promise<T>;
  resolveBrandDynamically: (queryOrId: string | undefined, messageText: string, unifiedBrands: any[]) => any;
  resolveRealStudioClinicFromList: (
    liveList: any[],
    brandId?: string,
    targetBrand?: any,
    message?: string,
    explicitArg?: string
  ) => { clinicId: string; matchedBrand: any };
  isRawPromptSentenceNotBrandName: (raw: string | undefined) => boolean;
  extractCleanProposedBrandName: (msg: string, explicitName?: string) => string;
  buildConfirmBrandCreationOutput: (opts: {
    brandName?: string;
    industry?: string;
    appTemplate?: string;
    isDropshipping?: boolean;
    phone?: string;
    resolvedBrandId?: string;
  }) => any;
}

export interface JarvisToolDispatchResult {
  handled: boolean;
  backendExecutionResult?: any;
  executedAction?: any;
  earlyReturnOutput?: any;
}
