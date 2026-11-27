import { BookOpen, ClipboardPen, FlaskConical, Gavel, Info, Layers, Users } from 'lucide-react';
import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons: Record<string, typeof Layers> = {
  '/': Layers,
  '/log': ClipboardPen,
  '/lab': FlaskConical,
  '/referee': Gavel,
  '/teams': Users,
  '/sheet': BookOpen,
  '/about': Info,
};

const nav = config.nav.map((item) => {
  const Icon = icons[item.to];
  return Icon ? { ...item, icon: <Icon className="h-4 w-4" /> } : item;
});

mountApp({ ...config, nav }, <App />);
