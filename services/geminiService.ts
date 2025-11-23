import { GoogleGenAI } from "@google/genai";
import { GeoStats } from "../types";

interface EconomicData {
    goldPrice: number;
    miningCost: number;
    processCost: number;
    recovery: number;
    netValue: number;
    totalOpex: number;
}

export const generateGeologicalReport = async (stats: GeoStats, economics?: EconomicData): Promise<string> => {
  try {
    if (!process.env.API_KEY) {
        throw new Error("Clave API no encontrada");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    let economicText = "";
    if (economics) {
        economicText = `
        ---
        EVALUACIÓN ECONÓMICA PRELIMINAR (Basada en filtros actuales):
        - Precio del Oro Utilizado: $${economics.goldPrice}/oz
        - Costos Operativos (Mina+Planta): $${(economics.miningCost + economics.processCost).toFixed(2)}/ton
        - Recuperación Metalúrgica: ${economics.recovery}%
        
        RESULTADOS FINANCIEROS ESTIMADOS:
        - OPEX Total Estimado: $${(economics.totalOpex / 1000000).toFixed(2)} Millones USD
        - Valor Neto del Proyecto (Cash Flow Estimado): $${(economics.netValue / 1000000).toFixed(2)} Millones USD
        `;
    }

    const prompt = `
      Actúa como un Geólogo Senior de Recursos y Evaluador de Proyectos Mineros. 
      Te proporcionaré datos estadísticos y económicos de un subconjunto de bloques (basado en Ley de Corte aplicada).
      
      Tu tarea es escribir un "Resumen Técnico-Económico Ejecutivo" en ESPAÑOL.

      DATOS GEOLÓGICOS (FILTRADOS):
      - Tonelaje Mineral Procesable: ${stats.totalTonnage.toLocaleString()} toneladas
      - Ley Media Ponderada (Au): ${stats.averageGradeAu.toFixed(3)} g/t
      - Onzas Contenidas (In Situ): ${Math.round(stats.totalOuncesAu).toLocaleString()} oz
      - Ley Máxima: ${stats.maxAu.toFixed(2)} g/t
      
      Desglose por Tipo de Roca:
      ${Object.entries(stats.tonnageByRock).map(([rock, tons]) => 
        `- ${rock}: ${tons.toLocaleString()} t @ ${stats.gradeByRock[rock]?.toFixed(3)} g/t`
      ).join('\n')}

      Desglose por Clasificación:
      ${Object.entries(stats.tonnageByClass).map(([cls, tons]) => 
        `- ${cls}: ${tons.toLocaleString()} t`
      ).join('\n')}

      ${economicText}

      ESTRUCTURA DEL REPORTE REQUERIDA:
      1. **Resumen del Recurso**: Breve descripción del volumen y ley media seleccionada.
      2. **Análisis Económico**: 
         - ¿Es el proyecto rentable con los parámetros actuales? 
         - Comenta sobre el margen (Valor Neto vs OPEX).
         - Si el Valor Neto es negativo, sugiere qué parámetros deberían mejorar (ley de corte más alta, mejores costos, etc.).
      3. **Riesgo Geológico**: Comenta brevemente sobre la proporción de recursos Indicados vs Inferidos en este escenario económico.
      4. **Conclusión y Recomendación**: ¿Avanzar a pre-factibilidad, perforar más, o reevaluar costos?

      Formato: Markdown limpio y profesional.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text || "No se generó ningún análisis.";

  } catch (error) {
    console.error("Error de Gemini:", error);
    return "No se puede generar el informe en este momento. Por favor verifica tu clave API o intenta más tarde.";
  }
};
