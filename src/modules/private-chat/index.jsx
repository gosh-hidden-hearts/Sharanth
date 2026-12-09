import { MessageCircleHeart } from 'lucide-react';
import { ModuleScaffold } from '../../components/ModuleScaffold.jsx';
import { ChatRealtimeBadge } from './components/ChatRealtimeBadge.jsx';
import './styles/privateChat.css';

export default function PrivateChatModule() {
  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <ModuleScaffold
        title="Private Chat"
        subtitle="Encrypted-channel couple messaging powered by Supabase Realtime"
        phase="Phase 2 Scaffold • Phase 9 Realtime Chat"
        icon={MessageCircleHeart}
        capabilities={[
          'Real-time text messaging, typing indicators & read receipts',
          'Image and file sharing stored in MEGA SHARED/CHAT',
          'Two-user authorization enforced via Firebase token + Supabase RLS',
        ]}
      />
      <ChatRealtimeBadge />
    </div>
  );
}
