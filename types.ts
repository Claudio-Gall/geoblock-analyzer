export enum RockType {
  Oxide = 0,
  Mixed = 1,
  Sulfide = 2,
  Unknown = -1
}

export enum ResourceClass {
  Indicated = 2,
  Inferred = 3,
  Unclassified = 0 // Assuming 0 or other numbers might exist
}

export interface RawBlockData {
  EAST: number;
  NORTH: number;
  ELEV: number;
  AU: number;
  LIT: number;
  DENS: number;
  SECTO: number;
  ROCK: number;
  CLASS: number;
  TYPE: number;
}

export interface ProcessedBlock extends RawBlockData {
  volume: number;
  tonnage: number;
  metalContentGrams: number;
  rockLabel: string;
  classLabel: string;
}

export interface GeoStats {
  totalTonnage: number;
  averageGradeAu: number; // Weighted average
  totalOuncesAu: number;
  maxAu: number;
  minAu: number;
  blockCount: number;
  tonnageByRock: Record<string, number>;
  gradeByRock: Record<string, number>;
  tonnageByClass: Record<string, number>;
  gradeDistribution: { range: string; count: number }[];
  densityDistribution: { range: string; count: number }[];
}