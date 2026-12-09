import type { ImageMetadata } from 'astro';
import arconsis from '@/assets/logos/arconsis-logo.png';
import georg from '@/assets/logos/georg-logo.png';
import linde from '@/assets/logos/wLinde.png';
import siegen from '@/assets/logos/uniSiegen.png';
import sis from '@/assets/logos/wSIS.png';
import murata from '@/assets/logos/wMurata.png';
import thn from '@/assets/logos/thNuernberg.png';
import labenwolf from '@/assets/logos/labenwolf.jpg';

export type CvKind = 'job' | 'degree' | 'school';

export interface CvEntry {
  period: string;
  type: string;
  kind: CvKind;
  title: string;
  description: string[];
  institution: { name: string; href?: string };
  city: string;
  logo: {
    src: ImageMetadata;
    alt: string;
    /** Per-logo optical correction: the source files have very different
     *  padding and colours, so each needs its own nudge. Replace once the
     *  logos are re-exported consistently. */
    style?: string;
  };
}

export const experience: CvEntry[] = [
  {
    period: 'Mai 2024 – heute',
    type: 'Vollzeit',
    kind: 'job',
    title: 'UX/UI-Designer',
    description: [
      'Meine erste Vollzeitanstellung. Projektbezogene Arbeit. Unter anderem Mitarbeit an einer mobilen App für einen prestigereichen deutschen Automobilhersteller sowie alleinige Gestaltung einer KI-Desktop-Anwendung für einen der größten IT-Dienstleister Europas.',
    ],
    institution: { name: 'arconsis', href: 'https://www.arconsis.com' },
    city: 'Karlsruhe',
    logo: { src: arconsis, alt: 'arconsis Logo', style: 'transform: scale(.65) translate(2px, -8px)' },
  },
  {
    period: 'Jul 2023 – Mai 2024',
    type: 'Werkstudent',
    kind: 'job',
    title: 'UX/UI-Designer',
    description: [
      '20h/Woche bei GeorgInnovation, einer internen IT-Abteilung des deutschen Hidden Maschinenbau-Champions Heinrich Georg GmbH.',
      'Nutzerforschung und UX Design von Industrie 4.0 Anwendungen (Tool: Figma).',
    ],
    institution: { name: 'Heinrich Georg GmbH', href: 'https://www.georg.com' },
    city: 'Kreuztal',
    logo: { src: georg, alt: 'Georg Logo', style: 'transform: scale(1.4) translate(-8px, 8px)' },
  },
  {
    period: 'Aug 2022 – Jan 2023',
    type: 'Praktikum',
    kind: 'job',
    title: 'Praktikum Digitale Transformation',
    description: [
      'Praktikum bei Linde.Digital, einer internen Beratungsfirma für digitale Themen.',
      'Ich war verantwortlich für die Übersetzung von Lernkursen, die Organisation von digitalen Workshops und die Entwicklung von Zertifikaten mit HTML und CSS.',
    ],
    institution: { name: 'Linde plc.', href: 'https://www.linde.com' },
    city: 'München',
    logo: { src: linde, alt: 'Linde Logo', style: 'transform: scale(1.5) translate(-8px, 12px); filter: saturate(0) brightness(2.75)' },
  },
  {
    period: 'Jan 2022 – Juli 2022',
    type: 'Werkstudent',
    kind: 'job',
    title: 'Wissenschaftlicher Mitarbeiter im Bereich Computer Supported Collaborative Work',
    description: [
      'Ziel des ExpertERP-Projekts war es, Arbeitnehmern die optimale Nutzung von ERP-Systemen zu ermöglichen, um so Unternehmensprozesse zu optimieren.',
      'Ich unterstützte die thematische Datenanalyse und kümmerte mich um die Transkription mit MAXQDA.',
    ],
    institution: { name: 'Universität Siegen' },
    city: 'Siegen',
    logo: { src: siegen, alt: 'Uni Siegen Logo', style: 'transform: scale(.5); filter: saturate(0) brightness(5)' },
  },
  {
    period: 'Okt 2020 – Jan 2021',
    type: 'Praktikum',
    kind: 'job',
    title: 'Projektmanager Marktforschung',
    description: [
      'Als Vollzeit-Praktikant verantwortlich für den gesamten Marktforschungsprozess.',
      'Projektbezogenes Management einschließlich der Erstellung von Umfragen, der Durchführung von Tiefeninterviews, der Rekrutierung von Teilnehmern und der Erstellung von strategischen Berichten.',
    ],
    institution: { name: 'SIS International Research' },
    city: 'New York, USA',
    logo: { src: sis, alt: 'SIS Logo', style: 'transform: translate(-4px, 14px); filter: saturate(0) brightness(.95)' },
  },
  {
    period: 'Dez 2018 – Juli 2019',
    type: 'Werkstudent',
    kind: 'job',
    title: 'Entwickler Prozessautomation',
    description: [
      '20h/Woche. Programmierung von Excel-VBA-Makros für die automatische Konsolidierung von Logistikinformationen.',
    ],
    institution: { name: 'Murata Manufacturing Co., Ltd.' },
    city: 'Nürnberg',
    logo: { src: murata, alt: 'Murata Logo', style: 'transform: scale(1.7) translate(-12px, 10px); filter: saturate(0) brightness(4.5)' },
  },
];

export const education: CvEntry[] = [
  {
    period: '2021 – 2024',
    type: 'Master of Science',
    kind: 'degree',
    title: 'M.Sc. Human Computer Interaction',
    description: [
      'Der Studiengang HCI wurde vor dem Hintergrund gegründet, dass IT-Artefakte zunehmend alle Lebens- und Arbeitsbereiche durchdringen. Im Mittelpunkt des Studiums stehen daher Fragen der Gestaltung, Implementierung, Beschaffung und Evaluation von nutzbaren und effizient einsetzbaren Softwaresystemen.',
      'Besondere Bedeutung kommt dabei der Gestaltung von IT-Artefakten zur Unterstützung menschlicher Handlungspraktiken zu.',
    ],
    institution: { name: 'Universität Siegen' },
    city: 'Siegen',
    logo: { src: siegen, alt: 'Uni Siegen Logo', style: 'transform: scale(.5); filter: saturate(0) brightness(5)' },
  },
  {
    period: '2017 – 2021',
    type: 'Bachelor of Arts',
    kind: 'degree',
    title: 'B.A. International Business',
    description: [
      'Das Studium vermittelte mir wirtschaftswissenschaftliches Fachwissen mit Schwerpunkt auf internationaler Anwendbarkeit und umfasste ein Auslandssemester in Chile an der Universidad de Chile. Als Teildisziplin des Marketing hatte ich die Möglichkeit, mich auf UX-Forschung zu spezialisieren, was auch zum zentralen Thema meiner Abschlussarbeit werden sollte.',
      'Abschlussnote: 2,0',
    ],
    institution: { name: 'Technische Hochschule Georg Simon Ohm' },
    city: 'Nürnberg',
    logo: { src: thn, alt: 'TH Nürnberg Logo', style: 'transform: scale(.6); filter: saturate(0) brightness(3) contrast(2)' },
  },
  {
    period: '2007 – 2016',
    type: 'Abitur',
    kind: 'school',
    title: 'Gymnasium',
    description: [
      'Während meiner Zeit am musischen Gymnasium lernte ich unter anderem klassische Gitarre und absolvierte ein Auslandsjahr in den Vereinigten Staaten von Amerika.',
    ],
    institution: { name: 'Städtisches Labenwolf Gymnasium' },
    city: 'Nürnberg',
    logo: { src: labenwolf, alt: 'Labenwolf Gymnasium Logo', style: 'transform: scale(.8); border-radius: 25%; filter: saturate(0) contrast(2)' },
  },
];
