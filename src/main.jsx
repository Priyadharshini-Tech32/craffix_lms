import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initContentProtection } from './utils/contentProtection';
import './index.css';

initContentProtection();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
