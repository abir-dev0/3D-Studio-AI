import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { CompressionPage } from './pages/CompressionPage';
import { GenerationStudioPage } from './pages/GenerationStudioPage';
import { HomePage } from './pages/HomePage';
import { ReconstructionPage } from './pages/ReconstructionPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="/generation" element={<GenerationStudioPage />} />
          <Route path="/reconstruction" element={<ReconstructionPage />} />
          <Route path="/compression" element={<CompressionPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
