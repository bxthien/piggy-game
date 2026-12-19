import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './base.css';
import PigFarm from './PigFarm.js';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PigFarm />
  </StrictMode>,
);
