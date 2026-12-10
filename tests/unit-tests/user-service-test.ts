import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import bcrypt from "bcrypt";
import {
  createUserService,
  getAllUsersService,
  getUserByIdService,
  updateUserService,
  deleteUserService,
} from "../../src/services/user-service/userService.js";

vi.mock("../../src/lib/prisma.js", () => ({
  prisma: {
    user: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock("bcrypt", () => ({
  default: {
    hash: vi.fn(() => "hashed-password"),
  },
}));

const mockCreate = vi.mocked(prisma.user.create);
const mockFindMany = vi.mocked(prisma.user.findMany);
const mockFindUnique = vi.mocked(prisma.user.findUnique);
const mockUpdate = vi.mocked(prisma.user.update);
const mockDelete = vi.mocked(prisma.user.delete);

const baseUser = {
  id: "user-1",
  name: "Alice",
  email: "alice@example.com",
  createdAt: new Date(),
  updatedAt: new Date(),
  role: "USER" as const,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createUserService", () => {
  it("hashes password and creates user without explicit role", async () => {
    mockCreate.mockResolvedValue(baseUser as never);

    const result = await createUserService({
      name: "Alice",
      email: "alice@example.com",
      password: "Secret1!",
    });

    expect(bcrypt.hash).toHaveBeenCalledWith("Secret1!", 12);
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        name: "Alice",
        email: "alice@example.com",
        password: "hashed-password",
      },
      omit: { password: true },
    });
    expect(result).toEqual(baseUser);
  });

  it("passes role when provided", async () => {
    const adminUser = { ...baseUser, role: "ADMIN" as const };
    mockCreate.mockResolvedValue(adminUser as never);

    const result = await createUserService({
      name: "Admin",
      email: "admin@example.com",
      password: "Secret1!",
      role: "ADMIN",
    });

    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        name: "Admin",
        email: "admin@example.com",
        password: "hashed-password",
        role: "ADMIN",
      },
      omit: { password: true },
    });
    expect(result.role).toBe("ADMIN");
  });
});

describe("getAllUsersService", () => {
  it("returns users with default pagination", async () => {
    mockFindMany.mockResolvedValue([baseUser] as never);

    const result = await getAllUsersService();

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 20, omit: { password: true } }),
    );
    expect(result).toEqual([baseUser]);
  });

  it("caps take at 100", async () => {
    mockFindMany.mockResolvedValue([]);
    await getAllUsersService({ take: 500 });
    const call = mockFindMany.mock.calls[0]?.[0];
    expect(call?.take).toBe(100);
  });

  it("clamps negative skip to 0", async () => {
    mockFindMany.mockResolvedValue([]);
    await getAllUsersService({ skip: -10 });
    const call = mockFindMany.mock.calls[0]?.[0];
    expect(call?.skip).toBe(0);
  });

  it("enforces minimum take of 1", async () => {
    mockFindMany.mockResolvedValue([]);
    await getAllUsersService({ take: 0 });
    const call = mockFindMany.mock.calls[0]?.[0];
    expect(call?.take).toBe(1);
  });
});

describe("getUserByIdService", () => {
  it("returns user when found", async () => {
    mockFindUnique.mockResolvedValue(baseUser as never);

    const result = await getUserByIdService("user-1");

    expect(mockFindUnique).toHaveBeenCalledWith({
      where: { id: "user-1" },
      omit: { password: true },
    });
    expect(result).toEqual(baseUser);
  });

  it("throws 404 when user does not exist", async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(getUserByIdService("missing")).rejects.toMatchObject({
      statusCode: 404,
      message: "User not found",
    });
  });
});

describe("updateUserService", () => {
  it("updates and returns user", async () => {
    const updated = { ...baseUser, name: "Bob" };
    mockUpdate.mockResolvedValue(updated as never);

    const result = await updateUserService("user-1", { name: "Bob" });

    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { name: "Bob" },
      omit: { password: true },
    });
    expect(result.name).toBe("Bob");
  });
});

describe("deleteUserService", () => {
  it("calls prisma delete with the correct id", async () => {
    mockDelete.mockResolvedValue(baseUser as never);

    await deleteUserService("user-1");

    expect(mockDelete).toHaveBeenCalledWith({ where: { id: "user-1" } });
  });
});
