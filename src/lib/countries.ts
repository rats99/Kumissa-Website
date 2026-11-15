import type { ShippingZone } from "@/db/schema";

/** ISO 3166-1 alpha-2 → name, grouped by the shipping zone they fall into. */
const ZONES: Record<Exclude<ShippingZone, "pickup">, string> = {
  ghana: "GH:Ghana",
  west_africa:
    "BJ:Benin|BF:Burkina Faso|CV:Cabo Verde|CI:Côte d’Ivoire|GM:Gambia|GN:Guinea|GW:Guinea-Bissau|LR:Liberia|ML:Mali|NE:Niger|NG:Nigeria|SN:Senegal|SL:Sierra Leone|TG:Togo",
  africa:
    "DZ:Algeria|AO:Angola|BW:Botswana|BI:Burundi|CM:Cameroon|CF:Central African Republic|TD:Chad|KM:Comoros|CG:Congo|CD:DR Congo|DJ:Djibouti|EG:Egypt|GQ:Equatorial Guinea|ER:Eritrea|SZ:Eswatini|ET:Ethiopia|GA:Gabon|KE:Kenya|LS:Lesotho|LY:Libya|MG:Madagascar|MW:Malawi|MR:Mauritania|MU:Mauritius|MA:Morocco|MZ:Mozambique|NA:Namibia|RW:Rwanda|ST:São Tomé and Príncipe|SC:Seychelles|SO:Somalia|ZA:South Africa|SS:South Sudan|SD:Sudan|TZ:Tanzania|TN:Tunisia|UG:Uganda|ZM:Zambia|ZW:Zimbabwe",
  europe:
    "AL:Albania|AD:Andorra|AT:Austria|BE:Belgium|BA:Bosnia and Herzegovina|BG:Bulgaria|HR:Croatia|CY:Cyprus|CZ:Czechia|DK:Denmark|EE:Estonia|FI:Finland|FR:France|DE:Germany|GR:Greece|HU:Hungary|IS:Iceland|IE:Ireland|IT:Italy|LV:Latvia|LI:Liechtenstein|LT:Lithuania|LU:Luxembourg|MT:Malta|MD:Moldova|MC:Monaco|ME:Montenegro|NL:Netherlands|MK:North Macedonia|NO:Norway|PL:Poland|PT:Portugal|RO:Romania|RS:Serbia|SK:Slovakia|SI:Slovenia|ES:Spain|SE:Sweden|CH:Switzerland|UA:Ukraine|GB:United Kingdom",
  north_america: "CA:Canada|US:United States",
  rest_of_world:
    "AR:Argentina|AM:Armenia|AU:Australia|AZ:Azerbaijan|BS:Bahamas|BH:Bahrain|BD:Bangladesh|BB:Barbados|BZ:Belize|BM:Bermuda|BO:Bolivia|BR:Brazil|BN:Brunei|KH:Cambodia|KY:Cayman Islands|CL:Chile|CN:China|CO:Colombia|CR:Costa Rica|DO:Dominican Republic|EC:Ecuador|SV:El Salvador|FJ:Fiji|GE:Georgia|GD:Grenada|GT:Guatemala|GY:Guyana|HT:Haiti|HN:Honduras|HK:Hong Kong|IN:India|ID:Indonesia|IL:Israel|JM:Jamaica|JP:Japan|JO:Jordan|KZ:Kazakhstan|KW:Kuwait|LB:Lebanon|MO:Macao|MY:Malaysia|MV:Maldives|MX:Mexico|MN:Mongolia|NP:Nepal|NZ:New Zealand|NI:Nicaragua|OM:Oman|PK:Pakistan|PA:Panama|PY:Paraguay|PE:Peru|PH:Philippines|QA:Qatar|LC:Saint Lucia|SA:Saudi Arabia|SG:Singapore|KR:South Korea|LK:Sri Lanka|SR:Suriname|TW:Taiwan|TH:Thailand|TT:Trinidad and Tobago|TR:Türkiye|AE:United Arab Emirates|UY:Uruguay|UZ:Uzbekistan|VN:Vietnam",
};

export type Country = { code: string; name: string; zone: Exclude<ShippingZone, "pickup"> };

export const COUNTRIES: Country[] = (Object.entries(ZONES) as [Country["zone"], string][])
  .flatMap(([zone, list]) =>
    list.split("|").map((entry) => {
      const [code, name] = entry.split(":");
      return { code, name, zone };
    }),
  )
  .sort((a, b) => (a.code === "GH" ? -1 : b.code === "GH" ? 1 : a.name.localeCompare(b.name)));

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));

export function getCountry(code: string): Country | undefined {
  return BY_CODE.get(code);
}
export function countryName(code: string): string {
  return BY_CODE.get(code)?.name ?? code;
}

export const GHANA_REGIONS = [
  "Greater Accra", "Ashanti", "Western", "Central", "Eastern", "Volta", "Northern", "Upper East",
  "Upper West", "Bono", "Bono East", "Ahafo", "Western North", "Oti", "Savannah", "North East",
];
