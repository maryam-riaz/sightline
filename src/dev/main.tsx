import { createRoot } from 'react-dom/client';
import { installGlobalErrorHandlers } from '../lib/logger';
import { DevPage } from './DevPage';
import '../styles.css';

installGlobalErrorHandlers();
createRoot(document.getElementById('root')!).render(<DevPage />);
