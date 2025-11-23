import React, { useState } from 'react';
import { FileUpload } from './components/FileUpload';
import { Dashboard } from './components/Dashboard';
import { ProcessedBlock, GeoStats } from './types';
import { parseCSV, calculateStats } from './utils/geoUtils';
import { Pickaxe } from 'lucide-react';

function App() {
  const [blocks, setBlocks] = useState<ProcessedBlock[] | null>(null);
  const [stats, setStats] = useState<GeoStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const processedData = await parseCSV(file);
      if (processedData.length === 0) {
        setError("El archivo parece estar vacío o no pudo ser procesado.");
        setLoading(false);
        return;
      }
      const statistics = calculateStats(processedData);
      setBlocks(processedData);
      setStats(statistics);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Ocurrió un error inesperado al analizar el archivo.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setBlocks(null);
    setStats(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Navbar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-amber-500 rounded flex items-center justify-center">
                <Pickaxe className="text-white w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-gray-800 tracking-tight">GeoBlock <span className="text-amber-600">Analyzer</span></h1>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow container mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {!stats || !blocks ? (
          <FileUpload 
            onFileSelect={handleFileSelect} 
            isLoading={loading} 
            error={error} 
          />
        ) : (
          <Dashboard 
            stats={stats} 
            data={blocks} 
            onReset={handleReset} 
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 flex justify-between items-center">
          <p className="text-sm text-gray-400">
            &copy; {new Date().getFullYear()} GeoBlock Analytics.
          </p>
          <p className="text-xs text-gray-300">
            Impulsado por Gemini API & React
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;