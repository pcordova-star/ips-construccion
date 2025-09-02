import { collection, writeBatch, Timestamp, doc } from "firebase/firestore";
import { db } from "./firebase";

const initialMaterials = [
  { name: "Petróleo", unit: "Litros", stock: 1500 },
  { name: "Cemento", unit: "Sacos", stock: 200 },
  { name: "Arena", unit: "m3", stock: 50 },
  { name: "Grava", unit: "m3", stock: 75 },
  { name: "Clavos 2 pulg.", unit: "Kg", stock: 150 },
  { name: "Tornillos", unit: "Cajas", stock: 300 },
  { name: "Guantes de seguridad", unit: "Pares", stock: 120 },
  { name: "Cascos de seguridad", unit: "Unidad", stock: 45 },
  { name: "Lentes de seguridad", unit: "Unidad", stock: 80 },
  { name: "Taladro percutor", unit: "Unidad", stock: 10 },
  { name: "Sierra circular", unit: "Unidad", stock: 5 },
];

export async function seedMaterials() {
  const materialsCol = collection(db, "materials");
  const batch = writeBatch(db);

  initialMaterials.forEach((material) => {
    const docRef = doc(materialsCol); // Automatically generate unique ID
    batch.set(docRef, {
        ...material,
        lastMovement: Timestamp.now()
    });
  });

  try {
    await batch.commit();
    console.log("Successfully seeded materials collection.");
  } catch (error) {
    console.error("Error seeding materials collection: ", error);
  }
}
