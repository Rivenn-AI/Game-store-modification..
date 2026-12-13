export enum ProductCollection {
  GAMING_PC = "GAMING_PC",
  LAPTOP = "LAPTOP",
  MONITOR = "MONITOR",
  ACCESSORY = "ACCESSORY",
  COMPONENT = "COMPONENT",
  OTHER = "OTHER",
}

export enum ProductStatus {
  PAUSE = "PAUSE",
  PROCESS = "PROCESS",
  DELETE = "DELETE",
}

export enum ProductBrand {
  ASUS_ROG = "ASUS_ROG",
  MSI = "MSI",
  RAZER = "RAZER",
  CORSAIR = "CORSAIR",
  LOGITECH = "LOGITECH",
  LENOVO_LEGION = "LENOVO_LEGION",
  OTHER = "OTHER",
}

// Parts for the "Build your own PC" page
export enum ComponentType {
  CASE = "CASE",
  MOTHERBOARD = "MOTHERBOARD",
  CPU = "CPU",
  COOLER = "COOLER",
  RAM = "RAM",
  GPU = "GPU",
  STORAGE = "STORAGE",
  FAN = "FAN",
  PSU = "PSU",
  MONITOR = "MONITOR",
  KEYBOARD = "KEYBOARD",
  MOUSE = "MOUSE",
}

// The PC cannot work without these. All of them in one order give a discount
export const MAIN_PARTS: ComponentType[] = [
  ComponentType.CASE,
  ComponentType.MOTHERBOARD,
  ComponentType.CPU,
  ComponentType.COOLER,
  ComponentType.RAM,
  ComponentType.GPU,
  ComponentType.STORAGE,
  ComponentType.PSU,
];

// Sold only on the "Build your own PC" page, not shown in the shop
export const BUILD_ONLY_PARTS: ComponentType[] = [
  ...MAIN_PARTS,
  ComponentType.FAN,
];
