const CITY_TO_STATE: Record<string, string> = {
  bengaluru: 'Karnataka',
  bangalore: 'Karnataka',
  mysuru: 'Karnataka',
  mumbai: 'Maharashtra',
  pune: 'Maharashtra',
  nagpur: 'Maharashtra',
  thane: 'Maharashtra',
  'navi mumbai': 'Maharashtra',
  hyderabad: 'Telangana',
  warangal: 'Telangana',
  chennai: 'Tamil Nadu',
  coimbatore: 'Tamil Nadu',
  madurai: 'Tamil Nadu',
  delhi: 'Delhi',
  'new delhi': 'Delhi',
  gurgaon: 'Haryana',
  gurugram: 'Haryana',
  faridabad: 'Haryana',
  noida: 'Uttar Pradesh',
  'greater noida': 'Uttar Pradesh',
  lucknow: 'Uttar Pradesh',
  kanpur: 'Uttar Pradesh',
  ahmedabad: 'Gujarat',
  surat: 'Gujarat',
  vadodara: 'Gujarat',
  gandhinagar: 'Gujarat',
  kolkata: 'West Bengal',
  jaipur: 'Rajasthan',
  udaipur: 'Rajasthan',
  jodhpur: 'Rajasthan',
  kochi: 'Kerala',
  trivandrum: 'Kerala',
  thiruvananthapuram: 'Kerala',
  indore: 'Madhya Pradesh',
  bhopal: 'Madhya Pradesh',
  chandigarh: 'Punjab',
  mohali: 'Punjab',
  ludhiana: 'Punjab',
  bhubaneswar: 'Odisha',
  patna: 'Bihar',
  dehradun: 'Uttarakhand',
  guwahati: 'Assam',
  visakhapatnam: 'Andhra Pradesh',
  vijayawada: 'Andhra Pradesh',
  panaji: 'Goa',
  goa: 'Goa',
  ranchi: 'Jharkhand',
  raipur: 'Chhattisgarh',
  shimla: 'Himachal Pradesh',
};

export const REMOTE_STATE_LABEL = 'Remote (All India)';

export function extractStateFromLocation(location: string): string {
  const clean = (location || '').trim();
  if (!clean) return 'Other';
  if (/^remote\b/i.test(clean)) return REMOTE_STATE_LABEL;

  if (clean.includes(',')) {
    const parts = clean.split(',').map((p) => p.trim()).filter(Boolean);
    const tail = parts[parts.length - 1];
    if (tail && !/^india$/i.test(tail)) {
      if (/^ncr$/i.test(tail) || /^delhi\s*ncr$/i.test(tail)) return 'Delhi';
      return tail;
    }
    if (parts.length >= 2) {
      const mapped = CITY_TO_STATE[parts[0].toLowerCase()];
      if (mapped) return mapped;
      return parts[parts.length - 2];
    }
  }

  const lower = clean.toLowerCase();
  if (CITY_TO_STATE[lower]) return CITY_TO_STATE[lower];
  for (const [city, state] of Object.entries(CITY_TO_STATE)) {
    if (lower.includes(city)) return state;
  }

  return clean;
}

export function isRemoteLocation(location: string, workMode?: string): boolean {
  return /^remote\b/i.test((location || '').trim()) || workMode === 'Remote';
}
