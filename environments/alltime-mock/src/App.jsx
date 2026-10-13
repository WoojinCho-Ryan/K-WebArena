import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Header from './components/Header';
import Timetable from './pages/Timetable';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Header />
        <div id="wrapper">
          <Routes>
            <Route path="/" element={<Timetable />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
