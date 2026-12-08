import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
} from "@nestjs/common";
import { Quota, RequireEntitlement } from "../entitlements/decorators.js";
import { KaiwaService } from "./kaiwa.service.js";

interface AuthedRequest {
  user?: { id?: string; sub?: string };
}

function getUserId(req: AuthedRequest): string {
  return req.user?.id ?? req.user?.sub ?? "anonymous";
}

@Controller("kaiwa")
export class KaiwaController {
  constructor(private readonly kaiwaService: KaiwaService) {}

  @Get("scenarios")
  listScenarios() {
    return this.kaiwaService.listScenarios();
  }

  @Get("quota")
  getQuota(@Req() req: AuthedRequest) {
    return this.kaiwaService.getQuotaStatus(getUserId(req));
  }

  @Get("sessions")
  listSessions(@Req() req: AuthedRequest) {
    return this.kaiwaService.listSessions(getUserId(req));
  }

  @Post("sessions")
  @RequireEntitlement("kaiwa")
  @Quota("kaiwa", 1)
  createSession(
    @Req() req: AuthedRequest,
    @Body() body: { scenarioId: string; mode?: "video" | "chat" },
  ) {
    return this.kaiwaService.createSession(getUserId(req), body);
  }

  @Get("sessions/:id")
  getSession(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.kaiwaService.getSession(getUserId(req), id);
  }

  @Post("sessions/:id/turns")
  @RequireEntitlement("kaiwa")
  @Quota("kaiwa", 1)
  sendTurn(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: { textJa: string },
  ) {
    return this.kaiwaService.sendTurn(getUserId(req), id, body.textJa);
  }

  @Post("sessions/:id/complete")
  completeSession(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.kaiwaService.completeSession(getUserId(req), id);
  }

  @Get("sessions/:id/summary")
  getSummary(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.kaiwaService.getSummary(getUserId(req), id);
  }

  @Get("memories")
  listMemories(@Req() req: AuthedRequest) {
    return this.kaiwaService.listMemories(getUserId(req));
  }

  @Post("memories")
  addMemory(
    @Req() req: AuthedRequest,
    @Body() body: { fact: string; category?: "habit" | "goal" | "interest" },
  ) {
    return this.kaiwaService.addMemory(getUserId(req), body);
  }

  @Delete("memories/:id")
  removeMemory(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.kaiwaService.removeMemory(getUserId(req), id);
  }
}
