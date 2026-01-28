

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
}

export interface Chapter {
  id: string;
  title: string;
  content: string;
}

export interface BookTeaser {
  id: string;
  title: string;
  author: string;
  genre: string;
  description: string;
  coverColor: string;
}

export interface Book extends BookTeaser {
  chapters: Chapter[];
  createdAt: number;
  lastReadChapterIndex?: number;
  folderId?: string | null;
}

export interface Folder {
  id: string;
  name: string;
  color: string;
  icon?: string;
  bookIds: string[];
}

export type ThemeType = 'light' | 'dark' | 'sepia';
export type FontType = 'sans' | 'serif' | 'mono';

export interface UserSettings {
  theme: ThemeType;
  fontSize: number;
  fontFamily: FontType;
  lineHeight: number;
  letterSpacing: number;
  margins: number;
  paragraphSpacing: number;
}

// Tipos de error estructurados para manejo de API
export class NetworkError extends Error {
  constructor(message: string = "Error de conexión a la red. Por favor, revisa tu conexión a Internet.") {
    super(message);
    this.name = "NetworkError";
  }
}

export class QuotaError extends Error {
  constructor(message: string = "Límite de cuota de la API alcanzado. Espera un momento e inténtalo de nuevo.") {
    super(message);
    this.name = "QuotaError";
  }
}

export class ApiError extends Error {
  constructor(message: string = "Error inesperado de la API. Por favor, inténtalo de nuevo más tarde.") {
    super(message);
    this.name = "ApiError";
  }
}
