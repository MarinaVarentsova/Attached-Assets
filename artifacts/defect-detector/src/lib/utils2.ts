export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64String = reader.result as string;
      const b64 = base64String.split(",")[1];
      resolve(b64);
    };
    reader.onerror = (error) => reject(error);
  });
};

export const defectTypeMap: Record<string, string> = {
  crack: "Трещина",
  chip: "Скол",
  stain: "Пятно",
  leak: "Протечка",
  finish_damage: "Повреждение отделки",
  uneven_surface: "Неровная поверхность",
  moisture: "Влага",
  tile_damage: "Повреждение плитки",
  deformation: "Деформация",
  installation_defect: "Дефект монтажа",
  other: "Другое",
};
