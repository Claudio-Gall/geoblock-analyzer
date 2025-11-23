import React, { useState, useMemo } from 'react';
import { GeoStats, ProcessedBlock } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { generateGeologicalReport } from '../services/geminiService';
import { calculateStats } from '../utils/geoUtils';
import { Activity, Database, Layers, TrendingUp, FileText, Loader2, Download, Filter, DollarSign, Pickaxe, Factory, Percent } from 'lucide-react';
import Papa from 'papaparse';

interface DashboardProps {
  stats: GeoStats; // Initial stats (full dataset)
  data: ProcessedBlock[];
  onReset: () => void;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

export const Dashboard: React.FC<DashboardProps> = ({ stats: initialStats, data, onReset }) => {
  const [report, setReport] = useState<string>('');
  const [loadingReport, setLoadingReport] = useState(false);
  
  // Filters
  const [cutoff, setCutoff] = useState<number>(0);
  const [selectedRock, setSelectedRock] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');

  // Economic Params
  const [goldPrice, setGoldPrice] = useState<number>(2000); // $/oz
  const [miningCost, setMiningCost] = useState<number>(2.5); // $/t
  const [processCost, setProcessCost] = useState<number>(12.5); // $/t
  const [recovery, setRecovery] = useState<number>(90); // %

  // Extract unique options for filters (using IDs for logic stability)
  const rockOptions = useMemo(() => {
    const optionsMap = new Map<string, string>();
    data.forEach(block => {
        const val = block.ROCK.toString();
        if (!optionsMap.has(val)) {
            optionsMap.set(val, block.rockLabel);
        }
    });
    return Array.from(optionsMap.entries())
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([value, label]) => ({ value, label }));
  }, [data]);

  const classOptions = useMemo(() => {
    const optionsMap = new Map<string, string>();
    data.forEach(block => {
        const val = block.CLASS.toString();
        if (!optionsMap.has(val)) {
            optionsMap.set(val, block.classLabel);
        }
    });
    return Array.from(optionsMap.entries())
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([value, label]) => ({ value, label }));
  }, [data]);

  // Filter data based on Cutoff, Rock, and Class
  const filteredData = useMemo(() => {
    return data.filter(block => {
      const passesCutoff = block.AU >= cutoff;
      const passesRock = selectedRock === 'all' || block.ROCK.toString() === selectedRock;
      const passesClass = selectedClass === 'all' || block.CLASS.toString() === selectedClass;
      return passesCutoff && passesRock && passesClass;
    });
  }, [data, cutoff, selectedRock, selectedClass]);

  // Recalculate geological stats
  const currentStats = useMemo(() => {
    if (cutoff === 0 && selectedRock === 'all' && selectedClass === 'all') return initialStats;
    return calculateStats(filteredData);
  }, [filteredData, initialStats, cutoff, selectedRock, selectedClass]);

  // Calculate Economic Stats
  const economicStats = useMemo(() => {
    const totalTonnage = currentStats.totalTonnage;
    const totalOunces = currentStats.totalOuncesAu;
    
    // Revenue: Ounces * Recovery * Price
    const recoveredOunces = totalOunces * (recovery / 100);
    const grossRevenue = recoveredOunces * goldPrice;

    // Costs: Tonnage * (Mining + Process)
    // Note: Simplification assuming Mining Cost applies to processed blocks (Ore)
    const totalMiningCost = totalTonnage * miningCost;
    const totalProcessCost = totalTonnage * processCost;
    const totalOpex = totalMiningCost + totalProcessCost;

    // Net Value
    const netValue = grossRevenue - totalOpex;
    const valuePerTon = totalTonnage > 0 ? netValue / totalTonnage : 0;

    return {
      grossRevenue,
      totalOpex,
      netValue,
      valuePerTon,
      recoveredOunces
    };
  }, [currentStats, goldPrice, miningCost, processCost, recovery]);

  const handleGenerateReport = async () => {
    setLoadingReport(true);
    const result = await generateGeologicalReport(currentStats, {
        goldPrice,
        miningCost,
        processCost,
        recovery,
        netValue: economicStats.netValue,
        totalOpex: economicStats.totalOpex
    });
    setReport(result);
    setLoadingReport(false);
  };

  const handleDownloadCSV = () => {
    // Add economic columns to export
    const exportData = filteredData.map(block => {
        const blockRevenue = (block.metalContentGrams / 31.1035) * (recovery/100) * goldPrice;
        const blockCost = block.tonnage * (miningCost + processCost);
        const blockValue = blockRevenue - blockCost;
        return {
            ...block,
            EST_REVENUE: blockRevenue,
            EST_COST: blockCost,
            EST_VALUE: blockValue
        };
    });

    const csv = Papa.unparse(exportData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `evaluacion_economica_geoblock.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Prepare chart data
  const rockTypeData = Object.keys(currentStats.tonnageByRock).map(key => ({
    name: key,
    Tonelaje: currentStats.tonnageByRock[key],
    Ley: currentStats.gradeByRock[key]
  }));

  const classData = Object.keys(currentStats.tonnageByClass).map(key => ({
    name: key,
    value: currentStats.tonnageByClass[key]
  }));

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold text-gray-800">Resumen del Proyecto</h2>
        <div className="flex gap-2 w-full sm:w-auto">
          <button 
            onClick={handleDownloadCSV}
            disabled={filteredData.length === 0}
            className="flex-1 sm:flex-none justify-center px-4 py-2 text-sm text-blue-600 hover:text-blue-800 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            Descargar Datos + Econ
          </button>
          <button 
            onClick={onReset}
            className="flex-1 sm:flex-none justify-center px-4 py-2 text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cargar Nuevo Archivo
          </button>
        </div>
      </div>

      {/* Controls Section (Filters + Economics) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Geological Filters */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 h-full">
            <div className="flex items-center gap-2 mb-6 text-gray-800">
              <div className="p-2 bg-amber-100 rounded-lg text-amber-600">
                <Filter className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-lg">Filtros Geológicos</h3>
            </div>

            <div className="space-y-6">
              {/* Cutoff Slider */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label htmlFor="cutoff" className="font-medium text-gray-700">Ley de Corte (Au)</label>
                  <span className="font-mono font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-100">
                    {cutoff.toFixed(2)} g/t
                  </span>
                </div>
                <input
                  id="cutoff"
                  type="range"
                  min="0"
                  max="5"
                  step="0.1"
                  value={cutoff}
                  onChange={(e) => setCutoff(parseFloat(e.target.value))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>0 g/t</span>
                  <span>5 g/t</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">Litología</label>
                    <select
                      value={selectedRock}
                      onChange={(e) => setSelectedRock(e.target.value)}
                      className="w-full p-2 bg-gray-50 border border-gray-300 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="all">Todos</option>
                      {rockOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">Categoría</label>
                    <select
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      className="w-full p-2 bg-gray-50 border border-gray-300 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="all">Todos</option>
                      {classOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                  </div>
              </div>
              
              <div className="pt-2 text-xs text-gray-500 text-center">
                 Mineral Procesable (Bloques Seleccionados): <span className="font-bold text-gray-900">{filteredData.length.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Economic Parameters */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 h-full">
            <div className="flex items-center gap-2 mb-6 text-gray-800">
              <div className="p-2 bg-emerald-100 rounded-lg text-emerald-600">
                <DollarSign className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-lg">Parámetros Económicos</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                {/* Gold Price */}
                <div className="space-y-2 col-span-2">
                    <div className="flex justify-between">
                        <label className="text-sm font-medium text-gray-700">Precio Oro ($/oz)</label>
                        <span className="font-mono text-emerald-600 font-bold">${goldPrice}</span>
                    </div>
                    <input
                      type="range"
                      min="1500"
                      max="3000"
                      step="50"
                      value={goldPrice}
                      onChange={(e) => setGoldPrice(parseFloat(e.target.value))}
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                    />
                    <div className="flex justify-between text-xs text-gray-400">
                        <span>$1500</span>
                        <span>$3000</span>
                    </div>
                </div>

                {/* Inputs Grid */}
                <div className="space-y-2">
                     <label className="flex items-center gap-1 text-xs font-medium text-gray-700">
                        <Pickaxe className="w-3 h-3" /> Costo Mina ($/t)
                     </label>
                     <input 
                        type="number" 
                        value={miningCost}
                        onChange={e => setMiningCost(parseFloat(e.target.value) || 0)}
                        className="w-full p-2 text-sm border border-gray-300 rounded-lg focus:ring-emerald-500 focus:border-emerald-500"
                     />
                </div>
                <div className="space-y-2">
                     <label className="flex items-center gap-1 text-xs font-medium text-gray-700">
                        <Factory className="w-3 h-3" /> Costo Planta ($/t)
                     </label>
                     <input 
                        type="number" 
                        value={processCost}
                        onChange={e => setProcessCost(parseFloat(e.target.value) || 0)}
                        className="w-full p-2 text-sm border border-gray-300 rounded-lg focus:ring-emerald-500 focus:border-emerald-500"
                     />
                </div>
                 <div className="space-y-2 col-span-2 sm:col-span-2">
                     <label className="flex items-center gap-1 text-xs font-medium text-gray-700">
                        <Percent className="w-3 h-3" /> Recuperación Metalúrgica (%)
                     </label>
                     <div className="flex items-center gap-3">
                        <input 
                            type="range" 
                            min="0" 
                            max="100" 
                            value={recovery}
                            onChange={e => setRecovery(parseFloat(e.target.value))}
                            className="flex-grow h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                        <span className="w-12 text-right font-mono text-sm font-bold text-blue-600">{recovery}%</span>
                     </div>
                </div>
            </div>
          </div>
      </div>

      {/* Economic KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard 
             title="Mineral Procesable" 
             value={`${(currentStats.totalTonnage / 1000000).toFixed(2)} Mt`}
             icon={<Database className="w-6 h-6 text-gray-500" />}
             subtext="Tonelaje Filtrado"
             color="gray"
          />
          <StatCard 
             title="OPEX Total" 
             value={`$${(economicStats.totalOpex / 1000000).toFixed(1)} M`}
             icon={<TrendingUp className="w-6 h-6 text-red-500" />}
             subtext={`$${(miningCost + processCost).toFixed(2)} /t costo unitario`}
             color="red"
          />
          <StatCard 
             title="Valor Neto del Proyecto" 
             value={`$${(economicStats.netValue / 1000000).toFixed(1)} M`}
             icon={<DollarSign className="w-6 h-6 text-emerald-500" />}
             subtext={`Margen: ${(economicStats.netValue > 0 ? "+" : "")}${(economicStats.valuePerTon).toFixed(2)} /t`}
             color={economicStats.netValue >= 0 ? "emerald" : "red"}
          />
      </div>

      {/* Geological KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Ley Media (Au)" 
          value={`${currentStats.averageGradeAu.toFixed(3)} g/t`} 
          icon={<Activity className="w-6 h-6 text-blue-500" />}
          subtext="Promedio Ponderado"
        />
        <StatCard 
          title="Oro In Situ" 
          value={`${Math.round(currentStats.totalOuncesAu).toLocaleString()} oz`} 
          icon={<Layers className="w-6 h-6 text-amber-500" />}
          subtext="Contenido Bruto"
        />
        <StatCard 
          title="Oro Recuperable" 
          value={`${Math.round(economicStats.recoveredOunces).toLocaleString()} oz`} 
          icon={<Pickaxe className="w-6 h-6 text-purple-500" />}
          subtext={`Recuperación: ${recovery}%`}
        />
        <StatCard 
          title="Ley Máxima" 
          value={`${currentStats.maxAu.toFixed(2)} g/t`} 
          icon={<TrendingUp className="w-6 h-6 text-orange-500" />}
          subtext="En selección"
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-700 mb-4">Tonelaje y Ley por Litología</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rockTypeData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis yAxisId="left" orientation="left" stroke="#8884d8" />
                <YAxis yAxisId="right" orientation="right" stroke="#82ca9d" />
                <Tooltip formatter={(value: number, name: string) => [value.toLocaleString(undefined, { maximumFractionDigits: 2 }), name]} />
                <Legend />
                <Bar yAxisId="left" dataKey="Tonelaje" fill="#8884d8" name="Tonelaje (t)" />
                <Bar yAxisId="right" dataKey="Ley" fill="#82ca9d" name="Ley Media (g/t)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-700 mb-4">Clasificación de Recursos</h3>
          <div className="h-64 flex justify-center items-center">
             <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={classData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => percent > 0 ? `${name}: ${(percent * 100).toFixed(0)}%` : ''}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {classData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => value.toLocaleString() + " t"} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-700 mb-4">Distribución de Leyes (Au)</h3>
          <div className="h-64">
             <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={currentStats.gradeDistribution}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="range" fontSize={10} interval={0} angle={-45} textAnchor="end" height={60}/>
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#ffc658" fill="#ffc658" name="Bloques" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-700 mb-4">Distribución de Densidad</h3>
          <div className="h-64">
             <ResponsiveContainer width="100%" height="100%">
              <BarChart data={currentStats.densityDistribution}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="range" fontSize={10} interval={0} angle={-45} textAnchor="end" height={60}/>
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#82ca9d" name="Bloques" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* AI Analysis Section */}
      <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl p-6 text-white shadow-lg">
        <div className="flex flex-col sm:flex-row items-center justify-between mb-6 gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/20 rounded-lg">
              <FileText className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-xl font-bold">Análisis Técnico-Económico con IA</h3>
              <p className="text-slate-400 text-sm">Evaluación de Recursos y Viabilidad Financiera</p>
            </div>
          </div>
          <button
            onClick={handleGenerateReport}
            disabled={loadingReport || filteredData.length === 0}
            className="w-full sm:w-auto px-6 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-800 disabled:cursor-not-allowed rounded-full font-medium transition-all flex items-center justify-center gap-2"
          >
            {loadingReport ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {loadingReport ? 'Analizando...' : 'Generar Reporte Completo'}
          </button>
        </div>

        {report && (
          <div className="bg-slate-800/50 p-6 rounded-lg border border-slate-700 prose prose-invert max-w-none text-sm sm:text-base">
             <div dangerouslySetInnerHTML={{ __html: report.replace(/\n/g, '<br />').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/- /g, '• ') }} />
          </div>
        )}
        
        {!report && !loadingReport && (
          <div className="text-center py-12 text-slate-500 border-2 border-dashed border-slate-700 rounded-lg">
            Configure los filtros y parámetros económicos, luego haga clic en "Generar Reporte Completo".
          </div>
        )}
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon, subtext, color = "gray" }: { title: string; value: string; icon: React.ReactNode; subtext: string, color?: string }) => (
  <div className={`bg-white p-6 rounded-xl shadow-sm border flex flex-col ${color === "red" ? "border-red-100" : color === "emerald" ? "border-emerald-100" : "border-gray-100"}`}>
    <div className="flex justify-between items-start mb-4">
      <div>
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <h4 className={`text-2xl font-bold mt-1 ${color === "red" ? "text-red-600" : color === "emerald" ? "text-emerald-600" : "text-gray-900"}`}>{value}</h4>
      </div>
      <div className={`p-2 rounded-lg ${color === "red" ? "bg-red-50" : color === "emerald" ? "bg-emerald-50" : "bg-gray-50"}`}>
        {icon}
      </div>
    </div>
    <p className="text-xs text-gray-400 mt-auto">{subtext}</p>
  </div>
);