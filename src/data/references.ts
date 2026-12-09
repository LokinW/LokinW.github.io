import type { ImageMetadata } from 'astro';
import wennemer from '@/assets/people/m-we.jpeg';
import pape from '@/assets/people/Eva-Maria-Pape-Portrait-2.png';
import stanat from '@/assets/people/Michael-Stanat.jpg';
import warmuth from '@/assets/people/Julia-Warmuth.jpeg';

export interface Reference {
  quote: string[];
  note?: string;
  name: string;
  company: string;
  role: string;
  photo: ImageMetadata;
}

export const references: Reference[] = [
  {
    quote: [
      'Herr Nikol arbeitete sehr strukturiert und lösungsorientiert, er zeigte hohes Engagement und Eigenverantwortung. Darüber hinaus brachte er zu jeder Zeit aktiv Ideen ein. Alle ihm übertragenen Aufgaben packte Herr Nikol entschlossen und mit überaus großer Sorgfalt an und erledigte diese stets zu unserer vollsten Zufriedenheit.',
      'Besonders hervorzuheben ist seine äußerst offene und vertrauenswürdige Art. Er erwies sich als sehr verantwortungsvoller, gewissenhafter und teamorientierter Mitarbeiter. (...) Herr Nikol wurde von Vorgesetzten, Kolleginnen und Kollegen gleichermaßen geschätzt.',
    ],
    name: 'Dr.-Ing. Matthias Wennemer',
    company: 'Heinrich Georg GmbH',
    role: 'Head of GEORGinnovation',
    photo: wennemer,
  },
  {
    quote: [
      'Sebastian Nikol hat die Neugestaltung der Webseite Pape Architektur äußert kompetent und in sehr angenehmer Zusammenarbeit mit konzipiert und umgesetzt. Meine Erfahrung war durchweg positiv und die Zusammenarbeit war geprägt von Professionalität, Zuverlässigkeit und insbesondere von einer offenen Kommunikation. Technische und gestalterische Herausforderungen wurden von Sebastian Nikol schnell und effizient gelöst. Er hat dabei nicht nur die formulierten Anforderungen bearbeitet, sondern stets auch eigene Ideen eingebracht, die letztlich zu dem sehr zufriedenstellenden Ergebnis geführt haben.',
      'Ich kann Sebastian Nikol uneingeschränkt jedem empfehlen, der auf der Suche nach einer professionellen, zuverlässigen und kreativen Umsetzung einer Webseite ist.',
    ],
    name: 'Prof. Dipl.-Ing. Eva-Maria Pape',
    company: 'Pape Architektur',
    role: 'Architektin BDA',
    photo: pape,
  },
  {
    quote: [
      'Sebastian war sehr zuverlässig, vertrauenswürdig, talentiert und eigenverantwortlich. Er leistete einen Mehrwert für das Unternehmen, indem er Projekte nahtlos abwickelte, komplexe Aufträge verstand, anspruchsvolle Kunden betreute und Berichte strukturiert und zielgerichtet verfasste.',
      'Er war detailorientiert und in der Lage, durch Multitasking effektiv zu arbeiten, was in der globalen Wirtschaft wichtig ist. Er war in der Lage, sich an einen sehr schnelllebigen, dynamischen und international ausgerichteten Arbeitsplatz anzupassen. (...)',
      'Sebastian zeigte bemerkenswerte Integrität und setzte einen hohen Standard für andere in unserem Team.',
    ],
    note: 'Übersetzt aus dem Englischen',
    name: 'Michael Stanat',
    company: 'SIS International Research',
    role: 'Director of Global Operations',
    photo: stanat,
  },
  {
    quote: [
      'Im Laufe des Praktikums hat Sebastian unter Beweis gestellt, dass er sich sehr schnell in neue Aufgaben einarbeiten kann. Binnen kürzester Zeit verstand er es, die erlernten Fachkenntnisse immer sehr erfolgreich in den Arbeitsabläufen umzusetzen.',
      'Die ihm übertragenen Tätigkeiten erledigte Sebastian durchweg selbstständig, mit äußerster Sorgfalt und größter Effizienz. Dabei zeigte er eine sehr hohe Auffassungsgabe und dachte jederzeit mit.',
    ],
    name: 'Julia Warmuth',
    company: 'Studydrive',
    role: 'Head of Community Management',
    photo: warmuth,
  },
];
