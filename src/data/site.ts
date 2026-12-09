export const site = {
  name: 'Sebastian Nikol',
  title: 'Sebastian Nikol – UX/UI Designer Portfolio',
  description:
    'Portfolio von Sebastian Nikol, UX/UI Designer. Spezialisiert auf Web, Mobile und Desktop Anwendungen.',
  url: 'https://www.sebastiannikol.de',
  locale: 'de',
  degree: 'M.Sc. Human Computer Interaction',
  email: 'SebastianNikol@gmx.de',
  website: 'www.sebastiannikol.de',
  linkedin: { href: 'https://www.linkedin.com/in/sebastian-nikol/', label: 'linkedin.com/in/sebastian-nikol' },
  googleSiteVerification: 'uzD4tgKyXbtZ4SpnfuyuqQ9IEYcBUan3mdvSHVtBC8w',
  sameAs: [
    'https://github.com/LokinW',
    'https://www.linkedin.com/in/sebastian-nikol',
    'https://www.instagram.com/se_lokin',
  ],
  jobTitle: 'UX/UI-Designer',
  employer: 'arconsis',
  city: 'Karlsruhe',
  country: 'DE',
} as const;

export const nav = [
  { href: '/', label: 'Home' },
  { href: '/work.html', label: 'Projekte' },
  { href: '/cv.html', label: 'Lebenslauf' },
] as const;

export const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: site.name,
  url: site.url,
  sameAs: site.sameAs,
  jobTitle: site.jobTitle,
  worksFor: { '@type': 'Organization', name: site.employer },
  address: { '@type': 'PostalAddress', addressLocality: site.city, addressCountry: site.country },
};
