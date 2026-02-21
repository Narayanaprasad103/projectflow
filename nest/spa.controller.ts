import { Controller, Get, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { join } from "node:path";

@Controller()
export class SpaController {
  @Get("*")
  index(@Req() req: Request, @Res() res: Response) {
    if (req.path.startsWith("/api") || req.path === "/health") {
      return res.status(404).json({ message: "Not found" });
    }
    return res.sendFile(join(process.cwd(), "dist", "index.html"));
  }
}
