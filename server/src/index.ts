import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes } from "crypto";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const app = express();
const prisma = new PrismaClient();
app.use(express.json());
const PORT = 5000;
// AUTHENTICATION MIDDLEWARE
function verifyToken(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      status: "error",
      message: "Authentication required",
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      status: "error",
      message: "Invalid or expired token",
    });
  }
}
const JWT_SECRET =
  process.env.JWT_SECRET || "opmaint_ptw_secure_secret_2026";

app.use(cors());
app.use(express.json());

// ROLE MAPPING
const roleMap: Record<string, string> = {
  Requester: "REQUESTER",
  "Area Owner": "AREA_OWNER",
  "Safety Officer": "SAFETY_OFFICER",
  Administrator: "ADMIN",
  REQUESTER: "REQUESTER",
  AREA_OWNER: "AREA_OWNER",
  SAFETY_OFFICER: "SAFETY_OFFICER",
  ADMIN: "ADMIN",
};

// GENERATE USER ID
function generateUserId() {
  return `USR${Date.now()}${randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;
}

// ROOT
app.get("/", (_req, res) => {
  return res.json({
    status: "success",
    message: "PTW Backend is running",
  });
});

// HEALTH CHECK
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$connect();

    return res.json({
      status: "success",
      message: "Backend and Database Connected",
    });
  } catch (error) {
    console.error("DATABASE ERROR:", error);

    return res.status(500).json({
      status: "error",
      message: "Database connection failed",
    });
  }
});

// LOGIN
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        status: "error",
        message: "Email and password are required",
      });
    }

    const user = await prisma.user.findUnique({
      where: {
        email: String(email).trim().toLowerCase(),
      },
    });

    if (!user) {
      return res.status(401).json({
        status: "error",
        message: "Invalid email or password",
      });
    }

    const passwordMatch = await bcrypt.compare(
      String(password),
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        status: "error",
        message: "Invalid email or password",
      });
    }

    if (user.status !== "ACTIVE") {
      return res.status(403).json({
        status: "error",
        message: "Your account is inactive",
      });
    }

    const token = jwt.sign(
      {
        userId: user.userId,
        role: user.role,
      },
      JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.json({
      status: "success",
      message: "Login successful",
      token,
      user: {
        id: user.id,
        userId: user.userId,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        department: user.department,
      },
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);

    return res.status(500).json({
      status: "error",
      message: "Login failed",
    });
  }
});

// GET ALL USERS
app.get("/api/users", async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        userId: true,
        name: true,
        email: true,
        phone: true,
        department: true,
        designation: true,
        role: true,
        status: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.json({
      status: "success",
      users,
    });
  } catch (error) {
    console.error("FETCH USERS ERROR:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to fetch users",
    });
  }
});

// CREATE USER
app.post("/api/users", async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      department,
      designation,
      role,
    } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        status: "error",
        message: "Name, email, password and role are required",
      });
    }

    if (String(password).length < 8) {
      return res.status(400).json({
        status: "error",
        message: "Password must contain at least 8 characters",
      });
    }

    const normalizedEmail = String(email)
      .trim()
      .toLowerCase();

    const dbRole = roleMap[String(role)];

    if (!dbRole) {
      return res.status(400).json({
        status: "error",
        message: "Invalid role",
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (existingUser) {
      return res.status(409).json({
        status: "error",
        message: "Email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(
      String(password),
      10
    );

    const newUser = await prisma.user.create({
      data: {
        userId: generateUserId(),
        name: String(name).trim(),
        email: normalizedEmail,
        password: hashedPassword,
        phone: phone ? String(phone) : null,
        department: department
          ? String(department)
          : null,
        designation: designation
          ? String(designation)
          : null,
        role: dbRole,
        status: "ACTIVE",
      },
    });

    return res.status(201).json({
      status: "success",
      message: "User created successfully",
      user: {
        id: newUser.id,
        userId: newUser.userId,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        department: newUser.department,
        designation: newUser.designation,
        role: newUser.role,
        status: newUser.status,
      },
    });
  } catch (error) {
    console.error("CREATE USER ERROR:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to create user",
    });
  }
});

// UPDATE USER
app.put("/api/users/:userId", async (req, res) => {
  try {
    const userId = String(req.params.userId);

    const {
      name,
      email,
      phone,
      department,
      designation,
      role,
      status,
    } = req.body;

    const existingUser = await prisma.user.findUnique({
      where: { userId },
    });

    if (!existingUser) {
      return res.status(404).json({
        status: "error",
        message: "User not found",
      });
    }

    const normalizedEmail = email
      ? String(email).trim().toLowerCase()
      : existingUser.email;

    const duplicateEmail = await prisma.user.findFirst({
      where: {
        email: normalizedEmail,
        NOT: { userId },
      },
    });

    if (duplicateEmail) {
      return res.status(409).json({
        status: "error",
        message: "Email already exists",
      });
    }

    const dbRole = role
      ? roleMap[String(role)]
      : existingUser.role;

    if (!dbRole) {
      return res.status(400).json({
        status: "error",
        message: "Invalid role",
      });
    }

    const updatedStatus =
      status === undefined
        ? existingUser.status
        : status === "Inactive" || status === "INACTIVE"
          ? "INACTIVE"
          : "ACTIVE";

    const updatedUser = await prisma.user.update({
      where: { userId },
      data: {
        name: name
          ? String(name).trim()
          : existingUser.name,
        email: normalizedEmail,
        phone:
          phone !== undefined
            ? phone
              ? String(phone)
              : null
            : existingUser.phone,
        department:
          department !== undefined
            ? department
              ? String(department)
              : null
            : existingUser.department,
        designation:
          designation !== undefined
            ? designation
              ? String(designation)
              : null
            : existingUser.designation,
        role: dbRole,
        status: updatedStatus,
      },
    });

    return res.json({
      status: "success",
      message: "User updated successfully",
      user: {
        userId: updatedUser.userId,
        name: updatedUser.name,
        email: updatedUser.email,
        department: updatedUser.department,
        designation: updatedUser.designation,
        role: updatedUser.role,
        status: updatedUser.status,
      },
    });
  } catch (error) {
    console.error("UPDATE USER ERROR:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to update user",
    });
  }
});

// DEACTIVATE USER (SOFT DELETE)
app.delete("/api/users/:userId", async (req, res) => {
  try {
    const userId = String(req.params.userId);

    const existingUser = await prisma.user.findUnique({
      where: { userId },
    });

    if (!existingUser) {
      return res.status(404).json({
        status: "error",
        message: "User not found",
      });
    }

    await prisma.user.update({
      where: { userId },
      data: {
        status: "INACTIVE",
      },
    });

    return res.json({
      status: "success",
      message: "User deactivated successfully",
    });
  } catch (error) {
    console.error("DEACTIVATE USER ERROR:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to deactivate user",
    });
  }
});
// CREATE PERMIT
app.post("/api/permits", async (req, res) => {
  try {
    const {
      title,
      permitType,
      description,
      area,
      plannedStart,
      plannedEnd,
      requesterId,
    } = req.body;

    if (
      !title ||
      !permitType ||
      !description ||
      !area ||
      !plannedStart ||
      !plannedEnd ||
      !requesterId
    ) {
      return res.status(400).json({
        status: "error",
        message: "All required permit fields must be provided",
      });
    }

    const startDate = new Date(`${plannedStart}T00:00:00.000Z`);
    const endDate = new Date(`${plannedEnd}T23:59:59.999Z`);

    if (
      isNaN(startDate.getTime()) ||
      isNaN(endDate.getTime()) ||
      endDate < startDate
    ) {
      return res.status(400).json({
        status: "error",
        message: "Invalid permit dates",
      });
    }

    const requester = await prisma.user.findUnique({
      where: { id: Number(requesterId) },
    });

    if (!requester || requester.status !== "ACTIVE") {
      return res.status(400).json({
        status: "error",
        message: "Valid active requester not found",
      });
    }

    const selectedArea = await prisma.area.findFirst({
      where: {
        name: String(area),
      },
      include: {
        plant: true,
      },
    });

    if (!selectedArea) {
      return res.status(400).json({
        status: "error",
        message: "Selected area not found in database",
      });
    }

    const permitCount = await prisma.permit.count();

    const permit = await prisma.permit.create({
      data: {
        permitNumber: `PTW-${new Date().getFullYear()}-${String(
          permitCount + 1
        ).padStart(3, "0")}`,
        permitType: String(permitType),
        title: String(title).trim(),
        description: String(description).trim(),
        status: "PENDING_APPROVAL",
        plannedStart: startDate,
        plannedEnd: endDate,
        requesterId: requester.id,
        plantId: selectedArea.plantId,
        areaId: selectedArea.id,
      },
      include: {
        requester: true,
        plant: true,
        area: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        permitId: permit.id,
        actorId: requester.id,
        action: "PERMIT_CREATED",
        newValue: "PENDING_APPROVAL",
        details: "New permit submitted for approval",
      },
    });

    return res.status(201).json({
      status: "success",
      message: "Permit created successfully",
      permit,
    });
  } catch (error) {
    console.error("CREATE PERMIT ERROR:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to create permit",
    });
  }
});
// UPDATE PERMIT STATUS
app.put("/api/permits/:permitNumber/status", verifyToken, async (req, res) => {
 const userRole = (req as any).user?.role;

if (!["ADMIN", "AREA_OWNER", "SAFETY_OFFICER"].includes(userRole)) {
  return res.status(403).json({
    status: "error",
    message: "You are not authorized to update permit status",
  });
}
  try {
    const permitNumber = String(req.params.permitNumber);
    const { status } = req.body;

    const statusMap: Record<string, string> = {
      Draft: "DRAFT",
      "Pending Approval": "PENDING_APPROVAL",
      Approved: "APPROVED",
      Active: "ACTIVE",
      Closed: "CLOSED",
      Rejected: "REJECTED",
    };

    const dbStatus = statusMap[String(status)];

    if (!dbStatus) {
      return res.status(400).json({
        status: "error",
        message: "Invalid permit status",
      });
    }

    const existingPermit = await prisma.permit.findUnique({
      where: { permitNumber },
    });

    if (!existingPermit) {
      return res.status(404).json({
        status: "error",
        message: "Permit not found",
      });
    }

    const updatedPermit = await prisma.permit.update({
      where: { permitNumber },
      data: { status: dbStatus },
    });

    return res.json({
      status: "success",
      message: "Permit status updated successfully",
      permit: updatedPermit,
    });
  } catch (error) {
    console.error("UPDATE PERMIT STATUS ERROR:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to update permit status",
    });
  }
});
// GET ALL PERMITS
app.get("/api/permits", async (_req, res) => {
  try {
    const permits = await prisma.permit.findMany({
      include: {
        requester: {
          select: {
            userId: true,
            name: true,
            email: true,
          },
        },
        plant: true,
        area: true,
        equipment: true,
        approvals: true,
        workLogs: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.json({
      status: "success",
      permits,
    });
  } catch (error) {
    console.error("FETCH PERMITS ERROR:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to fetch permits",
    });
  }
});

// START SERVER
app.listen(PORT, () => {
  console.log(
    `PTW Backend running at http://localhost:${PORT}`
  );
});

// DISCONNECT DATABASE
process.on("SIGINT", async () => {
  await prisma.$disconnect();
  process.exit(0);
});