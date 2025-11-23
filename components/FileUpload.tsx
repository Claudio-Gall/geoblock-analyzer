import React, { useRef, useState } from 'react';
import { Upload, FileType, AlertCircle } from 'lucide-react';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  isLoading: boolean;
  error?: string | null;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onFileSelect, isLoading, error }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileSelect(e.target.files[0]);
    }
  };

  return (
    <div className="max-w-2xl mx-auto mt-12 animate-fade-in-up">
      <div 
        className={`
          relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300
          ${isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-white hover:border-blue-400'}
          ${isLoading ? 'opacity-50 pointer-events-none' : ''}
        `}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input 
          type="file" 
          ref={inputRef} 
          className="hidden" 
          onChange={handleChange} 
          accept=".txt,.csv,.tsv" 
        />
        
        <div className="flex flex-col items-center gap-4">
          <div className="p-4 bg-blue-100 text-blue-600 rounded-full mb-2">
            {isLoading ? (
              <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Upload className="w-8 h-8" />
            )}
          </div>
          
          <h3 className="text-xl font-bold text-gray-800">
            {isLoading ? 'Procesando Modelo de Bloques...' : 'Cargar Datos del Modelo de Bloques'}
          </h3>
          
          <p className="text-gray-500 max-w-md">
            Arrastra y suelta tu archivo de modelo de bloques aquí (TXT, CSV). 
            <br/>Formato esperado: Delimitado por tabulaciones/comas con encabezados (EAST, NORTH, ELEV, AU, DENS, ROCK, CLASS).
          </p>

          <button 
            onClick={() => inputRef.current?.click()}
            className="mt-4 px-8 py-3 bg-blue-600 text-white rounded-full font-medium hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
          >
            Seleccionar Archivo
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3 text-red-700">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {/* Example format hint */}
      <div className="mt-8 p-6 bg-gray-50 rounded-xl border border-gray-200 text-sm">
        <div className="flex items-center gap-2 mb-2 font-semibold text-gray-700">
            <FileType className="w-4 h-4" />
            <span>Estructura de Columnas Requerida</span>
        </div>
        <div className="overflow-x-auto">
            <code className="text-xs text-gray-500 block whitespace-nowrap font-mono">
                EAST    NORTH    ELEV    AU    LIT    DENS    SECTO    ROCK (o WROCK)    CLASS    TYPE
            </code>
            <p className="text-xs text-gray-400 mt-2">
                * ROCK / WROCK: 0=Óxidos, 1=Mixtos, 2=Sulfuros
                <br/>
                * CLASS (Categoría): 2=Indicado, 3=Inferido
            </p>
        </div>
      </div>
    </div>
  );
};