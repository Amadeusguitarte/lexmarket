export interface BlogArticle {
  slug: string;
  tag: string;
  title: string;
  author: string;
  readingTime: string;
  publishedDate: string;
  bgClass: string;
  img: string;
  summary: string;
  sections: Array<{ heading: string; body: string }>;
  checklist: string[];
}

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: 'que-hacer-si-arrendador-no-devuelve-deposito',
    tag: 'ARRENDAMIENTOS',
    title: '¿Qué hacer si el arrendador no devuelve el depósito?',
    author: 'Por MatchJurídico',
    readingTime: '5 min de lectura',
    publishedDate: 'Actualizado 2026',
    bgClass: 'thumb-deposito',
    img: '/resources/deposito.webp',
    summary:
      'En Colombia, la Ley 820 de 2003 prohíbe exigir depósitos en efectivo como garantía en vivienda urbana. Si entregaste dinero en garantía o tienes saldos a favor al entregar el inmueble, así puedes reclamarlos formalmente.',
    sections: [
      {
        heading: '1. Qué dice la Ley 820 de 2003',
        body: 'El artículo 16 de la Ley 820 de 2003 establece expresamente que en los contratos de arrendamiento para vivienda urbana no se pueden exigir depósitos en dinero efectivo u otra clase de cauciones reales para garantizar el cumplimiento de las obligaciones del arrendatario.',
      },
      {
        heading: '2. Reúne la evidencia antes de reclamar',
        body: 'Conserva el contrato firmado, el acta de entrega del inmueble con registro fotográfico del estado en que lo devolviste, los comprobantes de pago de cánones y servicios públicos al día, y el soporte de transferencia del depósito.',
      },
      {
        heading: '3. Ruta práctica de reclamación',
        body: 'Inicia con una reclamación escrita clara otorgando un plazo razonable (5 a 10 días hábiles). Si no hay respuesta, puedes acudir a una audiencia de conciliación extrajudicial en derecho (Ley 2220 de 2022) o a un proceso civil con acompañamiento de un abogado.',
      },
    ],
    checklist: [
      'Copia del contrato de arrendamiento y sus otrosíes',
      'Comprobante de transferencia o recibo del dinero entregado',
      'Acta de entrega del inmueble y paz y salvo de servicios públicos',
      'Conversaciones de WhatsApp o correos donde se solicitó la devolución',
    ],
  },
  {
    slug: 'como-redactar-contrato-de-arrendamiento',
    tag: 'CONTRATOS',
    title: 'Cómo redactar un contrato de arrendamiento',
    author: 'Por Equipo Jurídico',
    readingTime: '6 min de lectura',
    publishedDate: 'Actualizado 2026',
    bgClass: 'thumb-contrato',
    img: '/resources/contrato.webp',
    summary:
      'Un contrato claro previene el 90% de los conflictos futuros entre propietario e inquilino. Revisa las cláusulas esenciales que debe incluir un contrato en Colombia.',
    sections: [
      {
        heading: '1. Identificación precisa y destinación',
        body: 'Incluye nombres completos, cédulas, dirección exacta del inmueble, matrícula inmobiliaria y si el uso es exclusivamente de vivienda urbana o local comercial (ya que el régimen legal cambia entre Ley 820 de 2003 y Código de Comercio).',
      },
      {
        heading: '2. Canon, reajuste anual y servicios',
        body: 'Define el valor mensual, fecha límite de pago, cuenta bancaria autorizada y que el incremento anual en vivienda urbana no puede superar el 100% del IPC del año calendario anterior.',
      },
      {
        heading: '3. Inventario detallado al inicio',
        body: 'Anexa un inventario escrito y fotográfico firmado por ambas partes el día de entrega de llaves. Es la prueba clave al finalizar el contrato para evitar discusiones sobre daños o desgaste normal.',
      },
    ],
    checklist: [
      'Datos de identificación y notificación de arrendador, arrendatario y codeudor',
      'Duración, prórrogas y preaviso de terminación (3 meses en vivienda)',
      'Inventario físico y fotográfico firmado al recibir el inmueble',
      'Cláusula clara sobre reparaciones locativas vs. estructurales',
    ],
  },
  {
    slug: 'errores-comunes-en-contratos-de-arrendamiento',
    tag: 'PROCESOS',
    title: 'Errores comunes en contratos de arrendamiento',
    author: 'Por Equipo Jurídico',
    readingTime: '4 min de lectura',
    publishedDate: 'Actualizado 2026',
    bgClass: 'thumb-proceso',
    img: '/resources/proceso.webp',
    summary:
      'Usar plantillas genéricas de internet suele dejar vacíos que complican una restitución de inmueble o un cobro ejecutivo. Conoce los errores más frecuentes.',
    sections: [
      {
        heading: '1. Mezclar reglas de vivienda y comercio',
        body: 'Los locales comerciales tienen reglas propias de renovación (artículos 518 a 524 del Código de Comercio) y no se rigen por los topes de IPC ni prohibiciones de la Ley 820 de 2003.',
      },
      {
        heading: '2. Omitir firmas de codeudores o claridad en mérito ejecutivo',
        body: 'Si necesitas cobrar cánones atrasados o cláusula penal, el contrato debe dejar obligaciones claras, expresas y exigibles. Un abogado puede revisar en minutos si tu contrato presta mérito ejecutivo.',
      },
      {
        heading: '3. Terminar el contrato verbalmente sin preaviso escrito',
        body: 'Tanto para el arrendador como para el arrendatario, las notificaciones de no renovación deben enviarse por correo certificado o el medio pactado dentro del término legal para evitar prórrogas automáticas.',
      },
    ],
    checklist: [
      'Verificar que el tipo de contrato coincida con el uso real del inmueble',
      'Guardar constancias de envío de cualquier preaviso o notificación',
      'Documentar acuerdos de pago o descuentos mediante otrosí firmado',
    ],
  },
  {
    slug: 'derechos-del-arrendatario-en-colombia',
    tag: 'VIVIENDA',
    title: 'Derechos del arrendatario en Colombia',
    author: 'Por MatchJurídico',
    readingTime: '7 min de lectura',
    publishedDate: 'Actualizado 2026',
    bgClass: 'thumb-derechos',
    img: '/resources/vivienda.webp',
    summary:
      'Conoce tus garantías legales como inquilino en Colombia: incrementos regulados, reparaciones necesarias, tranquilidad en la tenencia y reglas de desalojo.',
    sections: [
      {
        heading: '1. Tope legal al incremento anual',
        body: 'En vivienda urbana el canon solo puede subir una vez cada 12 meses de ejecución y hasta el porcentaje oficial del IPC certificado por el DANE para el año inmediatamente anterior.',
      },
      {
        heading: '2. Nadie puede desalojarte por las vías de hecho',
        body: 'El arrendador no puede cambiar guardas, suspender servicios públicos ni sacar tus pertenencias por cuenta propia. Toda restitución sin acuerdo requiere orden judicial.',
      },
      {
        heading: '3. Reparaciones necesarias vs. locativas',
        body: 'Las reparaciones estructurales o por deterioro normal (humedades de tubería interna, techos, daños previos) corresponden al propietario; el mantenimiento menor por uso diario corresponde al inquilino.',
      },
    ],
    checklist: [
      'Solicitar siempre recibo o soporte de pago de cada canon mensual',
      'Notificar por escrito cualquier daño estructural apenas aparezca',
      'Revisar el porcentaje oficial del IPC antes de aceptar un reajuste',
    ],
  },
];

export function getBlogArticle(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}
