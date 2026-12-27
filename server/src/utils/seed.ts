import bcrypt from "bcryptjs";
import { User } from "@/models/User.model";

export async function seedAdmin() {
  try {
    const existing = await User.findOne({ email: "admin@formbuilder.com" });
    if (!existing) {
      const hashed = await bcrypt.hash("admin123", 12);
      await User.create({
        name: "Super Admin",
        email: "admin@formbuilder.com",
        password: hashed,
        role: "SUPER_ADMIN",
        isActive: true,
        isSuspended: false,
      });
      console.log("Seeded Super Admin: admin@formbuilder.com / admin123");
    } else if (existing.role !== "SUPER_ADMIN") {
      existing.role = "SUPER_ADMIN";
      existing.isActive = true;
      existing.isSuspended = false;
      await existing.save();
      console.log("Updated admin@formbuilder.com role to SUPER_ADMIN");
    } else {
      console.log("Super Admin already exists: admin@formbuilder.com");
    }
  } catch (err) {
    console.error("Failed to seed admin", err);
    throw err;
  }
}
