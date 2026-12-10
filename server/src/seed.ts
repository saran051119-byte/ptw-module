import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Creating demo data...");

  // Password encryption
  const adminPassword = await bcrypt.hash("Admin@123", 10);
  const demoPassword = await bcrypt.hash("User@123", 10);

  // Create Plant
  const plant = await prisma.plant.upsert({
    where: { code: "PLANT001" },
    update: {},
    create: {
      name: "Main Manufacturing Plant",
      code: "PLANT001",
      location: "Tamil Nadu",
    },
  });

  // Create Areas
  const productionArea = await prisma.area.upsert({
    where: {
      code_plantId: {
        code: "AREA001",
        plantId: plant.id,
      },
    },
    update: {},
    create: {
      name: "Production Area",
      code: "AREA001",
      plantId: plant.id,
    },
  });

  const maintenanceArea = await prisma.area.upsert({
    where: {
      code_plantId: {
        code: "AREA002",
        plantId: plant.id,
      },
    },
    update: {},
    create: {
      name: "Maintenance Area",
      code: "AREA002",
      plantId: plant.id,
    },
  });

  // Create Equipment
  const equipmentList = [
    { name: "Industrial Boiler", assetCode: "AST001" },
    { name: "Air Compressor", assetCode: "AST002" },
    { name: "Generator", assetCode: "AST003" },
    { name: "Hydraulic Pump", assetCode: "AST004" },
    { name: "Electrical Panel", assetCode: "AST005" },
    { name: "Cooling Tower", assetCode: "AST006" },
  ];

  for (const equipment of equipmentList) {
    await prisma.equipment.upsert({
      where: { assetCode: equipment.assetCode },
      update: {},
      create: {
        ...equipment,
        areaId: productionArea.id,
      },
    });
  }

  // Create Admin
  await prisma.user.upsert({
    where: { email: "admin@opmaint.com" },
    update: {
      password: adminPassword,
    },
    create: {
      userId: "ADM0001",
      name: "System Admin",
      email: "admin@opmaint.com",
      password: adminPassword,
      phone: "9876543210",
      department: "Administration",
      designation: "Administrator",
      role: "ADMIN",
      status: "ACTIVE",
      plantId: plant.id,
      areaId: productionArea.id,
    },
  });

  // Create Area Owner
  await prisma.user.upsert({
    where: { email: "areaowner@opmaint.com" },
    update: {},
    create: {
      userId: "USR0001",
      name: "Area Owner",
      email: "areaowner@opmaint.com",
      password: demoPassword,
      role: "AREA_OWNER",
      status: "ACTIVE",
      plantId: plant.id,
      areaId: productionArea.id,
    },
  });

  // Create Safety Officer
  await prisma.user.upsert({
    where: { email: "safety@opmaint.com" },
    update: {},
    create: {
      userId: "USR0002",
      name: "Safety Officer",
      email: "safety@opmaint.com",
      password: demoPassword,
      role: "SAFETY_OFFICER",
      status: "ACTIVE",
      plantId: plant.id,
      areaId: maintenanceArea.id,
    },
  });

  // Create Requester
  await prisma.user.upsert({
    where: { email: "requester@opmaint.com" },
    update: {},
    create: {
      userId: "USR0003",
      name: "Demo Requester",
      email: "requester@opmaint.com",
      password: demoPassword,
      role: "REQUESTER",
      status: "ACTIVE",
      plantId: plant.id,
      areaId: productionArea.id,
    },
  });

  console.log("Demo data created successfully!");
  console.log("Admin Email: admin@opmaint.com");
  console.log("Admin Password: Admin@123");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });