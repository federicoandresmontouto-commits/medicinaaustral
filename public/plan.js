// Plan de estudios de Medicina, Universidad Austral (2024), tal como figura en el PDF oficial.
// tipo: c1 = 1° cuatrimestre, c2 = 2° cuatrimestre, anual = materia anual, corto = menos de 1 cuatrimestre.
(function () {
  "use strict";

  const PLAN = [
    { anio: 1, materias: [["Bioquímica I","c1"],["Anatomía I","c1"],["Citología e Histología General","c1"],["Bioquímica II","c2"],["Anatomía II","c2"],["Histología Especial","c2"],["Relación Médico Paciente I","c2"],["Teología I","anual"],["Antropología","anual"]] },
    { anio: 2, materias: [["Fisiología I","c1"],["Inmunología","c1"],["Bioestadística","c1"],["Fisiología II","c2"],["Psicología","c2"],["Relación Médico Paciente II","c2"],["Medicina Celular y Molecular","anual"],["Microbiología","anual"],["Ética","anual"]] },
    { anio: 3, materias: [["Epidemiología","c1"],["Farmacología I","c1"],["Teología II","c1"],["Genética","c1"],["Materia Optativa","corto",true],["Fisiopatología","anual"],["Anatomía Patológica","anual"]] },
    { anio: 4, materias: [["Medicina Interna I","c1"],["Diagnóstico por Imágenes","corto"],["Cirugía","corto"],["Otorrinolaringología","corto"],["Metodología de la Investigación","corto"],["Medicina Interna II","c2"],["Toxicología","corto"],["Farmacología II","c2"],["Urología","corto"],["Nutrición","corto"],["Materia Optativa","corto",true],["Cuestiones de Bioética","anual"]] },
    { anio: 5, materias: [["Medicina Interna III","corto"],["Pediatría","corto"],["Ginecología","corto"],["Enfermedades Infecciosas","corto"],["Traumatología","corto"],["Obstetricia","corto"],["Medicina Legal","corto"],["Psiquiatría","corto"],["Oftalmología","corto"],["Dermatología","corto"],["Atención Primaria de la Salud","corto"],["Gestión y Economía de la Salud","corto"],["Neurología","corto"],["Salud Pública","corto"],["Materia Optativa","corto",true]] },
    { anio: 6, materias: [["Medicina Crítica","corto"],["Internado Rotatorio","corto"],["Seminarios de Bioética","corto"],["Materia Optativa","corto",true]] }
  ];

  // Las 8 materias optativas del plan (cuadro "Materias optativas").
  const OPTATIVAS = [
    "Medicina Molecular Aplicada",
    "Cuidados Paliativos",
    "Trasplante de Órganos y Tejidos",
    "Trastornos de la Conducta Alimentaria",
    "Seminarios del Instituto de Investigaciones en Medicina Traslacional",
    "Inteligencia Artificial en las Ciencias Biomédicas",
    "Dolor: Fisiopatología, Aspectos Clínicos y Abordaje Terapéutico",
    "Actualidad en Uso y Consumo de Sustancias"
  ];

  const ANIO_NOMBRE = { 1: "Primer año", 2: "Segundo año", 3: "Tercer año", 4: "Cuarto año", 5: "Quinto año", 6: "Sexto año" };

  // Nombre corto del tipo (para la etiqueta de cada materia).
  const TIPO_NOMBRE = { c1: "1° cuatrimestre", c2: "2° cuatrimestre", anual: "Anual", corto: "Menos de 1 cuatrimestre" };
  // Título de cada bloque dentro de un año.
  const TIPO_TITULO = { c1: "1° cuatrimestre", c2: "2° cuatrimestre", anual: "Materias anuales", corto: "Menos de 1 cuatrimestre" };
  // Colores de las referencias del plan: violeta, magenta, celeste, verde.
  const TIPO_COLOR = { c1: "#5B2A86", c2: "#C2187A", anual: "#2FA8DE", corto: "#7BB541" };
  // Un color por año, tomados de la misma familia del plan.
  const COLOR_ANIO = { 1: "#5B2A86", 2: "#C2187A", 3: "#2FA8DE", 4: "#7BB541", 5: "#3E1B66", 6: "#8E1058" };
  // Cuatrimestre que guarda el servidor para cada tipo (0 = no tiene cuatrimestre fijo).
  const CUAT_DE_TIPO = { c1: 1, c2: 2, anual: 0, corto: 0 };

  const MATERIAS = [];
  PLAN.forEach(p => p.materias.forEach((it, i) => {
    MATERIAS.push({ id: "a" + p.anio + "-" + (i + 1), anio: p.anio, nombreBase: it[0], tipo: it[1], electiva: !!it[2] });
  }));

  window.PLAN_MEDICINA = {
    PLAN, MATERIAS, TOTAL: MATERIAS.length, OPTATIVAS, ANIO_NOMBRE,
    TIPO_NOMBRE, TIPO_TITULO, TIPO_COLOR, COLOR_ANIO, CUAT_DE_TIPO
  };
})();
