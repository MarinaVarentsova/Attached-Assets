import { createContext, useContext, useState, type ReactNode } from "react";
import type { Defect } from "@workspace/api-client-react";

export type DefectClient = Defect & {
  labelX: number;
  labelY: number;
  labelText: string;
};

export type PhotoFile = {
  id: string;
  file: File;
  fileName: string;
  status: "waiting" | "processing" | "done" | "error";
  defects: DefectClient[];
  isMock: boolean;
  errorMessage?: string;
  objectUrl: string;
};

type DefectUpdater =
  | Partial<DefectClient>
  | ((prev: DefectClient) => Partial<DefectClient>);

interface PhotoContextType {
  photos: PhotoFile[];
  addPhotos: (files: File[]) => void;
  updatePhoto: (id: string, updates: Partial<PhotoFile>) => void;
  removePhoto: (id: string) => void;
  clearPhotos: () => void;
  updateDefect: (
    photoId: string,
    defectId: string,
    updater: DefectUpdater,
  ) => void;
  addDefect: (photoId: string, defect: DefectClient) => void;
  removeDefect: (photoId: string, defectId: string) => void;
}

const PhotoContext = createContext<PhotoContextType | undefined>(undefined);

export function PhotoProvider({ children }: { children: ReactNode }) {
  const [photos, setPhotos] = useState<PhotoFile[]>([]);

  const addPhotos = (files: File[]) => {
    const newPhotos: PhotoFile[] = files.map(file => ({
      id: crypto.randomUUID(),
      file,
      fileName: file.name,
      status: "waiting",
      defects: [],
      isMock: false,
      objectUrl: URL.createObjectURL(file),
    }));
    setPhotos(prev => [...prev, ...newPhotos]);
  };

  const updatePhoto = (id: string, updates: Partial<PhotoFile>) => {
    setPhotos(prev =>
      prev.map(photo => (photo.id === id ? { ...photo, ...updates } : photo)),
    );
  };

  const removePhoto = (id: string) => {
    setPhotos(prev => {
      const removed = prev.find(p => p.id === id);
      if (removed) URL.revokeObjectURL(removed.objectUrl);
      return prev.filter(p => p.id !== id);
    });
  };

  const clearPhotos = () => {
    setPhotos(prev => {
      prev.forEach(p => URL.revokeObjectURL(p.objectUrl));
      return [];
    });
  };

  const updateDefect = (
    photoId: string,
    defectId: string,
    updater: DefectUpdater,
  ) => {
    setPhotos(prev =>
      prev.map(photo => {
        if (photo.id !== photoId) return photo;
        return {
          ...photo,
          defects: photo.defects.map(d => {
            if (d.id !== defectId) return d;
            const patch =
              typeof updater === "function" ? updater(d) : updater;
            return { ...d, ...patch, editedByUser: true };
          }),
        };
      }),
    );
  };

  const addDefect = (photoId: string, defect: DefectClient) => {
    setPhotos(prev =>
      prev.map(photo => {
        if (photo.id !== photoId) return photo;
        return { ...photo, defects: [...photo.defects, defect] };
      }),
    );
  };

  const removeDefect = (photoId: string, defectId: string) => {
    setPhotos(prev =>
      prev.map(photo => {
        if (photo.id !== photoId) return photo;
        return {
          ...photo,
          defects: photo.defects.filter(d => d.id !== defectId),
        };
      }),
    );
  };

  return (
    <PhotoContext.Provider
      value={{
        photos,
        addPhotos,
        updatePhoto,
        removePhoto,
        clearPhotos,
        updateDefect,
        addDefect,
        removeDefect,
      }}
    >
      {children}
    </PhotoContext.Provider>
  );
}

export function usePhotos() {
  const context = useContext(PhotoContext);
  if (context === undefined) {
    throw new Error("usePhotos must be used within a PhotoProvider");
  }
  return context;
}
