
import React, { useState, useEffect } from 'react';
import { Book, UserSettings, BookTeaser, Folder, User, NetworkError, QuotaError, ApiError } from './types';
import Library from './components/Library';
import Reader from './components/Reader';
import Discover from './components/Discover';
import Settings from './components/Settings';
import Navigation from './components/Navigation';
import { generateDiscoveryFeedInBatches, fetchFullBookContent } from './services/geminiService';
import { motion, AnimatePresence } from 'framer-motion';

// Claves de almacenamiento generales (para el ID de usuario)
const USER_DATA_PREFIX = 'litio_v3_user_';

// Función para obtener claves de almacenamiento específicas de un usuario
const getScopedStorageKey = (baseKey: string, userId: string): string => `${baseKey}_${userId}`;

// Usuario predeterminado al eliminar el login
const DEFAULT_USER: User = {
  id: 'default-litio-user-v3', // ID único para el usuario predeterminado
  email: 'lector@litio.app',
  name: 'Lector AI'
};

const App: React.FC = () => {
  // El usuario ahora es fijo y predeterminado
  const [user] = useState<User>(DEFAULT_USER);
  const [activeTab, setActiveTab] = useState<'library' | 'discover' | 'settings'>('library');
  const [books, setBooks] = useState<Book[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loansFeed, setLoansFeed] = useState<BookTeaser[]>([]);
  const [isLoansLoading, setIsLoansLoading] = useState(false);
  const [currentBook, setCurrentBook] = useState<Book | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null); // Nuevo estado para errores globales
  
  const [settings, setSettings] = useState<UserSettings>({
    theme: 'light',
    fontSize: 18,
    fontFamily: 'sans',
    lineHeight: 1.6,
    letterSpacing: 0,
    margins: 20,
    paragraphSpacing: 1.5
  });

  // Efecto persistente de Tema (ejecutar siempre)
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    const bgColors = { light: '#f8fafc', dark: '#000000', sepia: '#f4ead5' };
    root.style.backgroundColor = bgColors[settings.theme] || bgColors.light;
  }, [settings.theme]);

  // Carga de datos específicos del usuario (libros, carpetas, ajustes) al montar la app
  useEffect(() => {
    // Si no hay usuario (lo cual no debería ocurrir con el usuario DEFAULT_USER), limpiar el estado
    if (!user) { 
      setBooks([]);
      setFolders([]);
      setLoansFeed([]);
      setSettings({
        theme: 'light', fontSize: 18, fontFamily: 'sans', lineHeight: 1.6, letterSpacing: 0, margins: 20, paragraphSpacing: 1.5
      });
      setCurrentBook(null);
      setActiveTab('library');
      return;
    }

    const userBooksKey = getScopedStorageKey(USER_DATA_PREFIX + 'books', user.id);
    const userFoldersKey = getScopedStorageKey(USER_DATA_PREFIX + 'folders', user.id);
    const userSettingsKey = getScopedStorageKey(USER_DATA_PREFIX + 'settings', user.id);

    try {
      const savedBooks = localStorage.getItem(userBooksKey);
      setBooks(savedBooks ? JSON.parse(savedBooks) : []);

      const savedFolders = localStorage.getItem(userFoldersKey);
      setFolders(savedFolders ? JSON.parse(savedFolders) : []);

      const savedSettings = localStorage.getItem(userSettingsKey);
      setSettings(savedSettings ? JSON.parse(savedSettings) : {
        theme: 'light', fontSize: 18, fontFamily: 'sans', lineHeight: 1.6, letterSpacing: 0, margins: 20, paragraphSpacing: 1.5
      });
    } catch (e) {
      console.error(`Error cargando datos para el usuario ${user.id}:`, e);
      setBooks([]);
      setFolders([]);
      setSettings({ theme: 'light', fontSize: 18, fontFamily: 'sans', lineHeight: 1.6, letterSpacing: 0, margins: 20, paragraphSpacing: 1.5 });
    }
  }, [user]); // Este efecto se ejecuta una vez al montar, con el usuario predeterminado

  // Guardado persistente automático de datos específicos del usuario
  useEffect(() => {
    if (user) {
      localStorage.setItem(getScopedStorageKey(USER_DATA_PREFIX + 'books', user.id), JSON.stringify(books));
      localStorage.setItem(getScopedStorageKey(USER_DATA_PREFIX + 'folders', user.id), JSON.stringify(folders));
      localStorage.setItem(getScopedStorageKey(USER_DATA_PREFIX + 'settings', user.id), JSON.stringify(settings));
    }
  }, [books, folders, settings, user]); // Depende de user para asegurar que se use la clave correcta

  // Función para añadir un libro al catálogo del usuario
  const handleAddBook = async (teaser: BookTeaser) => {
    try {
      const fullBook = await fetchFullBookContent(teaser);
      setBooks(prev => [fullBook, ...prev]);
      setActiveTab('library');
    } catch (error: any) {
      let message = "Error desconocido al añadir el libro.";
      if (error instanceof NetworkError) message = error.message;
      else if (error instanceof QuotaError) message = error.message;
      else if (error instanceof ApiError) message = error.message;
      else message = "Error al conectar con la IA. ¿Conexión o cuota?";
      setGlobalError(message);
    }
  };

  // Función para refrescar el feed de descubrimiento
  const handleRefreshDiscover = async () => {
    setIsLoansLoading(true);
    // Limpiamos el feed actual para que parezca que se carga un nuevo lote
    setLoansFeed([]); 
    try {
      await generateDiscoveryFeedInBatches((newBatch) => setLoansFeed(prev => [...prev, ...newBatch]));
    } catch (error: any) {
      let message = "Error desconocido al cargar el feed.";
      if (error instanceof NetworkError) message = error.message;
      else if (error instanceof QuotaError) message = error.message;
      else if (error instanceof ApiError) message = error.message;
      else message = "Error al conectar con la IA para el feed. ¿Conexión o cuota?";
      setGlobalError(message);
    } finally {
      setIsLoansLoading(false);
    }
  };

  // Carga inicial del feed de descubrimientos al iniciar la app o al cambiar a la pestaña Discover por primera vez
  useEffect(() => {
    if (activeTab === 'discover' && loansFeed.length === 0 && !isLoansLoading) {
      handleRefreshDiscover();
    }
  }, [activeTab, loansFeed.length, isLoansLoading]);


  return (
    <div className="min-h-screen pb-40 transition-colors duration-500 bg-[var(--bg-color)]">
      {/* Header - Aumentado z-index para estar sobre elementos sticky de Discover */}
      <header className="px-6 pt-12 pb-6 sticky top-0 z-30 border-b border-black/[0.05] dark:border-white/[0.05]" style={{ backgroundColor: 'var(--bg-color)' }}>
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white font-black text-xs shadow-xl rotate-3">
              {user.name.substring(0, 1).toUpperCase()}
            </div>
            <div>
              <h1 className="text-sm font-black tracking-tight text-[var(--text-high)] leading-none uppercase">
                {activeTab === 'library' ? 'Mi Estantería' : activeTab === 'discover' ? 'Préstamos' : 'Ajustes'}
              </h1>
              <p className="text-[9px] font-black uppercase opacity-40 mt-1 tracking-widest text-[var(--text-mid)]">{user.email}</p>
            </div>
          </div>
          {/* Botón de Logout eliminado */}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 pt-8">
        {activeTab === 'library' && (
          <Library 
            books={books} folders={folders}
            onOpenBook={setCurrentBook} onDeleteBook={(id) => setBooks(b => b.filter(x => x.id !== id))}
            onNewBook={() => setActiveTab('discover')}
            onCreateFolder={(name, color, icon) => setFolders(prev => [...prev, { id: crypto.randomUUID(), name, color, icon, bookIds: [] }])}
            onMoveBook={(bookId, folderId) => {
              setFolders(f => f.map(x => ({ ...x, bookIds: x.id === folderId ? [...x.bookIds, bookId] : x.bookIds.filter(id => id !== bookId) })));
              setBooks(b => b.map(x => x.id === bookId ? { ...x, folderId } : x));
            }}
            onDeleteFolder={(id) => {
              setFolders(f => f.filter(x => x.id !== id));
              setBooks(b => b.map(x => x.folderId === id ? { ...x, folderId: null } : x));
            }}
          />
        )}
        {activeTab === 'discover' && (
          <Discover feed={loansFeed} loading={isLoansLoading} onRefresh={handleRefreshDiscover} onBookAdded={handleAddBook} existingBookIds={books.map(b => b.id)} />
        )}
        {activeTab === 'settings' && (
          <Settings settings={settings} onUpdateSettings={setSettings} />
        )}
      </main>

      <Navigation activeTab={activeTab} onTabChange={setActiveTab} />

      {currentBook && (
        <Reader 
          book={currentBook} settings={settings} onClose={() => setCurrentBook(null)} onUpdateBook={(updated) => {
            setBooks(prev => prev.map(b => b.id === updated.id ? updated : b));
            setCurrentBook(updated);
          }}
          onError={(msg) => setGlobalError(msg)} // Pasar el callback de error al Reader
        />
      )}

      {/* Global Error Message Toast */}
      <AnimatePresence>
        {globalError && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: 'spring', damping: 20, stiffness: 200 }}
            className="fixed bottom-28 left-0 right-0 z-50 flex justify-center px-4"
            style={{ willChange: 'transform, opacity' }} /* Sugerencia para optimización */
          >
            <div className="bg-red-600 text-white p-4 rounded-xl shadow-xl flex items-center justify-between gap-4 max-w-sm w-full">
              <p className="text-sm font-medium flex-1">{globalError}</p>
              <button onClick={() => setGlobalError(null)} className="p-2 rounded-full hover:bg-white/20 transition-all">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;