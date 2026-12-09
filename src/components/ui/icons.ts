/**
 * Icon registry (Lucide, ISC licence). Add an icon: import it and add it to `icons`.
 */
import mail from 'lucide-static/icons/mail.svg?raw';
import globe from 'lucide-static/icons/globe.svg?raw';
import copy from 'lucide-static/icons/copy.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import externalLink from 'lucide-static/icons/square-arrow-out-up-right.svg?raw';
import send from 'lucide-static/icons/send.svg?raw';
import briefcase from 'lucide-static/icons/briefcase.svg?raw';
import graduationCap from 'lucide-static/icons/graduation-cap.svg?raw';
import bookOpen from 'lucide-static/icons/book-open.svg?raw';
import landmark from 'lucide-static/icons/landmark.svg?raw';
import mapPin from 'lucide-static/icons/map-pin.svg?raw';
import arrowRight from 'lucide-static/icons/arrow-right.svg?raw';
import x from 'lucide-static/icons/x.svg?raw';
import menu from 'lucide-static/icons/menu.svg?raw';
import chevronUp from 'lucide-static/icons/chevron-up.svg?raw';
import fileText from 'lucide-static/icons/file-text.svg?raw';

// Lucide dropped brand icons; this is its last LinkedIn glyph.
const linkedin = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg>`;

export const icons = {
  mail, globe, copy, check, 'external-link': externalLink, send, briefcase,
  'graduation-cap': graduationCap, 'book-open': bookOpen, landmark,
  'map-pin': mapPin, 'arrow-right': arrowRight, x, menu, 'chevron-up': chevronUp,
  'file-text': fileText, linkedin,
} as const;

export type IconName = keyof typeof icons;
