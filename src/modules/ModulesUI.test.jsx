// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MegaCloudModule from './mega-cloud/index.jsx';
import MemoriesModule from './memories/index.jsx';
import SafetyLockerModule from './safety-locker/index.jsx';
import PrivateChatModule from './private-chat/index.jsx';
import QuotesModule from './quotes/index.jsx';
import { encryptVaultPayload } from './safety-locker/services/vaultCrypto.js';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { uid: 'uid-1', email: 'prasanthgokul736@gmail.com' },
    logout: vi.fn(),
  }),
}));

vi.mock('../services/mega/megaApi.js', () => ({
  buildMediaStreamUrl: (p) => `http://localhost:4000${p}`,
  megaApi: {
    getStatus: vi.fn().mockResolvedValue({
      sdk: 'megajs',
      configured: true,
      connected: true,
      accountMask: 'g***@gmail.com',
      folderMap: {
        sharedPhotos: 'MEGA/SHARED/PHOTOS',
        sharedMemories: 'MEGA/SHARED/MEMORIES',
      },
    }),
    connect: vi.fn(),
    disconnect: vi.fn(),
    bootstrapFolders: vi.fn().mockResolvedValue([]),
    createFolder: vi.fn().mockResolvedValue({}),
    listFiles: vi.fn().mockResolvedValue({
      folderPath: '/',
      total: 1,
      page: 1,
      limit: 24,
      items: [
        {
          nodeId: 'n1',
          name: 'beach.jpg',
          size: 2048,
          directory: false,
          mediaType: 'image',
          path: '/MEGA/SHARED/PHOTOS/beach.jpg',
          timestamp: '2026-12-01T10:00:00.000Z',
        },
      ],
    }),
    getStreamToken: vi.fn().mockResolvedValue({ streamPath: '/api/mega/stream/n1?token=abc' }),
    uploadFile: vi.fn(),
    deleteFile: vi.fn(),
  },
}));

vi.mock('./memories/services/memoriesService.js', () => ({
  memoriesService: {
    listAlbums: vi.fn().mockResolvedValue({
      configured: true,
      items: [{ id: 'alb-1', name: 'Our First Memories' }],
    }),
    listMemories: vi.fn().mockResolvedValue({
      configured: true,
      supabaseConfigured: true,
      megaConnected: true,
      total: 2,
      page: 1,
      limit: 24,
      unsavedMegaCount: 1,
      items: [
        {
          id: 'mem-1',
          source: 'supabase',
          isSaved: true,
          title: 'First Coffee',
          caption: 'Warm rain outside.',
          memory_date: '2026-02-14',
          is_favorite: true,
          memory_albums: { name: 'Our First Memories' },
          memory_files: [
            {
              mega_node_id: 'n1',
              media_type: 'image',
              file_name: 'coffee.jpg',
              streamPath: '/api/mega/stream/n1?token=abc',
            },
          ],
        },
        {
          id: 'mega:n2',
          source: 'mega',
          isSaved: false,
          title: 'Sunset Beach',
          caption: '',
          memory_date: '2026-03-01',
          is_favorite: false,
          memory_albums: null,
          memory_files: [
            {
              mega_node_id: 'n2',
              media_type: 'image',
              file_name: 'sunset_beach.jpg',
              streamPath: '/api/mega/stream/n2?token=def',
            },
          ],
        },
      ],
    }),
    createAlbum: vi.fn(),
    uploadMemory: vi.fn(),
    importMegaMemory: vi.fn().mockResolvedValue({}),
    syncAllMega: vi.fn().mockResolvedValue({ importedCount: 1 }),
    updateMemory: vi.fn(),
    deleteMemory: vi.fn(),
  },
}));

vi.mock('./safety-locker/services/safetyLockerService.js', () => ({
  safetyLockerService: {
    listRecords: vi.fn(),
    createRecord: vi.fn(),
    updateRecord: vi.fn(),
    deleteRecord: vi.fn(),
  },
}));

vi.mock('./private-chat/services/privateChatService.js', () => ({
  privateChatService: {
    listMessages: vi.fn().mockResolvedValue({
      configured: true,
      currentUserId: 'u-1',
      partners: [
        { id: 'u-1', display_name: 'Gokul' },
        { id: 'u-2', display_name: 'Sharanya' },
      ],
      items: [
        {
          id: 'msg-1',
          sender_id: 'u-1',
          body: 'Miss you!',
          created_at: '2026-12-09T12:00:00.000Z',
          read_at: '2026-12-09T12:01:00.000Z',
          chat_attachments: [],
        },
      ],
    }),
    sendText: vi.fn().mockResolvedValue({}),
    sendAttachment: vi.fn(),
    markRead: vi.fn(),
    deleteMessage: vi.fn(),
  },
}));

vi.mock('./quotes/services/quotesService.js', () => ({
  quotesService: {
    listQuotes: vi.fn().mockResolvedValue({
      configured: true,
      items: [
        {
          id: 'q-1',
          quote_text: 'Forever begins with you.',
          author: 'Us',
          category: 'daily_love',
          is_favorite: true,
          is_daily_featured: true,
        },
      ],
    }),
    getDailyQuote: vi.fn().mockResolvedValue({
      configured: true,
      quote: { quote_text: 'Forever begins with you.', author: 'Us' },
    }),
    createQuote: vi.fn(),
    toggleFavorite: vi.fn(),
    setDailyFeatured: vi.fn(),
    deleteQuote: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
});

describe('Phases 6-10 interactive module UIs', () => {
  it('renders MEGA Cloud connected state and real file listing', async () => {
    render(
      <MemoryRouter>
        <MegaCloudModule />
      </MemoryRouter>
    );

    expect(await screen.findByText('beach.jpg')).toBeTruthy();
    expect(screen.getByText('MEGA Connected')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Upload to MEGA/i })).toBeTruthy();
  });

  it('renders Memories gallery with live MEGA media, categories, edit modal, and Timeline view', async () => {
    render(
      <MemoryRouter>
        <MemoriesModule />
      </MemoryRouter>
    );

    expect(await screen.findByText('First Coffee')).toBeTruthy();
    expect(screen.getByText('Sunset Beach')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Our First Memories' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save \/ Edit/i }));
    expect(await screen.findByText('Save & Edit MEGA Memory')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getByRole('button', { name: /Timeline/i }));
    expect(screen.getByText(/Warm rain outside\./)).toBeTruthy();
  });

  it('unlocks Safety Locker with AES-256-GCM decryption and masks sensitive notes until revealed', async () => {
    const { safetyLockerService } = await import('./safety-locker/services/safetyLockerService.js');
    const encrypted = await encryptVaultPayload(
      { title: 'Secret Pin', password: 'pin-9999', notes: 'Hidden note text' },
      'passphrase-123'
    );
    safetyLockerService.listRecords.mockResolvedValue({
      configured: true,
      items: [
        {
          id: 'v-1',
          category: 'password',
          is_locked_sensitive: true,
          ...encrypted,
        },
      ],
    });

    render(
      <MemoryRouter>
        <SafetyLockerModule />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText(/Enter Vault Passphrase/i), {
      target: { value: 'passphrase-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Safety Locker/i }));

    expect(await screen.findByText('Secret Pin')).toBeTruthy();
    expect(screen.queryByText(/pin-9999/)).toBeNull();
    expect(screen.getByRole('button', { name: /Reveal/i })).toBeTruthy();
  });

  it('renders Private Chat conversation and message composer', async () => {
    render(
      <MemoryRouter>
        <PrivateChatModule />
      </MemoryRouter>
    );

    expect(await screen.findByText('Miss you!')).toBeTruthy();
    expect(screen.getByText('Private Chat with Sharanya')).toBeTruthy();
    expect(screen.getByPlaceholderText(/Write a private message/i)).toBeTruthy();
  });

  it('renders Quotes hub with featured quote and custom quote toggle', async () => {
    render(
      <MemoryRouter>
        <QuotesModule />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText(/Forever begins with you\./).length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Custom Quote/i }));
    expect(screen.getByPlaceholderText(/Write a romantic quote/i)).toBeTruthy();
  });
});
