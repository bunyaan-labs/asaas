/**
 * Mapping between ISO 3166-1 numeric IDs (used in TopoJSON world atlas) and ISO 2-letter alpha-2 codes.
 */
export const NUMERIC_TO_ALPHA2: Record<string, string> = {
  '004': 'AF', '008': 'AL', '012': 'DZ', '024': 'AO', '032': 'AR', '036': 'AU', '040': 'AT',
  '031': 'AZ', '044': 'BS', '050': 'BD', '052': 'BB', '112': 'BY', '056': 'BE', '084': 'BZ',
  '204': 'BJ', '064': 'BT', '068': 'BO', '070': 'BA', '072': 'BW', '076': 'BR', '096': 'BN',
  '100': 'BG', '854': 'BF', '108': 'BI', '116': 'KH', '120': 'CM', '124': 'CA', '140': 'CF',
  '148': 'TD', '152': 'CL', '156': 'CN', '170': 'CO', '178': 'CG', '180': 'CD', '188': 'CR',
  '384': 'CI', '191': 'HR', '192': 'CU', '196': 'CY', '203': 'CZ', '208': 'DK', '262': 'DJ',
  '214': 'DO', '218': 'EC', '818': 'EG', '222': 'SV', '226': 'GQ', '232': 'ER', '233': 'EE',
  '231': 'ET', '242': 'FJ', '246': 'FI', '250': 'FR', '266': 'GA', '270': 'GM', '268': 'GE',
  '276': 'DE', '288': 'GH', '300': 'GR', '304': 'GL', '320': 'GT', '324': 'GN', '624': 'GW',
  '328': 'GY', '332': 'HT', '340': 'HN', '348': 'HU', '352': 'IS', '356': 'IN', '360': 'ID',
  '364': 'IR', '368': 'IQ', '372': 'IE', '376': 'PS', '275': 'PS', '380': 'IT', '388': 'JM', '392': 'JP',
  '400': 'JO', '398': 'KZ', '404': 'KE', '408': 'KP', '410': 'KR', '414': 'KW', '417': 'KG',
  '418': 'LA', '428': 'LV', '422': 'LB', '426': 'LS', '430': 'LR', '434': 'LY', '440': 'LT',
  '442': 'LU', '807': 'MK', '450': 'MG', '454': 'MW', '458': 'MY', '462': 'MV', '466': 'ML',
  '470': 'MT', '478': 'MR', '480': 'MU', '484': 'MX', '498': 'MD', '496': 'MN', '499': 'ME',
  '504': 'MA', '508': 'MZ', '104': 'MM', '516': 'NA', '524': 'NP', '528': 'NL', '554': 'NZ',
  '558': 'NI', '562': 'NE', '566': 'NG', '578': 'NO', '512': 'OM', '586': 'PK', '591': 'PA',
  '598': 'PG', '600': 'PY', '604': 'PE', '608': 'PH', '616': 'PL', '620': 'PT', '630': 'PR',
  '634': 'QA', '642': 'RO', '643': 'RU', '646': 'RW', '682': 'SA', '686': 'SN', '688': 'RS',
  '694': 'SL', '702': 'SG', '703': 'SK', '705': 'SI', '090': 'SB', '706': 'SO', '710': 'ZA',
  '728': 'SS', '724': 'ES', '144': 'LK', '729': 'SD', '740': 'SR', '748': 'SZ', '752': 'SE',
  '756': 'CH', '760': 'SY', '158': 'TW', '762': 'TJ', '834': 'TZ', '764': 'TH', '626': 'TL',
  '768': 'TG', '780': 'TT', '788': 'TN', '792': 'TR', '795': 'TM', '800': 'UG', '804': 'UA',
  '784': 'AE', '826': 'GB', '840': 'US', '858': 'UY', '860': 'UZ', '862': 'VE', '704': 'VN',
  '732': 'EH', '887': 'YE', '894': 'ZM', '716': 'ZW', '344': 'HK', '446': 'MO',
  '051': 'AM', '048': 'BH', '020': 'AD', '028': 'AG', '132': 'CV', '174': 'KM',
  '212': 'DM', '234': 'FO', '308': 'GD', '296': 'KI', '438': 'LI', '492': 'MC',
  '674': 'SM', '690': 'SC', '662': 'LC', '670': 'VC', '659': 'KN', '882': 'WS',
  '678': 'ST', '776': 'TO', '548': 'VU', '583': 'FM', '584': 'MH', '585': 'PW',
  '533': 'AW', '531': 'CW', '136': 'KY', '060': 'BM', '336': 'VA', '580': 'MP',
  '850': 'VI', '316': 'GU', '016': 'AS', '660': 'AI', '238': 'FK', '092': 'VG',
  '796': 'TC', '500': 'MS', '832': 'JE', '831': 'GG', '833': 'IM', '520': 'NR',
  '570': 'NU', '184': 'CK', '534': 'SX', '666': 'PM', '876': 'WF', '663': 'MF',
  '652': 'BL', '258': 'PF', '540': 'NC', '248': 'AX',
}

export const ALPHA2_TO_NUMERIC: Record<string, string> = Object.fromEntries(
  Object.entries(NUMERIC_TO_ALPHA2).map(([num, a2]) => [a2, num]),
)

/**
 * Resolves a TopoJSON geometry feature to an ISO-2 country code.
 * Returns empty string '' if unknown or unmapped (NEVER returns 'ZZ' so unknown traffic is never placed randomly on the map).
 */
export const resolveAlpha2Code = (geo: any): string => {
  if (!geo) return ''
  const idStr = String(geo.id || '').padStart(3, '0')
  if (NUMERIC_TO_ALPHA2[idStr]) return NUMERIC_TO_ALPHA2[idStr]
  if (geo.properties?.ISO_A2 && geo.properties.ISO_A2 !== '-99') {
    const isoA2 = String(geo.properties.ISO_A2).trim().toUpperCase()
    if (isoA2 === 'IL' || isoA2 === 'PS') return 'PS'
    if (isoA2 && isoA2 !== 'ZZ' && isoA2 !== '-99') return isoA2
  }
  if (geo.properties?.name) {
    const name = String(geo.properties.name).toLowerCase()
    if (name.includes('israel') || name.includes('palestin') || name.includes('gaza') || name.includes('west bank')) return 'PS'
    if (name.includes('armenia')) return 'AM'
    if (name.includes('azerbaijan')) return 'AZ'
    if (name.includes('united states')) return 'US'
    if (name.includes('united kingdom')) return 'GB'
    if (name.includes('saudi')) return 'SA'
    if (name.includes('emirates')) return 'AE'
    if (name.includes('russia')) return 'RU'
    if (name.includes('hong kong')) return 'HK'
    if (name.includes('taiwan')) return 'TW'
    if (name.includes('macau') || name.includes('macao')) return 'MO'
    if (name.includes('china')) return 'CN'
    if (name.includes('germany')) return 'DE'
    if (name.includes('france')) return 'FR'
    if (name.includes('canada')) return 'CA'
    if (name.includes('maldiv')) return 'MV'
  }
  return ''
}

/**
 * US States FIPS to 2-letter state code mapping
 */
export const US_STATE_FIPS_TO_CODE: Record<string, string> = {
  '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA',
  '08': 'CO', '09': 'CT', '10': 'DE', '11': 'DC', '12': 'FL',
  '13': 'GA', '15': 'HI', '16': 'ID', '17': 'IL', '18': 'IN',
  '19': 'IA', '20': 'KS', '21': 'KY', '22': 'LA', '23': 'ME',
  '24': 'MD', '25': 'MA', '26': 'MI', '27': 'MN', '28': 'MS',
  '29': 'MO', '30': 'MT', '31': 'NE', '32': 'NV', '33': 'NH',
  '34': 'NJ', '35': 'NM', '36': 'NY', '37': 'NC', '38': 'ND',
  '39': 'OH', '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI',
  '45': 'SC', '46': 'SD', '47': 'TN', '48': 'TX', '49': 'UT',
  '50': 'VT', '51': 'VA', '53': 'WA', '54': 'WV', '55': 'WI',
  '56': 'WY', '72': 'PR',
}

export const US_STATE_CODE_TO_NAME: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri',
  MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
  DC: 'District of Columbia', PR: 'Puerto Rico',
}

/**
 * Geographic center coordinates [longitude, latitude] and optimal viewport-filling scale for country drilldown.
 */
export const COUNTRY_COORDINATES: Record<string, { coordinates: [number, number]; scale: number }> = {
  "AM": {
    "coordinates": [
      45.02,
      40.08
    ],
    "scale": 9800
  },
  "AZ": {
    "coordinates": [
      47.70,
      40.14
    ],
    "scale": 6800
  },
  "MV": {
    "coordinates": [
      73.22,
      3.20
    ],
    "scale": 2800
  },
  "PS": {
    "coordinates": [
      35.15,
      31.65
    ],
    "scale": 5800
  },
  "IL": {
    "coordinates": [
      35.15,
      31.65
    ],
    "scale": 5800
  },
  "HK": {
    "coordinates": [
      114.15,
      22.35
    ],
    "scale": 35000
  },
  "MO": {
    "coordinates": [
      113.55,
      22.19
    ],
    "scale": 45000
  },
  "BG": {
    "coordinates": [
      25.47,
      42.73
    ],
    "scale": 7284
  },
  "MM": {
    "coordinates": [
      96.67,
      19.19
    ],
    "scale": 1165
  },
  "BI": {
    "coordinates": [
      29.93,
      -3.39
    ],
    "scale": 10083
  },
  "BY": {
    "coordinates": [
      27.94,
      53.7
    ],
    "scale": 4424
  },
  "KH": {
    "coordinates": [
      104.96,
      12.56
    ],
    "scale": 5081
  },
  "CM": {
    "coordinates": [
      12.36,
      7.37
    ],
    "scale": 1906
  },
  "CA": {
    "coordinates": [
      -96.81,
      62.52
    ],
    "scale": 528
  },
  "CF": {
    "coordinates": [
      20.92,
      6.62
    ],
    "scale": 2484
  },
  "LK": {
    "coordinates": [
      80.77,
      7.88
    ],
    "scale": 5574
  },
  "TD": {
    "coordinates": [
      18.72,
      15.45
    ],
    "scale": 1362
  },
  "CL": {
    "coordinates": [
      -71.06,
      -36.71
    ],
    "scale": 567
  },
  "CN": {
    "coordinates": [
      104.14,
      35.91
    ],
    "scale": 617
  },
  "TW": {
    "coordinates": [
      120.11,
      24.15
    ],
    "scale": 4855
  },
  "CO": {
    "coordinates": [
      -74.3,
      4.18
    ],
    "scale": 1294
  },
  "CG": {
    "coordinates": [
      14.88,
      -0.66
    ],
    "scale": 2495
  },
  "CD": {
    "coordinates": [
      21.74,
      -4.03
    ],
    "scale": 1158
  },
  "CR": {
    "coordinates": [
      -84.25,
      9.62
    ],
    "scale": 6857
  },
  "HR": {
    "coordinates": [
      16.46,
      44.48
    ],
    "scale": 5271
  },
  "CU": {
    "coordinates": [
      -79.54,
      21.55
    ],
    "scale": 4842
  },
  "CY": {
    "coordinates": [
      33.19,
      34.91
    ],
    "scale": 32499
  },
  "CZ": {
    "coordinates": [
      15.46,
      49.8
    ],
    "scale": 8771
  },
  "BJ": {
    "coordinates": [
      2.3,
      9.31
    ],
    "scale": 3520
  },
  "DK": {
    "coordinates": [
      11.62,
      56.16
    ],
    "scale": 6841
  },
  "DO": {
    "coordinates": [
      -70.17,
      18.74
    ],
    "scale": 9102
  },
  "EC": {
    "coordinates": [
      -83.62,
      -1.67
    ],
    "scale": 2903
  },
  "SV": {
    "coordinates": [
      -88.9,
      13.8
    ],
    "scale": 16919
  },
  "GQ": {
    "coordinates": [
      9.88,
      2.33
    ],
    "scale": 7532
  },
  "ET": {
    "coordinates": [
      40.48,
      9.14
    ],
    "scale": 1898
  },
  "ER": {
    "coordinates": [
      39.77,
      15.18
    ],
    "scale": 3857
  },
  "EE": {
    "coordinates": [
      25.02,
      58.59
    ],
    "scale": 10108
  },
  "FJ": {
    "coordinates": [
      178.5,
      -17.6
    ],
    "scale": 6804
  },
  "FI": {
    "coordinates": [
      26.1,
      64.94
    ],
    "scale": 2122
  },
  "FR": {
    "coordinates": [
      2.4,
      46.2
    ],
    "scale": 2222
  },
  "DJ": {
    "coordinates": [
      42.58,
      11.82
    ],
    "scale": 12245
  },
  "GA": {
    "coordinates": [
      11.6,
      -0.81
    ],
    "scale": 3479
  },
  "GE": {
    "coordinates": [
      43.34,
      42.31
    ],
    "scale": 8602
  },
  "GM": {
    "coordinates": [
      -15.32,
      13.44
    ],
    "scale": 16630
  },
  "DE": {
    "coordinates": [
      10.44,
      51.15
    ],
    "scale": 2804
  },
  "GH": {
    "coordinates": [
      -1.04,
      7.95
    ],
    "scale": 3388
  },
  "GR": {
    "coordinates": [
      23.81,
      38.28
    ],
    "scale": 3140
  },
  "GL": {
    "coordinates": [
      -42.15,
      71.72
    ],
    "scale": 913
  },
  "GT": {
    "coordinates": [
      -90.23,
      15.77
    ],
    "scale": 5328
  },
  "GN": {
    "coordinates": [
      -11.37,
      9.93
    ],
    "scale": 3971
  },
  "GY": {
    "coordinates": [
      -58.94,
      4.87
    ],
    "scale": 2953
  },
  "HT": {
    "coordinates": [
      -73.06,
      19.06
    ],
    "scale": 10550
  },
  "HN": {
    "coordinates": [
      -86.25,
      14.75
    ],
    "scale": 6155
  },
  "HU": {
    "coordinates": [
      19.49,
      47.16
    ],
    "scale": 7705
  },
  "IS": {
    "coordinates": [
      -19.02,
      64.97
    ],
    "scale": 6935
  },
  "IN": {
    "coordinates": [
      82.79,
      21.27
    ],
    "scale": 758
  },
  "ID": {
    "coordinates": [
      118.09,
      -2.51
    ],
    "scale": 1065
  },
  "IR": {
    "coordinates": [
      53.69,
      32.41
    ],
    "scale": 1481
  },
  "IQ": {
    "coordinates": [
      43.66,
      33.22
    ],
    "scale": 2619
  },
  "IE": {
    "coordinates": [
      -8.24,
      53.42
    ],
    "scale": 5534
  },
  "IT": {
    "coordinates": [
      12.57,
      41.29
    ],
    "scale": 1877
  },
  "CI": {
    "coordinates": [
      -5.56,
      7.53
    ],
    "scale": 3413
  },
  "JM": {
    "coordinates": [
      -77.28,
      18.11
    ],
    "scale": 23433
  },
  "JP": {
    "coordinates": [
      134.38,
      34.78
    ],
    "scale": 1014
  },
  "KZ": {
    "coordinates": [
      66.9,
      48.01
    ],
    "scale": 1465
  },
  "JO": {
    "coordinates": [
      37.12,
      31.28
    ],
    "scale": 5207
  },
  "KE": {
    "coordinates": [
      37.92,
      0.18
    ],
    "scale": 2243
  },
  "KP": {
    "coordinates": [
      127.51,
      40.34
    ],
    "scale": 4086
  },
  "KR": {
    "coordinates": [
      127.77,
      35.91
    ],
    "scale": 4014
  },
  "KW": {
    "coordinates": [
      47.48,
      29.32
    ],
    "scale": 13915
  },
  "KG": {
    "coordinates": [
      74.74,
      41.23
    ],
    "scale": 5347
  },
  "LA": {
    "coordinates": [
      103.86,
      18.21
    ],
    "scale": 2532
  },
  "LB": {
    "coordinates": [
      35.85,
      33.87
    ],
    "scale": 13341
  },
  "LS": {
    "coordinates": [
      28.22,
      -29.61
    ],
    "scale": 10427
  },
  "LV": {
    "coordinates": [
      24.59,
      56.87
    ],
    "scale": 9042
  },
  "LR": {
    "coordinates": [
      -9.43,
      6.46
    ],
    "scale": 5164
  },
  "LY": {
    "coordinates": [
      17.22,
      26.34
    ],
    "scale": 1591
  },
  "LT": {
    "coordinates": [
      23.86,
      55.16
    ],
    "scale": 8532
  },
  "LU": {
    "coordinates": [
      6.11,
      49.81
    ],
    "scale": 29677
  },
  "MG": {
    "coordinates": [
      46.86,
      -18.76
    ],
    "scale": 1596
  },
  "MW": {
    "coordinates": [
      34.28,
      -13.26
    ],
    "scale": 2808
  },
  "MY": {
    "coordinates": [
      109.46,
      4.1
    ],
    "scale": 2487
  },
  "ML": {
    "coordinates": [
      -4.01,
      17.57
    ],
    "scale": 1466
  },
  "MT": {
    "coordinates": [
      14.38,
      35.93
    ],
    "scale": 35000
  },
  "MR": {
    "coordinates": [
      -10.95,
      21.01
    ],
    "scale": 1735
  },
  "MU": {
    "coordinates": [
      57.55,
      -20.25
    ],
    "scale": 35000
  },
  "MX": {
    "coordinates": [
      -102.55,
      23.63
    ],
    "scale": 1198
  },
  "MN": {
    "coordinates": [
      103.71,
      46.82
    ],
    "scale": 2068
  },
  "MD": {
    "coordinates": [
      28.37,
      46.97
    ],
    "scale": 7199
  },
  "ME": {
    "coordinates": [
      19.39,
      42.71
    ],
    "scale": 12780
  },
  "MA": {
    "coordinates": [
      -9.02,
      28.67
    ],
    "scale": 1501
  },
  "MZ": {
    "coordinates": [
      35.53,
      -18.66
    ],
    "scale": 1328
  },
  "OM": {
    "coordinates": [
      55.91,
      21.51
    ],
    "scale": 2235
  },
  "NA": {
    "coordinates": [
      18.49,
      -22.95
    ],
    "scale": 1813
  },
  "NP": {
    "coordinates": [
      84.1,
      28.38
    ],
    "scale": 5352
  },
  "NL": {
    "coordinates": [
      5.27,
      52.15
    ],
    "scale": 7746
  },
  "NZ": {
    "coordinates": [
      172.5,
      -40.85
    ],
    "scale": 1688
  },
  "NI": {
    "coordinates": [
      -85.21,
      12.87
    ],
    "scale": 5045
  },
  "NE": {
    "coordinates": [
      8.06,
      17.61
    ],
    "scale": 1842
  },
  "NG": {
    "coordinates": [
      8.67,
      9.08
    ],
    "scale": 2269
  },
  "NO": {
    "coordinates": [
      17.8,
      64.55
    ],
    "scale": 1637
  },
  "PK": {
    "coordinates": [
      68.95,
      30.38
    ],
    "scale": 1630
  },
  "PA": {
    "coordinates": [
      -80.11,
      8.42
    ],
    "scale": 8367
  },
  "PG": {
    "coordinates": [
      148.41,
      -6.49
    ],
    "scale": 2117
  },
  "PY": {
    "coordinates": [
      -58.45,
      -23.44
    ],
    "scale": 2623
  },
  "PE": {
    "coordinates": [
      -75.01,
      -9.19
    ],
    "scale": 1189
  },
  "PH": {
    "coordinates": [
      121.78,
      12.74
    ],
    "scale": 1346
  },
  "PL": {
    "coordinates": [
      19.13,
      51.92
    ],
    "scale": 3725
  },
  "PT": {
    "coordinates": [
      -7.85,
      39.55
    ],
    "scale": 4108
  },
  "GW": {
    "coordinates": [
      -15.19,
      11.8
    ],
    "scale": 12429
  },
  "TL": {
    "coordinates": [
      125.67,
      -8.82
    ],
    "scale": 15011
  },
  "PR": {
    "coordinates": [
      -66.59,
      18.22
    ],
    "scale": 19038
  },
  "QA": {
    "coordinates": [
      51.18,
      25.36
    ],
    "scale": 13606
  },
  "RO": {
    "coordinates": [
      24.97,
      45.96
    ],
    "scale": 4708
  },
  "RU": {
    "coordinates": [
      103.5,
      59.5
    ],
    "scale": 595
  },
  "RW": {
    "coordinates": [
      29.87,
      -1.94
    ],
    "scale": 12314
  },
  "SA": {
    "coordinates": [
      45.11,
      24.25
    ],
    "scale": 1382
  },
  "SN": {
    "coordinates": [
      -14.46,
      14.5
    ],
    "scale": 4964
  },
  "RS": {
    "coordinates": [
      20.92,
      44.2
    ],
    "scale": 5527
  },
  "SL": {
    "coordinates": [
      -11.79,
      8.46
    ],
    "scale": 7077
  },
  "SG": {
    "coordinates": [
      103.82,
      1.36
    ],
    "scale": 35000
  },
  "SK": {
    "coordinates": [
      19.69,
      48.68
    ],
    "scale": 11758
  },
  "VN": {
    "coordinates": [
      105.8,
      15.97
    ],
    "scale": 1471
  },
  "SI": {
    "coordinates": [
      14.98,
      46.15
    ],
    "scale": 14964
  },
  "SO": {
    "coordinates": [
      46.19,
      5.15
    ],
    "scale": 1591
  },
  "ZA": {
    "coordinates": [
      24.68,
      -28.47
    ],
    "scale": 1717
  },
  "ZW": {
    "coordinates": [
      29.13,
      -19.01
    ],
    "scale": 3210
  },
  "ES": {
    "coordinates": [
      -3,
      39.9
    ],
    "scale": 2791
  },
  "SS": {
    "coordinates": [
      30.03,
      7.85
    ],
    "scale": 2495
  },
  "SD": {
    "coordinates": [
      30.21,
      15.45
    ],
    "scale": 1608
  },
  "EH": {
    "coordinates": [
      -12.89,
      24.21
    ],
    "scale": 3158
  },
  "SR": {
    "coordinates": [
      -56.03,
      3.92
    ],
    "scale": 5211
  },
  "SZ": {
    "coordinates": [
      31.46,
      -26.52
    ],
    "scale": 13625
  },
  "SE": {
    "coordinates": [
      17.64,
      62.19
    ],
    "scale": 1590
  },
  "CH": {
    "coordinates": [
      8.21,
      46.81
    ],
    "scale": 10994
  },
  "SY": {
    "coordinates": [
      39.06,
      34.82
    ],
    "scale": 4345
  },
  "TJ": {
    "coordinates": [
      71.26,
      38.86
    ],
    "scale": 4992
  },
  "TH": {
    "coordinates": [
      101.52,
      13.04
    ],
    "scale": 1470
  },
  "TG": {
    "coordinates": [
      0.81,
      8.62
    ],
    "scale": 4325
  },
  "TT": {
    "coordinates": [
      -61.23,
      10.7
    ],
    "scale": 16633
  },
  "AE": {
    "coordinates": [
      53.98,
      24.35
    ],
    "scale": 6304
  },
  "TN": {
    "coordinates": [
      9.52,
      33.89
    ],
    "scale": 2977
  },
  "TR": {
    "coordinates": [
      35.23,
      38.96
    ],
    "scale": 3272
  },
  "TM": {
    "coordinates": [
      59.54,
      38.96
    ],
    "scale": 2852
  },
  "UG": {
    "coordinates": [
      32.28,
      1.38
    ],
    "scale": 3827
  },
  "UA": {
    "coordinates": [
      31.15,
      48.38
    ],
    "scale": 2726
  },
  "MK": {
    "coordinates": [
      21.73,
      41.61
    ],
    "scale": 14382
  },
  "EG": {
    "coordinates": [
      30.79,
      26.83
    ],
    "scale": 2253
  },
  "GB": {
    "coordinates": [
      -3.2,
      55.4
    ],
    "scale": 2000
  },
  "TZ": {
    "coordinates": [
      35.02,
      -6.37
    ],
    "scale": 2021
  },
  "US": {
    "coordinates": [
      -95.95,
      36.95
    ],
    "scale": 874
  },
  "BF": {
    "coordinates": [
      -1.57,
      12.24
    ],
    "scale": 3828
  },
  "UY": {
    "coordinates": [
      -55.81,
      -32.53
    ],
    "scale": 4468
  },
  "UZ": {
    "coordinates": [
      64.56,
      41.37
    ],
    "scale": 2601
  },
  "VE": {
    "coordinates": [
      -66.6,
      6.43
    ],
    "scale": 1886
  },
  "YE": {
    "coordinates": [
      48.45,
      15.56
    ],
    "scale": 3173
  },
  "ZM": {
    "coordinates": [
      27.83,
      -13.14
    ],
    "scale": 2212
  },
  "AF": {
    "coordinates": [
      67.7,
      33.93
    ],
    "scale": 2389
  },
  "AL": {
    "coordinates": [
      20.15,
      41.15
    ],
    "scale": 7215
  },
  "DZ": {
    "coordinates": [
      1.64,
      28.04
    ],
    "scale": 1202
  },
  "AO": {
    "coordinates": [
      17.87,
      -11.21
    ],
    "scale": 1596
  },
  "AR": {
    "coordinates": [
      -63.63,
      -38.42
    ],
    "scale": 655
  },
  "AU": {
    "coordinates": [
      133.25,
      -26.85
    ],
    "scale": 646
  },
  "AT": {
    "coordinates": [
      13.33,
      47.69
    ],
    "scale": 8275
  },
  "BS": {
    "coordinates": [
      -76.17,
      24.07
    ],
    "scale": 3443
  },
  "BD": {
    "coordinates": [
      90.33,
      23.68
    ],
    "scale": 3703
  },
  "BB": {
    "coordinates": [
      -59.54,
      13.2
    ],
    "scale": 35000
  },
  "BE": {
    "coordinates": [
      4.45,
      50.5
    ],
    "scale": 10881
  },
  "BZ": {
    "coordinates": [
      -88.36,
      17.19
    ],
    "scale": 8338
  },
  "BT": {
    "coordinates": [
      90.41,
      27.53
    ],
    "scale": 13099
  },
  "BO": {
    "coordinates": [
      -63.57,
      -16.29
    ],
    "scale": 1648
  },
  "BA": {
    "coordinates": [
      17.67,
      43.92
    ],
    "scale": 7989
  },
  "BW": {
    "coordinates": [
      24.66,
      -22.34
    ],
    "scale": 2390
  },
  "BR": {
    "coordinates": [
      -54.41,
      -14.24
    ],
    "scale": 558
  },
  "BN": {
    "coordinates": [
      114.68,
      4.54
    ],
    "scale": 20926
  },
  "SB": {
    "coordinates": [
      162.17,
      -8.86
    ],
    "scale": 3171
  }
}

export const getCountryCenterAndZoom = (
  code: string,
): { coordinates: [number, number]; scale: number } => {
  const cc = (code || '').trim().toUpperCase()
  if (cc === 'GB' || cc === 'UK') {
    return { coordinates: [-2.5, 54.5], scale: 2200 }
  }
  if (cc === 'US' || cc === 'USA') {
    return { coordinates: [-117, 44], scale: 450 }
  }
  if (COUNTRY_COORDINATES[cc]) {
    return COUNTRY_COORDINATES[cc]
  }
  return { coordinates: [0, 15], scale: 1000 }
}
