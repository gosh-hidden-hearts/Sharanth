import { Cloud } from 'lucide-react';
import { ModuleScaffold } from '../../components/ModuleScaffold.jsx';
import { MegaFolderBlueprint } from './components/MegaFolderBlueprint.jsx';
import './styles/megaCloud.css';

export default function MegaCloudModule() {
  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <ModuleScaffold
        title="MEGA Cloud"
        subtitle="Real mega.nz integration via secure backend megajs service"
        phase="Phase 2 Scaffold • Phase 6 Live MEGA UI"
        icon={Cloud}
        capabilities={[
          'Server-side megajs session management (never exposes credentials to frontend)',
          'Browse real MEGA folders, photos & videos with ephemeral signed media streams',
          'Direct photo/video upload with thumbnail generation & Supabase metadata indexing',
        ]}
      />
      <MegaFolderBlueprint />
    </div>
  );
}
