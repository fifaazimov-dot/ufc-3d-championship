export function getFlagSvg(countryCode: string): string {
  switch (countryCode) {
    case 'US':
      return `<svg viewBox="0 0 36 24" class="flag-svg"><rect width="36" height="24" fill="#b91c1c"/>
        <rect y="2" width="36" height="2" fill="#fff"/><rect y="6" width="36" height="2" fill="#fff"/>
        <rect y="10" width="36" height="2" fill="#fff"/><rect y="14" width="36" height="2" fill="#fff"/>
        <rect y="18" width="36" height="2" fill="#fff"/><rect y="22" width="36" height="2" fill="#fff"/>
        <rect width="16" height="13" fill="#1e3a8a"/>
        <circle cx="4" cy="3.5" r="0.9" fill="#fff"/><circle cx="8" cy="3.5" r="0.9" fill="#fff"/><circle cx="12" cy="3.5" r="0.9" fill="#fff"/>
        <circle cx="6" cy="6.5" r="0.9" fill="#fff"/><circle cx="10" cy="6.5" r="0.9" fill="#fff"/>
        <circle cx="4" cy="9.5" r="0.9" fill="#fff"/><circle cx="8" cy="9.5" r="0.9" fill="#fff"/><circle cx="12" cy="9.5" r="0.9" fill="#fff"/>
      </svg>`;
    case 'RU':
      return `<svg viewBox="0 0 36 24" class="flag-svg">
        <rect width="36" height="8" y="0" fill="#ffffff"/>
        <rect width="36" height="8" y="8" fill="#1d4ed8"/>
        <rect width="36" height="8" y="16" fill="#dc2626"/>
      </svg>`;
    case 'BR':
      return `<svg viewBox="0 0 36 24" class="flag-svg">
        <rect width="36" height="24" fill="#15803d"/>
        <polygon points="18,3 32,12 18,21 4,12" fill="#facc15"/>
        <circle cx="18" cy="12" r="5" fill="#1d4ed8"/>
        <path d="M13.5 11.5 Q18 9.8 22.5 12.6" stroke="#fff" stroke-width="1.1" fill="none"/>
      </svg>`;
    case 'ES':
      return `<svg viewBox="0 0 36 24" class="flag-svg">
        <rect width="36" height="6" y="0" fill="#dc2626"/>
        <rect width="36" height="12" y="6" fill="#facc15"/>
        <rect width="36" height="6" y="18" fill="#dc2626"/>
        <rect x="8" y="8.5" width="4.5" height="6.5" rx="1" fill="#b91c1c" stroke="#92400e" stroke-width="0.6"/>
      </svg>`;
    case 'KZ':
      return `<svg viewBox="0 0 36 24" class="flag-svg">
        <rect width="36" height="24" fill="#0ea5e9"/>
        <circle cx="19" cy="11.5" r="4.2" fill="#facc15"/>
        <path d="M13 15.5 Q19 18 25 15.5" stroke="#facc15" stroke-width="1.4" fill="none"/>
        <rect x="2" y="2" width="2.2" height="20" fill="#facc15" opacity="0.9"/>
      </svg>`;
    case 'CE':
      return `<svg viewBox="0 0 36 24" class="flag-svg">
        <rect width="36" height="14" y="0" fill="#15803d"/>
        <rect width="36" height="2.5" y="14" fill="#ffffff"/>
        <rect width="36" height="7.5" y="16.5" fill="#dc2626"/>
        <rect width="5" height="24" x="0" fill="#ffffff"/>
        <path d="M1 3 L4 6 L1 9 L4 12 L1 15 L4 18 L1 21" stroke="#ca8a04" stroke-width="1.1" fill="none"/>
      </svg>`;
    case 'HI':
      return `<svg viewBox="0 0 36 24" class="flag-svg">
        <rect width="36" height="3" y="0" fill="#ffffff"/>
        <rect width="36" height="3" y="3" fill="#dc2626"/>
        <rect width="36" height="3" y="6" fill="#1d4ed8"/>
        <rect width="36" height="3" y="9" fill="#ffffff"/>
        <rect width="36" height="3" y="12" fill="#dc2626"/>
        <rect width="36" height="3" y="15" fill="#1d4ed8"/>
        <rect width="36" height="3" y="18" fill="#ffffff"/>
        <rect width="36" height="3" y="21" fill="#dc2626"/>
        <rect width="16" height="12" fill="#1e3a8a"/>
        <path d="M0 0 L16 12 M16 0 L0 12" stroke="#fff" stroke-width="2"/>
        <path d="M0 0 L16 12 M16 0 L0 12" stroke="#dc2626" stroke-width="1"/>
        <path d="M8 0 V12 M0 6 H16" stroke="#fff" stroke-width="3.2"/>
        <path d="M8 0 V12 M0 6 H16" stroke="#dc2626" stroke-width="1.8"/>
      </svg>`;
    case 'IE':
      return `<svg viewBox="0 0 36 24" class="flag-svg">
        <rect width="12" height="24" x="0" fill="#16a34a"/>
        <rect width="12" height="24" x="12" fill="#ffffff"/>
        <rect width="12" height="24" x="24" fill="#f97316"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 36 24" class="flag-svg"><rect width="36" height="24" fill="#334155"/></svg>`;
  }
}
