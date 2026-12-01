import "reflect-metadata";
import { ForbiddenException } from "@nestjs/common";
import { PATH_METADATA } from "@nestjs/common/constants.js";
import { Test } from "@nestjs/testing";
import { REQUIRED_ROLES } from "../auth/guards/guards.constants.js";
import { RolesGuard } from "../auth/guards/roles.guard.js";
import { ShadowingController } from "./shadowing.controller.js";

/** NP-703: learners cannot reach the admin shadowing routes (403), and learner routes need no role. */
describe("ShadowingController roles", () => {
  const proto = ShadowingController.prototype as unknown as Record<string, () => unknown>;
  const routes = Object.getOwnPropertyNames(proto)
    .filter((name) => name !== "constructor")
    .map((name) => ({
      name,
      handler: proto[name],
      path: String(Reflect.getMetadata(PATH_METADATA, proto[name]) ?? ""),
      roles: (Reflect.getMetadata(REQUIRED_ROLES, proto[name]) as string[] | undefined) ?? [],
    }));

  it("puts every admin/… route behind the content-admin roles, and no learner route", () => {
    const admin = routes.filter((r) => r.path.startsWith("admin/"));
    expect(admin.length).toBe(12);
    for (const r of admin) expect(r.roles, r.name).toEqual(expect.arrayContaining(["ADMIN", "SUPER_ADMIN"]));
    for (const r of admin) expect(r.roles, r.name).not.toContain("USER");
    for (const r of routes.filter((x) => x.path.startsWith("shadowing/"))) expect(r.roles, r.name).toEqual([]);
  });

  it("RolesGuard answers 403 to a learner on an admin route and lets an admin through", async () => {
    const app = await Test.createTestingModule({ providers: [RolesGuard] }).compile();
    const guard = app.get(RolesGuard);
    const ctx = (handler: () => unknown, role: string) =>
      ({
        getHandler: () => handler,
        getClass: () => ShadowingController,
        switchToHttp: () => ({ getRequest: () => ({ user: { sub: "u", role, lang: "vi" } }) }),
      }) as never;
    for (const name of ["create", "publish", "adminList", "parse"]) {
      expect(() => guard.canActivate(ctx(proto[name], "USER"))).toThrow(ForbiddenException);
      expect(guard.canActivate(ctx(proto[name], "ADMIN"))).toBe(true);
    }
    expect(guard.canActivate(ctx(proto.list, "USER"))).toBe(true);
  });
});
