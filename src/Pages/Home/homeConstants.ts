import Logo from '../../assets/images/SpaAlita_logo.png'
import HomeBanner from '../../assets/images/home-banner.jpg'
import { GOOGLE_MAPS_EMBED } from '../../utils/constants';

// Storage keys
export const STORAGE_KEYS = {
  HOME_MODAL_SHOWN: 'homeModalShown',
} as const;

// URLs and assets
export const HOME_URLS = {
  LOGO: Logo,
  BANNER: HomeBanner,
  MONTHLY_SPECIAL: 'https://spaalita.ca/wp-content/uploads/2026/01/2026-FebSpecials-1024x1024.png',
  GOOGLE_MAPS_EMBED,
} as const;

export const BUSINESS_HOURS = [
  { day: 'Monday – Sunday', hours: '9:30 AM – 6:00 PM' },
];

// Content
export const CONTENT = {
  WHO_WE_ARE: {
    TITLE: 'WHO WE ARE',
    SUBTITLE: 'Committed to Beauty and Wellness',
    DESCRIPTION: `At Spa A'lita, we are committed to creating an "Oasis" where the stresses of everyday life are left behind and your well being is nurtured and protected. It is our goal to continually educate our clients in the latest trends and technologies in the health and beauty industry and to expand these resources into a beautiful, tranquil and quality service environment, for all those in need of pampering.`,
  },
  GIFT_CARD: {
    TITLE: "Spa A'lita Gift Cards",
    DESCRIPTION: 'Purchase one of our gift cards securely online through Paypal and we will send the gift card directly to you or your loved one!',
    BUTTON_TEXT: 'Purchase',
  },
  BUSINESS_HOURS: {
    TITLE: 'REGULAR BUSINESS HOURS',
    FLEXIBLE_TITLE: 'Flexible Appointment Hours',
    FLEXIBLE_DESCRIPTION: 'We understand that everyone has a different schedule. Early morning and evening appointments are available upon request, with extended hours until 8:00 PM.',
    NOTE: 'If you require an appointment outside our regular business hours or on a statutory holiday, please feel free to call or email us. We will do our best to accommodate your schedule.',
    PHONE: '250-478-2252',
    EMAIL: 'info@spaalita.ca',
  },
} as const;
