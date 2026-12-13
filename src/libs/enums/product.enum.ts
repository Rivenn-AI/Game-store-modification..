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

// Parts for the "Build your own PC" page (only for the COMPONENT collection)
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
}
