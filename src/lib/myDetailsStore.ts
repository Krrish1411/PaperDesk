export interface SavedClient {
  id: string;
  name: string;
  address: string;
  gstin: string;
  email: string;
}

export interface MyBusinessDetails {
  businessName: string;
  gstin: string;
  address: string;
  email: string;
  phone: string;
  bankUpiText: string;
  logoDataUrl: string;
  signatureDataUrl: string;
  defaultCurrency: '₹' | '$' | '€' | '£' | 'AED ';
  defaultGstPct: number;
  clients: SavedClient[];
}

export const MY_DETAILS_KEY = 'paperdesk_my_details_v1';

export const DEFAULT_MY_DETAILS: MyBusinessDetails = {
  businessName: '',
  gstin: '',
  address: '',
  email: '',
  phone: '',
  bankUpiText: '',
  logoDataUrl: '',
  signatureDataUrl: '',
  defaultCurrency: '₹',
  defaultGstPct: 18,
  clients: [],
};

export function loadMyDetails(): MyBusinessDetails {
  try {
    const raw = localStorage.getItem(MY_DETAILS_KEY);
    if (!raw) return DEFAULT_MY_DETAILS;
    const parsed = JSON.parse(raw) as Partial<MyBusinessDetails>;
    return {
      ...DEFAULT_MY_DETAILS,
      ...parsed,
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
    };
  } catch {
    return DEFAULT_MY_DETAILS;
  }
}

export function saveMyDetails(details: MyBusinessDetails): void {
  try {
    localStorage.setItem(MY_DETAILS_KEY, JSON.stringify(details));
  } catch {
    // ignore storage quota errors
  }
}
