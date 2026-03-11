import { createBrowserRouter } from 'react-router';
import { Root } from './Root';
import { Gallery } from './pages/Gallery';
import { Upload } from './pages/Upload';
import { Comparison } from './pages/Comparison';
import { Search } from './pages/Search';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Root,
    children: [
      { index: true, Component: Gallery },
      { path: 'upload', Component: Upload },
      { path: 'comparison', Component: Comparison },
      { path: 'search', Component: Search },
    ],
  },
]);
