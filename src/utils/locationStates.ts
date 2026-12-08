export const INDIAN_STATES: readonly string[] = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export const INDIAN_UNION_TERRITORIES: readonly string[] = [
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const;

export const ALL_INDIA_REGIONS: readonly string[] = [
  ...INDIAN_STATES,
  ...INDIAN_UNION_TERRITORIES,
];

export const REMOTE_STATE_LABEL = 'Remote (All India)';
export const GLOBAL_REMOTE_LABEL = 'Remote (Worldwide / APAC)';

const CITY_TO_STATE: Record<string, string> = {
  // Andhra Pradesh
  visakhapatnam: 'Andhra Pradesh',
  vizag: 'Andhra Pradesh',
  vijayawada: 'Andhra Pradesh',
  tirupati: 'Andhra Pradesh',
  guntur: 'Andhra Pradesh',
  amaravati: 'Andhra Pradesh',
  // Arunachal Pradesh
  itanagar: 'Arunachal Pradesh',
  // Assam
  guwahati: 'Assam',
  dibrugarh: 'Assam',
  silchar: 'Assam',
  // Bihar
  patna: 'Bihar',
  gaya: 'Bihar',
  muzaffarpur: 'Bihar',
  // Chhattisgarh
  raipur: 'Chhattisgarh',
  bhilai: 'Chhattisgarh',
  bilaspur: 'Chhattisgarh',
  // Goa
  panaji: 'Goa',
  margao: 'Goa',
  goa: 'Goa',
  // Gujarat
  ahmedabad: 'Gujarat',
  surat: 'Gujarat',
  vadodara: 'Gujarat',
  gandhinagar: 'Gujarat',
  rajkot: 'Gujarat',
  // Haryana
  gurgaon: 'Haryana',
  gurugram: 'Haryana',
  faridabad: 'Haryana',
  panchkula: 'Haryana',
  panipat: 'Haryana',
  hisar: 'Haryana',
  // Himachal Pradesh
  shimla: 'Himachal Pradesh',
  dharamshala: 'Himachal Pradesh',
  solan: 'Himachal Pradesh',
  // Jharkhand
  ranchi: 'Jharkhand',
  jamshedpur: 'Jharkhand',
  dhanbad: 'Jharkhand',
  // Karnataka
  bengaluru: 'Karnataka',
  bangalore: 'Karnataka',
  mysuru: 'Karnataka',
  mysore: 'Karnataka',
  mangaluru: 'Karnataka',
  mangalore: 'Karnataka',
  hubli: 'Karnataka',
  // Kerala
  kochi: 'Kerala',
  cochin: 'Kerala',
  trivandrum: 'Kerala',
  thiruvananthapuram: 'Kerala',
  kozhikode: 'Kerala',
  // Madhya Pradesh
  indore: 'Madhya Pradesh',
  bhopal: 'Madhya Pradesh',
  gwalior: 'Madhya Pradesh',
  jabalpur: 'Madhya Pradesh',
  // Maharashtra
  mumbai: 'Maharashtra',
  pune: 'Maharashtra',
  nagpur: 'Maharashtra',
  thane: 'Maharashtra',
  'navi mumbai': 'Maharashtra',
  nashik: 'Maharashtra',
  aurangabad: 'Maharashtra',
  // Manipur
  imphal: 'Manipur',
  // Meghalaya
  shillong: 'Meghalaya',
  // Mizoram
  aizawl: 'Mizoram',
  // Nagaland
  kohima: 'Nagaland',
  dimapur: 'Nagaland',
  // Odisha
  bhubaneswar: 'Odisha',
  cuttack: 'Odisha',
  rourkela: 'Odisha',
  // Punjab
  mohali: 'Punjab',
  ludhiana: 'Punjab',
  amritsar: 'Punjab',
  jalandhar: 'Punjab',
  patiala: 'Punjab',
  // Rajasthan
  jaipur: 'Rajasthan',
  udaipur: 'Rajasthan',
  jodhpur: 'Rajasthan',
  kota: 'Rajasthan',
  // Sikkim
  gangtok: 'Sikkim',
  // Tamil Nadu
  chennai: 'Tamil Nadu',
  coimbatore: 'Tamil Nadu',
  madurai: 'Tamil Nadu',
  tiruchirappalli: 'Tamil Nadu',
  trichy: 'Tamil Nadu',
  salem: 'Tamil Nadu',
  // Telangana
  hyderabad: 'Telangana',
  warangal: 'Telangana',
  secunderabad: 'Telangana',
  // Tripura
  agartala: 'Tripura',
  // Uttar Pradesh
  noida: 'Uttar Pradesh',
  'greater noida': 'Uttar Pradesh',
  lucknow: 'Uttar Pradesh',
  kanpur: 'Uttar Pradesh',
  ghaziabad: 'Uttar Pradesh',
  varanasi: 'Uttar Pradesh',
  agra: 'Uttar Pradesh',
  prayagraj: 'Uttar Pradesh',
  // Uttarakhand
  dehradun: 'Uttarakhand',
  haridwar: 'Uttarakhand',
  roorkee: 'Uttarakhand',
  haldwani: 'Uttarakhand',
  nainital: 'Uttarakhand',
  // West Bengal
  kolkata: 'West Bengal',
  howrah: 'West Bengal',
  durgapur: 'West Bengal',
  siliguri: 'West Bengal',
  // Union Territories
  'port blair': 'Andaman and Nicobar Islands',
  chandigarh: 'Chandigarh',
  daman: 'Dadra and Nagar Haveli and Daman and Diu',
  diu: 'Dadra and Nagar Haveli and Daman and Diu',
  silvassa: 'Dadra and Nagar Haveli and Daman and Diu',
  delhi: 'Delhi',
  'new delhi': 'Delhi',
  'delhi ncr': 'Delhi',
  ncr: 'Delhi',
  srinagar: 'Jammu and Kashmir',
  jammu: 'Jammu and Kashmir',
  leh: 'Ladakh',
  kargil: 'Ladakh',
  kavaratti: 'Lakshadweep',
  puducherry: 'Puducherry',
  pondicherry: 'Puducherry',
};

const STATE_NAME_LOWER_MAP = new Map<string, string>(
  ALL_INDIA_REGIONS.map((name) => [name.toLowerCase(), name])
);

export function extractStateFromLocation(location: string): string {
  const clean = (location || '').trim();
  if (!clean) return 'Other';
  const lower = clean.toLowerCase();

  if (/\b(worldwide|anywhere|global|apac|asia)\b/i.test(lower) && !lower.includes('india')) {
    return GLOBAL_REMOTE_LABEL;
  }
  if (/^(remote|work from home|wfh)\b/i.test(lower)) {
    return REMOTE_STATE_LABEL;
  }

  // Exact or substring match against all 28 States + 8 Union Territories
  for (const [key, canonical] of STATE_NAME_LOWER_MAP.entries()) {
    if (lower === key || lower.includes(key)) {
      return canonical;
    }
  }

  if (clean.includes(',')) {
    const parts = clean
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    for (const part of parts) {
      const pLower = part.toLowerCase();
      if (STATE_NAME_LOWER_MAP.has(pLower)) {
        return STATE_NAME_LOWER_MAP.get(pLower)!;
      }
      if (CITY_TO_STATE[pLower]) {
        return CITY_TO_STATE[pLower];
      }
    }
    const tail = parts[parts.length - 1];
    if (tail && !/^india$/i.test(tail)) {
      if (/^ncr$/i.test(tail) || /^delhi\s*ncr$/i.test(tail)) return 'Delhi';
      return tail;
    }
  }

  if (CITY_TO_STATE[lower]) return CITY_TO_STATE[lower];
  for (const [city, state] of Object.entries(CITY_TO_STATE)) {
    if (lower.includes(city)) return state;
  }

  if (lower.includes('india')) {
    return REMOTE_STATE_LABEL;
  }

  return clean;
}

export function isRemoteLocation(location: string, workMode?: string): boolean {
  const lower = (location || '').trim().toLowerCase();
  return (
    /^(remote|work from home|wfh)\b/.test(lower) ||
    /\b(worldwide|anywhere|remote)\b/.test(lower) ||
    workMode === 'Remote'
  );
}
