export type SkillCategory = 'web' | 'proto' | '3d' | 'office';

export const skillCategories: Record<SkillCategory, string> = {
  web: 'Webentwicklung',
  proto: 'Prototyping',
  '3d': '3D Modellierung',
  office: 'MS Office Autom.',
};

export const skills: { label: string; category: SkillCategory }[][] = [
  [
    { label: 'ReactJS', category: 'web' },
    { label: 'TailwindCSS', category: 'web' },
    { label: 'Webflow', category: 'web' },
    { label: 'three.js', category: 'web' },
  ],
  [
    { label: 'Hapticlabs', category: 'proto' },
    { label: 'Figma', category: 'proto' },
    { label: 'Balsamiq', category: 'proto' },
    { label: 'Maya', category: '3d' },
  ],
];
