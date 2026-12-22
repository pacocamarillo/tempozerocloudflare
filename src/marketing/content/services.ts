import type { Service } from "@/marketing/lib/content";

export const services: Service[] = [
  {
    id: "asesoria",
    name: "Asesoría para organizar una carrera",
    summary:
      "Te guiamos paso a paso si es tu primera carrera o si quieres escalar el evento.",
    quotable: true,
  },
  {
    id: "cronometraje",
    name: "Servicio de cronometraje deportivo",
    summary:
      "Chip RFID en el dorsal, lecturas en salida, intermedios y meta, resultados en vivo.",
    quotable: true,
  },
  {
    id: "arco",
    name: "Renta de arco meta inflable",
    summary: "Presencia de marca en la meta y punto visual para fotos de llegada.",
    quotable: true,
  },
  {
    id: "vallas",
    name: "Renta de vallas metálicas",
    summary: "Control de flujo en salida, hidratación y canalización a meta.",
    quotable: true,
  },
  {
    id: "marketing",
    name: "Servicios de marketing",
    summary: "Difusión y materiales para llenar tu lista de inscritos.",
    quotable: true,
  },
];

export const serviceFaqs = [
  {
    question: "¿El chip va en el dorsal?",
    answer: "Sí; no hace falta chip en el zapato ni pulsera.",
  },
  {
    question: "¿Se devuelve el chip?",
    answer: "No; el corredor se lleva el dorsal.",
  },
  {
    question: "¿Sirve para ciclismo y MTB?",
    answer: "Sí; las antenas leen a velocidad de ruta y de montaña.",
  },
  {
    question: "¿Puedo contratar solo una pieza?",
    answer: "Sí; el integral sale mejor en precio y coordinación.",
  },
  {
    question: "¿La inscripción ayuda a que nos encuentren en Google?",
    answer: "Sí; la landing se entrega con estrategia de posicionamiento.",
  },
];

export const servicesPage = {
  seoTitle: "Servicios de cronometraje y producción de carreras | LambdaScore",
  seoDescription:
    "Chip RFID en el dorsal, kits, arco meta, vallas e inscripción en un solo paquete para running, MTB, triatlón y natación.",
};
