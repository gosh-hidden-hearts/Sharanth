import { Images } from 'lucide-react';
import { ModuleScaffold } from '../../components/ModuleScaffold.jsx';
import { MemoryCategoryPreview } from './components/MemoryCategoryPreview.jsx';
import './styles/memories.css';

export default function MemoriesModule() {
  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <ModuleScaffold
        title="Memories"
        subtitle="Curated couple albums, timeline, full-screen viewer & MEGA-backed uploads"
        phase="Phase 2 Scaffold • Phase 7 Full Gallery"
        icon={Images}
        capabilities={[
          'Responsive photo & video gallery backed by real MEGA Cloud storage',
          'Albums, custom categories, captions, dates, search & timeline view',
          'Full-screen media viewer with authenticated streaming',
        ]}
      />
      <MemoryCategoryPreview />
    </div>
  );
}
