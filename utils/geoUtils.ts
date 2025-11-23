import Papa from 'papaparse';
import { RawBlockData, ProcessedBlock, RockType, ResourceClass, GeoStats } from '../types';

const BLOCK_VOLUME = 500; // 10x10x5 defined by user

// Helper to safely parse numbers from CSV which might have commas or be strings
const safeParseFloat = (val: any): number => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
        // Replace comma with dot for Spanish/European formats
        const clean = val.replace(',', '.').trim();
        const num = parseFloat(clean);
        return isNaN(num) ? 0 : num;
    }
    return 0;
};

// Helper to find a column key case-insensitively and checking aliases
const findColumn = (row: any, possibleNames: string[]): string | undefined => {
    const keys = Object.keys(row);
    const upperKeys = keys.map(k => k.toUpperCase().trim());
    
    for (const name of possibleNames) {
        const index = upperKeys.indexOf(name);
        if (index !== -1) return keys[index];
    }
    return undefined;
};

export const parseCSV = (file: File): Promise<ProcessedBlock[]> => {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      dynamicTyping: false, // Changed to false to handle decimal parsing manually
      skipEmptyLines: true,
      complete: (results) => {
        const data = results.data as any[];
        
        if (data.length === 0) {
            reject(new Error("El archivo está vacío"));
            return;
        }

        // Detect Columns Dynamically
        const firstRow = data[0];
        
        // Try to find Density column
        const densKey = findColumn(firstRow, ['DENS', 'DENSITY', 'SG', 'DENSIDAD', 'PESO_ESP']);
        // Try to find Au column
        const auKey = findColumn(firstRow, ['AU', 'AU_PPM', 'GRADE', 'LEY', 'ORO']);
        
        // Try to find Rock/Lithology column
        const rockKey = findColumn(firstRow, ['ROCK', 'WROCK', 'LIT', 'LITOLOGIA', 'MINERAL', 'TYPE', 'CODIGO']);
        
        // Try to find Class column
        const classKey = findColumn(firstRow, ['CLASS', 'CATEGORIA', 'CAT', 'RES_CAT', 'CLASIFICACION']);

        if (!densKey || !auKey) {
            reject(new Error(`Faltan columnas críticas. Se requiere AU (o Ley/Grade) y DENS (o SG/Densidad). Detectado: ${Object.keys(firstRow).join(', ')}`));
            return;
        }

        const processed: ProcessedBlock[] = data.map((row) => {
          // Safe parsing logic
          const densRaw = safeParseFloat(row[densKey]);
          const au = safeParseFloat(row[auKey]);
          
          // Apply default density of 2.5 if 0 or negative (missing data assumption)
          const validDens = densRaw > 0 ? densRaw : 2.5;

          // Default to -1 (Unknown) if not found, sanitize inputs
          let rock = -1;
          if (rockKey && row[rockKey] !== undefined && row[rockKey] !== null && row[rockKey] !== '') {
             rock = Math.floor(safeParseFloat(row[rockKey]));
          }

          let cls = 0;
          if (classKey && row[classKey] !== undefined && row[classKey] !== null && row[classKey] !== '') {
             cls = Math.floor(safeParseFloat(row[classKey]));
          }

          // --- CORE CALCULATION ---
          // Volume is fixed at 500m3 (10x10x5)
          // Tonnage = Volume * Density
          const tonnage = BLOCK_VOLUME * validDens; 
          const metalContentGrams = tonnage * au;

          // Parse coordinates safely if they exist
          const east = safeParseFloat(row[findColumn(row, ['EAST', 'X', 'ESTE']) || '']);
          const north = safeParseFloat(row[findColumn(row, ['NORTH', 'Y', 'NORTE']) || '']);
          const elev = safeParseFloat(row[findColumn(row, ['ELEV', 'Z', 'COTA', 'RL']) || '']);

          return {
            ...row, // Keep original data
            EAST: east,
            NORTH: north,
            ELEV: elev,
            AU: au,
            DENS: validDens, // Use the corrected density
            ROCK: rock,
            CLASS: cls,
            volume: BLOCK_VOLUME,
            tonnage,
            metalContentGrams,
            rockLabel: getRockLabel(rock),
            classLabel: getClassLabel(cls)
          };
        }).filter(b => b.tonnage >= 0); // Keep 0 tonnage for visualization/debugging if needed, but remove errors

        resolve(processed);
      },
      error: (err) => reject(err)
    });
  });
};

export const getRockLabel = (rock: number): string => {
  // Flexible mapping: check exact integers or approximate
  if (rock === 0) return 'Óxidos';
  if (rock === 1) return 'Mixtos';
  if (rock === 2) return 'Sulfuros';
  return `Otro (${rock})`;
};

export const getClassLabel = (cls: number): string => {
  if (cls === 2) return 'Indicado';
  if (cls === 3) return 'Inferido';
  return `Sin Clasificar (${cls})`;
};

export const calculateStats = (blocks: ProcessedBlock[]): GeoStats => {
  let totalTonnage = 0;
  let totalMetalGrams = 0;
  let maxAu = 0;
  let minAu = Number.MAX_VALUE;
  
  const tonnageByRock: Record<string, number> = {};
  const metalByRock: Record<string, number> = {};
  const tonnageByClass: Record<string, number> = {};
  
  // Initialize buckets for Grade histogram
  const gradeBuckets = [0, 0.2, 0.5, 1.0, 2.0, 5.0, 1000];
  const gradeDistribution = new Array(gradeBuckets.length - 1).fill(0);

  // Initialize buckets for Density histogram
  // Typically between 1.5 and 3.5 for gold ores
  const densBuckets = [0, 1.5, 2.0, 2.2, 2.4, 2.5, 2.6, 2.8, 3.0, 5.0];
  const densityDistribution = new Array(densBuckets.length - 1).fill(0);

  let count = 0;

  blocks.forEach(block => {
    if (block.tonnage <= 0) return; // Skip air/empty blocks for stats

    count++;
    totalTonnage += block.tonnage;
    totalMetalGrams += block.metalContentGrams;
    maxAu = Math.max(maxAu, block.AU);
    minAu = Math.min(minAu, block.AU);

    // Rock Stats
    const rLabel = block.rockLabel;
    tonnageByRock[rLabel] = (tonnageByRock[rLabel] || 0) + block.tonnage;
    metalByRock[rLabel] = (metalByRock[rLabel] || 0) + block.metalContentGrams;

    // Class Stats
    const cLabel = block.classLabel;
    tonnageByClass[cLabel] = (tonnageByClass[cLabel] || 0) + block.tonnage;

    // Grade Histogram
    for (let i = 0; i < gradeBuckets.length - 1; i++) {
      if (block.AU >= gradeBuckets[i] && block.AU < gradeBuckets[i+1]) {
        gradeDistribution[i]++;
        break;
      }
    }

    // Density Histogram
    for (let i = 0; i < densBuckets.length - 1; i++) {
      if (block.DENS >= densBuckets[i] && block.DENS < densBuckets[i+1]) {
        densityDistribution[i]++;
        break;
      }
    }
  });

  // Weighted Average Grades by Rock
  const gradeByRock: Record<string, number> = {};
  Object.keys(tonnageByRock).forEach(key => {
    gradeByRock[key] = tonnageByRock[key] > 0 ? metalByRock[key] / tonnageByRock[key] : 0;
  });

  return {
    totalTonnage,
    averageGradeAu: totalTonnage > 0 ? totalMetalGrams / totalTonnage : 0,
    totalOuncesAu: totalMetalGrams / 31.1035,
    maxAu: maxAu === 0 && minAu === Number.MAX_VALUE ? 0 : maxAu,
    minAu: minAu === Number.MAX_VALUE ? 0 : minAu,
    blockCount: count,
    tonnageByRock,
    gradeByRock,
    tonnageByClass,
    gradeDistribution: gradeDistribution.map((count, idx) => ({
      range: `${gradeBuckets[idx]} - ${gradeBuckets[idx+1]}`,
      count
    })),
    densityDistribution: densityDistribution.map((count, idx) => ({
        range: `${densBuckets[idx]} - ${densBuckets[idx+1]}`,
        count
    }))
  };
};